"use client";

// En utestaende inbjudan pa startskarmen, som den som bjudit in ser den
// (docs/design.md, "Översikten, ny form", 2026-12-13): en kompakt rad med
// streckad kant, avatar med initialer, rubriken och den sekundara raden, och
// "Visa →". Den star kvar hogt upp sa att man minns att paminna. Hela raden
// ar tryckytan. Till 2026-12-13 hade den fragekortets form. Bakom pilen ligger lanken och QR-koden: samma
// vag som "Visa länken igen" i kortet Tillgang, och samma inbjudan –
// visaInbjudanAction hamtar den befintliga posten, skapar aldrig en ny.
//
// Formen ar gemensam, tonen ar det inte. Fragekortet staller en fraga till
// henne; det har ar ett pastaende om nagon annan. Ingen orange, ingen
// atgardsprick, ingen primarknapp. Kortet finns bara medan inbjudan ar
// utestaende, och ingenting ersatter det nar den besvarats.

import { useActionState, useState } from "react";
import { Avatar } from "@/components/oversikt/kompakt";
import { FALTFEL_KLASS, Kort } from "@/components/skarm";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { visaInbjudanAction, type InbjudanResultat } from "./actions";
import { Inbjudningskod } from "@/app/installningar/dela-bostaden";
import { OVERSIKT_INTE_MEJLAD, OVERSIKT_MEJLAD } from "@/lib/inbjudningsmejl-text";

/** "Inbjudan till x@y.se väntar på svar". */
export function vantandeInbjudanText(epost: string): string {
  return `Inbjudan till ${epost} väntar på svar`;
}

/** Raden till hoger, som oppnar koden och lanken. */
export const VISA = "Visa";

/** Den dampade raden under rubriken: om lanken har mejlats (docs/design.md,
 *  "Inbjudningsmejlet"). */
export function vantandeInbjudanRad(mejlad: boolean): string {
  return mejlad ? OVERSIKT_MEJLAD : OVERSIKT_INTE_MEJLAD;
}

export function VantandeInbjudan({ id, epost, mejlad }: { id: string; epost: string; mejlad: boolean }) {
  const [kod, visaKod, hamtar] = useActionState<InbjudanResultat, FormData>(visaInbjudanAction, {});
  const hanteraVisa = useForhindraDubbelinskick(hamtar);
  const [dold, setDold] = useState(false);

  if (kod.ok && !dold) {
    return (
      <Kort className="p-4 font-granssnitt text-sm">
        <Inbjudningskod resultat={kod} onKlar={() => setDold(true)} />
      </Kort>
    );
  }

  return (
    <form
      action={visaKod}
      onSubmit={(e) => {
        hanteraVisa(e);
        setDold(false);
      }}
    >
      <input type="hidden" name="inbjudan_id" value={id} />
      {/* Hela raden ar knappen – klickytan ar det man ser (docs/design.md,
          Listrader). */}
      <button
        type="submit"
        disabled={hamtar}
        data-vantande-inbjudan=""
        className="flex w-full items-center gap-3 rounded-xl border border-dashed border-sand-mork bg-yta-upphojd p-3.5 text-left outline-none transition-colors hover:bg-yta-nedsankt focus-visible:ring-2 focus-visible:ring-text-primar"
      >
        <Avatar epost={epost} />
        <span className="block min-w-0 flex-1 font-granssnitt">
          <span className="block break-words text-base font-medium text-text-primar">{vantandeInbjudanText(epost)}</span>
          <span className="mt-0.5 block text-sm text-text-sekundar">{hamtar ? "Hämtar…" : vantandeInbjudanRad(mejlad)}</span>
        </span>
        <span className="shrink-0 whitespace-nowrap font-granssnitt text-sm font-medium text-text-primar">
          {VISA} <span aria-hidden>→</span>
        </span>
      </button>
      {!kod.ok && kod.fel ? <p role="alert" className={`mt-1.5 ${FALTFEL_KLASS}`}>{kod.fel}</p> : null}
    </form>
  );
}
