"use client";

// Raden sjalv (src/components/kvitto/sparat-kvitto.tsx). Krysset doljer den
// och tar bort parametern ur adressen, sa att den inte kommer tillbaka vid en
// omladdning.

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

export const KVITTOT_AR_SPARAT = "Kvittot är sparat.";

export function SparatKvittoRad({ href, vad, belopp }: { href: string; vad: string; belopp: string }) {
  const [visas, setVisas] = useState(true);
  const router = useRouter();
  const sokvag = usePathname();
  if (!visas) return null;
  return (
    <div
      role="status"
      data-sparat-kvitto=""
      className="flex items-start gap-3 rounded-lg bg-bg-klart px-3 py-3 font-granssnitt text-sm text-text-klart"
    >
      <p className="min-w-0 flex-1">
        {KVITTOT_AR_SPARAT} {vad} · <span className="whitespace-nowrap">{belopp}</span>.{" "}
        <Link href={href} className="whitespace-nowrap underline underline-offset-2">
          Visa kvittot
        </Link>
      </p>
      <button
        type="button"
        aria-label="Stäng"
        onClick={() => {
          setVisas(false);
          router.replace(sokvag, { scroll: false });
        }}
        className="-my-2 -mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-bg-klart"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" aria-hidden className="h-5 w-5">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
