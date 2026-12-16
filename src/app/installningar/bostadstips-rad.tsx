"use client";

// Raden i Ditt konto som raderar bostadstipsen (docs/design.md, "Bostadstips
// efter försäljningen", beslutat 2026-12-16): hennes sparade svar och klick,
// i alla bostader. Visas bara nar hon har nagot sparat. Ett tryck fragar
// forst, i raden, och "Radera" tar bort allt. Darefter star beskedet kvar
// tills sidan lamnas, fast servern inte langre har nagot att visa raden for.

import { useRef, useState } from "react";
import { FALTFEL_KLASS, SEKUNDARKNAPP_KLASS } from "@/components/skarm";
import { KONTORAD_KLASS, KontoradInnehall } from "@/components/kontorad";
import { raderaMinaBostadstips } from "@/app/bostadstips/actions";
import { forsokBorjaInskickning } from "@/lib/dubbelinskick";
import {
  RADERA_AVBRYT,
  RADERA_FRAGA,
  RADERA_JA,
  RADERA_TITEL,
  RADERA_UNDERRAD,
  RADERAFEL,
  RADERAT,
} from "@/lib/bostadstips/sokning";

function SoptunnaIkon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="h-5 w-5">
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6" />
    </svg>
  );
}

type Lage = "vilar" | "fragar" | "raderar" | "raderat" | "fel";

export function BostadstipsRad({ harData }: { harData: boolean }) {
  const [lage, setLage] = useState<Lage>("vilar");
  const sparr = useRef(false);

  if (lage === "raderat") {
    return (
      <p role="status" data-bostadstips-raderade="" className="py-3 font-granssnitt text-sm text-text-sekundar">
        {RADERAT}
      </p>
    );
  }
  if (!harData) return null;

  async function radera() {
    if (!forsokBorjaInskickning(sparr)) return;
    setLage("raderar");
    let ok = false;
    try {
      ok = (await raderaMinaBostadstips()).ok;
    } catch {
      ok = false;
    }
    sparr.current = false;
    setLage(ok ? "raderat" : "fel");
  }

  if (lage === "vilar") {
    return (
      <button type="button" data-bostadstips-rad="" className={KONTORAD_KLASS} onClick={() => setLage("fragar")}>
        <KontoradInnehall ikon={<SoptunnaIkon />} titel={RADERA_TITEL} under={RADERA_UNDERRAD} />
      </button>
    );
  }

  return (
    <div data-bostadstips-rad="" className="flex flex-col gap-3 py-3 font-granssnitt">
      <p className="text-sm text-text-primar">{RADERA_FRAGA}</p>
      <div className="flex gap-2">
        <button type="button" disabled={lage === "raderar"} onClick={radera} className={SEKUNDARKNAPP_KLASS}>
          {RADERA_JA}
        </button>
        <button type="button" disabled={lage === "raderar"} onClick={() => setLage("vilar")} className={SEKUNDARKNAPP_KLASS}>
          {RADERA_AVBRYT}
        </button>
      </div>
      {lage === "fel" ? (
        <p role="alert" className={FALTFEL_KLASS}>
          {RADERAFEL}
        </p>
      ) : null}
    </div>
  );
}
