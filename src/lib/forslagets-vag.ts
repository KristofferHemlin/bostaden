// Var forslaget tar vid (docs/design.md, "Deklarationsförslaget"): forst
// kvittona som inte ar sorterade, sedan fragorna en i taget, och nar allt ar
// besvarat beloppen. Ingenting sparas om var hon var – svaren avgor det.

import type { Deklaration } from "@/doman/deklarationer";
import { hogarnasAdress } from "@/lib/hogar";
import { deklarationensAdress, svaraAdress } from "@/lib/tillbaka";

function arHogfraga(f: Deklaration["fragor"][number]): boolean {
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
