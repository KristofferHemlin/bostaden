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
import { delforsSkickFraga, delforsSkickHjalp, NAR_DU_KOPTE } from "@/lib/agarperioder-text";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { sparaSkickVidDelforsaljning, type SkickVidDelforsaljningResultat } from "./delforsaljning-actions";

const START: SkickVidDelforsaljningResultat = {};

export function SkickVidDelforsaljning({
  projektId,
  atgard,
  datum,
  ar,
  skick,
  skickVidKop,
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
  /** Hennes svar om skicket nar hon kopte, eller null nar det saknas. */
  skickVidKop: number | null;
  /** En fraga i taget: valet sparas och gar vidare av sig sjalv. */
  vidare?: Vidare;
}) {
  const [resultat, action, pagar] = useActionState(useMedVidare(sparaSkickVidDelforsaljning, vidare), START);
  const [valt, setValt] = useState(skick === null ? "" : String(skick));
  const { form, valj } = useValSomSparas(vidare, setValt);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  return (
    <form ref={form} action={action} onSubmit={hanteraSubmit} className="flex flex-col gap-3">
      <input type="hidden" name="projekt_id" value={projektId} />
      <input type="hidden" name="datum" value={datum} />
      <input type="hidden" name="skick" value={valt} />
      <Fraga
        over={atgard}
        rubrik={delforsSkickFraga(ar)}
        stor
        sidrubrik
        under={
          skickVidKop === null ? undefined : (
            <p className="mb-3 font-granssnitt text-sm text-text-sekundar" data-skick-vid-kop="">
              {NAR_DU_KOPTE}{" "}
              <strong className="font-semibold text-text-primar">
                {skickVidKop} – {SKICK_ORD[skickVidKop]}
              </strong>
            </p>
          )
        }
        hjalp={delforsSkickHjalp(ar, kopteInSig)}
        fel={resultat.fel}
      >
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
