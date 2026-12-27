"use client";

// Kortet Mejl från Kvittobo (beslutat av Kristoffer 2026-12-27): ett reglage for
// alla mejl utom dem kontot behover. Trycket sparas direkt. Gar det fel star
// reglaget kvar som det var.

import { useRef, useState } from "react";
import { svaraOmMejlen } from "@/app/paminnelser/actions";
import { FALTFEL_KLASS } from "@/components/skarm";
import { forsokBorjaInskickning } from "@/lib/dubbelinskick";
import { INSTALLNING_RAD, INSTALLNING_TITEL, INSTALLNING_UNDER, SVARET_SPARADES_INTE } from "@/lib/paminnelser/texter";

export function PaminnelserKort({ pa: fran }: { pa: boolean }) {
  const [pa, setPa] = useState(fran);
  const [fel, setFel] = useState(false);
  const sparr = useRef(false);

  async function vaxla() {
    if (!forsokBorjaInskickning(sparr)) return;
    setPa(!pa);
    setFel(false);
    let ok = false;
    try {
      ok = (await svaraOmMejlen({ svar: pa ? "nej" : "ja", kalla: "installningar" })).ok;
    } catch {
      ok = false;
    }
    sparr.current = false;
    if (!ok) {
      setPa(pa);
      setFel(true);
    }
  }

  return (
    <div className="p-4 font-granssnitt" data-paminnelser={pa ? "pa" : "av"}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="paminnelser-titel" className="font-rubrik text-base text-text-primar">
            {INSTALLNING_TITEL}
          </h2>
          <p id="paminnelser-under" className="text-sm text-text-sekundar">
            {INSTALLNING_UNDER}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={pa}
          aria-labelledby="paminnelser-titel"
          aria-describedby="paminnelser-under"
          onClick={vaxla}
          className="-my-2 -mr-1 grid h-11 w-[58px] shrink-0 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-text-primar"
        >
          <span
            aria-hidden
            className={`flex h-[30px] w-[50px] items-center rounded-full p-[3px] transition-colors motion-reduce:transition-none ${pa ? "justify-end bg-accent" : "justify-start bg-sand-mork"}`}
          >
            <span className="h-6 w-6 rounded-full bg-yta-upphojd" />
          </span>
        </button>
      </div>
      {fel ? (
        <p role="alert" className={`mt-3 ${FALTFEL_KLASS}`}>
          {SVARET_SPARADES_INTE}
        </p>
      ) : null}
      <p className="mt-3 text-sm text-text-sekundar">{INSTALLNING_RAD}</p>
    </div>
  );
}
