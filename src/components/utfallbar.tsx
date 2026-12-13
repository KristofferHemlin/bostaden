"use client";

// Innehall som falls ut pa plats (docs/design.md, "Projektsidorna, ny form"):
// "Visa alla svar" under projektets Frågorna och "Visa {n} till" under
// Kvittona. Det dolda star i sidan fran borjan, med attributet hidden tills
// det fallts ut: svaren finns kvar i dokumentet, for den som soker i sidan
// och for uppläsaren nar det fallts ut. Skalet har ingen layoutklass – i
// Tailwind 3 vinner .flex over [hidden]. Knappen byter text till sin
// motsats. Laget sparas inte – sidan oppnas hopfalld.

import { useState, type ReactNode } from "react";
import { ChevronNed } from "@/components/skarm";

export function Utfallbar({
  children,
  visaText,
  doljText,
}: {
  /** Det som ar dolt tills det fallts ut. */
  children: ReactNode;
  visaText: string;
  doljText: string;
}) {
  const [oppen, setOppen] = useState(false);
  return (
    <>
      <div hidden={!oppen} data-utfallbar="">
        {children}
      </div>
      <button
        type="button"
        aria-expanded={oppen}
        onClick={() => setOppen((o) => !o)}
        className="inline-flex min-h-[44px] items-center gap-1.5 self-start font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar"
      >
        {oppen ? doljText : visaText}
        <ChevronNed className={`h-4 w-4 transition-transform ${oppen ? "rotate-180" : ""}`} />
      </button>
    </>
  );
}
