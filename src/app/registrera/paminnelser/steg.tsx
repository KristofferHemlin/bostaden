"use client";

import { useActionState } from "react";
import { Fragan } from "@/components/paminnelser/fragan";
import { FALTFEL_KLASS } from "@/components/skarm";
import { VAGEN_IN_PRIMARKNAPP } from "@/components/vagen-in";
import { svaraISteg3 } from "@/app/paminnelser/actions";
import { forsokBorjaInskickning, useDubbelinskickRef } from "@/lib/dubbelinskick";
import {
  FRAGA_FINSTILT,
  FRAGA_JA,
  FRAGA_NEJ,
  FRAGA_RAD,
  FRAGA_RUBRIK,
  SVARET_SPARADES_INTE,
} from "@/lib/paminnelser/texter";
import { Forlopp, REGISTRERINGENS_STEG } from "../forlopp";

export function Paminnelsesteg() {
  const [resultat, action, pagar] = useActionState(svaraISteg3, { fel: false });
  const pagarRef = useDubbelinskickRef(pagar);

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!forsokBorjaInskickning(pagarRef)) e.preventDefault();
      }}
    >
      <div className="mb-3 flex min-h-[44px] items-center">
        <Forlopp steg={REGISTRERINGENS_STEG} av={REGISTRERINGENS_STEG} />
      </div>
      <header className="mb-5">
        <h1 className="font-rubrik text-[28px] leading-tight text-text-primar">{FRAGA_RUBRIK}</h1>
        <p className="mt-1.5 font-granssnitt text-base text-text-sekundar">{FRAGA_RAD}</p>
      </header>
      <Fragan />
      {resultat.fel ? (
        <p role="alert" className={`mt-3 ${FALTFEL_KLASS}`}>
          {SVARET_SPARADES_INTE}
        </p>
      ) : null}
      <button
        type="submit"
        name="svar"
        value="ja"
        disabled={pagar}
        className={`${VAGEN_IN_PRIMARKNAPP} mt-5`}
      >
        {FRAGA_JA}
      </button>
      <button
        type="submit"
        name="svar"
        value="nej"
        disabled={pagar}
        className="mt-1 flex min-h-[44px] w-full items-center justify-center font-granssnitt text-base text-text-primar underline underline-offset-[3px] disabled:opacity-50"
      >
        {FRAGA_NEJ}
      </button>
      <p className="mt-1 text-center font-granssnitt text-sm text-text-sekundar">{FRAGA_FINSTILT}</p>
    </form>
  );
}
