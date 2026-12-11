"use client";

// Svaren som besvaras pa checklistans rad (docs/design.md,
// "Deklarationsresan"): forsaljningsutgifterna, kopkostnaderna och om
// delforsaljningen redan ar deklarerad. Ett svar som finns ar ifyllt och gar att andra.

import { useActionState, useState } from "react";
import { Kortval } from "@/app/projekt/fragetradet";
import { BeloppFalt } from "@/components/belopp-falt";
import { Falt, INPUT_KLASS, SEKUNDARKNAPP_KLASS } from "@/components/skarm";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { formateraBeloppInmatning } from "@/lib/format";
import { ARBETE_FORE_FORSALJNINGEN_HJALP, UTGIFTER_FALT, UTGIFTER_HJALP } from "@/lib/deklaration-text";
import {
  sparaKopkostnader,
  sparaForsaljningsutgifter,
  sparaArbeteForeForsaljningen,
  sparaRedanDeklarerad,
  type DeklarationssvarResultat,
} from "./deklaration-actions";

const START: DeklarationssvarResultat = {};

/** Ett belopp i oren som det skrivs i faltet: "60 000" eller "60 000,50". */
function somText(oren: number | null): string {
  if (oren === null) return "";
  const kronor = String(Math.trunc(oren / 100));
  const rest = oren % 100;
  return formateraBeloppInmatning(rest === 0 ? kronor : `${kronor},${String(rest).padStart(2, "0")}`);
}

export function UtgifterSvar({ deklaration, utgifter }: { deklaration: string; utgifter: number | null }) {
  const [resultat, action, pagar] = useActionState(sparaForsaljningsutgifter, START);
  // Kontrollerat, sa att ett avvisat belopp star kvar (se KopkostnaderSvar).
  const [belopp, setBelopp] = useState(somText(utgifter));
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  return (
    <form action={action} onSubmit={hanteraSubmit} className="mt-2 flex flex-col gap-2" data-svar="utgifter">
      <input type="hidden" name="deklaration" value={deklaration} />
      <Falt
        etikett={UTGIFTER_FALT}
        hjalp={UTGIFTER_HJALP}
        fel={resultat.fel}
      >
        <BeloppFalt
          name="forsaljningsutgifter"
          autoComplete="off"
          value={belopp}
          onValueChange={setBelopp}
          className={INPUT_KLASS}
        />
      </Falt>
      <button type="submit" disabled={pagar} className={SEKUNDARKNAPP_KLASS}>
        {pagar ? "Sparar…" : "Spara"}
      </button>
    </form>
  );
}

/** Kopkostnaderna for lasarens forvarv (CLAUDE.md, "Köpkostnaderna"). */
export function KopkostnaderSvar({
  deklaration,
  kopkostnader,
  hjalp,
}: {
  deklaration: string;
  kopkostnader: number | null;
  hjalp: string;
}) {
  const [resultat, action, pagar] = useActionState(sparaKopkostnader, START);
  // Kontrollerat: React nollstaller okontrollerade falt nar actionen ar klar,
  // och ett avvisat belopp ska sta kvar.
  const [belopp, setBelopp] = useState(somText(kopkostnader));
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  return (
    <form action={action} onSubmit={hanteraSubmit} className="mt-2 flex flex-col gap-2" data-svar="kopkostnader">
      <input type="hidden" name="deklaration" value={deklaration} />
      <Falt etikett={UTGIFTER_FALT} hjalp={hjalp} fel={resultat.fel}>
        <BeloppFalt
          name="kopkostnader"
          autoComplete="off"
          value={belopp}
          onValueChange={setBelopp}
          className={INPUT_KLASS}
        />
      </Falt>
      <button type="submit" disabled={pagar} className={SEKUNDARKNAPP_KLASS}>
        {pagar ? "Sparar…" : "Spara"}
      </button>
    </form>
  );
}

export function RedanDeklareradSvar({ deklaration, svar }: { deklaration: string; svar: boolean | null }) {
  const [resultat, action, pagar] = useActionState(sparaRedanDeklarerad, START);
  const [valt, setValt] = useState(svar === null ? "" : svar ? "ja" : "nej");
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  const sparat = svar === null ? "" : svar ? "ja" : "nej";
  return (
    <form action={action} onSubmit={hanteraSubmit} className="mt-2 flex flex-col gap-2" data-svar="redan_deklarerad">
      <input type="hidden" name="deklaration" value={deklaration} />
      <input type="hidden" name="redan_deklarerad" value={valt} />
      <div role="group" aria-label="Har du redan deklarerat den försäljningen?" className="grid grid-cols-2 gap-2">
        <Kortval vald={valt === "ja"} text="Ja" onClick={() => setValt("ja")} />
        <Kortval vald={valt === "nej"} text="Nej" onClick={() => setValt("nej")} />
      </div>
      {resultat.fel ? (
        <p role="alert" className="font-granssnitt text-sm text-accent">
          {resultat.fel}
        </p>
      ) : null}
      <button type="submit" disabled={pagar || valt === "" || valt === sparat} className={SEKUNDARKNAPP_KLASS}>
        {pagar ? "Sparar…" : "Spara"}
      </button>
    </form>
  );
}

/** Gjordes arbetet innan hon salde? (CLAUDE.md, "Försäljningsgränsen"). Ett
 *  kvitto per rad; svaret ar gemensamt for bostaden. */
export function ArbeteForeForsaljningenSvar({
  kostnadId,
  svar,
  fraga,
}: {
  kostnadId: string;
  svar: boolean | null;
  fraga: string;
}) {
  const [resultat, action, pagar] = useActionState(sparaArbeteForeForsaljningen, START);
  const [valt, setValt] = useState(svar === null ? "" : svar ? "ja" : "nej");
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  const sparat = svar === null ? "" : svar ? "ja" : "nej";
  return (
    <form
      action={action}
      onSubmit={hanteraSubmit}
      className="mt-2 flex flex-col gap-2"
      data-svar="arbete_fore_forsaljning"
    >
      <input type="hidden" name="kostnad" value={kostnadId} />
      <input type="hidden" name="arbete_fore_forsaljning" value={valt} />
      <p className="font-granssnitt text-sm text-text-sekundar">{ARBETE_FORE_FORSALJNINGEN_HJALP}</p>
      <div role="group" aria-label={fraga} className="grid grid-cols-2 gap-2">
        <Kortval vald={valt === "ja"} text="Ja" onClick={() => setValt("ja")} />
        <Kortval vald={valt === "nej"} text="Nej" onClick={() => setValt("nej")} />
      </div>
      {resultat.fel ? (
        <p role="alert" className="font-granssnitt text-sm text-accent">
          {resultat.fel}
        </p>
      ) : null}
      <button type="submit" disabled={pagar || valt === "" || valt === sparat} className={SEKUNDARKNAPP_KLASS}>
        {pagar ? "Sparar…" : "Spara"}
      </button>
    </form>
  );
}
