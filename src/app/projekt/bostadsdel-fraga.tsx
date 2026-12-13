"use client";

// "Vilken del av bostaden?" (docs/design.md, "Vilken del av bostaden projektet
// rörde"). Efter namnet nar projektet skapas och i fas 2, och i projektets redigering – raden pa
// projektets sida ar nagot hon kan ratta, inte bara nagot hon matat in.
//
// Frivillig: ingen markering vid rubriken, ingen hjalptext som sager valfritt
// ("Hjälptexter under fält"), och ingenting har kan stoppa att projektet
// sparas. Flerval med samma klickbara kort som fragetradet. Annat oppnar ett
// fritextfalt.
//
// Knapparna foljer upplatelseformen (bostadsdelarFor), men en kod som redan
// ar sparad visas alltid – annars skulle ett byte av upplatelseform tyst ta
// bort ett svar vid nasta sparande.

import { useEffect, useRef, useState } from "react";
import { Kortval } from "./fragetradet";
import { HJALPTEXT_KLASS, INPUT_KLASS } from "@/components/skarm";
import {
  BOSTADSDEL_ETIKETT,
  BOSTADSDEL_FALT,
  BOSTADSDEL_FRAGA,
  BOSTADSDEL_FRAGAD_FALT,
  BOSTADSDEL_FRITEXT_FALT,
  BOSTADSDEL_GRUPPER,
  bostadsdelarFor,
  bostadsdelarIGrupp,
  type Bostadsdel,
  type BostadsdelSvar,
} from "@/doman/bostadsdel";
import type { Upplatelseform } from "@/doman/typer";

/** Raden under knapparna (docs/design.md). */
const BOSTADSDEL_VALFRITT = "Valfritt – du kan lägga till det senare.";

/** Fritextfaltets etikett nar Annat ar valt (docs/design.md, "Vad projektet
 *  rörde"). Inte "Vad mer rörde projektet": mer ar fel nar Annat ar det enda
 *  hon valt. */
const BOSTADSDEL_ANNAT_ETIKETT = "Annat som projektet rörde";

/** Faltet som oppnar arket i projektflodet (docs/design.md, "Projektsidorna,
 *  ny form"). */
export const BOSTADSDEL_VALJ = "Välj del av bostaden";

