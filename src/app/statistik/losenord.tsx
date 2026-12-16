"use client";

// Formularet for losenordet till statistiken. Ett tryck i taget
// (src/lib/dubbelinskick.ts).

import { useActionState } from "react";
import { FALTFEL_KLASS, INPUT_KLASS, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { loggaInTillStatistiken, type Losenordssvar } from "./actions";

const START: Losenordssvar = {};

export function Losenordsformular() {
  const [svar, action, pagar] = useActionState(loggaInTillStatistiken, START);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  return (
    <form action={action} onSubmit={hanteraSubmit} className="flex flex-col gap-3">
      <label htmlFor="statistik-losenord" className="font-granssnitt text-sm text-text-primar">
        Lösenord
      </label>
      <input
        id="statistik-losenord"
        name="losenord"
        type="password"
        autoComplete="current-password"
        required
        aria-invalid={svar.fel ? true : undefined}
        aria-describedby={svar.fel ? "statistik-losenord-fel" : undefined}
        className={INPUT_KLASS}
      />
      {svar.fel ? (
        <p id="statistik-losenord-fel" role="alert" className={FALTFEL_KLASS}>
          {svar.fel}
        </p>
      ) : null}
      <button type="submit" disabled={pagar} className={PRIMARKNAPP_KLASS}>
        Visa statistiken
      </button>
    </form>
  );
}
