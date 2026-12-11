"use client";

// Fragan om den inre reparationsfonden (docs/design.md, "Föreningens tal"):
// kortval utan forval, och beloppsfaltet forst nar Ja ar valt. Valjer hon Nej
// efter Ja forsvinner faltet, och det hon skrev sparas inte – servern sparar
// 0 for Nej oavsett vad som skickas. "Jag vet inte än" finns i flodet, dar
// det leder vidare; pa checklistans rad finns ingenting att ga vidare till.

import { useActionState, useState } from "react";
import { Fraga, Kortval } from "@/app/projekt/fragetradet";
import { BeloppFalt } from "@/components/belopp-falt";
import { Falt, INPUT_KLASS, PRIMARKNAPP_KLASS, SEKUNDARKNAPP_KLASS } from "@/components/skarm";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { formateraBeloppInmatning } from "@/lib/format";
import {
  FALTET,
  FRAGA_FOND_FORSALJNING,
  FRAGA_FOND_KOP,
  HJALP_FOND_FORSALJNING,
  HJALP_FOND_KOP,
  HJALP_FOND_KOP_KOPTE_IN,
  KORTVAL_JA,
  KORTVAL_NEJ_FOND,
  KORTVAL_VET_INTE,
  UNDER_VET_INTE,
} from "@/lib/foreningstal-text";
import { sparaFond, type ForeningssvarResultat } from "./actions";

const START: ForeningssvarResultat = {};

/** Ett belopp i oren som det skrivs i faltet: "30 000" eller "30 000,50". */
export function somText(oren: number | null): string {
  if (oren === null || oren === 0) return "";
  const kronor = String(Math.trunc(oren / 100));
  const rest = oren % 100;
  return formateraBeloppInmatning(rest === 0 ? kronor : `${kronor},${String(rest).padStart(2, "0")}`);
}

type Val = "" | "ja" | "nej" | "vet_inte";

export function FondSvar({
  vilken,
  varde,
  kopteIn,
  paRaden = false,
  hoppade = "",
  tillbaka = null,
  fran = null,
}: {
  vilken: "kop" | "forsaljning";
  /** Sparat svar i oren: null obesvarat, 0 ingen fond. */
  varde: number | null;
  /** Hon kopte in sig: fonden ar den som horde till hennes andel. */
  kopteIn: boolean;
  /** Pa checklistans rad: sparandet stannar kvar. */
  paRaden?: boolean;
  hoppade?: string;
  tillbaka?: string | null;
  fran?: "installningar" | null;
}) {
  const [resultat, action, pagar] = useActionState(sparaFond, START);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  const [val, setVal] = useState<Val>(varde === null ? "" : varde === 0 ? "nej" : "ja");
  // Kontrollerat: React nollstaller okontrollerade falt nar actionen ar klar,
  // och ett avvisat belopp ska sta kvar.
  const [belopp, setBelopp] = useState(somText(varde));
  const fraga = vilken === "kop" ? FRAGA_FOND_KOP : FRAGA_FOND_FORSALJNING;
  const hjalp =
    vilken === "kop" ? (kopteIn ? `${HJALP_FOND_KOP} ${HJALP_FOND_KOP_KOPTE_IN}` : HJALP_FOND_KOP) : HJALP_FOND_FORSALJNING;
  return (
    <form
      action={action}
      onSubmit={hanteraSubmit}
      className={paRaden ? "mt-2 flex flex-col gap-3" : "flex flex-col gap-6 p-5"}
      data-svar={`fond_${vilken}`}
    >
      <input type="hidden" name="vilken" value={vilken} />
      <input type="hidden" name="val" value={val} />
      {paRaden ? <input type="hidden" name="pa_raden" value="1" /> : null}
      {hoppade ? <input type="hidden" name="hoppade" value={hoppade} /> : null}
      {tillbaka ? <input type="hidden" name="tillbaka" value={tillbaka} /> : null}
      {fran ? <input type="hidden" name="fran" value={fran} /> : null}
      <Fraga rubrik={fraga} hjalp={hjalp}>
        <div className="flex flex-col gap-2">
          <Kortval vald={val === "ja"} text={KORTVAL_JA} onClick={() => setVal("ja")} />
          <Kortval vald={val === "nej"} text={KORTVAL_NEJ_FOND} onClick={() => setVal("nej")} />
          {paRaden ? null : (
            <Kortval vald={val === "vet_inte"} text={KORTVAL_VET_INTE} onClick={() => setVal("vet_inte")} />
          )}
        </div>
      </Fraga>
      {val === "ja" ? (
        <Falt etikett={FALTET} fel={resultat.fel}>
          <BeloppFalt
            name="belopp"
            autoComplete="off"
            value={belopp}
            onValueChange={setBelopp}
            className={INPUT_KLASS}
          />
        </Falt>
      ) : resultat.fel ? (
        <p role="alert" className="font-granssnitt text-sm text-accent">
          {resultat.fel}
        </p>
      ) : null}
      {val === "vet_inte" ? <p className="font-granssnitt text-sm text-text-sekundar">{UNDER_VET_INTE}</p> : null}
      <button
        type="submit"
        disabled={pagar || val === ""}
        className={paRaden ? SEKUNDARKNAPP_KLASS : PRIMARKNAPP_KLASS}
      >
        {pagar ? "Sparar…" : paRaden ? "Spara" : "Nästa"}
      </button>
    </form>
  );
}
