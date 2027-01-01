// Var forslaget tar vid (docs/design.md, "Deklarationsförslaget"): forst
// kvittona som inte ar sorterade, sedan fragorna en i taget, och nar allt ar
// besvarat beloppen. Ingenting sparas om var hon var – svaren avgor det.

import type { Deklaration } from "@/doman/deklarationer";
import { hogarnasAdress } from "@/lib/hogar";
import { deklarationensAdress, svaraAdress } from "@/lib/tillbaka";

/** Fragan om ett kvitto som inte ar sorterat. */
export function arHogfraga(f: Deklaration["fragor"][number]): boolean {
  return f.nyckel === "kvitto" && f.kvittofraga?.skal === "utan_hog";
}

/** Deklarationens kvitton som varken ar sorterade eller bortvalda. */
export function antalAttSortera(d: Pick<Deklaration, "fragor">): number {
  return d.fragor.filter((f) => !f.besvarad && arHogfraga(f)).length;
}

export function valjKvittonAdress(d: Pick<Deklaration, "slag" | "id">): string {
  return `${hogarnasAdress(d)}/valj`;
}

export function forslagetsVag(d: Pick<Deklaration, "slag" | "id" | "fragor" | "kvar">): string {
  if (d.kvar === 0) return deklarationensAdress(d);
  if (antalAttSortera(d) > 0) return valjKvittonAdress(d);
  return svaraAdress(d, Math.min(d.kvar, 99));
}

/** Fragorna som hon ser dem: flera kvitton att sortera ar en rad och raknas
 *  som en fraga (docs/design.md, "Checklistan", 2027-01-01). Ett ensamt
 *  kvitto har kvar sin egen rad. `attSortera` ar 0 nar inget slas ihop. */
export function synligaFragor(d: Pick<Deklaration, "fragor" | "kvar">): {
  kvar: number;
  totalt: number;
  attSortera: number;
} {
  const n = antalAttSortera(d);
  const bort = n > 1 ? n - 1 : 0;
  return { kvar: d.kvar - bort, totalt: d.fragor.length - bort, attSortera: n > 1 ? n : 0 };
}
