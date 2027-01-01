"use client";

// "Börja" pa sidan fore deklarationsforslaget (./[forsaljning]/page.tsx), och
// "Fortsätt" pa ett avslutat forslag i underlaget: det startar igen dar hon var.

import { SidansBostad } from "@/components/sidans-bostad";
import { useActionState } from "react";
import { FALTFEL_KLASS, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { BORJA } from "@/lib/underlag-text";
import { startaForslaget, type ForslagResultat } from "./actions";

const START: ForslagResultat = {};

export function BorjaForslaget({
  forsaljning,
  text = BORJA,
  knappKlass = PRIMARKNAPP_KLASS,
}: {
  forsaljning: string;
  text?: string;
  knappKlass?: string;
}) {
  const [resultat, action, pagar] = useActionState(startaForslaget, START);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  return (
    <form action={action} onSubmit={hanteraSubmit}>
      <input type="hidden" name="forsaljning" value={forsaljning} />
      <button type="submit" disabled={pagar} className={knappKlass}>
        {text}
      </button>
      {resultat.fel ? (
        <p role="alert" className={`mt-2 ${FALTFEL_KLASS}`}>
          {resultat.fel}
        </p>
      ) : null}
      <SidansBostad />
    </form>
  );
}
