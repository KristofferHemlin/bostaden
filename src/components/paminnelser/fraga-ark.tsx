"use client";

// Fragan om paminnelser i ett ark (beslutat av Kristoffer 2026-12-27): en gang
// efter ett sparat kvitto for den som inte har svarat, och fran lanken "Välj
// när" i mejlet Kom igång. "Nej tack" ar ett nej; att stanga arket ar inget
// svar. Svaret laser inte om sidan, sa beskedet star kvar tills hon stanger.

import { useEffect, useRef, useState } from "react";
import { arketHarVisats, svaraOmPaminnelser } from "@/app/paminnelser/actions";
import { Ark, ARK_TEXTKNAPP_KLASS } from "@/components/ark";
import { FALTFEL_KLASS, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { forsokBorjaInskickning } from "@/lib/dubbelinskick";
import { glomFragan } from "@/lib/paminnelser/kaka";
import { ALLA_ARSTIDER, type Arstid } from "@/lib/paminnelser/regler";
import {
  FRAGA_FINSTILT,
  FRAGA_INGEN_VALD,
  FRAGA_JA,
  FRAGA_NEJ,
  FRAGA_RAD,
  FRAGA_RUBRIK_EFTER_KVITTO,
  FRAGA_RUBRIK_FRAN_MEJLET,
  jaRad,
  jaRubrik,
  KLAR_KNAPP,
  NEJ_RAD,
  NEJ_RUBRIK,
  SVARET_SPARADES_INTE,
} from "@/lib/paminnelser/texter";
import { Arstidsbild, Arstidsval, vaxla } from "./arstidsval";

type Lage =
  | { vy: "fragar"; fel: boolean }
  | { vy: "sparar" }
  | { vy: "ja"; arstid: Arstid; manad: string }
  | { vy: "nej" };

export function PaminnelseArk({ fran }: { fran: "kvitto" | "mejl" }) {
  const [oppen, setOppen] = useState(true);
  const [valda, setValda] = useState<Arstid[]>([...ALLA_ARSTIDER]);
  const [lage, setLage] = useState<Lage>({ vy: "fragar", fel: false });
  const sparr = useRef(false);
  // Arket ritas i body, som inte finns pa servern.
  const [monterad, setMonterad] = useState(false);

  useEffect(() => {
    setMonterad(true);
    if (fran === "mejl") glomFragan();
    else void arketHarVisats().catch(() => {});
  }, [fran]);

  if (!oppen || !monterad) return null;

  async function svara(svar: "ja" | "nej") {
    if (!forsokBorjaInskickning(sparr)) return;
    setLage({ vy: "sparar" });
    try {
      const r = await svaraOmPaminnelser({ svar, arstider: valda, kalla: "ark" });
      if (!r.ok) setLage({ vy: "fragar", fel: true });
      else setLage(r.forsta ? { vy: "ja", ...r.forsta } : { vy: "nej" });
    } catch {
      setLage({ vy: "fragar", fel: true });
    }
    sparr.current = false;
  }

  const stang = () => setOppen(false);

  if (lage.vy === "ja" || lage.vy === "nej") {
    return (
      <Ark rubrik={lage.vy === "ja" ? jaRubrik(lage.manad) : NEJ_RUBRIK} onStang={stang} data="paminnelsesvar">
        {lage.vy === "ja" ? <Arstidsbild arstid={lage.arstid} className="h-[150px] rounded-[14px]" /> : null}
        <p role="status" className="text-base text-text-sekundar">
          {lage.vy === "ja" ? jaRad(lage.manad) : NEJ_RAD}
        </p>
        <button type="button" onClick={stang} className={`${PRIMARKNAPP_KLASS} mt-2`}>
          {KLAR_KNAPP}
        </button>
      </Ark>
    );
  }

  const sparar = lage.vy === "sparar";
  return (
    <Ark
      rubrik={fran === "kvitto" ? FRAGA_RUBRIK_EFTER_KVITTO : FRAGA_RUBRIK_FRAN_MEJLET}
      onStang={stang}
      upptagen={sparar}
      data="paminnelsefraga"
    >
      <p className="text-base text-text-sekundar">{FRAGA_RAD}</p>
      <Arstidsval valda={valda} onVaxla={(a) => setValda((nu) => vaxla(nu, a))} />
      {lage.vy === "fragar" && lage.fel ? (
        <p role="alert" className={FALTFEL_KLASS}>
          {SVARET_SPARADES_INTE}
        </p>
      ) : null}
      <button
        type="button"
        disabled={sparar || valda.length === 0}
        onClick={() => svara("ja")}
        className={`${PRIMARKNAPP_KLASS} mt-1`}
      >
        {valda.length > 0 ? FRAGA_JA : FRAGA_INGEN_VALD}
      </button>
      <button type="button" disabled={sparar} onClick={() => svara("nej")} className={ARK_TEXTKNAPP_KLASS}>
        {FRAGA_NEJ}
      </button>
      <p className="text-center text-sm text-text-sekundar">{FRAGA_FINSTILT}</p>
    </Ark>
  );
}
