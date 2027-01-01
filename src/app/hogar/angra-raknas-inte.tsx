"use client";

// Angrar "Räknas inte" for ett kvitto: det blir osorterat igen. Samma action
// som deklarationens kvittofraga (src/app/export/deklaration-actions.ts).

import { SidansBostad } from "@/components/sidans-bostad";
import { useActionState } from "react";
import { sparaRaknasInteMed, type DeklarationssvarResultat } from "@/app/export/deklaration-actions";

const START: DeklarationssvarResultat = {};

export function AngraRaknasInte({ kostnadId, namn }: { kostnadId: string; namn: string }) {
  const [resultat, action, pagar] = useActionState(sparaRaknasInteMed, START);
  return (
    <form action={action} className="shrink-0">
      <input type="hidden" name="kostnad" value={kostnadId} />
      <input type="hidden" name="raknas_inte_med" value="angra" />
      <button
        type="submit"
        disabled={pagar}
        className="min-h-[44px] font-granssnitt text-text-primar underline underline-offset-2"
      >
        Ändra<span className="sr-only"> {namn}</span>
      </button>
      {resultat.fel ? (
        <p role="alert" className="font-granssnitt text-sm text-accent">
          {resultat.fel}
        </p>
      ) : null}
      <SidansBostad />
    </form>
  );
}
