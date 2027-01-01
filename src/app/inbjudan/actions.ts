"use server";

// Serveratgarder for inbjudan (docs/design.md, "Att bjuda in en delagare").
// Logiken bor i src/lib/inbjudan.ts; har kommer bara vem som ar inloggad och
// vilken bostad, alltid fran sessionen och medlemskapet – aldrig fran klienten.
//
// Skapa inbjudan skickar ett mejl med lanken (docs/design.md,
// "Inbjudningsmejlet", src/lib/inbjudningsmejl.ts). Appen visar dessutom en
// QR-kod och en lank att kopiera, och den inbjudna hittar inbjudan pa sin
// startskarm nar hon loggar in med adressen.

import { bytBostadFel } from "@/lib/sidans-bostad";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { bostadHeader } from "@/lib/bostad-header";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { arMejlad, skickaInbjudningsmejl, type Mejlutfall } from "@/lib/inbjudningsmejl";
import { prisma } from "@/lib/prisma";
import {
  aterkallaInbjudan,
  hamtaInbjudningsvy,
  hamtaUtestaendeInbjudan,
  inlosenFeltext,
  losInInbjudan,
  skapaInbjudan,
} from "@/lib/inbjudan";
import { hamtaAnvandare, kravAnvandare, kravBostad } from "@/lib/session";

export type InbjudanResultat =
  | {
      ok: true;
      lank: string;
      qrSvg: string;
      epost: string;
      harKonto: boolean;
      /** Nar inbjudan just skapats: hur det gick med mejlet. */
      mejl?: Mejlutfall;
      /** Nar lanken visas igen: har den mejlats till adressen? */
      mejlad?: boolean;
    }
  | { ok?: false; fel?: string };

/** Den publika adressen – bakom Vercels proxy ar Host deployets interna. */
async function publikBas(): Promise<string> {
  const h = await headers();
  const vard = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protokoll = h.get("x-forwarded-proto") ?? (vard.startsWith("localhost") ? "http" : "https");
  return `${protokoll}://${vard}`;
}

/** Lanken och QR-koden till en inbjudan. Samma for en ny och en utestaende –
 *  koden pekar bara ut posten, sa den kan visas igen hur manga ganger som helst. */
async function inbjudningskod(inbjudanId: string): Promise<{ lank: string; qrSvg: string }> {
  const lank = `${await publikBas()}/inbjudan/${inbjudanId}`;
  // Petrolbla pa kortets yta, samma som textfargen – kontrasten racker gott
  // for en kamera, och en vit ruta vore den enda vita ytan i appen.
  const qrSvg = await QRCode.toString(lank, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#0c2430", light: "#faf6f0" },
  });
  return { lank, qrSvg };
}

export async function skapaInbjudanAction(
  _foreg: InbjudanResultat,
  formData: FormData,
): Promise<InbjudanResultat> {
  const anvandare = await kravAnvandare();
  const { bostadId } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };

  try {
    const resultat = await skapaInbjudan({
      bostadId,
      anvandareId: anvandare.id,
      anvandarEpost: anvandare.epost,
      epost: String(formData.get("epost") ?? ""),
      egenAndel: String(formData.get("egen_andel") ?? ""),
      inbjudenAndel: String(formData.get("inbjuden_andel") ?? ""),
      nycklar: String(formData.get("nycklar") ?? ""),
      hurAndelen: String(formData.get("hur_andelen") ?? ""),
      kopdatum: String(formData.get("kopdatum") ?? ""),
      kopPris: String(formData.get("kop_pris") ?? ""),
    });
    if (!resultat.ok) return { fel: resultat.fel };

    const { lank, qrSvg } = await inbjudningskod(resultat.inbjudanId);

    // Inbjudan ar sparad; mejlet kastar aldrig, och ett som inte gick fram
    // ar ett besked pa skarmen, inte ett fel.
    const bostad = await prisma.bostad.findUnique({
      where: { id: bostadId },
      select: { adress: true, upplatelseform: true },
    });
    const mejl = bostad
      ? await skickaInbjudningsmejl({
          bostadId,
          inbjudanId: resultat.inbjudanId,
          anvandareId: anvandare.id,
          till: resultat.epost,
          inbjudare: anvandare.epost,
          bostadsnamn: bostadHeader(bostad).bostadsnamn,
          lank,
        })
      : "fel";

    // Fran steget Bjud in en delagare uppdateras inga sidor: revalidatePath
    // far Next att rendera om sidan hon star pa i samma svar, och steget
    // skickar vidare nar bostaden har en vantande inbjudan – sa skarmen
    // "Inbjudan är skapad" hann aldrig visas (framkallat 2026-12-20). "Klar"
    // navigerar dit hon ska, och de sidorna ar dynamiska.
    if (formData.get("uppdatera_sidorna") !== "nej") {
      revalidatePath("/installningar");
      revalidatePath("/export");
      revalidatePath("/");
    }
    return { ok: true, lank, qrSvg, epost: resultat.epost, harKonto: resultat.harKonto, mejl };
  } catch (fel) {
    return {
      fel: serverfelMeddelande(fel, {
        sida: "installningar",
        anrop: "skapaInbjudan",
        anvandareId: anvandare.id,
      }),
    };
  }
}

