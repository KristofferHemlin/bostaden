"use client";

// Kortet Påminnelser, råd och nyheter (beslutat av Kristoffer 2026-12-27): ett
// reglage for allt och samma fyra arstider som i fragan. Varje tryck sparas
// direkt. Att ta bort den sista arstiden stanger av, och att sla pa valjer
// alla fyra.
//
// Trycken far komma tatt: varje sparning bar hela laget, de gar en i taget, och
// medan en pagar vantar bara det senaste. Gar en sparning fel visas det som
// senast sparades.

import { useRef, useState } from "react";
import { svaraOmPaminnelser } from "@/app/paminnelser/actions";
import { Arstidsval, vaxla } from "@/components/paminnelser/arstidsval";
import { FALTFEL_KLASS } from "@/components/skarm";
import { ALLA_ARSTIDER, type Arstid } from "@/lib/paminnelser/regler";
import {
  INSTALLNING_AV,
  INSTALLNING_PA,
  INSTALLNING_TITEL,
  INSTALLNING_UNDER,
  SVARET_SPARADES_INTE,
} from "@/lib/paminnelser/texter";

export function PaminnelserKort({ arstider }: { arstider: Arstid[] }) {
  const [valda, setValda] = useState(arstider);
  const [fel, setFel] = useState(false);
  const sparat = useRef(arstider);
  const vantar = useRef<Arstid[] | null>(null);
  const pagar = useRef(false);

  async function spara(nya: Arstid[]) {
    setValda(nya);
    setFel(false);
    vantar.current = nya;
    if (pagar.current) return;
    pagar.current = true;
    while (vantar.current) {
      const nu: Arstid[] = vantar.current;
      vantar.current = null;
      let ok = false;
      try {
        ok = (await svaraOmPaminnelser({ svar: nu.length > 0 ? "ja" : "nej", arstider: nu, kalla: "installningar" })).ok;
      } catch {
        ok = false;
      }
      if (ok) sparat.current = nu;
      else if (!vantar.current) {
        setValda(sparat.current);
        setFel(true);
      }
    }
    pagar.current = false;
  }

  const pa = valda.length > 0;
  return (
    <div className="flex flex-col gap-4 p-4 font-granssnitt" data-paminnelser={pa ? "pa" : "av"}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="paminnelser-titel" className="font-rubrik text-base text-text-primar">
            {INSTALLNING_TITEL}
          </h2>
          <p className="text-sm text-text-sekundar">{INSTALLNING_UNDER}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={pa}
          aria-labelledby="paminnelser-titel"
          onClick={() => spara(pa ? [] : [...ALLA_ARSTIDER])}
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
      <Arstidsval valda={valda} onVaxla={(a) => spara(vaxla(valda, a))} />
      {fel ? (
        <p role="alert" className={FALTFEL_KLASS}>
          {SVARET_SPARADES_INTE}
        </p>
      ) : null}
      <p className="text-sm text-text-sekundar">{pa ? INSTALLNING_PA : INSTALLNING_AV}</p>
    </div>
  );
}
