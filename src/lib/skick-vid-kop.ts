// Skicket nar en delagare som kopt in sig kopte sin andel, som det ligger i
// databasen (prisma model skick_vid_kop). Reglerna bor i
// src/doman/skick-vid-kop.ts.

import "server-only";
import type { Prisma } from "@prisma/client";
import { kopteInSig } from "@/doman/agarperioder";
import { kopstillfalle, type Kopstillfalle } from "@/doman/fragetradet";
import type { LasarensKop } from "@/doman/skick-vid-kop";
import { antalSomKoptIn, hamtaAgarperioder } from "@/lib/agarperioder";
import { prisma } from "@/lib/prisma";

type Klient = Prisma.TransactionClient | typeof prisma;

/** Lasarens kop och, om hon kopt in sig, hennes svar i bostaden. */
export async function hamtaLasarensKop(bostadId: string, anvandareId: string, db: Klient = prisma): Promise<LasarensKop> {
  const perioder = await hamtaAgarperioder(bostadId, anvandareId, db);
  if (!kopteInSig(perioder)) return { kopteInSig: false, egnaSvar: new Map() };
  const rader = await db.skick_vid_kop.findMany({
    where: { anvandare_id: anvandareId, projekt: { bostad_id: bostadId } },
    select: { projekt_id: true, skick: true },
  });
  return { kopteInSig: true, egnaSvar: new Map(rader.map((r) => [r.projekt_id, r.skick])) };
}

/** Vilket kop lasarens skickfraga galler: hennes eget, eller bostadens –
 *  ensam eller med fler som fick sin andel samma dag. */
export async function lasarensKopstillfalle(
  bostadId: string,
  anvandareId: string,
  db: Klient = prisma,
): Promise<Kopstillfalle> {
  const [perioder, medlemmar, koptIn] = await Promise.all([
    hamtaAgarperioder(bostadId, anvandareId, db),
    db.medlemskap.count({ where: { bostad_id: bostadId } }),
    antalSomKoptIn(bostadId, db),
  ]);
  return kopstillfalle({ kopteInSig: kopteInSig(perioder), sammaDagAntal: medlemmar - koptIn });
}

/** Sparar hennes svar. Ett nytt svar ersatter det gamla. */
export async function sparaSkickVidKop(
  tx: Prisma.TransactionClient,
  p: { projektId: string; anvandareId: string; skick: number },
): Promise<void> {
  await tx.skick_vid_kop.deleteMany({ where: { projekt_id: p.projektId, anvandare_id: p.anvandareId } });
  await tx.skick_vid_kop.create({ data: { projekt_id: p.projektId, anvandare_id: p.anvandareId, skick: p.skick } });
}
