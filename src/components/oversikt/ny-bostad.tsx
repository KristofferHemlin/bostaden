"use client";

// Tva rader pa oversikten (docs/design.md, "Att lägga till en bostad",
// beslutat 2026-12-14):
//
//   * TillagdRad – den grona raden efter att en bostad lagts till, i samma
//     form som raden efter ett sparat kvitto. Krysset doljer den och tar bort
//     parametrarna ur adressen, sa att den inte kommer tillbaka vid en
//     omladdning.
//   * NyBostadRad – fragan om en ny bostad pa en sald bostads oversikt: en
//     rad med streckad kant i den samlade radens form, utan orange knapp, med
//     en pil och utan kryss (beslutat 2026-12-15). Raden leder till
//     formularet och forsvinner nar en ny bostad lagts till.
//   * LetarRad – raden under den, for den som letar efter nasta bostad
//     (docs/design.md, "Bostadstips efter försäljningen", beslutat
//     2026-12-16): samma form, ett forstoringsglas i stallet for plustecknet,
//     och den leder till fragorna. Visas och forsvinner med NyBostadRad. Har
//     hon sparade svar for bostaden heter den "Dina sökförslag" och leder
//     direkt till forslagen.

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { LaggTillIkon } from "@/components/bostadsvaxlare";
import { HogerpilIkon } from "@/components/oversiktsikoner";
import { NY_BOSTAD_FRAGA, NY_BOSTAD_FRAGA_RAD, tillagdText } from "@/lib/bostader";
import { LETAR_FRAGA, LETAR_FRAGA_RAD, SPARADE_FRAGA, SPARADE_FRAGA_RAD } from "@/lib/bostadstips/sokning";

function Kryss() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" aria-hidden className="h-5 w-5">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function TillagdRad({ ny, tidigare }: { ny: string; tidigare: string }) {
  const [visas, setVisas] = useState(true);
  const router = useRouter();
  const sokvag = usePathname();
  if (!visas) return null;
  return (
    <div
      role="status"
      data-bostad-tillagd=""
      className="flex items-start gap-3 rounded-lg bg-bg-klart px-3 py-3 font-granssnitt text-sm text-text-klart"
    >
      <p className="min-w-0 flex-1">{tillagdText(ny, tidigare)}</p>
      <button
        type="button"
        aria-label="Stäng"
        onClick={() => {
          setVisas(false);
          router.replace(sokvag, { scroll: false });
        }}
        className="-my-2 -mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-bg-klart"
      >
        <Kryss />
      </button>
    </div>
  );
}

/** Raden har inget kryss (docs/design.md, beslutat 2026-12-15): den star kvar
 *  tills en ny bostad lagts till. Hela raden ar lanken. */
export function NyBostadRad() {
  return (
    <Link
      href="/bostader/ny"
      data-ny-bostad-rad=""
      className="flex min-h-[44px] items-center gap-3 rounded-[14px] border border-dashed border-sand-mork p-3.5 text-left outline-none transition-colors hover:bg-yta-nedsankt focus-visible:ring-2 focus-visible:ring-text-primar"
    >
      <LaggTillIkon />
      <span className="min-w-0 flex-1 font-granssnitt">
        <span className="block text-base font-semibold text-text-primar">{NY_BOSTAD_FRAGA}</span>
        <span className="mt-0.5 block text-sm text-text-sekundar">{NY_BOSTAD_FRAGA_RAD}</span>
      </span>
      <HogerpilIkon className="h-5 w-5 shrink-0 text-text-primar" />
    </Link>
  );
}

/** Ikonrutan i LaggTillIkons form, med ett forstoringsglas. Dekor. */
function LuppIkon() {
  return (
    <span
      aria-hidden
      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-[1.5px] border-dashed border-sand-mork text-text-sekundar"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" className="h-4 w-4">
        <circle cx="10.5" cy="10.5" r="5.5" />
        <path d="M15 15l4.5 4.5" />
      </svg>
    </span>
  );
}

/** Raden for den som letar (docs/design.md, "Bostadstips efter
 *  försäljningen"): samma form som NyBostadRad, utan kryss och utan orange.
 *  Hela raden ar lanken till fragorna. */
export function LetarRad({ sparad }: { sparad: boolean }) {
  return (
    <Link
      href={sparad ? "/bostadstips/forslag" : "/bostadstips"}
      data-letar-rad=""
      className="flex min-h-[44px] items-center gap-3 rounded-[14px] border border-dashed border-sand-mork p-3.5 text-left outline-none transition-colors hover:bg-yta-nedsankt focus-visible:ring-2 focus-visible:ring-text-primar"
    >
      <LuppIkon />
      <span className="min-w-0 flex-1 font-granssnitt">
        <span className="block text-base font-semibold text-text-primar">{sparad ? SPARADE_FRAGA : LETAR_FRAGA}</span>
        <span className="mt-0.5 block text-sm text-text-sekundar">{sparad ? SPARADE_FRAGA_RAD : LETAR_FRAGA_RAD}</span>
      </span>
      <HogerpilIkon className="h-5 w-5 shrink-0 text-text-primar" />
    </Link>
  );
}

/** Oversiktens rader med streckad kant som inte har en egen ikon i
 *  LaggTillIkons form: "Har du sålt bostaden?" och "Fortsätt med
 *  deklarationsförslaget" (docs/design.md, "Fliken Underlag" och
 *  "Deklarationsförslaget"). Hela raden ar lanken, utan orange. */
export function StreckadRad({
  href,
  rubrik,
  rad,
  data,
  children,
}: {
  href: string;
  rubrik: string;
  rad: string;
  data: Record<string, string>;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      {...data}
      className="flex min-h-[44px] items-center gap-3 rounded-[14px] border border-dashed border-sand-mork p-3.5 text-left outline-none transition-colors hover:bg-yta-nedsankt focus-visible:ring-2 focus-visible:ring-text-primar"
    >
      <span
        aria-hidden
        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-[1.5px] border-dashed border-sand-mork text-text-sekundar"
      >
        {children}
      </span>
      <span className="min-w-0 flex-1 font-granssnitt">
        <span className="block text-base font-semibold text-text-primar">{rubrik}</span>
        <span className="mt-0.5 block text-sm text-text-sekundar">{rad}</span>
      </span>
      <HogerpilIkon className="h-5 w-5 shrink-0 text-text-primar" />
    </Link>
  );
}
