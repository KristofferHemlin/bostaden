"use client";

// Kapitaltillskotten som en lista (docs/design.md, "Föreningens tal"): betaldag
// och belopp per post, skalet under betaldagen nar posten inte raknas, och
// "Ta bort" pa varje. Under listan "Lägg till ett tillskott". Svaret ar
// separat: utan poster Ja, Nej och Jag vet inte än – Ja visar formularet –
// och med poster Det är alla och Jag vet inte än.

import { useActionState, useState } from "react";
import { Fraga, Kortval } from "@/app/projekt/fragetradet";
import { BeloppFalt } from "@/components/belopp-falt";
import { DatumFalt } from "@/components/datum-falt";
import { Falt, INPUT_KLASS, PRIMARKNAPP_KLASS, SEKUNDARKNAPP_KLASS } from "@/components/skarm";
import { tillskottetsSkal, type Kapitaltillskott } from "@/doman/foreningstal";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { formateraKronor } from "@/lib/format";
import {
  FALTET,
  FALTET_BETALDAG,
  FRAGA_TILLSKOTT,
  HJALP_TILLSKOTT,
  KORTVAL_DET_AR_ALLA,
  KORTVAL_JA,
  KORTVAL_NEJ,
  KORTVAL_VET_INTE,
  LAGG_TILL,
  SKALEN,
  TA_BORT,
  UNDER_LISTAN,
  UNDER_VET_INTE,
} from "@/lib/foreningstal-text";
import {
  laggTillTillskott,
  sparaTillskottSvar,
  taBortTillskott,
  type ForeningssvarResultat,
} from "./actions";

const START: ForeningssvarResultat = {};

type Val = "" | "ja" | "nej" | "alla" | "vet_inte";