export function BostadsdelFraga({
  upplatelseform,
  initial = [],
  onAndring,
  lage = "knappar",
}: {
  /** "ark": ett falt som oppnar ett ark nedifran med valen, som sma
   *  valknappar; ett tryck valjer och stanger (projektflodets forsta steg,
   *  docs/design.md, "Projektsidorna, ny form"). "knappar": valen direkt
   *  under fragan (Vad och var). */
  lage?: "knappar" | "ark";
  upplatelseform: Upplatelseform;
  initial?: BostadsdelSvar[];
  /** Anropas med hela svaret nar det andras – for projektflodet, som sparar
   *  ett utkast av det som skrivits. Svaret till servern gar som forut genom
   *  de dolda falten nedan. */
  onAndring?: (svar: BostadsdelSvar[]) => void;
}) {
  const [valda, setValda] = useState<Set<Bostadsdel>>(() => new Set(initial.map((s) => s.del)));
  const [fritext, setFritext] = useState(
    () => initial.find((s) => s.del === "ANNAT")?.fritext ?? "",
  );
  const forstaRendering = useRef(true);
  useEffect(() => {
    if (forstaRendering.current) {
      forstaRendering.current = false;
      return;
    }
    onAndring?.(
      [...valda].map((del) => ({ del, fritext: del === "ANNAT" ? fritext : null })),
    );
    // onAndring ar en ny funktion vid varje rendering hos foraldern.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valda, fritext]);

  // Upplatelseformens knappar, och varje sparat svar – ocksa ett som ligger
  // utanfor dem (docs/design.md): det far aldrig bli osynligt. Varje kod har
  // en grupp (BOSTADSDEL_GRUPP), sa ett sadant svar hamnar under sin rubrik.
  const visade = new Set<Bostadsdel>([...bostadsdelarFor(upplatelseform), ...initial.map((s) => s.del)]);
  const grupper = BOSTADSDEL_GRUPPER.map((g) => ({ ...g, knappar: bostadsdelarIGrupp(g.grupp, visade) })).filter(
    (g) => g.knappar.length > 0,
  );

  const [arkOppet, setArkOppet] = useState(false);
  const faltRef = useRef<HTMLButtonElement>(null);
  function stangArk() {
    setArkOppet(false);
    faltRef.current?.focus();
  }
  function valjOchStang(del: Bostadsdel) {
    vaxla(del);
    stangArk();
  }

  function vaxla(del: Bostadsdel) {
    setValda((f) => {
      const ny = new Set(f);
      if (ny.has(del)) ny.delete(del);
      else ny.add(del);
      return ny;
    });
  }

  const doldaFalt = (
    <>
      <input type="hidden" name={BOSTADSDEL_FRAGAD_FALT} value="1" />
      {[...valda].map((del) => (
        <input key={del} type="hidden" name={BOSTADSDEL_FALT} value={del} />
      ))}
    </>
  );
  const annatFalt = valda.has("ANNAT") ? (
    <input
      type="text"
      name={BOSTADSDEL_FRITEXT_FALT}
      value={fritext}
      onChange={(e) => setFritext(e.target.value)}
      aria-label={BOSTADSDEL_ANNAT_ETIKETT}
      placeholder="t.ex. trappan"
      className={`${INPUT_KLASS} mt-2`}
    />
  ) : null;

  if (lage === "ark") {
    // Valen i den ordning arket visar dem.
    const ordning = [...grupper.flatMap((g) => g.knappar), "ANNAT" as Bostadsdel];
    const valdaText = ordning.filter((d) => valda.has(d)).map((d) => BOSTADSDEL_ETIKETT[d]).join(", ");
    return (
      <div data-bostadsdel="">
        <p id="bostadsdel-fraga" className="mb-1.5 font-granssnitt text-sm text-text-sekundar">
          {BOSTADSDEL_FRAGA}
        </p>
        <button
          ref={faltRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={arkOppet}
          aria-labelledby="bostadsdel-fraga bostadsdel-varde"
          onClick={() => setArkOppet(true)}
          className={`${INPUT_KLASS} flex min-h-[44px] items-center justify-between gap-2 text-left`}
          data-bostadsdel-falt=""
        >
          <span id="bostadsdel-varde" className={valdaText ? "min-w-0 break-words" : "text-text-dampad"}>
            {valdaText || BOSTADSDEL_VALJ}
          </span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="h-4 w-4 shrink-0 text-text-sekundar">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </button>
        {annatFalt}
        {/* Att den ar frivillig ska synas (docs/design.md, "Och att den är
            frivillig måste synas"). */}
        <p className={`mt-1 ${HJALPTEXT_KLASS}`}>{BOSTADSDEL_VALFRITT}</p>
        {doldaFalt}

        {arkOppet ? (
          <>
            <div
              aria-hidden
              onClick={() => stangArk()}
              className="fixed inset-0 z-40 bg-[color-mix(in_srgb,var(--text-primar)_20%,transparent)]"
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="bostadsdel-ark-rubrik"
              onKeyDown={(e) => {
                if (e.key === "Escape") stangArk();
              }}
              data-bostadsdel-ark=""
              className="fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto rounded-t-[22px] border border-linje bg-yta-upphojd px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-lg sm:left-1/2 sm:max-w-[680px] sm:-translate-x-1/2"
            >
              <span aria-hidden className="mx-auto mt-2.5 block h-1 w-10 rounded-full bg-linje" />
              <p id="bostadsdel-ark-rubrik" className="pb-1 pt-3 font-rubrik text-lg text-text-primar">
                {BOSTADSDEL_FRAGA}
              </p>
              {grupper.map((g) => (
                <div key={g.grupp} role="group" aria-labelledby={`bostadsdel-ark-${g.grupp}`} className="mt-3">
                  <p id={`bostadsdel-ark-${g.grupp}`} className="mb-1.5 font-granssnitt text-sm text-text-sekundar">
                    {g.rubrik}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {g.knappar.map((del, i) => (
                      <Valknapp
                        key={del}
                        forsta={g === grupper[0] && i === 0}
                        vald={valda.has(del)}
                        text={BOSTADSDEL_ETIKETT[del]}
                        onClick={() => valjOchStang(del)}
                      />
                    ))}
                  </div>
                </div>
              ))}
              <div className="mt-5 flex flex-wrap gap-2">
                <Valknapp vald={valda.has("ANNAT")} text={BOSTADSDEL_ETIKETT.ANNAT} onClick={() => valjOchStang("ANNAT")} />
              </div>
            </div>
          </>
        ) : null}
      </div>
    );
  }

  return (
    <fieldset data-bostadsdel="">
      <legend className="font-granssnitt text-sm text-text-sekundar">{BOSTADSDEL_FRAGA}</legend>
      {/* Tva axlar med namn: rum och platser, delar och system
          (docs/design.md, "Lösningen är att namnge axlarna, inte att välja
          en"). Annat for sig under bada, eftersom det inte hor till nagon.

          Grupprubrikerna ar etiketter, inte rubriker (docs/design.md, "Vad
          projektet rörde"): samma storlek, vikt och farg som fragan, aldrig
          under golvet pa 14 px. Ordningen bars av avstandet – tatt ned till
          knapparna (mb-1.5), dubbelt sa mycket luft ovanfor (mt-3), ocksa
          for den forsta gruppen under fragan, som darfor saknar egen
          marginal. Matt i
          tester/bostadsdel-fraga-layout.test.ts. */}
      {grupper.map((g) => (
        <div key={g.grupp} role="group" aria-labelledby={`bostadsdel-${g.grupp}`} className="mt-3">
          <p id={`bostadsdel-${g.grupp}`} className="mb-1.5 font-granssnitt text-sm text-text-sekundar">
            {g.rubrik}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {g.knappar.map((del) => (
              <Kortval key={del} vald={valda.has(del)} text={BOSTADSDEL_ETIKETT[del]} onClick={() => vaxla(del)} />
            ))}
          </div>
        </div>
      ))}
      {/* Annat skiljs fran den sista gruppen minst lika starkt som
          grupperna skiljs fran varandra (docs/design.md, "Vad projektet
          rörde"): hela gruppgransen, alltsa luften ovanfor en grupprubrik
          (mt-3), rubrikens egen rad (1lh i text-sm, rubrikens storlek) och
          luften under den (mb-1.5). Med bara mt-3 lag knappen 12 px under
          Fonster mot 8 px inne i gruppen – fyra pixlar ar ingen grans.
          Relationen mats i tester/bostadsdel-fraga-layout.test.ts; andras
          avstanden ovanfor faller provet tills det har foljer med. */}
      <div className="mt-[calc(theme(spacing.3)+1lh+theme(spacing[1.5]))] grid grid-cols-2 gap-2 text-sm">
        <Kortval vald={valda.has("ANNAT")} text={BOSTADSDEL_ETIKETT.ANNAT} onClick={() => vaxla("ANNAT")} />
      </div>
      {annatFalt}
      {/* Att den ar frivillig ska synas: under ett falt med stjarna ser de
          tva annars ut som ett set (docs/design.md, "Och att den är frivillig
          måste synas"). Samma form som motiveringsfaltets hjalptext. */}
      <p className={`mt-1 ${HJALPTEXT_KLASS}`}>{BOSTADSDEL_VALFRITT}</p>

      {doldaFalt}
    </fieldset>
  );
}

/** En liten valknapp i arket: ett tryck valjer, eller tar bort ett val. */
function Valknapp({
  vald,
  text,
  onClick,
  forsta = false,
}: {
  vald: boolean;
  text: string;
  onClick: () => void;
  /** Far fokus nar arket oppnas. */
  forsta?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={vald}
      autoFocus={forsta}
      onClick={onClick}
      className={[
        "min-h-[44px] rounded-full border px-4 py-2 font-granssnitt text-sm text-text-primar transition-colors",
        vald ? "border-text-primar bg-yta-nedsankt" : "border-linje hover:border-text-dampad",
      ].join(" ")}
    >
      {text}
    </button>
  );
}
