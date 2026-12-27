"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { VAGEN_IN_PRIMARKNAPP } from "@/components/vagen-in";
import { forsokBorjaInskickning } from "@/lib/dubbelinskick";
import {
  AVSTANGNING_FEL_RAD,
  AVSTANGNING_FEL_RUBRIK,
  AVSTANGNING_FORSOK_IGEN,
  AVSTANGT_ANGRA,
  AVSTANGT_KNAPP,
  AVSTANGT_RAD,
  AVSTANGT_RUBRIK,
  STANGER_AV,
} from "@/lib/paminnelser/texter";
import { stangAvPaminnelserna } from "./actions";

type Lage = "stanger" | "klart" | "fel";

export function Avstangning({ nyckel }: { nyckel: string }) {
  const [lage, setLage] = useState<Lage>("stanger");
  const sparr = useRef(false);

  const stang = useCallback(async () => {
    if (!forsokBorjaInskickning(sparr)) return;
    setLage("stanger");
    let ok = false;
    try {
      ok = (await stangAvPaminnelserna(nyckel)).ok;
    } catch {
      ok = false;
    }
    sparr.current = false;
    setLage(ok ? "klart" : "fel");
  }, [nyckel]);

  useEffect(() => {
    void stang();
  }, [stang]);

  if (lage === "stanger") {
    return (
      <p role="status" className="font-granssnitt text-base text-text-sekundar">
        {STANGER_AV}
      </p>
    );
  }
  const klart = lage === "klart";
  return (
    <div role={klart ? "status" : "alert"} data-avstangning={lage}>
      <h1 className="font-rubrik text-[28px] leading-tight text-text-primar">
        {klart ? AVSTANGT_RUBRIK : AVSTANGNING_FEL_RUBRIK}
      </h1>
      <p className="mt-3 font-granssnitt text-base text-text-sekundar">{klart ? AVSTANGT_RAD : AVSTANGNING_FEL_RAD}</p>
      {klart ? <p className="mt-3 font-granssnitt text-base text-text-sekundar">{AVSTANGT_ANGRA}</p> : null}
      {klart ? (
        <a href="/" className={`${VAGEN_IN_PRIMARKNAPP} mt-6`}>
          {AVSTANGT_KNAPP}
        </a>
      ) : (
        <button type="button" onClick={stang} className={`${VAGEN_IN_PRIMARKNAPP} mt-6`}>
          {AVSTANGNING_FORSOK_IGEN}
        </button>
      )}
    </div>
  );
}
