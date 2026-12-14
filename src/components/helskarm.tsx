"use client";

// Ett lager over hela sidan i samma form som Nytt kvitto (docs/design.md,
// "Inställningssidan, ny form"): topprad med Avbryt till vanster och titeln i
// mitten, ingen flikrad, innehallet i samma kolumn och en fast fot som
// anroparen lagger i sitt formular (FastFot i src/components/kvitto/topprad.tsx).
//
// Ett lager och inte en egen adress: sidans data och tillbakaparameter ligger
// kvar, och det som sparas gar samma vag som forut. Lagret ligger under
// fragerutorna (z-50), sa att "Osparade ändringar" och rutan om underlaget
// syns ovanpa det. Det ar en skarm och ingen dialog, som Nytt kvitto: ingen
// role="dialog", sa att den enda dialogen pa sidan ar den som fragar nagot.

import { useEffect, useId, type ReactNode } from "react";
import { KOLUMN_KLASS } from "@/components/skarm";
import { Topprad } from "@/components/kvitto/topprad";

export function Helskarm({
  titel,
  avbryt,
  steg,
  children,
}: {
  titel: string;
  avbryt: ReactNode;
  steg?: ReactNode;
  children: ReactNode;
}) {
  const titelId = useId();
  // Sidan bakom ska inte rulla medan lagret ar oppet.
  useEffect(() => {
    const forut = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = forut;
    };
  }, []);
  return (
    <section
      aria-labelledby={titelId}
      className="fixed inset-0 z-40 overflow-y-auto bg-yta-bas"
      data-helskarm=""
    >
      <Topprad titel={titel} titelId={titelId} avbryt={avbryt} steg={steg} />
      <div className={`${KOLUMN_KLASS} px-4 pb-32 pt-4 sm:pt-6`}>{children}</div>
    </section>
  );
}
