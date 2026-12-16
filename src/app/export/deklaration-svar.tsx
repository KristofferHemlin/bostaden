"use client";

// Svaren som bara deklarationen fragar om (docs/design.md,
// "Deklarationsresan"): forsaljningsutgifterna, kopkostnaderna, om
// delforsaljningen redan ar deklarerad och om arbetet gjordes fore
// forsaljningen. Ett svar som finns ar ifyllt och gar att andra.
//
// Sedan 2026-12-16 besvaras de i en fraga i taget (src/app/export/svara),
// med `vidare`: en valfraga sparas och gar vidare av sig sjalv, en belopps-
// fraga har en primarknapp. Serveratgarderna ar desamma som forut.

import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { FORDROJNING_MS } from "@/app/projekt/nytt/flode";
import { Kortval } from "@/app/projekt/fragetradet";
import { BeloppFalt } from "@/components/belopp-falt";
import { Falt, INPUT_KLASS, PRIMARKNAPP_KLASS, SEKUNDARKNAPP_KLASS } from "@/components/skarm";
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

/** Efter ett sparat svar i en fraga i taget: "nasta" visar nasta obesvarade
 *  fraga pa samma adress, en adress leder dit. `knapp` ar beloppsfragans
 *  primarknapp ("Nästa" eller "Spara"). */
export type Vidare = { efter: "nasta" | { till: string }; knapp: string };

/** Serveratgarden som den ar, och sedan vidare om svaret sparades. */
export function useMedVidare<R extends { fel?: string }>(
  spara: (prev: R, fd: FormData) => Promise<R>,
  vidare: Vidare | undefined,
): (prev: R, fd: FormData) => Promise<R> {
  const router = useRouter();
  return async (prev, fd) => {
    const r = await spara(prev, fd);
    if (vidare && !r.fel) {
      if (vidare.efter === "nasta") router.refresh();
      else router.push(vidare.efter.till);
    }
    return r;
  };
}

/** Ett val som sparas av sig sjalv efter ett kort ogonblick, sa att
 *  markeringen hinner synas (docs/design.md, "En valfråga går vidare av sig
 *  själv"). Utan `vidare` bara ett val. */
export function useValSomSparas(vidare: Vidare | undefined, setValt: (v: string) => void) {
  const form = useRef<HTMLFormElement>(null);
  const valj = (v: string) => {
    setValt(v);
    if (vidare) setTimeout(() => form.current?.requestSubmit(), FORDROJNING_MS);
  };
  return { form, valj };
}

/** Ett belopp i oren som det skrivs i faltet: "60 000" eller "60 000,50". */
function somText(oren: number | null): string {
  if (oren === null) return "";
  const kronor = String(Math.trunc(oren / 100));
  const rest = oren % 100;
  return formateraBeloppInmatning(rest === 0 ? kronor : `${kronor},${String(rest).padStart(2, "0")}`);
}

export function UtgifterSvar({
  deklaration,
  utgifter,
  vidare,
}: {
  deklaration: string;
  utgifter: number | null;
  vidare?: Vidare;
}) {
  const [resultat, action, pagar] = useActionState(useMedVidare(sparaForsaljningsutgifter, vidare), START);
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
      <button type="submit" disabled={pagar} className={vidare ? PRIMARKNAPP_KLASS : SEKUNDARKNAPP_KLASS}>
        {pagar ? "Sparar…" : (vidare?.knapp ?? "Spara")}
      </button>
    </form>
  );
}

/** Kopkostnaderna for lasarens forvarv (CLAUDE.md, "Köpkostnaderna"). */
export function KopkostnaderSvar({
  deklaration,
  kopkostnader,
  hjalp,
  vidare,
}: {
  deklaration: string;
  kopkostnader: number | null;
  hjalp: string;
  vidare?: Vidare;
}) {
  const [resultat, action, pagar] = useActionState(useMedVidare(sparaKopkostnader, vidare), START);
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
      <button type="submit" disabled={pagar} className={vidare ? PRIMARKNAPP_KLASS : SEKUNDARKNAPP_KLASS}>
        {pagar ? "Sparar…" : (vidare?.knapp ?? "Spara")}
      </button>
    </form>
  );
}

export function RedanDeklareradSvar({
  deklaration,
  svar,
  vidare,
}: {
  deklaration: string;
  svar: boolean | null;
  vidare?: Vidare;
}) {
  const [resultat, action, pagar] = useActionState(useMedVidare(sparaRedanDeklarerad, vidare), START);
  const [valt, setValt] = useState(svar === null ? "" : svar ? "ja" : "nej");
  const { form, valj } = useValSomSparas(vidare, setValt);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  const sparat = svar === null ? "" : svar ? "ja" : "nej";
  return (
    <form ref={form} action={action} onSubmit={hanteraSubmit} className="mt-2 flex flex-col gap-2" data-svar="redan_deklarerad">
      <input type="hidden" name="deklaration" value={deklaration} />
      <input type="hidden" name="redan_deklarerad" value={valt} />
      <div role="group" aria-label="Har du redan deklarerat den försäljningen?" className="grid grid-cols-2 gap-2">
        <Kortval vald={valt === "ja"} text="Ja" onClick={() => valj("ja")} />
        <Kortval vald={valt === "nej"} text="Nej" onClick={() => valj("nej")} />
      </div>
      {resultat.fel ? (
        <p role="alert" className="font-granssnitt text-sm text-accent">
          {resultat.fel}
        </p>
      ) : null}
      {vidare ? null : (
        <button type="submit" disabled={pagar || valt === "" || valt === sparat} className={SEKUNDARKNAPP_KLASS}>
          {pagar ? "Sparar…" : "Spara"}
        </button>
      )}
    </form>
  );
}

/** Gjordes arbetet innan hon salde? (CLAUDE.md, "Försäljningsgränsen"). Ett
 *  kvitto per rad; svaret ar gemensamt for bostaden. */
export function ArbeteForeForsaljningenSvar({
  kostnadId,
  svar,
  fraga,
  vidare,
}: {
  kostnadId: string;
  svar: boolean | null;
  fraga: string;
  vidare?: Vidare;
}) {
  const [resultat, action, pagar] = useActionState(useMedVidare(sparaArbeteForeForsaljningen, vidare), START);
  const [valt, setValt] = useState(svar === null ? "" : svar ? "ja" : "nej");
  const { form, valj } = useValSomSparas(vidare, setValt);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  const sparat = svar === null ? "" : svar ? "ja" : "nej";
  return (
    <form
      ref={form}
      action={action}
      onSubmit={hanteraSubmit}
      className="mt-2 flex flex-col gap-2"
      data-svar="arbete_fore_forsaljning"
    >
      <input type="hidden" name="kostnad" value={kostnadId} />
      <input type="hidden" name="arbete_fore_forsaljning" value={valt} />
      <p className="font-granssnitt text-sm text-text-sekundar">{ARBETE_FORE_FORSALJNINGEN_HJALP}</p>
      <div role="group" aria-label={fraga} className="grid grid-cols-2 gap-2">
        <Kortval vald={valt === "ja"} text="Ja" onClick={() => valj("ja")} />
        <Kortval vald={valt === "nej"} text="Nej" onClick={() => valj("nej")} />
      </div>
      {resultat.fel ? (
        <p role="alert" className="font-granssnitt text-sm text-accent">
          {resultat.fel}
        </p>
      ) : null}
      {vidare ? null : (
        <button type="submit" disabled={pagar || valt === "" || valt === sparat} className={SEKUNDARKNAPP_KLASS}>
          {pagar ? "Sparar…" : "Spara"}
        </button>
      )}
    </form>
  );
}
