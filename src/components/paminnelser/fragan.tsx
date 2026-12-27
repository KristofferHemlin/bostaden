// Innehallet i fragan om mejlen, samma i registreringens sista steg och i arket
// efter ett sparat kvitto (beslutat av Kristoffer 2026-12-27): ett ja galler
// alla mejl, annars kommer inga. Darfor star allt ett ja omfattar ovanfor
// knappen. Bilderna visar nar paminnelserna kommer och gar inte att valja.

import { ARSTIDER } from "@/lib/paminnelser/regler";
import { FRAGA_INNEHALL } from "@/lib/paminnelser/texter";

export function Fragan() {
  return (
    <div data-mejlfraga="">
      <ul aria-label="Månaderna påminnelserna kommer" className="grid grid-cols-4 overflow-hidden rounded-[14px] border border-linje">
        {ARSTIDER.map((a) => (
          <li key={a.arstid}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/arstider/${a.arstid}.svg`} alt="" width={480} height={220} className="block h-24 w-full object-cover" />
            <span className="block py-1.5 text-center font-granssnitt text-sm text-text-primar">{a.manad}</span>
          </li>
        ))}
      </ul>
      <ul className="mt-4 flex flex-col gap-2.5 font-granssnitt">
        {FRAGA_INNEHALL.map((i) => (
          <li key={i.rubrik} className="flex gap-2.5">
            <span aria-hidden className="font-bold text-accent">
              ✓
            </span>
            <span>
              <span className="block text-base font-semibold text-text-primar">{i.rubrik}</span>
              <span className="block text-sm text-text-sekundar">{i.rad}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
