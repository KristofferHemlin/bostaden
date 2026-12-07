import "server-only";
// Urvalet for skickfragan vid slutforsaljningen, hamtat pa ett stalle: sidan,
// forsaljningsflodets ordning och deklarationens checklista fragar om samma
// projekt (src/doman/skickfragan.ts).

import type { K6aIndata } from "@/doman/export-k6a";
import { projektSomSkickfraganGaller } from "@/doman/skickfragan";
import { projektLasarenAgde } from "@/lib/agarperioder";
import { hamtaUnderlagetsIndata } from "@/lib/underlagets-indata";

/**
 * Projekten bland `projektIder` som skickfragan galler for lasaren. Gar
 * berakningen inte att gora – en ogiltig andel i databasen – faller urvalet
 * tillbaka pa de projekt hon agde nagot av, som fore 2026-12-07: hellre en
 * fraga for mycket an en fraga som aldrig stalls.
 */
export async function projektSkickfraganGaller(
  bostadId: string,
  anvandareId: string,
  egenAndel: number | null,
  projektIder: readonly string[],
  indata?: K6aIndata,
): Promise<Set<string>> {
  const kalla = indata ?? (await hamtaUnderlagetsIndata(bostadId, egenAndel, anvandareId)).indata;
  try {
    const galler = projektSomSkickfraganGaller(kalla);
    return new Set(projektIder.filter((id) => galler.has(id)));
  } catch {
    const agda = await projektLasarenAgde(bostadId, anvandareId, projektIder);
    return agda ?? new Set(projektIder);
  }
}
