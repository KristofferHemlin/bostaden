"use client";

// Den klistrade knappen pa telefon (docs/design.md, Landningssidan, "Den
// klistrade knappen på telefon"). Syns bara under md:, och bara nar hjaltens
// knapp har rullat ut ur bilden; doljs igen nar slutbandet eller sidfoten
// syns, eftersom de har en egen knapp. Medan den ar dold ar den dold ocksa for
// upplasare och tangentbord.
//
// Elementen hittas pa sina data-attribut: [data-hjaltens-knapp] och
// [data-dolj-klister]. Utan IntersectionObserver visas den aldrig.

import Link from "next/link";
import { useEffect, useState } from "react";
import { KLISTER } from "@/innehall/landningssida";
import { LANDNINGSKNAPP_LITEN_KLASS, Pil } from "./landningssida-knapp";

export function KlistradKnapp() {
  const [syns, setSyns] = useState(false);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const hjaltensKnapp = document.querySelector("[data-hjaltens-knapp]");
    const doljande = [...document.querySelectorAll("[data-dolj-klister]")];
    if (!hjaltensKnapp) return;

    let hjaltenSyns = true;
    const synligaDoljande = new Set<Element>();
    const satt = () => setSyns(!hjaltenSyns && synligaDoljande.size === 0);

    const hjalten = new IntersectionObserver((poster) => {
      for (const p of poster) hjaltenSyns = p.isIntersecting;
      satt();
    });
    hjalten.observe(hjaltensKnapp);

    const slutet = new IntersectionObserver((poster) => {
      for (const p of poster) {
        if (p.isIntersecting) synligaDoljande.add(p.target);
        else synligaDoljande.delete(p.target);
      }
      satt();
    });
    for (const el of doljande) slutet.observe(el);

    return () => {
      hjalten.disconnect();
      slutet.disconnect();
    };
  }, []);

  return (
    <div
      data-klister=""
      data-syns={syns ? "" : undefined}
      aria-hidden={!syns}
      className={`fixed inset-x-3 bottom-3 z-20 flex items-center gap-3 rounded-full border border-linje bg-yta-upphojd py-1.5 pl-[18px] pr-1.5 shadow-[0_16px_40px_-12px_color-mix(in_srgb,var(--text-primar)_33%,transparent)] transition-transform duration-[250ms] ease-out md:hidden motion-reduce:transition-none ${
        syns ? "translate-y-0" : "translate-y-[140%]"
      }`}
    >
      <p className="flex-1 font-granssnitt text-sm leading-tight text-text-sekundar">
        <b className="block text-[15px] font-semibold text-text-primar">{KLISTER.fet}</b> {KLISTER.text}
      </p>
      <Link
        href="/registrera"
        tabIndex={syns ? undefined : -1}
        className={LANDNINGSKNAPP_LITEN_KLASS}
      >
        {KLISTER.knapp}
        <Pil />
      </Link>
    </div>
  );
}
