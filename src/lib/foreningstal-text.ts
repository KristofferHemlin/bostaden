// Lydelserna for bostadsrattens foreningstal (docs/design.md, "Föreningens
// tal" under "Deklarationsresan"). En kalla i koden; provet
// tester/foreningstal-lydelser.test.ts haller dem lika med designfilen.

import type { TillskottSkal } from "@/doman/foreningstal";
import { formateraKronor } from "@/lib/format";

export const STEGETS_RUBRIK = "Föreningen";
export const FRAGA_FOND_FORSALJNING = "Fanns det pengar i den inre reparationsfonden när du sålde?";
export const HJALP_FOND_FORSALJNING =
  "En del föreningar sparar pengar per lägenhet till renoveringar inne i den. Beloppet står i mäklarens avräkning eller i föreningens besked.";
export const FRAGA_FOND_KOP = "Fanns det pengar i fonden när du köpte?";
export const HJALP_FOND_KOP = "Det står i köpekontraktet eller i föreningens besked från när du köpte.";
export const HJALP_FOND_KOP_KOPTE_IN = "Det som hörde till din andel, den dag du köpte den.";
export const KORTVAL_JA = "Ja";
export const KORTVAL_NEJ_FOND = "Nej, ingen fond";
export const KORTVAL_VET_INTE = "Jag vet inte än";
export const FALTET = "Belopp i kronor";
export const FOND_JA_UTAN_BELOPP = "Ange beloppet. Fanns ingen fond, välj Nej.";
export const FOND_FORSALJNING_FOR_STOR = "Fonden kan inte vara lika stor som försäljningspriset.";
export const FOND_KOP_FOR_STOR = "Fonden kan inte vara lika stor som köpeskillingen.";
export const FRAGA_TILLSKOTT = "Har du betalat kapitaltillskott till föreningen?";
export const HJALP_TILLSKOTT =
  "Pengar du betalat direkt till föreningen utöver avgiften, till exempel för att betala av lån eller till en stor ombyggnad av huset.";
export const UNDER_LISTAN =
  "Bara tillskott till amortering eller till ny-, till- eller ombyggnad räknas. Står ett belopp förifyllt i Skatteverkets e-tjänst, jämför med det.";
export const KORTVAL_NEJ = "Nej";
export const KORTVAL_DET_AR_ALLA = "Det är alla";
export const LAGG_TILL = "Lägg till ett tillskott";
export const FALTET_BETALDAG = "Betaldag";
export const TILLSKOTT_UTAN_BELOPP = "Ange beloppet för tillskottet.";
export const TILLSKOTT_UTAN_BETALDAG = "Ange dagen du betalade.";
export const JA_UTAN_TILLSKOTT = "Lägg till minst ett tillskott, eller välj Nej.";
export const TA_BORT = "Ta bort";
export const UNDER_VET_INTE = "Frågan står kvar på startsidan och i deklarationen.";
export const RAD_FOND_FORSALJNING = "Inre reparationsfonden när du sålde";
export const RAD_FOND_KOP = "Inre reparationsfonden när du köpte";
export const RAD_TILLSKOTT = "Kapitaltillskott till föreningen";
export const KORT_TILLSKOTT = "Kapitaltillskott";
export const KORT_FOND_FORSALJNING = "Inre fond vid försäljningen";
export const KORT_FOND_KOP = "Inre fond vid köpet";
export const UNDER_KORTET =
  "Fonden vid försäljningen dras från försäljningspriset och fonden vid köpet från inköpspriset, som Skatteverket räknar.";
export const STARTSIDAN_UNDERRAD = "Beloppen räknas fram när frågorna är besvarade.";
export const STARTSIDAN_ALLA = "Alla frågor";
export const INSTALLNINGAR_INGA = "Inga";
export const INSTALLNINGAR_FALT_FOND_KOP = "Inre reparationsfond när du köpte";
export const VALJ_JA_ELLER_NEJ = "Välj Ja eller Nej.";

export const SKALEN: Record<TillskottSkal, string> = {
  fore_tilltradet: "Räknas inte: före tillträdet",
  efter_forsaljningen: "Räknas inte: efter försäljningen",
  fore_1974: "Räknas inte: före 1974",
};

/** "2 tillskott · 40 000 kr" */
export function installningarnasRad(antal: number, summa: number): string {
  return `${antal} tillskott · ${formateraKronor(summa)}`;
}
