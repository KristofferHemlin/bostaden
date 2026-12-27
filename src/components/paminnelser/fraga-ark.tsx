"use client";

// Fragan om mejlen i ett ark (beslutat av Kristoffer 2026-12-27): en gang efter
// ett sparat kvitto for den som inte har svarat. Bada svaren stanger arket utan
// bekraftelse; att stanga det med krysset ar inget svar.

import { useEffect, useRef, useState } from "react";
import { arketHarVisats, svaraOmMejlen } from "@/app/paminnelser/actions";
import { Ark, ARK_TEXTKNAPP_KLASS } from "@/components/ark";
import { FALTFEL_KLASS, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { forsokBorjaInskickning } from "@/lib/dubbelinskick";
import { FRAGA_FINSTILT, FRAGA_JA, FRAGA_NEJ, FRAGA_RAD, FRAGA_RUBRIK, SVARET_SPARADES_INTE } from "@/lib/paminnelser/texter";
import { Fragan } from "./fragan";

export function PaminnelseArk() {
  // Arket ritas i body, som inte finns pa servern.
  const [lage, setLage] = useState<"omonterad" | "fragar" | "sparar" | "fel" | "stangd">("omonterad");
  const sparr = useRef(false);

  useEffect(() => {
    setLage("fragar");
    void arketHarVisats().catch(() => {});
  }, []);

  if (lage === "omonterad" || lage === "stangd") return null;

  async function svara(svar: "ja" | "nej") {
    if (!forsokBorjaInskickning(sparr)) return;
    setLage("sparar");
    let ok = false;
    try {
      ok = (await svaraOmMejlen({ svar, kalla: "ark" })).ok;
    } catch {
      ok = false;
    }
    sparr.current = false;
    setLage(ok ? "stangd" : "fel");
  }

  const sparar = lage === "sparar";
  return (
    <Ark rubrik={FRAGA_RUBRIK} onStang={() => setLage("stangd")} upptagen={sparar} data="paminnelsefraga">
      <p className="text-base text-text-sekundar">{FRAGA_RAD}</p>
      <Fragan />
      {lage === "fel" ? (
        <p role="alert" className={FALTFEL_KLASS}>
          {SVARET_SPARADES_INTE}
        </p>
      ) : null}
      <button type="button" disabled={sparar} onClick={() => svara("ja")} className={`${PRIMARKNAPP_KLASS} mt-1`}>
        {FRAGA_JA}
      </button>
      <button type="button" disabled={sparar} onClick={() => svara("nej")} className={ARK_TEXTKNAPP_KLASS}>
        {FRAGA_NEJ}
      </button>
      <p className="text-center text-sm text-text-sekundar">{FRAGA_FINSTILT}</p>
    </Ark>
  );
}
