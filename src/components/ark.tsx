"use client";

// Arket ovanpa sidan (docs/design.md, "Väntande inbjudan i ett ark" och
// "Återkallelsen frågar först"): mork genomskinlig bakgrund, ett ark nedifran
// pa telefon och ett centrerat kort pa dator, utan glid vid
// prefers-reduced-motion (.valkomst-ark i globals.css). Samma form som
// valkomstrutan (src/components/valkomstruta.tsx).
//
// En dialog med aria-modal: fokus i arket medan det ar oppet, Esc, krysset
// och ett tryck pa bakgrunden stanger, och den som oppnade arket lagger
// fokus tillbaka i onStang – Safari fokuserar inte en knapp vid ett tryck, sa
// det som hade fokus fore arket ar inte alltid knappen. Arket renderas i
// body, sa att ingen forfader med overflow eller transform kan klippa det.

import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

export const STANG = "Stäng";

export function Ark({
  rubrik,
  onStang,
  upptagen = false,
  data,
  children,
}: {
  rubrik: ReactNode;
  onStang: () => void;
  /** aria-busy, medan innehallet hamtas. */
  upptagen?: boolean;
  /** Ett data-attribut pa bakgrunden, for att arket ska ga att hitta. */
  data?: string;
  children: ReactNode;
}) {
  const rubrikId = useId();
  const arkRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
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
    <ArkYta
      rubrik={rubrik}
      rubrikId={rubrikId}
      arkRef={arkRef}
      onStang={onStang}
      onKeyDown={vidTangent}
      upptagen={upptagen}
      data={data}
    >
      {children}
    </ArkYta>,
    document.body,
  );
}

/** Arkets utseende, utan beteende: bakgrunden, arket, rubriken med krysset och
 *  innehallet. Ark ovan lagger den i body. */
export function ArkYta({
  rubrik,
  rubrikId,
  arkRef,
  onStang,
  onKeyDown,
  upptagen = false,
  data,
  children,
}: {
  rubrik: ReactNode;
  rubrikId: string;
  arkRef?: React.Ref<HTMLDivElement>;
  onStang: () => void;
  onKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  upptagen?: boolean;
  data?: string;
  children: ReactNode;
}) {
  return (
    <div
      {...(data ? { [`data-${data}`]: "" } : {})}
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
        aria-busy={upptagen}
        tabIndex={-1}
        className="valkomst-ark flex max-h-[92dvh] w-full flex-col gap-3 overflow-y-auto rounded-t-[22px] bg-yta-upphojd px-5 pb-6 pt-2.5 font-granssnitt text-sm outline-none sm:max-w-[420px] sm:rounded-[22px] sm:px-6 sm:pt-5"
      >
        <span aria-hidden className="mx-auto mb-1 h-[5px] w-10 shrink-0 rounded-full bg-sand sm:hidden" />
        <div className="flex items-start justify-between gap-3">
          <h2 id={rubrikId} className="min-w-0 break-words font-rubrik text-xl leading-tight text-text-primar">
            {rubrik}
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
        {children}
      </div>
    </div>
  );
}

/** Textknappen langst ned i arket – Stäng eller Avbryt – 44 px hog. */
export const ARK_TEXTKNAPP_KLASS =
  "flex min-h-[44px] w-full items-center justify-center rounded-full font-granssnitt text-base text-text-primar underline underline-offset-[3px] disabled:opacity-50";
