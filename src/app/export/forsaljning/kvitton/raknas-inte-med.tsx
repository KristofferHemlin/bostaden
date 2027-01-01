"use client";

// Kvittona hon valt att inte rakna med, som en hopfalld rad under Återstår
// (docs/design.md, "Återstår"; Kristoffer 2026-12-26). De ar inte kvar att
// gora – svaret ar givet och talen ar fardiga (CLAUDE.md, "Kvittona efter
// försäljningen") – sa de star inte i Återstår, och raden ar dampad. Ett tryck
// faller ut kvittona pa samma stalle, med "Räkna med det igen" pa varje rad.
// Samma action som kvittofragan och sorteringen (sparaRaknasInteMed).

import { SidansBostad } from "@/components/sidans-bostad";
import Link from "next/link";
import { useActionState } from "react";
import { sparaRaknasInteMed, type DeklarationssvarResultat } from "@/app/export/deklaration-actions";
import {
  RAKNA_MED_DET_IGEN,
  RAKNAS_INTE_MED,
  RAKNAS_INTE_MED_INLEDNING,
  raknasInteMedAntal,
} from "@/lib/deklaration-text";
import { formateraKronor } from "@/lib/format";

export interface BortvaltKvitto {
  kostnadId: string;
  namn: string;
  /** "BAUHAUS GÖTEBORG · 2023-03-02", eller bara datumet nar namnet redan
   *  ar leverantoren. */
  underrad: string;
  /** Oren, eller null for ett utkast. */
  belopp: number | null;
  /** Kvittots sida, eller utkastet. */
  href: string;
}

const START: DeklarationssvarResultat = {};

function RaknaMedIgen({ kostnadId, namn }: { kostnadId: string; namn: string }) {
  const [resultat, action, pagar] = useActionState(sparaRaknasInteMed, START);
  return (
    <form action={action}>
      <input type="hidden" name="kostnad" value={kostnadId} />
      <input type="hidden" name="raknas_inte_med" value="angra" />
      <button
        type="submit"
        disabled={pagar}
        className="inline-flex min-h-[44px] items-center font-granssnitt text-sm text-text-primar underline underline-offset-2 disabled:opacity-60"
      >
        {RAKNA_MED_DET_IGEN}
        <span className="sr-only"> {namn}</span>
      </button>
      {resultat.fel ? (
        <p role="alert" className="font-granssnitt text-sm text-accent">
          {resultat.fel}
        </p>
      ) : null}
      <SidansBostad />
    </form>
  );
}

export function RaknasInteMedKort({ kvitton }: { kvitton: BortvaltKvitto[] }) {
  // Summan av de belopp som finns. Har inget av kvittona ett belopp star
  // bara antalet – aldrig 0 kr for ett tal som saknas (docs/design.md, "Ett
  // projekt utan kvitton visar inget belopp, och aldrig 0 kr").
  const kanda = kvitton.filter((k) => k.belopp !== null);
  const summa = kanda.reduce((s, k) => s + (k.belopp ?? 0), 0);
  return (
    <details data-raknas-inte-med="" className="group px-4 py-1 font-granssnitt text-sm text-text-sekundar">
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span>{RAKNAS_INTE_MED}</span>
        <span className="flex items-center gap-2.5 tabular-nums">
          <span data-raknas-inte-med-summa="">
            {kanda.length > 0
              ? `${raknasInteMedAntal(kvitton.length)} · ${formateraKronor(summa)}`
              : raknasInteMedAntal(kvitton.length)}
          </span>
          <svg
            aria-hidden
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="transition-transform group-open:rotate-180"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </span>
      </summary>
      <p className="mt-0.5">{RAKNAS_INTE_MED_INLEDNING}</p>
      <ul className="mt-2 divide-y divide-linje border-t border-linje pb-2">
        {kvitton.map((k) => (
          <li key={k.kostnadId} className="flex items-baseline justify-between gap-3 pt-2">
            <span className="min-w-0">
              <Link
                href={k.href}
                className="block break-words text-text-primar underline hover:text-accent-mork"
              >
                {k.namn}
              </Link>
              {k.underrad ? <span className="mt-0.5 block">{k.underrad}</span> : null}
              <RaknaMedIgen kostnadId={k.kostnadId} namn={k.namn} />
            </span>
            {k.belopp !== null ? (
              <span className="shrink-0 tabular-nums text-text-primar">{formateraKronor(k.belopp)}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </details>
  );
}
