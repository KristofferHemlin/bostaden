// Vilka forslag lasaren har borjat pa, ur tabellen deklarationsforslag
// (CLAUDE.md, "Deklarationsförslaget är ett val"). Vad laget betyder avgors i
// src/doman/deklarationsforslag.ts.

import "server-only";
import type { Forslagsrad } from "@/doman/deklarationsforslag";
import { prisma } from "@/lib/prisma";

/** Slutforsaljningens varde i kolumnen `forsaljning`. */
export const SLUT = "slut";

export async function hamtaForslagsrader(bostadId: string, anvandareId: string): Promise<Forslagsrad[]> {
  return prisma.deklarationsforslag.findMany({
    where: { bostad_id: bostadId, anvandare_id: anvandareId },
    select: { forsaljning: true, avslutat_at: true },
  });
}

/**
 * Har lasaren ett forslag pa gang for en forsaljning som finns? Bara da
 * visar kvittosidorna sorteringen. Billig fraga for sidor som inte raknar
 * fram deklarationerna: slutforslaget kraver att bostaden ar sald, och en
 * delforsaljnings att perioden ar hennes och inte redan deklarerad.
 */
export async function forslagPagar(bostadId: string, anvandareId: string): Promise<boolean> {
  const rader = (await hamtaForslagsrader(bostadId, anvandareId)).filter((r) => r.avslutat_at === null);
  if (rader.length === 0) return false;
  if (rader.some((r) => r.forsaljning === SLUT)) {
    const bostad = await prisma.bostad.findUniqueOrThrow({
      where: { id: bostadId },
      select: { forsaljningsdatum: true },
    });
    if (bostad.forsaljningsdatum !== null) return true;
  }
  const delar = rader.map((r) => r.forsaljning).filter((f) => f !== SLUT);
  if (delar.length === 0) return false;
  const perioder = await prisma.agarperiod.findMany({
    where: { id: { in: delar }, bostad_id: bostadId, anvandare_id: anvandareId, forvarvssatt: "salde_del" },
    select: { redan_deklarerad: true },
  });
  return perioder.some((p) => p.redan_deklarerad !== true);
}

type Tx = Pick<typeof prisma, "deklarationsforslag">;

/** Forslaget borjar, eller borjar om efter "Jag deklarerar på annat sätt".
 *  Svaren hon redan gett ror ingen. */
export async function startaForslag(tx: Tx, p: { anvandareId: string; bostadId: string; forsaljning: string }): Promise<void> {
  const nyckel = { anvandare_id: p.anvandareId, bostad_id: p.bostadId, forsaljning: p.forsaljning };
  await tx.deklarationsforslag.upsert({
    where: { anvandare_id_bostad_id_forsaljning: nyckel },
    create: nyckel,
    update: { avslutat_at: null },
  });
}

/** Forslaget avslutas. Svaren finns kvar, och Kom igång tar vid dar hon var. */
export async function avslutaForslag(tx: Tx, p: { anvandareId: string; bostadId: string; forsaljning: string }): Promise<void> {
  await tx.deklarationsforslag.updateMany({
    where: { anvandare_id: p.anvandareId, bostad_id: p.bostadId, forsaljning: p.forsaljning, avslutat_at: null },
    data: { avslutat_at: new Date() },
  });
}
