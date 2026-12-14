"use server";

// Att lagga till och ta bort en bostad, och att stanga raden om en ny bostad
// efter en forsaljning (docs/design.md, "Att lägga till en bostad", beslutat
// 2026-12-14).
//
// Ingen av dem raknar nagot. laggTillBostad sparar samma sak som
// registreringens bostadssteg (src/app/registrera/actions.ts) men ar en egen
// action: registreringens spärr for den som redan har en bostad star kvar, och
// den har satter den nya bostaden som aktiv och satter ingen valkomstkaka.
//
// Varje action provar medlemskapet sjalv. Bostadens id kommer fran klienten
// och ar bara ett onskemal tills medlemskapet bekraftat det – samma regel som
// vaxlaren (src/app/bostadsval/actions.ts).

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { KOPESKILLING_SOM_BELOPP } from "@/app/bostaden/validering";
import type { RegistreringResultat } from "@/app/registrera/actions";
import { tolkaGeokod } from "@/app/registrera/koordinater";
import { bostadsstegetsFel } from "@/app/registrera/validering";
import { bostadHeader } from "@/lib/bostad-header";
import { redanDinText, redanEgenBostad, TA_BORT_VAGRAR } from "@/lib/bostader";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { idagISverige } from "@/lib/datum";
import { oreFranKronor } from "@/lib/format";
import { arGiltigtId } from "@/lib/giltigt-id";
import { prisma } from "@/lib/prisma";
import { hamtaAktivBostad, hamtaAnvandare, kravBostad } from "@/lib/session";

function las(fd: FormData, nyckel: string): string {
  return String(fd.get(nyckel) ?? "").trim();
}

/**
 * Sparar en ny bostad at den inloggade, gor den aktiv och leder till
 * oversikten. Har hon ingen bostad an hor hon hemma i registreringen.
 */
export async function laggTillBostad(
  _foreg: RegistreringResultat,
  formData: FormData,
): Promise<RegistreringResultat> {
  const anvandare = await hamtaAnvandare();
  if (!anvandare) redirect("/login");
  const aktiv = await hamtaAktivBostad();
  if (!aktiv) redirect("/registrera");

  // Samma regler och samma meningar som formularet (src/app/registrera/validering.ts).
  const faltfel = bostadsstegetsFel(formData, idagISverige());
  if (faltfel) return faltfel;

  const kopeskillingOren = oreFranKronor(las(formData, "kopeskilling"));
  if (kopeskillingOren === null) return { fel: KOPESKILLING_SOM_BELOPP, falt: "kopeskilling" };

  const adress = las(formData, "adress");
  const ort = las(formData, "ort");
  const geokod = tolkaGeokod(las(formData, "place_id"), las(formData, "latitud"), las(formData, "longitud"));

  let nyId: string;
  try {
    // Adressen ar redan hennes: samma ord som rutan under faltet. Jamfors
    // bara med hennes egna bostader.
    const egna = await prisma.medlemskap.findMany({
      where: { anvandare_id: anvandare.id },
      select: { bostad: { select: { id: true, adress: true, place_id: true, upplatelseform: true } } },
    });
    const redan = redanEgenBostad(
      // Samma varden som rutan i formularet jamfor, sa att servern vagrar
      // precis det rutan visar.
      { adress, platsId: las(formData, "place_id") },
      egna.map(({ bostad: b }) => ({
        id: b.id,
        namn: bostadHeader(b).bostadsnamn,
        adress: b.adress ?? "",
        platsId: b.place_id ?? "",
      })),
    );
    if (redan) return { fel: redanDinText(redan.namn), falt: "adress" };

    nyId = await prisma.$transaction(async (tx) => {
      const ny = await tx.bostad.create({
        data: {
          adress,
          ort: ort || null,
          place_id: geokod.place_id,
          latitud: geokod.latitud,
          longitud: geokod.longitud,
          kopeskilling: BigInt(kopeskillingOren),
          upplatelseform: las(formData, "upplatelseform") as "bostadsratt" | "fastighet",
          tilltradesdatum: new Date(`${las(formData, "tilltradesdatum")}T00:00:00.000Z`),
        },
        select: { id: true },
      });
      // Ingen agarandel: null betyder inte angiven, aldrig 100 (CLAUDE.md,
      // "Andelen ar null tills den besvarats"). Oversiktens kort fragar.
      await tx.medlemskap.create({ data: { anvandare_id: anvandare.id, bostad_id: ny.id } });
      // Den nya bostaden blir aktiv, som efter en accepterad inbjudan.
      await tx.anvandare.update({ where: { id: anvandare.id }, data: { aktiv_bostad_id: ny.id } });
      return ny.id;
    });
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "bostader/ny", anrop: "laggTillBostad", anvandareId: anvandare.id }) };
  }

  // Ingen valkomstkaka: rutan ar skriven for den som just skapat sitt konto.
  // Oversikten sager i stallet vilken bostad som lades till och var den
  // tidigare finns – den som var aktiv innan, som id i adressen.
  revalidatePath("/", "layout");
  redirect(`/?tillagd=${aktiv.bostadId}&ny=${nyId}`);
}

