// Kortet "Så räknar Skatteverket förlusten/vinsten" under deklarationens
// kort (docs/design.md, "Så räknar Skatteverket resultatet"; CLAUDE.md,
// "Förlustens och vinstens del"). En forklaring i tre steg: hela
// resultatet, delen Skatteverket sjalv raknar fram, och vad som avgor
// skatten. Ingen "Förs till" och aldrig skatten i kronor.

import { Kort } from "@/components/skarm";
import { resultatetsDel } from "@/doman/resultatets-del";
import { PRELIMINART } from "@/lib/aterstar";
import { formateraKronor } from "@/lib/format";
import { formateraAndel } from "@/lib/samagande";
import {
  beloppenGallerHela,
  RESULTAT_HJALP,
  RESULTAT_RUBRIK,
  RESULTAT_STEG1,
  RESULTAT_STEG1_EGEN,
  RESULTAT_STEG1_GEMENSAM,
  RESULTAT_STEG2,
  RESULTAT_STEG3,
} from "@/lib/resultatets-del-text";

function Steg({ nr, children }: { nr: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent font-granssnitt text-sm font-medium text-yta-upphojd"
      >
        {nr}
      </span>
      <span data-steg="" className="pt-1 font-granssnitt text-sm text-text-primar">
        {children}
      </span>
    </li>
  );
}

export function ResultatetsDelKort({
  resultat,
  gemensamt = false,
  andel = null,
  egen = false,
  preliminart = false,
}: {
  /** Resultatet i oren som kortet ovanfor visar det, negativt for en forlust. */
  resultat: number | null;
  /** Talen ar hela bostadens, vid Gemensamma belopp. */
  gemensamt?: boolean;
  /** Hennes andel i procent, for meningen overst vid Gemensamma belopp. */
  andel?: number | null;
  /** Talen ar bara hennes andel, vid Bara min andel eller egna belopp. */
  egen?: boolean;
  preliminart?: boolean;
}) {
  const r = resultatetsDel(resultat);
  if (!r) return null;
  const tal = (oren: number) => (
    <b className={`font-medium tabular-nums ${preliminart ? "text-text-sekundar" : ""}`}>{formateraKronor(oren)}</b>
  );
  const [fore1, efter1] = (egen ? RESULTAT_STEG1_EGEN : gemensamt ? RESULTAT_STEG1_GEMENSAM : RESULTAT_STEG1)[r.slag];
  const [fore2, efter2] = RESULTAT_STEG2[r.slag];
  return (
    <Kort>
      <section data-resultatets-del={r.slag} className="p-4">
        <h2 className="font-granssnitt text-base font-medium text-text-primar">
          {RESULTAT_RUBRIK[r.slag]}
          {preliminart ? (
            <span className="ml-2 font-granssnitt text-sm font-normal text-text-sekundar">{PRELIMINART}</span>
          ) : null}
        </h2>
        {gemensamt && andel !== null ? (
          <p data-hela-bostaden="" className="mt-2 font-granssnitt text-sm font-medium text-text-primar">
            {beloppenGallerHela(r.slag, formateraAndel(andel))}
          </p>
        ) : null}
        <ol className="mt-3 space-y-3">
          <Steg nr={1}>
            {fore1}
            {tal(r.hela)}
            {efter1}
          </Steg>
          <Steg nr={2}>
            {fore2}
            {tal(r.del)}
            {efter2}
          </Steg>
          <Steg nr={3}>{RESULTAT_STEG3[r.slag]}</Steg>
        </ol>
        <p data-hjalp="" className="mt-3 font-granssnitt text-sm text-text-sekundar">
          {RESULTAT_HJALP[r.slag]}
        </p>
      </section>
    </Kort>
  );
}
