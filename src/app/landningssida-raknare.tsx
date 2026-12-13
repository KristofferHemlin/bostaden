"use client";

// Raknaren pa landningssidan (docs/design.md, "Vad som står under vikningen",
// avsnitt 1). Ett reglage och fyra snabbval; utfallet ar beloppet ganger
// skattesatsen, avrundat till hundratal (sankning i src/innehall). Det
// forvalda beloppet och dess utfall renderas pa servern, sa att de star i
// HTML aven innan JavaScript kort.
//
// Utfallskortet ar morkt och star till hoger om reglaget fran md:, under det
// pa telefon. Knappen i det ar en av sidans fyra orange, och den gar som alla
// till /registrera.

import Link from "next/link";
import { useId, useState } from "react";
import { RAKNAREN, sankning } from "@/innehall/landningssida";
import { formateraKronor } from "@/lib/format";
import { LANDNINGSKNAPP_KLASS, Pil } from "./landningssida-knapp";

const kr = (kronor: number) => formateraKronor(kronor * 100);

export function Raknare() {
  const [belopp, setBelopp] = useState(RAKNAREN.forval);
  const id = useId();
  const reglage = `${id}-reglage`;
  const fotnot = `${id}-fotnot`;

  return (
    <>
      <div className="mt-9 grid gap-5 lg:grid-cols-[1.1fr_0.9fr] lg:gap-7">
        <div data-kort="" className="rounded-[22px] border border-linje bg-yta-bas p-6 sm:p-8">
          <label htmlFor={reglage} data-lydelse="" className="block font-granssnitt font-medium text-text-primar">
            {RAKNAREN.fraga}
          </label>
          <output
            htmlFor={reglage}
            data-raknarens-belopp=""
            className="mt-1.5 block font-rubrik text-[34px] font-semibold leading-tight text-text-primar sm:text-[40px]"
          >
            {kr(belopp)}
          </output>
          <input
            id={reglage}
            type="range"
            min={RAKNAREN.min}
            max={RAKNAREN.max}
            step={RAKNAREN.steg}
            value={belopp}
            onChange={(e) => setBelopp(Number(e.target.value))}
            aria-describedby={fotnot}
            aria-valuetext={kr(belopp)}
            className="mb-2 mt-5 h-7 w-full cursor-pointer accent-accent"
          />
          <div aria-hidden className="flex justify-between font-granssnitt text-sm text-text-sekundar">
            <span>{kr(RAKNAREN.min)}</span>
            <span>1,5 milj. kr</span>
          </div>
          <ul data-lydelse="lista" aria-label="Exempel" className="mt-5 flex flex-wrap gap-2">
            {RAKNAREN.snabbval.map((s) => (
              <li key={s.text}>
                <button
                  type="button"
                  aria-pressed={belopp === s.kronor}
                  onClick={() => setBelopp(s.kronor)}
                  className="min-h-[40px] rounded-full border border-linje bg-yta-upphojd px-3.5 font-granssnitt text-sm font-medium text-text-primar transition-colors hover:border-sand-mork aria-pressed:border-text-primar aria-pressed:bg-text-primar aria-pressed:text-yta-upphojd"
                >
                  {s.text}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col justify-between gap-5 rounded-[22px] bg-text-primar p-7 sm:p-8">
          <div aria-live="polite">
            <p data-lydelse="" className="font-granssnitt text-[15px] text-linje">
              {RAKNAREN.utfallEtikett}
            </p>
            <p
              data-raknarens-utfall=""
              className="mb-1.5 mt-2.5 font-rubrik text-[44px] font-semibold leading-none text-yta-upphojd lg:text-[60px]"
            >
              {kr(sankning(belopp))}
            </p>
            <p data-lydelse="" className="font-granssnitt text-[15px] text-linje">
              {RAKNAREN.villkor}
            </p>
          </div>
          <Link href="/registrera" data-lydelse="" className={`${LANDNINGSKNAPP_KLASS} self-start`}>
            {RAKNAREN.knapp}
            <Pil />
          </Link>
        </div>
      </div>
      <p id={fotnot} data-lydelse="" className="mt-4 max-w-[680px] font-granssnitt text-sm text-text-sekundar">
        {RAKNAREN.fotnot}
      </p>
    </>
  );
}
