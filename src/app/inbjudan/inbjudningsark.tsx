"use client";

// Väntande inbjudan i ett ark (docs/design.md, samma rubrik; beslutat av
// Kristoffer 2026-12-18). Oppnas av raden pa oversikten och av "Visa länken
// igen" i Installningar, och ligger ovanpa sidan i stallet for att fallas ut
// dar raden star.
//
// Samma form som valkomstrutan (src/components/valkomstruta.tsx): mork
// genomskinlig bakgrund, ett ark nedifran pa telefon och ett centrerat kort pa
// dator, utan glid vid prefers-reduced-motion (.valkomst-ark i globals.css).
// En dialog med aria-modal: fokus i arket medan det ar oppet, Esc, krysset,
// Stäng och ett tryck pa bakgrunden stanger, och fokus gar tillbaka dit hon
// tryckte. Arket renderas i body, sa att ingen forfader med overflow eller
// transform kan klippa det.
//
// Arket oppnas innan servern svarat: rubriken star direkt, och grå ytor star
// dar koden och lanken kommer. Ingenting sager "Hämtar…".

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FALTFEL_KLASS } from "@/components/skarm";
import { Inbjudningskod } from "@/app/installningar/dela-bostaden";
import { visaInbjudanAction, type InbjudanResultat } from "./actions";

/** Arkets rubrik. */
export function inbjudningsarkRubrik(epost: string): string {
  return `Inbjudan till ${epost}`;
}
export const STANG = "Stäng";

export function Inbjudningsark({
  inbjudanId,
  epost,
  onStang,
}: {
  inbjudanId: string;
  epost: string;
  onStang: () => void;
}) {
  const [svar, setSvar] = useState<InbjudanResultat | null>(null);
  const rubrikId = useId();
  const arkRef = useRef<HTMLDivElement | null>(null);

  // Hamtar lanken och koden en gang, nar arket oppnas. Samma serveratgard som
  // forut; den skapar aldrig en ny inbjudan.
  useEffect(() => {
    let aktuell = true;
    const fd = new FormData();
    fd.set("inbjudan_id", inbjudanId);
    visaInbjudanAction({}, fd).then(
      (r) => aktuell && setSvar(r),
      () => aktuell && setSvar({ fel: "Länken gick inte att hämta. Försök igen." }),
    );
    return () => {
      aktuell = false;
    };
  }, [inbjudanId]);

  useEffect(() => {
    // Fokus till arket. Tillbaka dit hon tryckte lagger den som oppnade
    // arket, i onStang: Safari fokuserar inte en knapp vid ett tryck, sa det
    // som hade fokus fore arket ar inte alltid knappen.
    arkRef.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  function vidTangent(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      onStang();
      return;
    }
    if (e.key !== "Tab") return;
    // Fokusfallan, som i valkomstrutan.
    const fokuserbara = [
      ...(arkRef.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input") ?? []),
    ];
    if (fokuserbara.length === 0) return;
    const forsta = fokuserbara[0];
    const sista = fokuserbara[fokuserbara.length - 1];
    const aktiv = document.activeElement;
    if (e.shiftKey && (aktiv === forsta || !arkRef.current?.contains(aktiv))) {
      e.preventDefault();
      sista.focus();
    } else if (!e.shiftKey && (aktiv === sista || !arkRef.current?.contains(aktiv))) {
      e.preventDefault();
      forsta.focus();
    }
  }

  return createPortal(
    <InbjudningsarkYta
      epost={epost}
      svar={svar}
      rubrikId={rubrikId}
      arkRef={arkRef}
      onStang={onStang}
      onKeyDown={vidTangent}
    />,
    document.body,
  );
}

/** Arkets utseende, utan beteende: bakgrunden, arket och innehallet for ett
 *  svar (null medan det hamtas). Inbjudningsark ovan lagger den i body. */
export function InbjudningsarkYta({
  epost,
  svar,
  rubrikId,
  arkRef,
  onStang,
  onKeyDown,
}: {
  epost: string;
  svar: InbjudanResultat | null;
  rubrikId: string;
  arkRef?: React.Ref<HTMLDivElement>;
  onStang: () => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
}) {
  const hamtar = svar === null;

  return (
    <div
      data-inbjudningsark=""
      className="fixed inset-0 z-50 flex items-end justify-center bg-[color-mix(in_srgb,var(--text-primar)_55%,transparent)] sm:items-center sm:p-6"
      onMouseDown={(e) => {
        // Bara ett tryck pa sjalva bakgrunden, inte ett som borjar i arket.
        if (e.target === e.currentTarget) onStang();
      }}
      onKeyDown={onKeyDown}
    >
      <div
        ref={arkRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={rubrikId}
        aria-busy={hamtar}
        tabIndex={-1}
        className="valkomst-ark flex max-h-[92dvh] w-full flex-col gap-3 overflow-y-auto rounded-t-[22px] bg-yta-upphojd px-5 pb-6 pt-2.5 font-granssnitt text-sm outline-none sm:max-w-[420px] sm:rounded-[22px] sm:px-6 sm:pt-5"
      >
        <span aria-hidden className="mx-auto mb-1 h-[5px] w-10 shrink-0 rounded-full bg-sand sm:hidden" />
        <div className="flex items-start justify-between gap-3">
          <h2 id={rubrikId} className="min-w-0 break-words font-rubrik text-xl leading-tight text-text-primar">
            {inbjudningsarkRubrik(epost)}
          </h2>
          <button
            type="button"
            aria-label={STANG}
            onClick={onStang}
            className="-mr-2.5 -mt-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-xl text-text-sekundar hover:bg-yta-nedsankt hover:text-text-primar focus-visible:outline focus-visible:outline-2 focus-visible:outline-text-primar"
          >
            <span aria-hidden>✕</span>
          </button>
        </div>

        {hamtar ? (
          // De grå ytorna har samma platser som raden, koden, lanken, knappen och
          // raden under, sa att arket vaxer sa lite som mojligt nar svaret kommer
          // (uppmatt vid 390 px: 662 px med de grå ytorna, 704 med koden).
          <div aria-hidden className="flex animate-pulse flex-col gap-3 motion-reduce:animate-none" data-skelett="">
            <div className="h-10 rounded-lg bg-yta-nedsankt" />
            <div className="mx-auto aspect-square w-full max-w-[240px] rounded-lg bg-yta-nedsankt" />
            <div className="h-12 rounded-lg bg-yta-nedsankt" />
            <div className="h-12 rounded-full bg-yta-nedsankt" />
            <div className="h-10 rounded-lg bg-yta-nedsankt" />
          </div>
        ) : svar.ok ? (
          <Inbjudningskod resultat={svar} onKlar={onStang} utanKlar />
        ) : (
          <p role="alert" className={FALTFEL_KLASS}>
            {svar.fel ?? "Länken gick inte att hämta. Försök igen."}
          </p>
        )}

        <button
          type="button"
          onClick={onStang}
          className="flex min-h-[44px] w-full items-center justify-center rounded-full font-granssnitt text-base text-text-primar underline underline-offset-[3px]"
        >
          {STANG}
        </button>
      </div>
    </div>
  );
}
