// Raden sjalv (src/components/kvitto/sparat-kvitto.tsx).

import Link from "next/link";
import { GronRad } from "@/components/gron-rad";

export const KVITTOT_AR_SPARAT = "Kvittot är sparat.";

export function SparatKvittoRad({ href, vad, belopp }: { href: string; vad: string; belopp: string }) {
  return (
    <GronRad data-sparat-kvitto="">
      {KVITTOT_AR_SPARAT} {vad} · <span className="whitespace-nowrap">{belopp}</span>.{" "}
      <Link href={href} className="whitespace-nowrap underline underline-offset-2">
        Visa kvittot
      </Link>
    </GronRad>
  );
}
