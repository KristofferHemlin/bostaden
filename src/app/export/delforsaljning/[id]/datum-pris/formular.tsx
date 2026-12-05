"use client";

// Formularet for delforsaljningens datum och pris (docs/design.md,
// "Delförsäljningens datum och pris"). En andring bekraftas i en ruta innan
// den sparas, i samma form som beskedet nar ett varde andrar vilka kvitton
// som raknas: "Spara ändå" skickar formularet igen med bekraftelsen i ett
// dolt falt, och servern sparar bara om den galler just de vardena.

import { useActionState, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { sparaDelforsaljningensDatumOchPris, type DatumPrisResultat } from "@/app/export/delforsaljning-actions";
import { BeloppFalt } from "@/components/belopp-falt";
import { DatumFalt } from "@/components/datum-falt";
import { Falt, FALTFEL_KLASS, INPUT_KLASS, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { SPARFRAGA_TEXT, Sparfraga } from "@/components/sparfraga";
import { DATUM_PRIS_FALT_DATUM, DATUM_PRIS_FALT_PRIS, DATUM_PRIS_SPARA, FEL_DATUM_I_FRAMTIDEN } from "@/lib/delforsaljning-andring";
import { BEKRAFTAD_ANDRING, UNDERLAGSBESKED_AVBRYT, UNDERLAGSBESKED_SPARA } from "@/lib/underlagsbesked";

const START: DatumPrisResultat = {};

export function DatumPrisFormular({
  periodId,
  datum,
  pris,
  tillbaka,
}: {
  periodId: string;
  datum: string;
  /** Priset som det skrivs i faltet, t.ex. "1 500 000". */
  pris: string;
  tillbaka: string | null;
}) {
  const [resultat, action, pagar] = useActionState(sparaDelforsaljningensDatumOchPris, START);
  const formRef = useRef<HTMLFormElement | null>(null);
  const [prisText, setPrisText] = useState(pris);
  const [bekraftelse, setBekraftelse] = useState("");
  const [stangd, setStangd] = useState<DatumPrisResultat["bekrafta"] | null>(null);
  const ruta = resultat.bekrafta && resultat.bekrafta !== stangd ? resultat.bekrafta : null;

  return (
    <form ref={formRef} action={action} noValidate className="flex flex-col gap-6 p-5">
      <input type="hidden" name="period" value={periodId} />
      {tillbaka ? <input type="hidden" name="tillbaka" value={tillbaka} /> : null}
      <input type="hidden" name={BEKRAFTAD_ANDRING} value={bekraftelse} />

      <Falt etikett={DATUM_PRIS_FALT_DATUM} obligatoriskt>
        <DatumFalt
          name="datum"
          defaultValue={datum}
          framtidsFelmeddelande={FEL_DATUM_I_FRAMTIDEN}
          fel={resultat.falt === "datum" ? resultat.fel : undefined}
        />
      </Falt>

      <Falt etikett={DATUM_PRIS_FALT_PRIS} fel={resultat.falt === "pris" ? resultat.fel : undefined}>
        <BeloppFalt
          name="pris"
          value={prisText}
          onValueChange={setPrisText}
          className={INPUT_KLASS}
          aria-invalid={resultat.falt === "pris" ? true : undefined}
        />
      </Falt>

      {resultat.fel && !resultat.falt ? (
        <p role="alert" className={FALTFEL_KLASS}>
          {resultat.fel}
        </p>
      ) : null}

      {ruta ? (
        <Sparfraga
          id="datum-pris-rubrik"
          rubrik={ruta.rubrik}
          primar={{
            text: UNDERLAGSBESKED_SPARA,
            onClick: () => {
              flushSync(() => {
                setBekraftelse(ruta.bekraftelse);
                setStangd(ruta);
              });
              formRef.current?.requestSubmit();
            },
          }}
          dampade={[
            {
              text: UNDERLAGSBESKED_AVBRYT,
              onClick: () => {
                setBekraftelse("");
                setStangd(ruta);
              },
            },
          ]}
        >
          {ruta.meningar.map((m) => (
            <p key={m} className={SPARFRAGA_TEXT}>
              {m}
            </p>
          ))}
        </Sparfraga>
      ) : null}

      <button type="submit" disabled={pagar} className={PRIMARKNAPP_KLASS}>
        {pagar ? "Sparar…" : DATUM_PRIS_SPARA}
      </button>
    </form>
  );
}
