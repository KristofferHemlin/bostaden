import "server-only";
import type { Prisma } from "@prisma/client";
import { arVald, friAndel, kvittoGarAttKoppla, radGarAttKoppla, type DelarFor } from "@/doman/kvittokoppling";
import { tillDomanKostnad } from "@/lib/doman-fran-db";
import { oppnaSammaDelIgen } from "@/lib/samma-del-sortering";

/**
 * Kopplar kvitton till ett projekt efter regeln i src/doman/kvittokoppling.ts
 * och returnerar id for de kvitton som faktiskt kopplades. Kvitton som inte
 * gar att koppla – redan i det har projektet, utan nagot kvar att koppla,
 * bland det som inte hor till bostaden, ett utkast, eller en annan bostads –
 * hoppas tyst over. Varje rad far det som ar kvar av den (friAndel); det som
 * redan hor till andra projekt rors inte.
 *
 * Tar en klient sa att den kan koras inne i en transaktion: projektflodet
 * skapar projektet och kopplar kvittona i samma, sa att inget halvfardigt
 * projekt kan bli kvar. Fas 1 i genomgangen anropar den med prisma direkt,
 * som forut.
 */
export async function kopplaKvittonTillProjekt(
  klient: Prisma.TransactionClient,
  bostadId: string,
  projektId: string,
  kostnadIder: string[],
  /** Vilka delar av kvittona som valts; utan den hela. */
  delar: DelarFor = () => null,
): Promise<string[]> {
  if (kostnadIder.length === 0) return [];

  const kostnader = await klient.kostnad.findMany({
    where: { id: { in: kostnadIder }, bostad_id: bostadId },
    include: { rader: { include: { fordelningar: true } } },
  });

  const kopplade: string[] = [];
  for (const kostnad of kostnader) {
    const doman = tillDomanKostnad(kostnad);
    if (!kvittoGarAttKoppla(doman, projektId, delar(kostnad.id))) continue;
    await klient.radfordelning.createMany({
      data: kostnad.rader
        .map((rad, i) => ({ id: rad.id, doman: doman.rader[i] }))
        .filter(({ doman: rad }) => radGarAttKoppla(rad) && arVald(rad, delar(kostnad.id)))
        .map(({ id, doman: rad }) => ({
          kostnadsrad_id: id,
          projekt_id: projektId,
          privat: false,
          andel: friAndel(rad),
        })),
    });
    kopplade.push(kostnad.id);
  }
  // Ett kvitto i ett projekt raknas, och svaret "Räkna inte med det" galler
  // inte langre. Det toms, sa att ett kvitto som senare tas ur projektet blir
  // en obesvarad fraga igen (CLAUDE.md, "Kvittona efter försäljningen").
  if (kopplade.length > 0) {
    await klient.kostnad.updateMany({
      where: { id: { in: kopplade }, bostad_id: bostadId },
      data: { raknas_inte_med: null },
    });
    // Ett kvitto flyttat in i ett arbete kan vanda ordningen mellan tva
    // ganger av samma del (CLAUDE.md, 2026-12-29).
    await oppnaSammaDelIgen(klient, bostadId, [projektId]);
  }
  return kopplade;
}
