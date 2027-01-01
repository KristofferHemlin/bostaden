// Lydelserna i kortet "Så räknar Skatteverket resultatet" (docs/design.md,
// samma rubrik). Talen satts in dar de star i designens exempel, och visas
// feta: darfor ar varje steg tre delar, text fore, tal och text efter.

import type { ResultatetsDel } from "@/doman/resultatets-del";

type Slag = ResultatetsDel["slag"];

export const RESULTAT_RUBRIK: Record<Slag, string> = {
  forlust: "Så räknar Skatteverket förlusten",
  vinst: "Så räknar Skatteverket vinsten",
};

/** [fore, efter] kring hela forlusten eller vinsten. */
export const RESULTAT_STEG1: Record<Slag, [string, string]> = {
  forlust: ["Skriv hela förlusten, ", ", på blanketten K5. Den förs vidare till ruta 8.5 i deklarationen."],
  vinst: ["Skriv hela vinsten, ", ", på blanketten K5. Den förs vidare till ruta 7.6 i deklarationen."],
};

/** Steg 1 nar talen ar bara hennes andel, vid Bara min andel eller egna
 *  belopp: "hela" kunde lasas som hela bostadens (beslutat av Kristoffer
 *  2026-12-27). */
export const RESULTAT_STEG1_EGEN: Record<Slag, [string, string]> = {
  forlust: ["Skriv din förlust, ", ", på blanketten K5. Den förs vidare till ruta 8.5 i deklarationen."],
  vinst: ["Skriv din vinst, ", ", på blanketten K5. Den förs vidare till ruta 7.6 i deklarationen."],
};

/** Steg 1 vid Gemensamma belopp: blanketten tar hela talet och andelen i
 *  procent, och bara hennes del fors vidare till rutan (Skatteverkets
 *  hjalptext till K5 och K6). */
export const RESULTAT_STEG1_GEMENSAM: Record<Slag, [string, string]> = {
  forlust: ["Skriv hela förlusten, ", ", och din andel i procent på blanketten K5. Skatteverket räknar ut din del, och den förs vidare till ruta 8.5."],
  vinst: ["Skriv hela vinsten, ", ", och din andel i procent på blanketten K5. Skatteverket räknar ut din del, och den förs vidare till ruta 7.6."],
};

/** Overst i kortet vid Gemensamma belopp: vems beloppen ar (Kristoffer
 *  2027-01-01). Den som laste hela bostadens vinst trodde att hon skulle
 *  skatta for hela. */
export function beloppenGallerHela(slag: Slag, andel: string): string {
  return `Beloppen gäller hela bostaden. ${slag === "vinst" ? "Du betalar bara skatt för din del" : "Du får bara göra avdrag för din del"}, ${andel}.`;
}

/** [fore, efter] kring delen. */
export const RESULTAT_STEG2: Record<Slag, [string, string]> = {
  forlust: ["Skatteverket drar själv av hälften: ", "."],
  vinst: ["Skatteverket beskattar själv 22/30 av den: ", "."],
};

export const RESULTAT_STEG3: Record<Slag, string> = {
  forlust:
    "Avdraget sänker skatten med 30 % på de första 100\u00a0000\u00a0kr och 21 % på resten. Hur mycket det blir för dig beror på resten av din deklaration, och Skatteverket räknar ut det.",
  vinst:
    "Skatten är 30 % av den delen. Har du förluster eller ränteutgifter samma år blir den lägre, och Skatteverket räknar ut det.",
};

export const RESULTAT_HJALP: Record<Slag, string> = {
  forlust:
    "Sänkningen kan inte bli större än den skatt du betalar samma år, och det som blir över går förlorat. Har du ränteavdrag blir den lägre. Har du kapitalvinster samma år, till exempel på aktier, dras avdraget från dem i stället.",
  vinst: "Begär du uppskov med vinsten räknas den på ett annat sätt, som appen inte räknar ut.",
};
