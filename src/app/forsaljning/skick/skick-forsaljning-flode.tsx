"use client";

// Steg 4: fraga 7, en atgard i taget – samma monster som klassificerings-
// den gamla genomgangens fas 2 (riven 2026-11-13). "Hoppa over" gar
// vidare till nasta atgard utan att spara – den ligger kvar obesvarad och
// dyker upp nasta gang sidan oppnas. "Spara och nasta" satter
// skick_forsaljning; server-actionen redirectar tillbaka hit med en atgard
// farre.
//
// Skick vid forvarvet (fraga 6) visas bredvid frågan, som anvandaren sjalv
// svarade i genomgangen – utan den gar jamforelsen inte att gora
// (produktspec 4.1, "Fraga 6 stalls tidigt, fraga 7 sent").

import Link from "next/link";
import { useActionState, useState } from "react";
import { sparaSkickForsaljning, type SkickForsaljningResultat } from "./actions";
import { Fraga, Kortval } from "@/app/projekt/fragetradet";
import { Avdelningsrubrik, PRIMARKNAPP_KLASS } from "@/components/skarm";
import {
  HJALP_SKICK_FORSALJNING,
  SKICK_FORSALJNING_FRAGA,
  SKICK_ORD,
} from "@/doman/fragetradet";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import {
  HJALP_SKICK_FORSALJNING_EGET,
  SKICK_EGET_FRAGA,
  skickEgetHjalp,
  skickEgetRad,
} from "@/lib/agarperioder-text";

const START: SkickForsaljningResultat = {};


interface Atgard {
  id: string;
  namn: string;
  /** Aret ur kvittona (projektarTextKarta), null utan betalt kvitto. */
  arText: string | null;
  /** Fraga 6:s svar, satt i klassificeringsgenomgangen. Alltid ifyllt for en
   *  atgard med atgardstyp "utbytt" – fragetradet kraver det innan hogen kan
   *  klassificeras (src/lib/fragetradet-formdata.ts). */
  skickForvarv: number | null;
  /** For den som kopt in sig efter tilltradet: aret hon kopte, och om
   *  skicket da fortfarande ska fragas. Null for alla andra. Med det ar
   *  skickForvarv hennes eget svar, inte bostadens. */
  egetSkick: { ar: number; fragas: boolean } | null;
  /** Ar skicket vid forsaljningen obesvarat? Den som kopt in sig kan ha det
   *  besvarat av en annan delagare och anda ha sitt eget skick kvar. */
  fragaForsaljning: boolean;
}

export function SkickForsaljningFlode({
  atgarder,
  antal,
  besvarade,
  nasta,
}: {
  /** De obesvarade, i tur och ordning. */
  atgarder: Atgard[];
  /** Raknarens namnare: alla atgarder fragan galler, besvarade eller inte.
   *  Den ligger still medan hon svarar (docs/design.md, "En räknare säger
   *  var hon är"). */
  antal: number;
  /** Hur manga av dem som redan har ett svar – taljaren borjar efter dem. */
  besvarade: number;
  /** Vart "Du hoppade över resten" leder: fragan om samma del av bostaden
   *  nar den stalls, annars underlaget. */
  nasta: { href: string; text: string };
}) {
  const [index, setIndex] = useState(0);
  const atgard = atgarder[index];

  if (!atgard) {
    return (
      <div className="p-5">
        <p className="font-rubrik text-lg text-text-primar">
          Du hoppade över resten
        </p>
        <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
          Det du hoppade över ligger kvar och dyker upp nästa gång du öppnar
          den här sidan.
        </p>
        <Link href={nasta.href} className={`${PRIMARKNAPP_KLASS} mt-4`}>
          {nasta.text}
        </Link>
      </div>
    );
  }

  return (
    <AtgardFormular
      key={atgard.id}
      atgard={atgard}
      antal={antal}
      position={besvarade + index + 1}
      onHoppaOver={() => setIndex((i) => i + 1)}
    />
  );
}

