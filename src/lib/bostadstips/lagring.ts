// Bostadstipsen i databasen (docs/design.md, "Bostadstips efter
// försäljningen", beslutat av Kristoffer 2026-12-16): hennes svar, ett per
// anvandare och bostad, och varje klick pa en sajtknapp. Klicken delas aldrig
// annat an som summor over alla anvandare.
//
// Sokningen ar i hela kronor i appen och i oren i databasen, som alla belopp
// (CLAUDE.md, "Konventioner").

import "server-only";
import { prisma } from "@/lib/prisma";
import type { Bostadstyp, Sokning } from "@/lib/bostadstips/lankar";
import { TYPER, type Sajt } from "@/lib/bostadstips/sokning";

const ORE_PER_KRONA = BigInt(100);

function tillOren(kronor: number | null): bigint | null {
  return kronor === null ? null : BigInt(kronor) * ORE_PER_KRONA;
}

function tillKronor(oren: bigint | null): number | null {
  return oren === null ? null : Number(oren / ORE_PER_KRONA);
}

function kolumner(sokning: Sokning) {
  return {
    kommunkoder: [...sokning.kommunkoder],
    typ: sokning.typ,
    rum_min: sokning.rumMin,
    pris_fran: tillOren(sokning.prisFran),
    pris_till: tillOren(sokning.prisTill),
  };
}

/** Hennes sparade sokning for bostaden, eller null. */
export async function lasSparadSokning(anvandareId: string, bostadId: string): Promise<Sokning | null> {
  const rad = await prisma.bostadstips_svar.findFirst({
    where: { anvandare_id: anvandareId, bostad_id: bostadId },
    select: { kommunkoder: true, typ: true, rum_min: true, pris_fran: true, pris_till: true },
  });
  if (!rad) return null;
  const typ = TYPER.find((t) => t.varde === rad.typ)?.varde ?? null;
  return {
    kommunkoder: rad.kommunkoder,
    typ: typ as Bostadstyp | null,
    rumMin: rad.rum_min,
    prisFran: tillKronor(rad.pris_fran),
    prisTill: tillKronor(rad.pris_till),
  };
}

/** Sparar svaren, och skriver over de forra for samma anvandare och bostad. */
export async function sparaSokningen(anvandareId: string, bostadId: string, sokning: Sokning): Promise<void> {
  const data = kolumner(sokning);
  await prisma.$transaction(async (tx) => {
    const fanns = await tx.bostadstips_svar.findFirst({
      where: { anvandare_id: anvandareId, bostad_id: bostadId },
      select: { id: true },
    });
    if (fanns) {
      await tx.bostadstips_svar.update({ where: { id: fanns.id }, data });
    } else {
      await tx.bostadstips_svar.create({ data: { ...data, anvandare_id: anvandareId, bostad_id: bostadId } });
    }
  });
}

/** Ett klick pa en sajtknapp, med sokningen som den sag ut da. */
export async function sparaKlicket(anvandareId: string, bostadId: string, sajt: Sajt, sokning: Sokning): Promise<void> {
  await prisma.bostadstips_klick.create({
    data: { ...kolumner(sokning), sajt, anvandare_id: anvandareId, bostad_id: bostadId },
  });
}

/** Sant nar hon har sparade svar eller klick, i nagon bostad. */
export async function harBostadstips(anvandareId: string): Promise<boolean> {
  const [svar, klick] = await Promise.all([
    prisma.bostadstips_svar.count({ where: { anvandare_id: anvandareId } }),
    prisma.bostadstips_klick.count({ where: { anvandare_id: anvandareId } }),
  ]);
  return svar + klick > 0;
}

/** Tar bort hennes svar och klick, i alla bostader. Ingen annans rader. */
export async function raderaBostadstips(anvandareId: string): Promise<void> {
  await prisma.$transaction([
    prisma.bostadstips_svar.deleteMany({ where: { anvandare_id: anvandareId } }),
    prisma.bostadstips_klick.deleteMany({ where: { anvandare_id: anvandareId } }),
  ]);
}
