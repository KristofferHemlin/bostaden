// Raden under ett delvis kopplat kvitto i "Välj bland dina kvitton"
// (docs/design.md, "Ett delvis kopplat kvitto"): vad som redan hor till andra
// projekt, och vad det har projektet far om kvittot valjs.
// tester/delvis-kopplat-kvitto.test.ts laser lydelsen ur designfilen.

import { formateraKronor } from "@/lib/format";

/** "Badrum", "Badrum och Altan", "Badrum, Altan och Kök". */
export function uppraknadMedOch(namn: readonly string[]): string {
  if (namn.length <= 1) return namn.join("");
  return `${namn.slice(0, -1).join(", ")} och ${namn[namn.length - 1]}`;
}

export function delvisKoppladRad(hosAndra: number, projekt: readonly string[], fritt: number): string {
  return `${formateraKronor(hosAndra)} hör redan till ${uppraknadMedOch(projekt)} · ${formateraKronor(fritt)} läggs till`;
}
