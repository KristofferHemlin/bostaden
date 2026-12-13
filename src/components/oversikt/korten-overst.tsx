"use client";

// Korten ovanfor bostadskortet (docs/design.md, "Översikten, ny form"): hogst
// tva syns, och finns fler star en samlad rad efter dem – en mork rund bricka
// med antalet, "N saker till" och vad de ar, och en nedatpil. Ett tryck
// faller ut korten pa plats i samma ordning, och raden blir "Visa färre".
// Ingenting forsvinner, det falls bara ihop.
//
// Ordningen och innehallet bestams pa servern (src/app/page.tsx); har finns
// bara utfallningen.

import { Fragment, useId, useState, type ReactNode } from "react";
import { NedatpilIkon } from "@/components/oversiktsikoner";

export interface PostOverst {
  nyckel: string;
  /** Vad kortet ar, i den samlade raden: "4 kvitton utan projekt". */
  sammanfattning: string;
  innehall: ReactNode;
}

/** Hur manga kort som syns innan resten fälls ihop. */
export const SYNLIGA_OVERST = 2;

export function sakerTill(antal: number): string {
  return `${antal} ${antal === 1 ? "sak" : "saker"} till`;
}

export const VISA_FARRE = "Visa färre";

export function KortenOverst({ poster }: { poster: PostOverst[] }) {
  const [utfallda, setUtfallda] = useState(false);
  const id = useId();
  const synliga = poster.slice(0, SYNLIGA_OVERST);
  const resten = poster.slice(SYNLIGA_OVERST);
  return (
    <>
      {synliga.map((p) => (
        <Fragment key={p.nyckel}>{p.innehall}</Fragment>
      ))}
      {resten.length > 0 ? (
        <>
          {utfallda ? (
            <div id={id} className="contents">
              {resten.map((p) => (
                <Fragment key={p.nyckel}>{p.innehall}</Fragment>
              ))}
            </div>
          ) : null}
          <button
            type="button"
            aria-expanded={utfallda}
            aria-controls={utfallda ? id : undefined}
            onClick={() => setUtfallda((u) => !u)}
            data-samlad-rad=""
            className="flex min-h-[44px] w-full items-center gap-3 rounded-[14px] bg-yta-nedsankt p-3.5 text-left outline-none transition-colors hover:bg-sand focus-visible:ring-2 focus-visible:ring-text-primar"
          >
            {utfallda ? null : (
              <span
                aria-hidden
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-text-primar font-granssnitt text-sm font-semibold tabular-nums text-yta-upphojd"
              >
                {resten.length}
              </span>
            )}
            <span className="min-w-0 flex-1 font-granssnitt">
              <span className="block text-base font-semibold text-text-primar">
                {utfallda ? VISA_FARRE : sakerTill(resten.length)}
              </span>
              {utfallda ? null : (
                <span className="mt-0.5 block text-sm text-text-sekundar">
                  {resten.map((p) => p.sammanfattning).join(" · ")}
                </span>
              )}
            </span>
            <NedatpilIkon className={`h-5 w-5 text-text-primar ${utfallda ? "rotate-180" : ""}`} />
          </button>
        </>
      ) : null}
    </>
  );
}
