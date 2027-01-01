"use server";

// Fragorna fran kortet pa startsidan (docs/design.md, "Ägarandelen frågas
// från startsidan"): kopeskilling, om den saknas (konton fran fore kravet), och
// agarandel – i den ordningen.
//
// Frågorna hanger ihop som ett flode, men VARJE SVAR SPARAS NAR DET GES. En
// action per fraga, och var och en skriver bara sitt eget falt. Det ar den
// detalj som ar lattast att bygga fel: ett flerstegsformular sparar normalt
// vid submit, och da ar det inte att kliva ur utan att forlora sitt arbete.
// Har ar varje steg sin egen sparning, och att kliva ur ar ett normalt satt
// att anvanda flodet – nasta gang pekar kortet pa samma stalle.
//
// Vart steget leder efter svaret avgors av src/lib/bostadsuppgifter.ts
// (efterSvaret), med svaren som de ligger i databasen efter sparandet.

import { bytBostadFel } from "@/lib/sidans-bostad";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { agarandelFel, agarandelFranText } from "@/lib/agarandel";
import { hamtaAndelar } from "@/lib/andelar";
import {
  INBJUDNINGSERBJUDANDETS_SOKVAG,
  efterSvaret,
  type Bostadsuppgift,
} from "@/lib/bostadsuppgifter";
import { bostadsfragornaBesvarade, lasBostadsfragor } from "@/doman/bostadsfragor";
import { skrivEgenAndel } from "@/lib/egen-andel";
import { oreFranKronor } from "@/lib/format";
import { lasarensKop } from "@/lib/agarperioder";
import { BARA_FORSTA_AGARNA_ANDRAR } from "@/lib/delforsaljning-andring";
import { prisma } from "@/lib/prisma";
import { serialiserbart } from "@/lib/serialiserbar";
import { kravBostad } from "@/lib/session";
import { tolkaTillbaka } from "@/lib/tillbaka";
import { KOPESKILLING_SOM_BELOPP, kopeskillingsfel } from "./validering";

const BOSTADSFRAGORNAS_SOKVAG = "/bostaden/fragor";

export interface UppgiftResultat {
  fel?: string;
  falt?: "kopeskilling" | "agarandel";
}

function las(formData: FormData, nyckel: string): string {
  return String(formData.get(nyckel) ?? "").trim();
}

/** Svaren som de ligger nu, och om nagon annan har eller ar inbjuden till bostaden. */
async function lasLaget(bostadId: string, anvandareId: string) {
  const [bostad, andelar] = await Promise.all([
    prisma.bostad.findUniqueOrThrow({
      where: { id: bostadId },
      select: {
        kopeskilling: true,
        upplatelseform: true,
        nybyggd_vid_forvarv: true,
        ombildning_fran_hyresratt: true,
      },
    }),
    hamtaAndelar(bostadId),
  ]);
  const egen = andelar.medlemmar.find((m) => m.anvandareId === anvandareId);
  return {
    svar: { kopeskilling: bostad.kopeskilling, agarandel: egen?.andel ?? null },
    andraFinns: andelar.medlemmar.length > 1 || andelar.inbjudningar.length > 0,
    bostadsfragorBesvarade: bostadsfragornaBesvarade(lasBostadsfragor(bostad)),
  };
}

/** Andelsfragan oppnas ocksa fran exportvyn – da gar vagen tillbaka dit. */
function franExport(formData: FormData): boolean {
  return formData.get("fran") === "export";
}