export function TillskottLista({
  tillskott,
  tilltradesdatum,
  forsaljningsdatum,
  besvarad,
  iFlodet,
  hoppade = "",
  tillbaka = null,
  fran = null,
}: {
  tillskott: (Kapitaltillskott & { id: string })[];
  tilltradesdatum: string;
  forsaljningsdatum: string | null;
  /** Listan ar redan sagd att vara komplett. */
  besvarad: boolean;
  /** I forsaljningsflodet: knappen heter Nästa och "Jag vet inte än" finns. */
  iFlodet: boolean;
  hoppade?: string;
  tillbaka?: string | null;
  fran?: "installningar" | null;
}) {
  const antal = tillskott.length;
  const [val, setVal] = useState<Val>(besvarad ? (antal === 0 ? "nej" : "alla") : "");
  const [oppen, setOppen] = useState(false);
  const [svar, svarAction, svarPagar] = useActionState(sparaTillskottSvar, START);
  const hanteraSvar = useForhindraDubbelinskick(svarPagar);
  const visaFormular = antal === 0 ? val === "ja" : oppen;

  return (
    <div className="flex flex-col gap-6 p-5" data-tillskottslista="">
      <Fraga rubrik={FRAGA_TILLSKOTT} hjalp={HJALP_TILLSKOTT}>
        {antal > 0 ? (
          <ul className="divide-y divide-linje border-y border-linje">
            {tillskott.map((t) => {
              const skal = tillskottetsSkal(t, { tilltradesdatum, forsaljningsdatum });
              return (
                <li key={t.id} className="flex items-start gap-3 py-3" data-tillskott={t.id}>
                  <div className="flex-1">
                    <p className="font-granssnitt text-base tabular-nums text-text-primar">{t.betaldag}</p>
                    {skal ? <p className="font-granssnitt text-sm text-text-sekundar">{SKALEN[skal]}</p> : null}
                  </div>
                  <span className="whitespace-nowrap font-granssnitt text-base tabular-nums text-text-primar">
                    {formateraKronor(t.belopp)}
                  </span>
                  <form action={taBortTillskott}>
                    <input type="hidden" name="id" value={t.id} />
                    <button
                      type="submit"
                      className="-my-3 py-3 font-granssnitt text-sm font-medium text-text-primar underline underline-offset-2 hover:text-accent-mork"
                    >
                      {TA_BORT}
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        ) : null}
        {antal > 0 ? <p className="mt-2 font-granssnitt text-sm text-text-sekundar">{UNDER_LISTAN}</p> : null}
        {antal > 0 && !oppen ? (
          <button type="button" onClick={() => setOppen(true)} className={`${SEKUNDARKNAPP_KLASS} mt-3`}>
            {LAGG_TILL}
          </button>
        ) : null}
      </Fraga>

      {/* Med poster oppnas formularet under listan, intill knappen som
          oppnade det, och over kortvalen. */}
      {visaFormular && antal > 0 ? <NyttTillskott key={antal} /> : null}

      {/* Kortvalen ar knappar utan inskick och star utanfor svarsformularet,
          sa att formularet for ett nytt tillskott kan sta under dem utan att
          ett formular hamnar i ett annat (docs/design.md, "Föreningens tal").
          Valet skickas med i det dolda faltet "val". */}
      <div className="flex flex-col gap-3">
        <div role="group" aria-label={FRAGA_TILLSKOTT} className="flex flex-col gap-2">
          {antal === 0 ? (
            <>
              <Kortval vald={val === "ja"} text={KORTVAL_JA} onClick={() => setVal("ja")} />
              <Kortval vald={val === "nej"} text={KORTVAL_NEJ} onClick={() => setVal("nej")} />
            </>
          ) : (
            <Kortval vald={val === "alla"} text={KORTVAL_DET_AR_ALLA} onClick={() => setVal("alla")} />
          )}
          {iFlodet ? (
            <Kortval vald={val === "vet_inte"} text={KORTVAL_VET_INTE} onClick={() => setVal("vet_inte")} />
          ) : null}
        </div>

        {visaFormular && antal === 0 ? <NyttTillskott key={antal} /> : null}

        <form action={svarAction} onSubmit={hanteraSvar} className="flex flex-col gap-3" data-svar="kapitaltillskott">
          <input type="hidden" name="val" value={val} />
          {hoppade ? <input type="hidden" name="hoppade" value={hoppade} /> : null}
          {tillbaka ? <input type="hidden" name="tillbaka" value={tillbaka} /> : null}
          {fran ? <input type="hidden" name="fran" value={fran} /> : null}
          {val === "vet_inte" ? <p className="font-granssnitt text-sm text-text-sekundar">{UNDER_VET_INTE}</p> : null}
          {svar.fel ? (
            <p role="alert" className="font-granssnitt text-sm text-accent">
              {svar.fel}
            </p>
          ) : null}
          <button type="submit" disabled={svarPagar || val === ""} className={PRIMARKNAPP_KLASS}>
            {svarPagar ? "Sparar…" : iFlodet ? "Nästa" : "Spara"}
          </button>
        </form>
      </div>
    </div>
  );
}

/** Ett nytt tillskott: belopp och betaldag. Nollstalls nar listan vaxer. */
function NyttTillskott() {
  const [resultat, action, pagar] = useActionState(laggTillTillskott, START);
  const hantera = useForhindraDubbelinskick(pagar);
  // Kontrollerat: React nollstaller okontrollerade falt nar actionen ar klar,
  // och ett avvisat belopp ska sta kvar. Ett sparat tillskott nollstaller
  // formularet genom nyckeln.
  const [belopp, setBelopp] = useState("");
  return (
    <form action={action} onSubmit={hantera} className="flex flex-col gap-3" data-nytt-tillskott="">
      <Falt etikett={FALTET} fel={resultat.falt === "belopp" ? resultat.fel : undefined}>
        <BeloppFalt name="belopp" autoComplete="off" value={belopp} onValueChange={setBelopp} className={INPUT_KLASS} />
      </Falt>
      <Falt etikett={FALTET_BETALDAG}>
        <DatumFalt name="betaldag" fel={resultat.falt === "betaldag" ? resultat.fel : undefined} />
      </Falt>
      {resultat.fel && !resultat.falt ? (
        <p role="alert" className="font-granssnitt text-sm text-accent">
          {resultat.fel}
        </p>
      ) : null}
      <button type="submit" disabled={pagar} className={SEKUNDARKNAPP_KLASS}>
        {pagar ? "Sparar…" : LAGG_TILL}
      </button>
    </form>
  );
}
