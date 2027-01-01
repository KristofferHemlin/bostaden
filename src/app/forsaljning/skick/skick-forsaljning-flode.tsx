"use client";

// Steg 4: fraga 7, ett arbete i taget. "Svara senare" gar vidare till nasta
// arbete utan att spara – det ligger kvar obesvarat. "Nästa" satter
// skick_forsaljning; server-actionen redirectar tillbaka hit med ett arbete
// farre.
//
// Saknas hennes svar om skicket nar hon kopte ar det en egen sida fore den
// om forsaljningen, samma fraga i raknaren (docs/design.md, "Saknas läsarens
// svar om sitt köp", Kristoffer 2027-01-01). Svaret star ovanfor fragan om
// forsaljningen: utan det gar jamforelsen inte att gora.

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { sparaSkickForsaljning, type SkickForsaljningResultat } from "./actions";
import { Fraga, Kortval } from "@/app/projekt/fragetradet";
import { Fragehuvud } from "@/components/fragehuvud";
import { BAKLANK_KLASS, Kort, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { SKICK_FORSALJNING_FRAGA, SKICK_KOP_TEXT, SKICK_ORD, type Kopstillfalle } from "@/doman/fragetradet";
import { NASTA } from "@/lib/deklaration-text";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import type { Fragenummer } from "@/lib/fragans-nummer";

const START: SkickForsaljningResultat = {};

/** Knappen nar ett svar andras (docs/design.md, "Ändra vid skicket"). */
export const SKICK_ANDRA_KNAPP = "Spara och gå tillbaka";
/** Tillbakalanken fran fragan om forsaljningen till den om kopet. */
export const SKICKET_VID_KOPET: Record<Kopstillfalle, string> = {
  bostaden: "Skicket när du köpte",
  ni: "Skicket när ni köpte",
  andelen: "Skicket när du köpte",
};
export const SVARA_SENARE = "Svara senare";
export const SVARA_SENARE_RAD = "Beloppen visas när du har svarat.";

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
  nummer,
  bak,
  andra = false,
}: {
  /** Forsta fragans nummer, eller null nar ett svar andras. */
  nummer: Fragenummer | null;
  /** Sidans tillbakalank. Den star har, eftersom den pa fragan om
   *  forsaljningen leder till den om kopet. */
  bak: { href: string; text: string };
  /** Fran "Ändra": ett projekt, svaret valt, och sparandet leder tillbaka. */
  andra?: boolean;
  /** Vilket kop skickfragorna jamfor med. */
  kop: Kopstillfalle;
  /** De obesvarade, i tur och ordning. */
  atgarder: Atgard[];
  /** Antalet skickfragor nar hon borjade. Det foljer med i formularet, sa att
   *  numret gar framat (docs/design.md, "En räknare säger var hon är"). */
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
      <Kort>
        <div className="p-5">
          <h1 className="font-rubrik text-lg text-text-primar">Du hoppade över resten</h1>
          <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
            Det du hoppade över ligger kvar och dyker upp nästa gång du öppnar den här sidan.
          </p>
          <Link href={nasta.href} className={`${PRIMARKNAPP_KLASS} mt-4`}>
            {nasta.text}
          </Link>
        </div>
      </Kort>
    );
  }

  return (
    <AtgardFormular
      key={atgard.id}
      atgard={atgard}
      antal={antal}
      nummer={nummer ? { nr: Math.min(nummer.av, nummer.nr + besvarade + index), av: nummer.av } : null}
      bak={bak}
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
  nummer,
  bak,
  onHoppaOver,
  tillbaka,
  kop,
  andra,
}: {
  andra: boolean;
  kop: Kopstillfalle;
  atgard: Atgard;
  antal: number;
  nummer: Fragenummer | null;
  bak: { href: string; text: string };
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
  const [sida, setSida] = useState<"kop" | "forsaljning">(fragaKop ? "kop" : "forsaljning");
  // Ny fraga, nytt kort: den borjar overst.
  const forsta = useRef(true);
  useEffect(() => {
    if (!forsta.current) window.scrollTo(0, 0);
    forsta.current = false;
  }, [sida]);
  const vidKop = atgard.skickForvarv ?? (skickKop === "" ? null : Number(skickKop));
  const [fraga, hjalp, valt, valj] =
    sida === "kop"
      ? ([text.fraga, text.hjalp, skickKop, setSkickKop] as const)
      : ([SKICK_FORSALJNING_FRAGA, text.hjalpForsaljning, skick, setSkick] as const);

  return (
    <>
      <div>
        {sida === "forsaljning" && fragaKop ? (
          <button key="bak-kop" type="button" onClick={() => setSida("kop")} className={BAKLANK_KLASS}>
            ← {SKICKET_VID_KOPET[kop]}
          </button>
        ) : (
          <Link key="bak-ut" href={bak.href} className={BAKLANK_KLASS}>
            ← {bak.text}
          </Link>
        )}
        {nummer ? <Fragehuvud {...nummer} /> : null}
      </div>

      <Kort>
        <form action={action} onSubmit={hanteraSubmit} className="flex flex-col gap-5 p-4" data-skicksida={sida}>
          <input type="hidden" name="projekt_id" value={atgard.id} />
          {andra ? <input type="hidden" name="andra" value="1" /> : null}
          {tillbaka ? <input type="hidden" name="tillbaka" value={tillbaka} /> : null}
          <input type="hidden" name="av" value={antal} />
          {fragaKop ? <input type="hidden" name="skick_kop" value={skickKop} /> : null}
          <input type="hidden" name="skick_forsaljning" value={skick} />

          <div>
            <p className="break-words font-granssnitt text-sm text-text-sekundar" data-arbetet="">
              {[atgard.namn, atgard.arText].filter(Boolean).join(" · ")}
            </p>
            {sida === "forsaljning" && vidKop !== null ? (
              <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar" data-skick-vid-kop="">
                {text.etikett}: {vidKop} – {SKICK_ORD[vidKop]}
              </p>
            ) : null}
          </div>

          <Fraga key={sida} rubrik={fraga} hjalp={hjalp} stor sidrubrik>
            {SKICK_ORD.map((ord, siffra) => (
              <Kortval
                key={siffra}
                vald={valt === String(siffra)}
                text={`${siffra} – ${ord}`}
                onClick={() => valj(String(siffra))}
              />
            ))}
          </Fraga>

          {resultat.fel ? (
            <p role="alert" className="font-granssnitt text-sm text-accent">
              {resultat.fel}
            </p>
          ) : null}

          {/* Egna nycklar: två knappar, inte en som byter roll mitt i ett
              tryck (CLAUDE.md, "Två kontroller på samma plats i trädet är
              samma kontroll"). */}
          {sida === "kop" ? (
            <button
              key="nasta"
              type="button"
              disabled={skickKop === ""}
              onClick={() => setSida("forsaljning")}
              className={PRIMARKNAPP_KLASS}
            >
              {NASTA}
            </button>
          ) : (
            <button key="spara" type="submit" disabled={pagar || skick === ""} className={PRIMARKNAPP_KLASS}>
              {pagar ? "Sparar…" : andra ? SKICK_ANDRA_KNAPP : NASTA}
            </button>
          )}

          {andra ? null : (
            <div className="text-center">
              <button
                type="button"
                onClick={onHoppaOver}
                className="inline-flex min-h-[44px] items-center justify-center font-granssnitt text-sm text-text-sekundar underline hover:text-text-primar"
              >
                {SVARA_SENARE}
              </button>
              <p className="font-granssnitt text-sm text-text-sekundar">{SVARA_SENARE_RAD}</p>
            </div>
          )}
        </form>
      </Kort>
    </>
  );
}
