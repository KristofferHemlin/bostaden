// Skalet for inmatningen, kvittots andringslage och Dela upp kvittot
// (docs/design.md, "Kvittosidorna, ny form"): en topprad med Avbryt till
// vanster och titeln i mitten i stallet for flikraden, en tunn stegindikator
// nar flodet har steg, och Spara fast i foten. Innehallet ligger i samma
// kolumn som ovriga skarmar.

import type { ReactNode } from "react";
import { KOLUMN_KLASS } from "@/components/skarm";

export const AVBRYT_KLASS =
  "-ml-2 inline-flex min-h-[44px] items-center rounded-full px-2 font-granssnitt text-base text-text-primar hover:bg-yta-nedsankt";

export function Topprad({
  titel,
  avbryt,
  steg,
  titelId,
}: {
  titel: string;
  avbryt: ReactNode;
  steg?: ReactNode;
  /** Id pa rubriken, nar ett lager namnger sig efter den. */
  titelId?: string;
}) {
  return (
    <div className="sticky top-0 z-20 w-full border-b border-linje bg-yta-upphojd" data-topprad="">
      <div className={`${KOLUMN_KLASS} grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-4 py-1.5`}>
        <div className="min-w-0 justify-self-start">{avbryt}</div>
        <h1 id={titelId} className="text-center font-rubrik text-lg text-text-primar">{titel}</h1>
        <div aria-hidden />
      </div>
      {steg ? <div className={`${KOLUMN_KLASS} px-4 pb-2`}>{steg}</div> : null}
    </div>
  );
}

/** Spara fast langst ned, synlig hela tiden. Innehallet ar knappen. */
export function FastFot({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-linje bg-yta-upphojd pb-[env(safe-area-inset-bottom)]" data-fast-fot="">
      <div className={`${KOLUMN_KLASS} px-4 py-3`}>{children}</div>
    </div>
  );
}

/** Innehallets kolumn under topraden, med plats for foten. */
export function ToppradInnehall({ children }: { children: ReactNode }) {
  return <main className={`${KOLUMN_KLASS} px-4 pb-32 pt-4 sm:pt-6`}>{children}</main>;
}

export const STEGEN = ["Bilaga", "Uppgifter"] as const;

/** Projektflodets tre steg (docs/design.md, "Projektsidorna, ny form"). */
export const PROJEKTSTEGEN = ["Vad du gjorde", "Frågorna", "Kvittona"] as const;

/** Stegen som tunna streck med namn under. Ett steg ar klart, aktuellt eller
 *  kommande. Utan `steg`: inmatningens tva, bilagan och uppgifterna. */
export function Stegindikator({
  aktuellt,
  steg = STEGEN,
}: {
  aktuellt: number;
  steg?: readonly string[];
}) {
  return (
    <ol
      aria-label="Steg"
      className={`grid gap-2 ${steg.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}
      data-stegindikator=""
    >
      {steg.map((namn, i) => {
        const nr = i + 1;
        const lage = nr < aktuellt ? "klart" : nr === aktuellt ? "aktuellt" : "kommande";
        return (
          <li key={namn} aria-current={lage === "aktuellt" ? "step" : undefined} data-steg={lage}>
            <span
              className={`block h-1 rounded-full ${lage === "aktuellt" ? "bg-text-primar" : lage === "klart" ? "bg-text-sekundar" : "bg-yta-nedsankt"}`}
            />
            <span
              className={`mt-1 block font-granssnitt text-xs ${lage === "aktuellt" ? "font-medium text-text-primar" : "text-text-sekundar"}`}
            >
              {nr}. {namn}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
