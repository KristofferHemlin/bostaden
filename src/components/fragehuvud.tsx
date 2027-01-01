// Raknaren och stapeln over varje fraga i deklarationsforslaget (docs/design.md,
// "En räknare på alla frågor", Kristoffer 2027-01-01). En komponent och en
// plats, direkt under tillbakalanken, ocksa pa de fragor som har en egen sida.

import { fragaNavAv } from "@/lib/deklaration-text";
import type { Fragenummer } from "@/lib/fragans-nummer";

export function Fragehuvud({ nr, av }: Fragenummer) {
  const text = fragaNavAv(nr, av);
  return (
    <div className="mb-3 flex items-center gap-3 px-1" data-fragehuvud="">
      <span className="whitespace-nowrap font-granssnitt text-sm text-text-sekundar" data-fraga-nr="">
        {text}
      </span>
      <div
        className="h-2 flex-1 overflow-hidden rounded-full bg-yta-nedsankt"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={av}
        aria-valuenow={nr}
        aria-label={text}
      >
        <div className="h-full bg-sand-mork" style={{ width: `${(nr / av) * 100}%` }} />
      </div>
    </div>
  );
}
