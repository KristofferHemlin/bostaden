"use client";

import { useActionState, useState } from "react";
import {
  SammaDelDoldaFalt,
  SammaDelISorteringen,
  type SammaDelSvarUI,
  type SorteringensKandidatVy,
} from "@/app/hogar/svara/samma-del-i-sorteringen";
import { FALTFEL_KLASS, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { andraSammaDel, type AndraSammaDelResultat } from "./actions";

const START: AndraSammaDelResultat = {};

export function SammaDelAndraForm({
  projektId,
  kandidater,
  nyttSenast,
  initial,
}: {
  projektId: string;
  kandidater: SorteringensKandidatVy[];
  nyttSenast: string | null;
  initial: SammaDelSvarUI;
}) {
  const [resultat, action, pagar] = useActionState(andraSammaDel, START);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  const [varde, setVarde] = useState<SammaDelSvarUI>(initial);
  return (
    <form action={action} onSubmit={hanteraSubmit} className="flex flex-col gap-6 p-5">
      <input type="hidden" name="projekt_id" value={projektId} />
      <SammaDelISorteringen kandidater={kandidater} nyttSenast={nyttSenast} delar={[]} varde={varde} onAndring={setVarde} />
      <SammaDelDoldaFalt varde={varde} />
      {resultat.fel ? (
        <p role="alert" className={FALTFEL_KLASS}>
          {resultat.fel}
        </p>
      ) : null}
      <button type="submit" disabled={pagar || varde.svar === ""} className={PRIMARKNAPP_KLASS}>
        {pagar ? "Sparar…" : "Spara"}
      </button>
    </form>
  );
}