/**
 * Samma lank och kod for en utestaende inbjudan (docs/design.md, "Att bjuda in
 * en delägare"): mejlet kan ha hamnat fel eller inte gatt fram, och den som
 * stangde fliken innan hon skickat lanken ska kunna hitta den igen i kortet Tillgang. Bara i den
 * aktiva bostaden, och bara medan inbjudan ar utestaende.
 */
export async function visaInbjudanAction(
  _foreg: InbjudanResultat,
  formData: FormData,
): Promise<InbjudanResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  try {
    const inbjudan = await hamtaUtestaendeInbjudan({
      bostadId,
      inbjudanId: String(formData.get("inbjudan_id") ?? ""),
    });
    if (!inbjudan) return { fel: "Inbjudan är redan använd eller återkallad." };
    const { lank, qrSvg } = await inbjudningskod(inbjudan.id);
    return {
      ok: true,
      lank,
      qrSvg,
      epost: inbjudan.epost,
      harKonto: inbjudan.harKonto,
      mejlad: await arMejlad(inbjudan.id),
    };
  } catch (fel) {
    return {
      fel: serverfelMeddelande(fel, { sida: "installningar", anrop: "visaInbjudan", anvandareId }),
    };
  }
}

export async function aterkallaInbjudanAction(
  _foreg: { fel?: string },
  formData: FormData,
): Promise<{ fel?: string }> {
  const { bostadId, anvandareId } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  try {
    const { ok, fel } = await aterkallaInbjudan({
      bostadId,
      anvandareId,
      inbjudanId: String(formData.get("inbjudan_id") ?? ""),
      egenAndel: String(formData.get("egen_andel") ?? ""),
    });
    if (fel) return { fel };
    if (!ok) return { fel: "Inbjudan är redan använd eller återkallad." };
  } catch (fel) {
    return {
      fel: serverfelMeddelande(fel, { sida: "installningar", anrop: "aterkallaInbjudan", anvandareId }),
    };
  }
  revalidatePath("/installningar");
  return {};
}

export async function losInInbjudanAction(
  _foreg: { fel?: string },
  formData: FormData,
): Promise<{ fel?: string }> {
  const anvandare = await hamtaAnvandare();
  if (!anvandare) redirect("/login");

  const inbjudanId = String(formData.get("inbjudan_id") ?? "");
  let resultat;
  try {
    resultat = await losInInbjudan({
      inbjudanId,
      anvandareId: anvandare.id,
      anvandarEpost: anvandare.epost,
    });
  } catch (fel) {
    return {
      fel: serverfelMeddelande(fel, { sida: "inbjudan", anrop: "losInInbjudan", anvandareId: anvandare.id }),
    };
  }
  if (!resultat.ok) {
    // Fel adress: beskedet namner adressen inbjudan galler, sa att det gar att
    // forsta vad som ska goras – den star anda redan pa sidan.
    const vy = resultat.fel === "fel_adress" ? await hamtaInbjudningsvy(inbjudanId) : null;
    return { fel: inlosenFeltext(resultat.fel, vy?.epost) };
  }

  // Den nya bostaden ar nu aktiv (losInInbjudan). Oversikten sager vilken.
  revalidatePath("/", "layout");
  redirect("/?ansluten=1");
}
