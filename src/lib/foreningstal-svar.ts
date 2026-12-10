// Provningen av ett svar om den inre reparationsfonden (CLAUDE.md,
// "Bostadsrättens föreningstal"): Nej har inget belopp och sparar 0; Ja
// kraver ett belopp storre an noll och mindre an taket.

import { oreFranKronor } from "@/lib/format";
import { FOND_JA_UTAN_BELOPP, VALJ_JA_ELLER_NEJ } from "@/lib/foreningstal-text";

export type Fondsvar = { varde: number } | { fel: string };

export function tolkaFondsvar(
  val: string,
  text: string,
  grans: { tak: number | null; takFel: string },
): Fondsvar {
  if (val === "nej") return { varde: 0 };
  if (val !== "ja") return { fel: VALJ_JA_ELLER_NEJ };
  const belopp = oreFranKronor(text);
  if (belopp === null || !(belopp > 0)) return { fel: FOND_JA_UTAN_BELOPP };
  if (grans.tak !== null && belopp >= grans.tak) return { fel: grans.takFel };
  return { varde: belopp };
}
