"use client";

// Väntande inbjudan i ett ark (docs/design.md, samma rubrik; beslutat av
// Kristoffer 2026-12-18). Oppnas av raden pa oversikten och av "Visa länken
// igen" i Installningar, och ligger ovanpa sidan i stallet for att fallas ut
// dar raden star.
//
// Arket sjalvt – bakgrunden, fokus, Esc, krysset och ett tryck pa bakgrunden
// – ar det delade i src/components/ark.tsx; Stäng langst ned stanger ocksa.
//
// Arket oppnas innan servern svarat: rubriken star direkt, och grå ytor star
// dar koden och lanken kommer. Ingenting sager "Hämtar…".

import { useEffect, useState } from "react";
import { ARK_TEXTKNAPP_KLASS, Ark, ArkYta, STANG } from "@/components/ark";
import { FALTFEL_KLASS } from "@/components/skarm";
import { Inbjudningskod } from "@/app/installningar/dela-bostaden";
import { visaInbjudanAction, type InbjudanResultat } from "./actions";

export { STANG };

/** Arkets rubrik. */
export function inbjudningsarkRubrik(epost: string): string {
  return `Inbjudan till ${epost}`;
}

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

  return (
    <Ark rubrik={inbjudningsarkRubrik(epost)} onStang={onStang} upptagen={svar === null} data="inbjudningsark">
      <Innehall svar={svar} onStang={onStang} />
    </Ark>
  );
}

/** Arkets utseende, utan beteende, for ett svar (null medan det hamtas). */
export function InbjudningsarkYta({
  epost,
  svar,
  rubrikId,
  onStang,
}: {
  epost: string;
  svar: InbjudanResultat | null;
  rubrikId: string;
  onStang: () => void;
}) {
  return (
    <ArkYta rubrik={inbjudningsarkRubrik(epost)} rubrikId={rubrikId} onStang={onStang} upptagen={svar === null} data="inbjudningsark">
      <Innehall svar={svar} onStang={onStang} />
    </ArkYta>
  );
}

function Innehall({ svar, onStang }: { svar: InbjudanResultat | null; onStang: () => void }) {
  return (
    <>
      {svar === null ? (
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
      <button type="button" onClick={onStang} className={ARK_TEXTKNAPP_KLASS}>
        {STANG}
      </button>
    </>
  );
}