async function vidare(
  bostadId: string,
  anvandareId: string,
  nyssBesvarad: Bostadsuppgift,
  fran: { export: boolean; bjudIn: boolean },
): Promise<never> {
  revalidatePath("/");
  revalidatePath("/installningar");
  revalidatePath("/export");
  const laget = await lasLaget(bostadId, anvandareId);
  const dit = efterSvaret({ ...laget, nyssBesvarad, bjudIn: fran.bjudIn });
  // Bostadsfragorna foljer pa agarandelen (docs/design.md, "Att de följer på
  // ägarandelen är det som gör dem besvarade"): tre fragor om bostaden blir
  // ett arende i stallet for tre avbrott. Andelen ar redan sparad har – svaret
  // pa den hanger aldrig pa att hon svarar pa de foljande. Inbjudningssteget
  // under 100 % gar fore, och dess "Hoppa över" leder dit nastaSidan leder –
  // inte till fragorna. Den ordningen ar lamnad som den var nar steget blev
  // vagen for alla under 100 % (Kristoffer 2026-12-18, forslag b ej valt).
  const tillBostadsfragorna =
    nyssBesvarad === "agarandel" &&
    !laget.bostadsfragorBesvarade &&
    dit !== INBJUDNINGSERBJUDANDETS_SOKVAG;
  if (fran.export) {
    if (tillBostadsfragorna) redirect(`${BOSTADSFRAGORNAS_SOKVAG}?fran=export`);
    redirect(dit === INBJUDNINGSERBJUDANDETS_SOKVAG ? `${dit}?fran=export` : "/export");
  }
  if (tillBostadsfragorna) redirect(`${BOSTADSFRAGORNAS_SOKVAG}?fran=andel`);
  redirect(dit);
}

export async function sparaKopeskillingen(
  _foreg: UppgiftResultat,
  formData: FormData,
): Promise<UppgiftResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  // Bostadens kopeskilling ar den forstas (docs/design.md, 2026-12-05).
  if (await lasarensKop(bostadId, anvandareId)) return { fel: BARA_FORSTA_AGARNA_ANDRAR, falt: "kopeskilling" };
  const text = las(formData, "kopeskilling");
  const fel = kopeskillingsfel(text);
  if (fel) return { fel, falt: "kopeskilling" };
  // Redan provad i kopeskillingsfel – kvar for typernas skull.
  const oren = oreFranKronor(text);
  if (oren === null) return { fel: KOPESKILLING_SOM_BELOPP, falt: "kopeskilling" };

  // BigInt: en villaforsaljning kan overstiga int4 i oren.
  await prisma.bostad.update({
    where: { id: bostadId },
    data: { kopeskilling: BigInt(oren) },
  });
  return vidare(bostadId, anvandareId, "kopeskilling", { export: false, bjudIn: false });
}

/**
 * Agarandelen. Ett formular vars enda arende ar svaret, sa ett tomt falt ar
 * ett fel (CLAUDE.md, "Andelen ar null tills den besvarats"). Provas mot de
 * andras pa samma stalle som Forvarvet (src/lib/egen-andel.ts) – det ar ett
 * svar, inte en bekraftelse; den ges vid forsaljningen.
 */
export async function sparaAndelen(
  _foreg: UppgiftResultat,
  formData: FormData,
): Promise<UppgiftResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  const text = String(formData.get("agarandel") ?? "");
  const agarandel = agarandelFranText(text);
  if (agarandel === undefined) {
    return { fel: agarandelFel(text) ?? "Ange ägarandelen i procent.", falt: "agarandel" };
  }

  const tillbaka = franExport(formData) ? tolkaTillbaka(formData.get("tillbaka")) : null;
  const fel = await serialiserbart(
    (tx) => skrivEgenAndel(tx, { bostadId, anvandareId, agarandel, bekrafta: false }),
  );
  if (fel) return { fel, falt: "agarandel" };

  // Fran deklarationsforslagets fraga: tillbaka dit. Bostadens fragor staller
  // forslaget sjalvt, i sin ordning.
  if (tillbaka) {
    revalidatePath("/");
    revalidatePath("/installningar");
    revalidatePath("/export", "layout");
    redirect(tillbaka);
  }

  return vidare(bostadId, anvandareId, "agarandel", {
    export: franExport(formData),
    // Under 100 % leder Spara ägarandelen till inbjudningssteget – beslutat
    // av Kristoffer 2026-12-18, fore docs/design.md. Inte fran deklarationen:
    // beslutet galler skarmen i flodet efter registreringen, och den som
    // kommer fran deklarationen ska tillbaka dit.
    bjudIn: !franExport(formData),
  });
}
