"use client";

// Fragan och faltet for bekraftelsen av agarandelen. Faltet ar forifyllt med
// den lagrade andelen – ett "stämmer" ar ett tryck – och summan med de andras
// visas medan man skriver, som i inbjudan (src/app/installningar/dela-bostaden.tsx).
// Servern provar summan igen (src/lib/egen-andel.ts).
//
// Ar nagon andel inte angiven finns inget att bekrafta, och "Du har angett …
// – stämmer det?" vore osant. Da stalls ingen sadan fraga – faltet ar tomt och
// ordet "Inte angiven" star vid de andras. Lydelsen for det laget ar inte
// bestamd an (docs/design.md); till dess visas bara faltet och hjalptexten.

import { SidansBostad } from "@/components/sidans-bostad";
import { useActionState, useState } from "react";
import { bekraftaAndel, type BekraftaAndelResultat } from "./actions";
import type { AndelNasta } from "./nasta";
import { AgarandelFalt } from "@/components/agarandel-falt";
import { Falt, HJALPTEXT_KLASS, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { agarandelFranText } from "@/lib/agarandel";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { useGlomtSvar } from "@/lib/formularfel-klient";
import {
  andelssummaVidBekraftelse,
  formateraAndel,
  formateraAndelEllerInteAngiven,
  HOGSTA_ANDELSSUMMA,
  summeraAndelar,
} from "@/lib/samagande";

const START: BekraftaAndelResultat = {};

/** "50", "33,33" – andelen som den star i fragan, utan procenttecken. */
function tal(andel: number): string {
  return String(andel).replace(".", ",");
}

export function BekraftaAndel({
  egenAndel,
  medlemmar,
  inbjudningar,
  nasta,
  tillbaka = null,
}: {
  /** null = inte angiven. */
  egenAndel: number | null;
  medlemmar: { epost: string; andel: number | null; du: boolean }[];
  inbjudningar: { epost: string; andel: number | null }[];
  nasta: AndelNasta;
  /** Deklarationen hon kom fran, som sparandet leder tillbaka till. */
  tillbaka?: string | null;
}) {
  const [resultat, action, pagar] = useActionState(bekraftaAndel, START);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  const startText = egenAndel === null ? "" : tal(egenAndel);
  const [egenText, setEgenText] = useState(startText);
  // Serverns fel galler talet hon skickade, inte det hon skriver sedan.
  const svar = useGlomtSvar(resultat);

  const ovriga = [
    ...medlemmar.filter((m) => !m.du).map((m) => m.andel),
    ...inbjudningar.map((i) => i.andel),
  ];
  const delad = ovriga.length > 0;
  const egen = agarandelFranText(egenText);
  // Ett tomt eller ogiltigt falt raknas inte – det har sitt eget fel.
  const summa = summeraAndelar([...ovriga, egen ?? null]);
  // Over taket bar tre saker beskedet, och ingen av dem ar en farg – samma som
  // i inbjudan (docs/design.md, "Summan av andelarna får inte överstiga 100 %"):
  // meningen vid faltet, faltet market ogiltigt, och en bekraftelse som inte
  // gar att skicka. Regeln och meningen ar serverns egna – bekraftelsen provas
  // med andelssummaVidBekraftelse over alla medlemmar och utestaende inbjudningar
  // (src/lib/egen-andel.ts, bekrafta: true) – sa att sidorna inte kan vagra olika.
  // Ar de andras andelar redan 100 % finns inget tal att skriva, och meningen
  // sager det i stallet (andelssummaVidBekraftelse).
  const overSumma = andelssummaVidBekraftelse({ ovriga: summeraAndelar(ovriga), efter: summa });

  const alla = [...medlemmar.map((m) => m.andel), ...inbjudningar.map((i) => i.andel)];
  const angivna = alla.filter((a): a is number => a !== null);
  // Bara en fraga om nagot som faktiskt ar angivet.
  const fraga =
    angivna.length !== alla.length || egenAndel === null
      ? null
      : delad
        ? `Ni har angett ${angivna.map(tal).join("/")} – stämmer det?`
        : `Du har angett att du äger ${formateraAndel(egenAndel)} av bostaden – stämmer det?`;

  return (
    <form
      action={action}
      onSubmit={(e) => {
        // Knappen ar avstangd over taket; det har stoppar ocksa Enter i
        // faltet. Servern vagrar anda.
        if (overSumma) {
          e.preventDefault();
          return;
        }
        hanteraSubmit(e);
      }}
      noValidate
      className="flex flex-col gap-4 p-5"
    >
      <input type="hidden" name="nasta" value={nasta} />
      {tillbaka ? <input type="hidden" name="tillbaka" value={tillbaka} /> : null}
      <div>
        {fraga ? <p className="font-rubrik text-lg text-text-primar">{fraga}</p> : null}
        <p className={`mt-1 ${HJALPTEXT_KLASS}`}>
          Andelen står i köpekontraktet, eller i avtalet när du köpte din andel. Den avgör talen du för in i deklarationen.
        </p>
      </div>

      {delad ? (
        <div className="font-granssnitt text-sm">
          {medlemmar
            .filter((m) => !m.du)
            .map((m) => (
              <div key={m.epost} className="flex justify-between gap-3">
                <span className="truncate text-text-sekundar">{m.epost}</span>
                <span className="tabular-nums text-text-primar">
                  {formateraAndelEllerInteAngiven(m.andel)}
                </span>
              </div>
            ))}
          {inbjudningar.map((i) => (
            <div key={i.epost} className="flex justify-between gap-3">
              <span className="truncate text-text-sekundar">{i.epost} (inbjuden)</span>
              <span className="tabular-nums text-text-primar">
                {formateraAndelEllerInteAngiven(i.andel)}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      <Falt etikett="Din ägarandel">
        <AgarandelFalt
          name="agarandel"
          defaultValue={startText}
          onVarde={(t) => {
            setEgenText(t);
            svar.glom();
          }}
          fel={overSumma ?? (svar.aktuellt?.falt === "agarandel" ? svar.aktuellt.fel : undefined)}
        />
      </Falt>

      {delad ? (
        <div className="flex justify-between gap-3 font-granssnitt text-sm">
          <span className="text-text-sekundar">Tillsammans</span>
          {/* Fargen forstarker, meningen vid faltet ovan bar beskedet. */}
          <span
            className={`tabular-nums ${summa > HOGSTA_ANDELSSUMMA ? "text-accent" : "text-text-primar"}`}
          >
            {formateraAndel(summa)}
          </span>
        </div>
      ) : null}

      {/* Primarknappen har redan en egen stil for avstangt lage (disabled:opacity-60). */}
      <button type="submit" disabled={pagar || overSumma !== null} className={PRIMARKNAPP_KLASS}>
        {pagar ? "Sparar…" : "Bekräfta ägarandelen"}
      </button>
      <SidansBostad />
    </form>
  );
}
