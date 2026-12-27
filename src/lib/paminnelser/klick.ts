// Klicken i paminnelsemejlen (src/app/till/[nyckel]/route.ts).

import "server-only";
import { arGiltigtId } from "@/lib/giltigt-id";
import { prisma } from "@/lib/prisma";
import { MEJLETS_MAL, VALJ_NAR_MAL } from "./mejl";
import type { Mejlsort } from "./regler";

/** Sparar det forsta klicket och svarar vilket mejl det var, eller null nar
 *  nyckeln inte hor till nagot mejl. */
export async function sparaKlicket(nyckel: string, nu: Date = new Date()): Promise<Mejlsort | null> {
  if (!arGiltigtId(nyckel)) return null;
  const mejl = await prisma.paminnelsemejl.findUnique({
    where: { nyckel },
    select: { id: true, sort: true, klickat_at: true },
  });
  if (!mejl) return null;
  if (mejl.klickat_at === null) {
    await prisma.paminnelsemejl.update({ where: { id: mejl.id }, data: { klickat_at: nu } });
  }
  return Object.hasOwn(MEJLETS_MAL, mejl.sort) ? (mejl.sort as Mejlsort) : null;
}

export function malFor(sort: Mejlsort | null, valj: boolean): string {
  if (valj) return VALJ_NAR_MAL;
  return sort ? MEJLETS_MAL[sort] : "/";
}
