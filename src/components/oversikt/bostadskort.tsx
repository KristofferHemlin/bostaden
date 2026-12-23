// Bostadskortet (docs/design.md, "Översikten, ny form"): ersatter de tre
// metrikrutorna med samma tre tal och samma etiketter (docs/design.md,
// Metrikblock). Det stora talet ar det man oppnar appen for att se, och tre
// lika rutor gjorde att "kr" brots pa egen rad – har bryts beloppet aldrig.
//
// Morkt kort (--text-primar som yta) med ljus text. Efter en forsaljning blir
// det gront (--text-klart som yta) och etiketten "Såld {datum} · Utgifter
// totalt". Hela kortet leder till kvittolistan, som rutorna gjorde.

import Link from "next/link";
import { formateraAntal, formateraKronor } from "@/lib/format";

export const UTGIFTER_TOTALT = "Utgifter totalt";
export const VISA_ALLA = "Visa alla";

export function Bostadskort({
  samlat,
  ar,
  arsbelopp,
  antalKvitton,
  saldDatum,
}: {
  /** Allt som lagts in, i oren (samlatBelopp). */
  samlat: number;
  ar: number;
  /** Utgifter under aret, i oren (inlagtArsbelopp). */
  arsbelopp: number;
  antalKvitton: number;
  /** "YYYY-MM-DD" nar bostaden ar sald, annars null. */
  saldDatum: string | null;
}) {
  // Etiketternas ton: --linje mot det morka, --yta-bas mot det grona, dar
  // --linje bara nar 4,4:1 (under 4,5 for 14 px text).
  const etikett = saldDatum ? "text-yta-bas" : "text-linje";
  return (
    <Link
      href="/kostnad"
      data-bostadskort={saldDatum ? "sald" : ""}
      className={`relative block overflow-hidden rounded-[18px] p-5 text-yta-upphojd outline-none transition-opacity hover:opacity-95 focus-visible:ring-2 focus-visible:ring-text-primar focus-visible:ring-offset-2 focus-visible:ring-offset-yta-bas ${
        saldDatum ? "bg-text-klart" : "bg-text-primar"
      }`}
    >
      {/* Den mjuka ljusa formen i ovre hogra hornet, som pa landningssidans
          morka band (src/app/registrera/ram.tsx). Dekor. */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-sand opacity-[0.14]"
      />
      <span className="relative block">
        <span className={`block font-granssnitt text-sm ${etikett}`}>
          {saldDatum ? (
            <>
              Såld <b className="font-semibold text-yta-upphojd">{saldDatum}</b> · {UTGIFTER_TOTALT}
            </>
          ) : (
            UTGIFTER_TOTALT
          )}
        </span>
        <span className="mt-1 block whitespace-nowrap font-rubrik text-[34px] leading-tight tabular-nums">
          {formateraKronor(samlat)}
        </span>
        <span className="mt-4 grid grid-cols-2 gap-3 border-t border-[color-mix(in_srgb,var(--yta-upphojd)_22%,transparent)] pt-3">
          {/* En sald bostad visar inte arets utgifter: talet kan bara bli 0 kr
              efter forsaljningsaret (docs/design.md, Kristoffer 2026-12-23). */}
          {saldDatum ? null : (
            <span className="block min-w-0" data-arets-utgifter="">
              <span className={`block font-granssnitt text-sm ${etikett}`}>{`Utgifter ${ar}`}</span>
              <span className="mt-0.5 block whitespace-nowrap font-rubrik text-lg tabular-nums">
                {formateraKronor(arsbelopp)}
              </span>
            </span>
          )}
          <span className="block min-w-0">
            <span className={`block font-granssnitt text-sm ${etikett}`}>Antal kvitton</span>
            <span className="mt-0.5 block whitespace-nowrap font-rubrik text-lg tabular-nums">
              {formateraAntal(antalKvitton)}
            </span>
          </span>
        </span>
        <span className="mt-3 block text-right font-granssnitt text-sm font-medium">
          {VISA_ALLA} <span aria-hidden>→</span>
        </span>
      </span>
    </Link>
  );
}
