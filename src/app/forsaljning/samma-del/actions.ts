"use server";

// Fragan om samma del av bostaden (CLAUDE.md, "Samma byggnadsdel reparerad
// två gånger"). Sparar svaret som markeringar pa projekten, gemensamma, och
// som de kandidater hon besvarade fragan for, pa hennes medlemskap
// (CLAUDE.md, "Markeringen är gemensam, svaret är var och ens"). Andrar hon
// en markering pa en atgard en annan delagare sag, ar fragan obesvarad igen
// for den andra. Kandidaterna raknas om har, ur samma
// berakning som underlaget – aldrig ur formularet, som kan vara inaktuellt.
//
// Att spara ar svaret, aven nar ingenting andrades: da ar svaret aktuellt
// igen for dagens kandidater (samma regel som for merkostnaden).

import { bytBostadFel } from "@/lib/sidans-bostad";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { andraSomBlirObesvarade, sammaDelSvarsfel } from "@/doman/samma-del";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { prisma } from "@/lib/prisma";
import { nastaSidaIForsaljningen } from "@/lib/forsaljningsflode";
import { hamtaSammaDelVy } from "@/lib/samma-del-vy";
import { kravBostad } from "@/lib/session";
import { tolkaTillbaka } from "@/lib/tillbaka";

export interface SammaDelResultat {
  fel?: string;
}

export async function sparaSammaDel(
  _foreg: SammaDelResultat,
  formData: FormData,
): Promise<SammaDelResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };

  const svar = String(formData.get("svar") ?? "");
  if (svar !== "ja" && svar !== "nej") {
    return { fel: "Svara ja eller nej." };
  }
  const ja = svar === "ja";
  const markerade = ja ? formData.getAll("markerad").map(String) : [];
  // Fran en rad i en deklarations checklista: dit efter svaret.
  const tillbaka = tolkaTillbaka(formData.get("tillbaka"));

  const sammanhang = {
    sida: "forsaljning/samma-del",
    anrop: "sparaSammaDel",
    anvandareId,
  };

  let vy;
  try {
    vy = await hamtaSammaDelVy(bostadId, anvandareId);
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, sammanhang) };
  }
  // Inget svar kan andra ett tal langre (t.ex. en atgard har klassats om
  // sedan sidan oppnades): inget att spara, underlaget ar klart.
  if (!vy || vy.status === "visas_inte") {
    redirect(tillbaka ?? (await nastaSidaIForsaljningen(bostadId, anvandareId, "samma_del")));
  }
  const kandidater = vy.kandidater.map((k) => k.id);
  // Bara lasarens kandidater ar hennes att svara pa; de ovrigas
  // markeringar och svar ror hon inte (CLAUDE.md, 2026-12-05).
  const ovriga = vy.ovriga;

  const fel = sammaDelSvarsfel({ ja, markerade, kandidater });
  if (fel) return { fel };

  // Hennes kandidater vars markering svaret andrar, och de andra delagarnas
  // svar som sag nagon av dem.
  const andrade = vy.kandidater.filter((k) => k.markerad !== markerade.includes(k.id)).map((k) => k.id);
  const andraMedlemskap = await prisma.medlemskap.findMany({
    where: { bostad_id: bostadId, anvandare_id: { not: anvandareId } },
    select: { id: true, samma_del_besvarad_for: true },
  });
  const obesvarade = andraSomBlirObesvarade({
    andra: andraMedlemskap.map((m) => ({ id: m.id, besvaradFor: m.samma_del_besvarad_for })),
    andrade,
  });

  try {
    await prisma.$transaction([
      // Bara bostadens egna projekt. Markeringar som ligger kvar pa projekt
      // som inte langre ar kandidater tas bort – de nollar inget tal, men en
      // gammal markering ska inte vakna om forsaljningsdatumet andras igen.
      prisma.projekt.updateMany({
        where: { bostad_id: bostadId, id: { notIn: [...markerade, ...ovriga] }, tidigare_gang_samma_del: true },
        data: { tidigare_gang_samma_del: null, gjordes_om_i: null },
      }),
      prisma.projekt.updateMany({
        where: { bostad_id: bostadId, id: { in: markerade } },
        // Ett svar som klassificeringen: det satter "Besvarat av"
        // (docs/design.md, "Samägande – medlemskapet").
        data: { tidigare_gang_samma_del: true, klassificerad_av: anvandareId },
      }),
      prisma.medlemskap.updateMany({
        where: { bostad_id: bostadId, anvandare_id: anvandareId },
        data: { samma_del_besvarad_for: kandidater },
      }),
      prisma.medlemskap.updateMany({
        where: { bostad_id: bostadId, id: { in: obesvarade } },
        data: { samma_del_besvarad_for: [] },
      }),
    ]);
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, sammanhang) };
  }

  revalidatePath("/export");
  revalidatePath("/forsaljning/samma-del");
  revalidatePath("/projekt", "layout");
  revalidatePath("/hogar");
  redirect(tillbaka ?? (await nastaSidaIForsaljningen(bostadId, anvandareId, "samma_del")));
}