function AtgardFormular({
  atgard,
  antal,
  position,
  onHoppaOver,
}: {
  atgard: Atgard;
  antal: number;
  position: number;
  onHoppaOver: () => void;
}) {
  const [resultat, action, pagar] = useActionState(sparaSkickForsaljning, START);
  const [skick, setSkick] = useState("");
  const [eget, setEget] = useState("");
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  const fragarEget = atgard.egetSkick?.fragas === true;
  const klar = (!atgard.fragaForsaljning || skick !== "") && (!fragarEget || eget !== "");

  return (
    <div className="flex flex-col">
      <div className="border-b border-linje px-4 py-3">
        <Avdelningsrubrik>
          {position} av {antal}
        </Avdelningsrubrik>
      </div>

      <div className="border-b border-linje px-4 py-3">
        <p className="font-rubrik text-lg text-text-primar">{atgard.namn}</p>
        <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar">
          {[
            atgard.arText,
            atgard.skickForvarv === null
              ? null
              : atgard.egetSkick !== null
                ? skickEgetRad(atgard.skickForvarv)
                : `Skick vid förvärvet: ${atgard.skickForvarv} – ${SKICK_ORD[atgard.skickForvarv]}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>

      <form action={action} onSubmit={hanteraSubmit} className="flex flex-col gap-6 p-5">
        <input type="hidden" name="projekt_id" value={atgard.id} />

        {fragarEget && atgard.egetSkick ? (
          <>
            <Fraga rubrik={SKICK_EGET_FRAGA} hjalp={skickEgetHjalp(atgard.egetSkick.ar)}>
              {SKICK_ORD.map((ord, siffra) => (
                <Kortval
                  key={siffra}
                  vald={eget === String(siffra)}
                  text={`${siffra} – ${ord}`}
                  onClick={() => setEget(String(siffra))}
                />
              ))}
            </Fraga>
            <input type="hidden" name="fragar_eget" value="1" />
            <input type="hidden" name="skick_eget_forvarv" value={eget} />
          </>
        ) : null}

        {atgard.fragaForsaljning ? (
          <>
            <Fraga
              rubrik={SKICK_FORSALJNING_FRAGA}
              hjalp={atgard.egetSkick !== null ? HJALP_SKICK_FORSALJNING_EGET : HJALP_SKICK_FORSALJNING}
            >
              {SKICK_ORD.map((ord, siffra) => (
                <Kortval
                  key={siffra}
                  vald={skick === String(siffra)}
                  text={`${siffra} – ${ord}`}
                  onClick={() => setSkick(String(siffra))}
                />
              ))}
            </Fraga>
            <input type="hidden" name="skick_forsaljning" value={skick} />
          </>
        ) : null}

        {resultat.fel ? (
          <p role="alert" className="font-granssnitt text-sm text-accent">
            {resultat.fel}
          </p>
        ) : null}

        <button type="submit" disabled={pagar || !klar} className={PRIMARKNAPP_KLASS}>
          {pagar ? "Sparar…" : "Spara och nästa"}
        </button>

        <button
          type="button"
          onClick={onHoppaOver}
          className="text-center font-granssnitt text-sm text-text-sekundar underline hover:text-text-primar"
        >
          Hoppa över
        </button>

        {/* Ingen Avbryt har (docs/design.md, "Regeln gäller varje flöde"):
            Hoppa over gar vidare och hor till Spara och nasta, medan att
            lamna flodet ar tillbakalanken i huvudet, till underlaget
            varifran flodet startades (page.tsx). */}

        {/* Ingen friskrivning har sedan 2026-11-22 (docs/design.md, "de två
            skärmarna vid försäljningen tappar också friskrivningen"): den bor
            pa exportvyn, en skarm eller tva bort i samma sittning. */}
      </form>
    </div>
  );
}
