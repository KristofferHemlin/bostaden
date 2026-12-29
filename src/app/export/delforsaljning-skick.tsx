"use client";

// Fragan om skicket den dag hon salde andelen, en per forbattrande reparation
// i delforsaljningens checklista (src/app/export/checklista.tsx). Samma sex
// kortval som skickflodet vid forsaljningen. Ett svar som redan finns ar
// forvalt och gar att andra – varje svar ska ha en vag tillbaka.

import { useActionState, useState } from "react";
import { useMedVidare, useValSomSparas, type Vidare } from "./deklaration-svar";
import { Fraga, Kortval } from "@/app/projekt/fragetradet";
import { SEKUNDARKNAPP_KLASS } from "@/components/skarm";
import { SKICK_ORD } from "@/doman/fragetradet";
import { DELFORS_SKICK_FRAGA, delforsSkickHjalp } from "@/lib/agarperioder-text";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { sparaSkickVidDelforsaljning, type SkickVidDelforsaljningResultat } from "./delforsaljning-actions";

const START: SkickVidDelforsaljningResultat = {};

export function SkickVidDelforsaljning({
  projektId,
  atgard,
  datum,
  ar,
  skick,
  kopteInSig = false,
  vidare,
}: {
  /** Saljaren kopte sjalv in sig: hjalpen jamfor med hennes andel. */
  kopteInSig?: boolean;
  projektId: string;
  atgard: string;
  /** Delforsaljningens datum, "YYYY-MM-DD". */
  datum: string;
  ar: number;
  skick: number | null;
  /** En fraga i taget: valet sparas och gar vidare av sig sjalv. */
  vidare?: Vidare;
}) {
  const [resultat, action, pagar] = useActionState(useMedVidare(sparaSkickVidDelforsaljning, vidare), START);
  const [valt, setValt] = useState(skick === null ? "" : String(skick));
  const { form, valj } = useValSomSparas(vidare, setValt);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  return (
    <form ref={form} action={action} onSubmit={hanteraSubmit} className="mt-3 flex flex-col gap-3">
      <input type="hidden" name="projekt_id" value={projektId} />
      <input type="hidden" name="datum" value={datum} />
      <input type="hidden" name="skick" value={valt} />
      {atgard ? <p className="font-rubrik text-base text-text-primar">{atgard}</p> : null}
      <Fraga rubrik={DELFORS_SKICK_FRAGA} hjalp={delforsSkickHjalp(ar, kopteInSig)} fel={resultat.fel}>
        {SKICK_ORD.map((ord, siffra) => (
          <Kortval
            key={siffra}
            vald={valt === String(siffra)}
            text={`${siffra} – ${ord}`}
            onClick={() => valj(String(siffra))}
          />
        ))}
      </Fraga>
      {vidare ? null : (
        <button
          type="submit"
          disabled={pagar || valt === "" || valt === String(skick)}
          className={SEKUNDARKNAPP_KLASS}
        >
          {pagar ? "Sparar…" : "Spara skicket"}
        </button>
      )}
    </form>
  );
}
