"use client";

// Valkomstrutan efter registreringen (docs/design.md, "Välkomstrutan efter
// registreringen", beslutat av Kristoffer 2026-12-13). Visas en enda gang,
// direkt efter att "Spara bostad" lyckats: oversikten renderar den nar
// registreringens kaka finns (src/lib/valkomst.ts), och rutan tar bort kakan
// i samma stund den monteras – sa varken en omladdning, en ny flik eller nasta
// inloggning ser den igen.
//
// En dialog med aria-modal: fokus pa primarknappen nar den oppnas, och fokus
// stannar i rutan tills den stangs (Tab och Skift+Tab gar runt). Esc, ett tryck
// pa bakgrunden och "Inte nu" stanger. Pa telefon ett ark som glider upp
// nedifran, pa dator ett centrerat kort; vid prefers-reduced-motion glider
// ingenting (src/app/globals.css, .valkomst-ark).

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Arstidsbild } from "@/components/paminnelser/arstidsval";
import { PRIMARKNAPP_KLASS } from "@/components/skarm";
import type { Arstid } from "@/lib/paminnelser/regler";
import { valkomstRadMedPaminnelse } from "@/lib/paminnelser/texter";
import { glomValkomsten } from "@/lib/valkomst";

export const VALKOMST_RUBRIK = "Välkommen till Kvittobo!";
export const VALKOMST_RAD = "Bostaden är sparad. Börja med kvittot du har närmast till hands.";

/** `paminnelse`: den forsta paminnelsen hon bett om i steget fore. Da visas
 *  arstidens bild i stallet for bocken, och raden sager manaden. */
export function Valkomstruta({ paminnelse = null }: { paminnelse?: { arstid: Arstid; manad: string } | null }) {
  const [oppen, setOppen] = useState(true);
  const rubrikId = useId();
  const radId = useId();
  const rutaRef = useRef<HTMLDivElement | null>(null);
  const primarRef = useRef<HTMLAnchorElement | null>(null);

  // Kakan glomms nar rutan visas, inte nar den stangs: den ska visas en gang,
  // ocksa for den som laddar om i stallet for att stanga.
  useEffect(() => {
    glomValkomsten();
  }, []);

  useEffect(() => {
    if (!oppen) return;
    primarRef.current?.focus();
    // Sidan bakom rullar inte medan rutan ar oppen.
    const forut = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = forut;
    };
  }, [oppen]);

  if (!oppen) return null;

  function stang() {
    setOppen(false);
  }

  function vidTangent(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      stang();
      return;
    }
    if (e.key !== "Tab") return;
    // Fokusfallan: Tab fran sista gar till forsta, Skift+Tab fran forsta till
    // sista.
    const fokuserbara = [
      ...(rutaRef.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])") ?? []),
    ];
    if (fokuserbara.length === 0) return;
    const forsta = fokuserbara[0];
    const sista = fokuserbara[fokuserbara.length - 1];
    const aktiv = document.activeElement;
    if (e.shiftKey && (aktiv === forsta || !rutaRef.current?.contains(aktiv))) {
      e.preventDefault();
      sista.focus();
    } else if (!e.shiftKey && (aktiv === sista || !rutaRef.current?.contains(aktiv))) {
      e.preventDefault();
      forsta.focus();
    }
  }

  return (
    <div
      data-valkomst=""
      className="fixed inset-0 z-50 flex items-end justify-center bg-[color-mix(in_srgb,var(--text-primar)_55%,transparent)] sm:items-center sm:p-6"
      onMouseDown={(e) => {
        // Bara ett tryck pa sjalva bakgrunden, inte ett som borjar i rutan.
        if (e.target === e.currentTarget) stang();
      }}
      onKeyDown={vidTangent}
    >
      <div
        ref={rutaRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={rubrikId}
        aria-describedby={radId}
        className="valkomst-ark flex w-full flex-col items-center rounded-t-[22px] bg-yta-upphojd px-6 pb-8 pt-8 text-center sm:max-w-[420px] sm:rounded-[22px] sm:pb-7"
      >
        {paminnelse ? (
          <Arstidsbild arstid={paminnelse.arstid} className="h-[150px] rounded-[14px]" />
        ) : (
          <span
            aria-hidden
            className="grid h-14 w-14 place-items-center rounded-full bg-bg-klart text-2xl font-bold text-text-klart"
          >
            ✓
          </span>
        )}
        <h2 id={rubrikId} className="mt-4 font-rubrik text-2xl text-text-primar">
          {VALKOMST_RUBRIK}
        </h2>
        <p id={radId} className="mt-2 max-w-[320px] font-granssnitt text-base text-text-sekundar">
          {paminnelse ? valkomstRadMedPaminnelse(paminnelse.manad) : VALKOMST_RAD}
        </p>
        {/* Samma vag som oversiktens knapp. */}
        <Link ref={primarRef} href="/kostnad/nytt?fran=/" className={`${PRIMARKNAPP_KLASS} mt-6`}>
          Lägg till kvitto
        </Link>
        <button
          type="button"
          onClick={stang}
          className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-full font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar"
        >
          Inte nu
        </button>
      </div>
    </div>
  );
}
