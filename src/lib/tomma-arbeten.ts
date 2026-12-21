// Ett arbete som blir tomt tas bort (docs/design.md, "Ett arbete som blir tomt
// tas bort", beslutat av Kristoffer 2026-12-21, fynd 24 i testrundan). Ett
// arbete skapas bara nar kvitton sorteras, sa ett arbete utan kvitton ar aldrig
// nagot hon skapat med flit.
//
// Anroparen samlar de arbeten kvittot horde till FORE andringen och lamnar dem
// hit efterat, i samma transaktion. Bara de som inte langre har nagon
// fordelning tas bort, och bara inom bostaden – ett arbete som fortfarande har
// ett kvitto rors aldrig. Svaren pa arbetet (skick, bostadsdelar,
// delforsaljningens skick) foljer med via cascaden.

import type { Prisma } from "@prisma/client";

type Klient = Pick<Prisma.TransactionClient, "projekt" | "radfordelning">;

/** Arbetena ett kvitto ar fordelat pa just nu. */
export async function arbetenForKvittot(tx: Klient, bostadId: string, kostnadId: string): Promise<string[]> {
  const rader = await tx.radfordelning.findMany({
    where: { projekt_id: { not: null }, kostnadsrad: { kostnad_id: kostnadId, kostnad: { bostad_id: bostadId } } },
    select: { projekt_id: true },
  });
  return [...new Set(rader.flatMap((r) => (r.projekt_id ? [r.projekt_id] : [])))];
}

/** Tar bort de av `projektIder` som inte langre har nagot kvitto. Returnerar dem. */
export async function taBortTommaArbeten(tx: Klient, bostadId: string, projektIder: string[]): Promise<string[]> {
  if (projektIder.length === 0) return [];
  const tomma = (
    await tx.projekt.findMany({
      where: { id: { in: projektIder }, bostad_id: bostadId, fordelningar: { none: {} } },
      select: { id: true },
    })
  ).map((p) => p.id);
  if (tomma.length > 0) {
    await tx.projekt.deleteMany({ where: { id: { in: tomma }, bostad_id: bostadId, fordelningar: { none: {} } } });
  }
  return tomma;
}
