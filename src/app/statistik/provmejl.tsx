"use client";

// Skicka ett av mejlen till sig sjalv, och se om det kom fram och klickades.
// Ett tryck i taget (src/lib/dubbelinskick.ts).

import { useActionState } from "react";
import { Kort, FALTFEL_KLASS, INPUT_KLASS, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import type { Provrad } from "@/lib/paminnelser/statistik";
import { skickaProvmejl, type Provsvar } from "./actions";

const START: Provsvar = {};

export function Provmejl({ mejl, rader }: { mejl: { sort: string; namn: string }[]; rader: Provrad[] }) {
  const [svar, action, pagar] = useActionState(skickaProvmejl, START);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  return (
    <Kort className="p-5">
      <h2 className="font-rubrik text-lg text-text-primar">Provmejl till dig själv</h2>
      <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
        Mejlet går bara till din egen adress och räknas inte i statistiken.
      </p>
      <form action={action} onSubmit={hanteraSubmit} className="mt-3 flex flex-col gap-3">
        <label htmlFor="provmejl" className="font-granssnitt text-sm text-text-primar">
          Mejl
        </label>
        <select id="provmejl" name="mejl" className={INPUT_KLASS} aria-describedby={svar.fel ? "provmejl-fel" : undefined}>
          {mejl.map((m) => (
            <option key={m.sort} value={m.sort}>
              {m.namn}
            </option>
          ))}
        </select>
        {svar.fel ? (
          <p id="provmejl-fel" role="alert" className={FALTFEL_KLASS}>
            {svar.fel}
          </p>
        ) : null}
        <button type="submit" disabled={pagar} className={PRIMARKNAPP_KLASS}>
          {pagar ? "Skickar …" : "Skicka till mig"}
        </button>
      </form>
      {rader.length > 0 ? (
        <ul className="mt-4 font-granssnitt text-sm" data-provmejl="">
          {rader.map((r) => (
            <li key={r.id} className="border-b border-linje py-2 last:border-0">
              <span className="block text-text-primar">
                {r.namn}, skickat {r.skickat}
              </span>
              <span className="block text-text-sekundar">
                {r.levererat ? "Har kommit fram" : "Inget besked från Resend ännu"} · {r.klickat ? "Klickat" : "Inte klickat"}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </Kort>
  );
}
