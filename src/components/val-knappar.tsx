"use client";

// Tva eller fler svar pa en fraga som knappar sida vid sida, med aria-pressed
// pa det valda – samma form som vaxeln for satt att redovisa i exportvyn
// (src/app/export/redovisningssatt.tsx). Det valda svaret skickas med
// formularet i ett dolt falt. Inget svar ar valt nar `varde` ar tomt: fragorna
// i inbjudan har inget forval (docs/design.md, "Delägare som fick sina andelar
// vid olika tillfällen").

import { useState } from "react";

export function ValKnappar<T extends string>({
  fraga,
  name,
  varde,
  val,
  onVal,
  info,
}: {
  fraga: string;
  name: string;
  /** "" nar fragan inte ar besvarad. */
  varde: T | "";
  val: { varde: T; text: string }[];
  onVal: (v: T) => void;
  /** Informationsknappen efter fragans sista ord (docs/design.md,
   *  "Informationsknappen vid en fråga"). `namn` ar knappens tillgangliga
   *  namn, `text` forklaringen som falls ut under fragan. */
  info?: { namn: string; text: string };
}) {
  const [visa, setVisa] = useState(false);
  const mellanslag = fraga.lastIndexOf(" ");
  const forstaOrden = fraga.slice(0, mellanslag + 1);
  const sistaOrdet = fraga.slice(mellanslag + 1);
  return (
    <div>
      <p className="mb-1.5 font-granssnitt text-sm text-text-sekundar">
        {info ? (
          <>
            {forstaOrden}
            {/* Knappen star pa samma rad som fragans sista ord och foljer med
                nar fragan bryts (docs/design.md, "Informationsknappen vid en
                fråga"). Tryckytan ar 44 × 44 px; cirkeln som syns ar 20 px. De
                negativa marginalerna later ytan vaxa utan att raden blir hogre. */}
            <span className="whitespace-nowrap">
              {sistaOrdet}
              <button
                type="button"
                aria-expanded={visa}
                aria-label={info.namn}
                onClick={() => setVisa((v) => !v)}
                className="group -my-3 -mr-3 ml-[-6px] inline-flex h-11 w-11 items-center justify-center rounded-full align-middle outline-none"
              >
                <span
                  aria-hidden
                  className={`flex h-5 w-5 items-center justify-center rounded-full border border-text-sekundar font-granssnitt text-xs leading-none text-text-sekundar transition-colors group-hover:bg-yta-nedsankt group-focus-visible:ring-2 group-focus-visible:ring-text-primar ${
                    visa ? "bg-yta-nedsankt" : ""
                  }`}
                >
                  i
                </span>
              </button>
            </span>
          </>
        ) : (
          fraga
        )}
      </p>
      {info && visa ? (
        <p className="mb-2 rounded-lg bg-sand px-3 py-2 font-granssnitt text-sm text-text-primar">{info.text}</p>
      ) : null}
      <div role="group" aria-label={fraga} className="grid grid-cols-2 gap-2">
        {val.map((v) => (
          <button
            key={v.varde}
            type="button"
            aria-pressed={varde === v.varde}
            onClick={() => onVal(v.varde)}
            className={`min-h-[44px] rounded-lg border-2 px-2 py-2 text-center font-granssnitt text-sm text-text-primar outline-none transition-colors focus-visible:ring-2 focus-visible:ring-text-primar focus-visible:ring-offset-2 focus-visible:ring-offset-yta-upphojd ${
              varde === v.varde ? "border-text-primar bg-yta-nedsankt" : "border-linje hover:border-text-dampad"
            }`}
          >
            {v.text}
          </button>
        ))}
      </div>
      <input type="hidden" name={name} value={varde} />
    </div>
  );
}
