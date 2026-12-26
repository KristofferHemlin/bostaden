"use client";

// "Vilken del av bostaden?" (docs/design.md, "Vilken del av bostaden projektet
// rörde"). Efter namnet nar projektet skapas och i fas 2, och i projektets redigering – raden pa
// projektets sida ar nagot hon kan ratta, inte bara nagot hon matat in.
//
// Frivillig: ingen stjarna vid rubriken, och ingenting har kan stoppa att
// projektet sparas. Att den ar valfri sags i raden under korten, och i
// projektflodet i en tillsats vid etiketten (2026-12-18). Flerval med samma klickbara kort som fragetradet. Annat oppnar ett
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
  BOSTADSDEL_STEG_HJALP,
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

/** Tillsatsen vid etiketten i projektflodets forsta steg (docs/design.md,
 *  "Projektsidorna, ny form", Steg 1, 2026-12-18). */
const BOSTADSDEL_VALFRITT_ETIKETT = "Valfritt, välj gärna flera";

export function BostadsdelFraga({
  upplatelseform,
  initial = [],
  onAndring,
  lage = "knappar",
}: {
  /** "valknappar": sma valknappar som radbryts, och tillsatsen om att
   *  fragan ar valfri vid etiketten (projektflodets forsta steg,
   *  docs/design.md, "Projektsidorna, ny form"). "knappar": kort i tva
   *  kolumner och raden under (Vad och var). "steg": samma kort, men
   *  fragan som rubrik och hjalptexten under den, som ett eget steg i
   *  sorteringen. */
  lage?: "knappar" | "valknappar" | "steg";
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

  if (lage === "valknappar") {
    // Projektflodets forsta steg (docs/design.md, "Projektsidorna, ny form",
    // Steg 1, 2026-12-18): valen direkt under fragan som sma valknappar som
    // radbryts, i samma grupper och ordning som korten. Ett tryck valjer, ett
    // till tar bort; ingenting stangs, sa flera valjs i foljd. Etiketten bar
    // att fragan ar valfri, i stallet for raden under valen.
    return (
      <fieldset data-bostadsdel="">
        <legend data-bostadsdel-etikett="" className="font-granssnitt text-sm text-text-sekundar">
          {BOSTADSDEL_FRAGA} <span className="ml-1">{BOSTADSDEL_VALFRITT_ETIKETT}</span>
        </legend>
        {grupper.map((g) => (
          <div key={g.grupp} role="group" aria-labelledby={`bostadsdel-${g.grupp}`} className="mt-3">
            <p id={`bostadsdel-${g.grupp}`} className="mb-1.5 font-granssnitt text-sm text-text-sekundar">
              {g.rubrik}
            </p>
            <div className="flex flex-wrap gap-2">
              {g.knappar.map((del) => (
                <Valknapp key={del} vald={valda.has(del)} text={BOSTADSDEL_ETIKETT[del]} onClick={() => vaxla(del)} />
              ))}
            </div>
          </div>
        ))}
        {/* Annat skiljs fran grupperna som i kortlaget nedan. */}
        <div className="mt-[calc(theme(spacing.3)+1lh+theme(spacing[1.5]))] flex flex-wrap gap-2 text-sm">
          <Valknapp vald={valda.has("ANNAT")} text={BOSTADSDEL_ETIKETT.ANNAT} onClick={() => vaxla("ANNAT")} />
        </div>
        {annatFalt}
        {doldaFalt}
      </fieldset>
    );
  }

  const steg = lage === "steg";
  return (
    <fieldset data-bostadsdel="">
      {steg ? (
        <>
          <legend className="mb-1 font-rubrik text-xl text-text-primar">{BOSTADSDEL_FRAGA}</legend>
          <p className={HJALPTEXT_KLASS} data-bostadsdel-hjalp="">
            {BOSTADSDEL_STEG_HJALP}
          </p>
        </>
      ) : (
        <legend className="font-granssnitt text-sm text-text-sekundar">{BOSTADSDEL_FRAGA}</legend>
      )}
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
      {steg ? null : <p className={`mt-1 ${HJALPTEXT_KLASS}`}>{BOSTADSDEL_VALFRITT}</p>}

      {doldaFalt}
    </fieldset>
  );
}

/** En liten valknapp: ett tryck valjer, eller tar bort ett val. Ett valt val
 *  har en bock fore ordet, sa att valet inte bars bara av farg. */
function Valknapp({ vald, text, onClick }: { vald: boolean; text: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={vald}
      onClick={onClick}
      className={[
        "inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 py-2 font-granssnitt text-sm text-text-primar transition-colors",
        vald ? "border-text-primar bg-yta-nedsankt font-medium" : "border-linje hover:border-text-dampad",
      ].join(" ")}
    >
      {vald ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="h-3.5 w-3.5 shrink-0" data-bock="">
          <path d="m5 12 5 5 9-10" />
        </svg>
      ) : null}
      {text}
    </button>
  );
}
