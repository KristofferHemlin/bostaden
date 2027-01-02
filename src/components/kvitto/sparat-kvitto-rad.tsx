// Raden sjalv (src/components/kvitto/sparat-kvitto.tsx).

import Link from "next/link";
import { GronRad } from "@/components/gron-rad";
import type { SparatKvittoVy } from "@/components/kvitto/sparat-kvitto";

export const KVITTOT_AR_SPARAT = "Kvittot är sparat.";

/** Nar hon bytt bostad i en annan flik medan hon fyllde i kvittot. */
export const kvittotArSparatI = (bostad: string) => `Kvittot är sparat i ${bostad}.`;

export function SparatKvittoRad({ href, annanBostad, vad, belopp }: SparatKvittoVy) {
  return (
    <GronRad data-sparat-kvitto="">
      {annanBostad === null ? KVITTOT_AR_SPARAT : kvittotArSparatI(annanBostad)} {vad} ·{" "}
      <span className="whitespace-nowrap">{belopp}</span>.
      {href === null ? null : (
        <>
          {" "}
          <Link href={href} className="whitespace-nowrap underline underline-offset-2">
            Visa kvittot
          </Link>
        </>
      )}
    </GronRad>
  );
}
