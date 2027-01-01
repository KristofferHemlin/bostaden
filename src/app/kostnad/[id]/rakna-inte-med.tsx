"use client";

// "Räkna inte med det" och vagen tillbaka, "Räkna med det igen" – en rad i
// kvittots atgardskort, for varje kvitto (docs/design.md, "Räkna inte med det
// finns för alla kvitton"). Privatfaltet delar ett kvitto; den har galler hela.
//
// En knapp, inte ett eget formular. Sparandet sker direkt, och sparren mot
// dubbel inskickning ar den delade (src/lib/dubbelinskick.ts). Appens neutrala
// stil: kontrollen raderar inget kvitto, sa den varnar inte med en farg.

import { useRef, useState, useTransition } from "react";
import { sattRaknasInteMed } from "./actions";
import { FALTFEL_KLASS } from "@/components/skarm";
import { RAKNA_INTE_MED, RAKNA_INTE_MED_HJALP, RAKNA_MED_DET_IGEN } from "@/lib/deklaration-text";
import { forsokBorjaInskickning } from "@/lib/dubbelinskick";

export function RaknaInteMed({
  kostnadId,
  raknasInte,
  knappKlass,
}: {
  kostnadId: string;
  raknasInte: boolean;
  /** Klassen for raderna i kvittots atgardskort. */
  knappKlass: string;
}) {
  const [pagar, starta] = useTransition();
  const sparr = useRef(false);
  const [fel, setFel] = useState<string | null>(null);

  function vaxla() {
    if (!forsokBorjaInskickning(sparr)) return;
    setFel(null);
    starta(async () => {
      try {
        const svar = await sattRaknasInteMed(kostnadId, !raknasInte);
        if (svar.fel) setFel(svar.fel);
      } finally {
        sparr.current = false;
      }
    });
  }

  return (
    <div data-rakna-inte-med="">
      <button
        type="button"
        onClick={vaxla}
        disabled={pagar}
        aria-describedby={raknasInte ? undefined : "rakna-inte-med-hjalp"}
        className={`${knappKlass} disabled:opacity-60`}
      >
        {/* Forklaringen star i knappens yta, sa att hela raden gar att trycka
            pa, men ar inte en del av dess namn. */}
        <span>
          {pagar ? "Sparar…" : raknasInte ? RAKNA_MED_DET_IGEN : RAKNA_INTE_MED}
          {raknasInte ? null : (
            <span id="rakna-inte-med-hjalp" aria-hidden className="mt-0.5 block text-sm text-text-sekundar">
              {RAKNA_INTE_MED_HJALP}
            </span>
          )}
        </span>
      </button>
      {fel ? (
        <p role="alert" className={`px-4 pb-3 ${FALTFEL_KLASS}`}>
          {fel}
        </p>
      ) : null}
    </div>
  );
}
