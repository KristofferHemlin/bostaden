"use client";

// "Jag deklarerar på annat sätt" (docs/design.md, "Deklarationsförslaget"):
// avslutar forslaget och leder till underlaget. Svaren finns kvar, och Kom
// igång tar vid dar hon var – darfor ingen bekraftelsefraga.

import { SidansBostad } from "@/components/sidans-bostad";
import { useActionState } from "react";
import { FALTFEL_KLASS } from "@/components/skarm";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { PA_ANNAT_SATT } from "@/lib/underlag-text";
import { avslutaForslaget, type ForslagResultat } from "./actions";

const START: ForslagResultat = {};

export function AvslutaForslaget({ forsaljning }: { forsaljning: string }) {
  const [resultat, action, pagar] = useActionState(avslutaForslaget, START);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  return (
    <form action={action} onSubmit={hanteraSubmit} className="mt-2" data-avsluta-forslaget="">
      <input type="hidden" name="forsaljning" value={forsaljning} />
      <button
        type="submit"
        disabled={pagar}
        className="flex min-h-[44px] w-full items-center justify-center font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar disabled:opacity-60"
      >
        {PA_ANNAT_SATT}
      </button>
      {resultat.fel ? (
        <p role="alert" className={FALTFEL_KLASS}>
          {resultat.fel}
        </p>
      ) : null}
      <SidansBostad />
    </form>
  );
}
