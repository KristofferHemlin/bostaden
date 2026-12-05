"use server";

// Fragan om samma del av bostaden (CLAUDE.md, "Samma byggnadsdel reparerad
// två gånger"). Sparar svaret som markeringar pa projekten och som de
// kandidater fragan besvarades for. Kandidaterna raknas om har, ur samma
// berakning som underlaget – aldrig ur formularet, som kan vara inaktuellt.
//
// Att spara ar svaret, aven nar ingenting andrades: da ar svaret aktuellt
// igen for dagens kandidater (samma regel som for merkostnaden).

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { besvaradForEfterSvar, sammaDelSvarsfel } from "@/doman/samma-del";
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
  const { samma_del_besvarad_for: forra } = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
    select: { samma_del_besvarad_for: true },
  });

  const fel = sammaDelSvarsfel({ ja, markerade, kandidater });
  if (fel) return { fel };

  try {
    await prisma.$transaction([
      // Bara bostadens egna projekt. Markeringar som ligger kvar pa projekt
      // som inte langre ar kandidater tas bort – de nollar inget tal, men en
      // gammal markering ska inte vakna om forsaljningsdatumet andras igen.
      prisma.projekt.updateMany({
        where: { bostad_id: bostadId, id: { notIn: [...markerade, ...ovriga] }, tidigare_gang_samma_del: true },
        data: { tidigare_gang_samma_del: null },
      }),
      prisma.projekt.updateMany({
        where: { bostad_id: bostadId, id: { in: markerade } },
        // Ett svar som klassificeringen: det satter "Besvarat av"
        // (docs/design.md, "Samägande – medlemskapet").
        data: { tidigare_gang_samma_del: true, klassificerad_av: anvandareId },
      }),
      prisma.bostad.update({
        where: { id: bostadId },
        data: { samma_del_besvarad_for: besvaradForEfterSvar({ kandidater, ovriga, besvaradFor: forra }) },
      }),
    ]);
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, sammanhang) };
  }

  revalidatePath("/export");
  revalidatePath("/forsaljning/samma-del");
  revalidatePath("/projekt", "layout");
  redirect(tillbaka ?? (await nastaSidaIForsaljningen(bostadId, anvandareId, "samma_del")));
}
