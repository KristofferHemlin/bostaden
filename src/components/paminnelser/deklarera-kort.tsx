"use client";

// Kortet om deklarationen: for den som salt en bostad och inte har valt hur
// hon deklarerar (beslutat av Kristoffer 2026-12-27, utan datum 2027-01-01). Knappen ar sekundar: skarmens orange
// element ar Lägg till kvitto (docs/design.md,
// "Översikten, ny form"). En vanlig lank, inte Link: vagen byter aktiv bostad
// (src/app/deklarera/route.ts) och ska inte hamtas i forvag.

import { useRef, useState } from "react";
import { deklarationenArGjord } from "@/app/paminnelser/actions";
import { ARK_TEXTKNAPP_KLASS } from "@/components/ark";
import { FALTFEL_KLASS, Kort, SEKUNDARKNAPP_KLASS } from "@/components/skarm";
import { forsokBorjaInskickning } from "@/lib/dubbelinskick";
import {
  DEKLARERA_OPPNA,
  DEKLARERAKORT_RUBRIK,
  DEKLARERA_TVA_VAGAR,
  deklarerakortetsRad,
  SVARET_SPARADES_INTE,
} from "@/lib/paminnelser/texter";
import { PA_ANNAT_SATT } from "@/lib/underlag-text";

export function DeklareraKort({ bostadId, saldAr, adress }: { bostadId: string; saldAr: number; adress: string | null }) {
  const [lage, setLage] = useState<"visas" | "sparar" | "fel" | "borta">("visas");
  const sparr = useRef(false);
  if (lage === "borta") return null;

  async function gjord() {
    if (!forsokBorjaInskickning(sparr)) return;
    setLage("sparar");
    let ok = false;
    try {
      ok = (await deklarationenArGjord([bostadId])).ok;
    } catch {
      ok = false;
    }
    sparr.current = false;
    setLage(ok ? "borta" : "fel");
  }

  return (
    <Kort className="p-5">
      <section data-dags-att-deklarera="">
        <h2 className="font-rubrik text-lg text-text-primar">{DEKLARERAKORT_RUBRIK}</h2>
        <p className="mt-1.5 font-granssnitt text-sm text-text-sekundar">{deklarerakortetsRad(adress, saldAr)}</p>
        <p className="mt-1.5 font-granssnitt text-sm text-text-sekundar">{DEKLARERA_TVA_VAGAR}</p>
        <a href={`/deklarera?bostad=${bostadId}`} className={`${SEKUNDARKNAPP_KLASS} mt-4`}>
          {DEKLARERA_OPPNA}
        </a>
        <button type="button" disabled={lage === "sparar"} onClick={gjord} className={ARK_TEXTKNAPP_KLASS}>
          {PA_ANNAT_SATT}
        </button>
        {lage === "fel" ? (
          <p role="alert" className={FALTFEL_KLASS}>
            {SVARET_SPARADES_INTE}
          </p>
        ) : null}
      </section>
    </Kort>
  );
}
