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
import { SKICK_FORSALJNING_FRAGA, SKICK_KOP_TEXT, SKICK_ORD, type Kopstillfalle } from "@/doman/fragetradet";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";

const START: SkickForsaljningResultat = {};

/** Knappen nar ett svar andras (docs/design.md, "Ändra vid skicket"). */
export const SKICK_ANDRA_KNAPP = "Spara och gå tillbaka";


interface Atgard {
  id: string;
  namn: string;
  /** Aret ur kvittona (projektarTextKarta), null utan betalt kvitto. */
  arText: string | null;
  /** Skicket vid lasarens eget forvarv (CLAUDE.md, "Skicket när var och en
   *  köpte"). Null nar hon inte svarat – da fragas efter det forst, pa samma
   *  kort. */
  skickForvarv: number | null;
  /** Svaret som andras, nar sidan oppnats fran "Ändra". */
  forval?: number | null;
}

export function SkickForsaljningFlode({
  atgarder,
  antal,
  besvarade,
  nasta,
  tillbaka,
  kop,
  andra = false,
}: {
  /** Fran "Ändra": ett projekt, svaret valt, och sparandet leder tillbaka. */
  andra?: boolean;
  /** Vilket kop skickfragorna jamfor med. */
  kop: Kopstillfalle;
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
  /** Deklarationen hon kom fran, som sparandet leder tillbaka till. */
  tillbaka: string | null;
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
      tillbaka={tillbaka}
      kop={kop}
      andra={andra}
    />
  );
}

function AtgardFormular({
  atgard,
  antal,
  position,
  onHoppaOver,
  tillbaka,
  kop,
  andra,
}: {
  andra: boolean;
  kop: Kopstillfalle;
  atgard: Atgard;
  antal: number;
  position: number;
  onHoppaOver: () => void;
  tillbaka: string | null;
}) {
  const [resultat, action, pagar] = useActionState(sparaSkickForsaljning, START);
  const [skick, setSkick] = useState(atgard.forval == null ? "" : String(atgard.forval));
  // Saknas hennes svar om sitt kop fragas det forst (docs/design.md,
  // "Saknas läsarens svar om sitt köp").
  const fragaKop = atgard.skickForvarv === null;
  const [skickKop, setSkickKop] = useState("");
  const text = SKICK_KOP_TEXT[kop];
  const hanteraSubmit = useForhindraDubbelinskick(pagar);

  return (
    <div className="flex flex-col">
      {/* Ingen raknare nar ett svar andras: det ar en fraga, inte en av flera
          (docs/design.md, "Ändra vid skicket"). */}
      {andra ? null : (
        <div className="border-b border-linje px-4 py-3" data-raknare="">
          <Avdelningsrubrik>
            {position} av {antal}
          </Avdelningsrubrik>
        </div>
      )}

      <div className="border-b border-linje px-4 py-3">
        <p className="font-rubrik text-lg text-text-primar">{atgard.namn}</p>
        <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar">
          {[
            atgard.arText,
            atgard.skickForvarv !== null
              ? `${text.etikett}: ${atgard.skickForvarv} – ${SKICK_ORD[atgard.skickForvarv]}`
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>

      <form action={action} onSubmit={hanteraSubmit} className="flex flex-col gap-6 p-5">
        <input type="hidden" name="projekt_id" value={atgard.id} />
        {andra ? <input type="hidden" name="andra" value="1" /> : null}
        {tillbaka ? <input type="hidden" name="tillbaka" value={tillbaka} /> : null}
        <input type="hidden" name="av" value={antal} />

        {fragaKop ? (
          <Fraga rubrik={text.fraga} hjalp={text.hjalp}>
            {SKICK_ORD.map((ord, siffra) => (
              <Kortval
                key={siffra}
                vald={skickKop === String(siffra)}
                text={`${siffra} – ${ord}`}
                onClick={() => setSkickKop(String(siffra))}
              />
            ))}
          </Fraga>
        ) : null}
        {fragaKop ? <input type="hidden" name="skick_kop" value={skickKop} /> : null}

        <Fraga rubrik={SKICK_FORSALJNING_FRAGA} hjalp={text.hjalpForsaljning}>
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

        {resultat.fel ? (
          <p role="alert" className="font-granssnitt text-sm text-accent">
            {resultat.fel}
          </p>
        ) : null}

        <button type="submit" disabled={pagar || skick === "" || (fragaKop && skickKop === "")} className={PRIMARKNAPP_KLASS}>
          {pagar ? "Sparar…" : andra ? SKICK_ANDRA_KNAPP : "Spara och nästa"}
        </button>

        {andra ? null : (
          <button
            type="button"
            onClick={onHoppaOver}
            className="flex min-h-[44px] items-center justify-center font-granssnitt text-sm text-text-sekundar underline hover:text-text-primar"
          >
            Hoppa över
          </button>
        )}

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
