// Vilka forslag lasaren har borjat pa, ur tabellen deklarationsforslag
// (CLAUDE.md, "Deklarationsförslaget är ett val"). Vad laget betyder avgors i
// src/doman/deklarationsforslag.ts.

import "server-only";
import { kopteInSig } from "@/doman/agarperioder";
import type { Forslagsrad } from "@/doman/deklarationsforslag";
import { hamtaAgarperioder } from "@/lib/agarperioder";
import { prisma } from "@/lib/prisma";

/** Slutforsaljningens varde i kolumnen `forsaljning`. */
export const SLUT = "slut";

export async function hamtaForslagsrader(bostadId: string, anvandareId: string): Promise<Forslagsrad[]> {
  return prisma.deklarationsforslag.findMany({
    where: { bostad_id: bostadId, anvandare_id: anvandareId },
    select: { forsaljning: true, avslutat_at: true },
  });
}

/** Kvittona lasarens forslag galler: fran och med hennes kop om hon kopt in
 *  sig, till och med delforsaljningens dag nar bara den har ett forslag. */
export interface Sorteringsurval {
  fran: string | null;
  till: string | null;
  /** Har slutforsaljningen ett forslag pa gang? */
  slut: boolean;
}

/**
 * Har lasaren ett forslag pa gang for en forsaljning som finns, och for vilka
 * kvitton? Bara da visar kvittosidorna sorteringen, och bara for dem: den som
 * kopt in sig svarar aldrig for ett arbete fran fore sitt kop (CLAUDE.md,
 * "Skicket när var och en köpte"). Billig fraga for sidor som inte raknar fram
 * deklarationerna: slutforslaget kraver att bostaden ar sald, och en
 * delforsaljnings att perioden ar hennes och inte redan deklarerad.
 */
export async function hamtaSorteringsurval(bostadId: string, anvandareId: string): Promise<Sorteringsurval | null> {
  const rader = (await hamtaForslagsrader(bostadId, anvandareId)).filter((r) => r.avslutat_at === null);
  if (rader.length === 0) return null;
  let slut = false;
  if (rader.some((r) => r.forsaljning === SLUT)) {
    const bostad = await prisma.bostad.findUniqueOrThrow({
      where: { id: bostadId },
      select: { forsaljningsdatum: true },
    });
    slut = bostad.forsaljningsdatum !== null;
  }
  const delar = rader.map((r) => r.forsaljning).filter((f) => f !== SLUT);
  if (!slut && delar.length === 0) return null;
  const perioder = await hamtaAgarperioder(bostadId, anvandareId);
  const pagaende = perioder.filter(
    (p) => p.forvarvssatt === "salde_del" && p.id != null && delar.includes(p.id) && p.redan_deklarerad !== true,
  );
  if (!slut && pagaende.length === 0) return null;
  const forsta = perioder.reduce<string | null>((f, p) => (f === null || p.fran < f ? p.fran : f), null);
  return {
    fran: kopteInSig(perioder) ? forsta : null,
    till: slut ? null : pagaende.reduce((t, p) => (p.fran > t ? p.fran : t), ""),
    slut,
  };
}

/** Galler sorteringen ett kvitto med det har datumet? Utan datum gar det inte
 *  att visa att det ar fran nagon annans tid, sa da galler den. */
export function sorteringenGaller(urval: Sorteringsurval | null, datum: string | null): boolean {
  if (urval === null) return false;
  if (datum === null) return true;
  return (urval.fran === null || datum >= urval.fran) && (urval.till === null || datum <= urval.till);
}

export async function forslagPagar(bostadId: string, anvandareId: string): Promise<boolean> {
  return (await hamtaSorteringsurval(bostadId, anvandareId)) !== null;
}

/** Slutforsaljningens forslag: villkoret for varje fraga om den (skicket,
 *  samma del, andelen). Utan det leder sidorna till underlaget. */
export async function slutforslagPagar(bostadId: string, anvandareId: string): Promise<boolean> {
  return (await hamtaSorteringsurval(bostadId, anvandareId))?.slut === true;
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