export interface TaBortBostadResultat {
  fel?: string;
  /** Sparat – raden efter forsaljningen gar bort. */
  klar?: boolean;
}

const VAGRAR = TA_BORT_VAGRAR;
const HITTADES_INTE = "Bostaden hittades inte.";

class Vagrar extends Error {}

/**
 * Tar bort en bostad for alltid – bara nar den saknar kvitton i alla
 * tillstand, ingen annan ar medlem, ingen inbjudan vantar och hon har minst en
 * bostad till. Villkoren provas har igen, i samma transaktion som
 * borttagningen, oavsett vad sidan visade.
 */
export async function taBortBostad(
  _foreg: TaBortBostadResultat,
  formData: FormData,
): Promise<TaBortBostadResultat> {
  const aktiv = await kravBostad();
  const bostadId = String(formData.get("bostad_id") ?? "");
  if (!arGiltigtId(bostadId)) return { fel: HITTADES_INTE };

  try {
    await prisma.$transaction(async (tx) => {
      const mitt = await tx.medlemskap.findUnique({
        where: { anvandare_id_bostad_id: { anvandare_id: aktiv.anvandareId, bostad_id: bostadId } },
        select: { id: true },
      });
      if (!mitt) throw new Vagrar(HITTADES_INTE);

      const [kvitton, medlemmar, vantande, annan] = await Promise.all([
        // Alla tillstand: utkast och arkiverade raknas.
        tx.kostnad.count({ where: { bostad_id: bostadId } }),
        tx.medlemskap.count({ where: { bostad_id: bostadId } }),
        tx.inbjudan.count({ where: { bostad_id: bostadId, status: "utestaende" } }),
        // Den aldsta av hennes andra bostader – samma som sidan namnger.
        tx.medlemskap.findFirst({
          where: { anvandare_id: aktiv.anvandareId, bostad_id: { not: bostadId } },
          orderBy: [{ skapad_at: "asc" }, { id: "asc" }],
          select: { bostad_id: true },
        }),
      ]);
      if (kvitton > 0 || medlemmar !== 1 || vantande > 0 || !annan) throw new Vagrar(VAGRAR);

      // Projekt, agarperioder, medlemskapet och besvarade inbjudningar foljer
      // med (ON DELETE CASCADE i schemat).
      await tx.bostad.delete({ where: { id: bostadId } });
      await tx.anvandare.update({
        where: { id: aktiv.anvandareId },
        data: { aktiv_bostad_id: aktiv.bostadId !== bostadId ? aktiv.bostadId : annan.bostad_id },
      });
    });
  } catch (fel) {
    if (fel instanceof Vagrar) return { fel: fel.message };
    return { fel: serverfelMeddelande(fel, { sida: "installningar", anrop: "taBortBostad", anvandareId: aktiv.anvandareId }) };
  }

  revalidatePath("/", "layout");
  redirect("/");
}

/**
 * Krysset pa raden "Har du köpt en ny bostad?": sparas pa hennes medlemskap i
 * just den bostaden, sa att det galler bostaden och henne.
 */
export async function stangNyBostadRaden(
  _foreg: TaBortBostadResultat,
  formData: FormData,
): Promise<TaBortBostadResultat> {
  const { anvandareId } = await kravBostad();
  const bostadId = String(formData.get("bostad_id") ?? "");
  if (!arGiltigtId(bostadId)) return { fel: HITTADES_INTE };
  try {
    const { count } = await prisma.medlemskap.updateMany({
      where: { anvandare_id: anvandareId, bostad_id: bostadId },
      data: { ny_bostad_raden_stangd: new Date() },
    });
    if (count === 0) return { fel: HITTADES_INTE };
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "oversikt", anrop: "stangNyBostadRaden", anvandareId }) };
  }
  revalidatePath("/");
  return { klar: true };
}
