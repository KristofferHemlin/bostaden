// Deklarationsforslaget ar ett val per person och forsaljning (docs/design.md,
// "Deklarationsförslaget"; CLAUDE.md, "Deklarationsförslaget är ett val",
// beslutat av Kristoffer 2026-12-31). Utan valet staller appen inga fragor,
// ber inte om sortering och raknar inte fram nagra belopp. Valet andrar
// aldrig ett tal – bara om fragorna visas.

import type { Deklaration } from "./deklarationer";

export type Forslagslage = "ej_startad" | "pagar" | "avslutad";

export interface Forslagsrad {
  /** "slut", eller delforsaljningens agarperiod-id. */
  forsaljning: string;
  avslutat_at: Date | null;
}

/** Laget for en forsaljning. En redan deklarerad delforsaljning ar avslutad,
 *  vad raden an sager: den har inga fragor. */
export function forslagslage(
  d: Pick<Deklaration, "id" | "lage">,
  rader: readonly Forslagsrad[],
): Forslagslage {
  const rad = rader.find((r) => r.forsaljning === d.id);
  if (!rad) return "ej_startad";
  return rad.avslutat_at !== null || d.lage === "redan_deklarerad" ? "avslutad" : "pagar";
}
