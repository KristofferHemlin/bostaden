import { describe, expect, it } from "vitest";
import * as T from "@/lib/foreningstal-text";
import { fragansText } from "@/lib/deklaration-text";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Lydelserna for bostadsrättens föreningstal (docs/design.md, "Föreningens
// tal"). Den väntade texten läses ur designfilen, inne i provet.

const AVSNITT = "#### Föreningens tal";

function lydelse(var_: string): string {
  const design = lasDesign();
  const start = design.indexOf(AVSNITT);
  if (start < 0) throw new Error(`design.md saknar avsnittet ${AVSNITT}`);
  const slut = design.indexOf("\n#### ", start + AVSNITT.length);
  const cell = lydelseITabellrad(design.slice(start, slut < 0 ? undefined : slut), var_);
  const m = cell.match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`raden "${var_}" i ${AVSNITT} har ingen citerad text`);
  return m[1];
}

describe("föreningens tal: koden säger det design.md säger", () => {
  it.each([
    ["Stegets rubrik", T.STEGETS_RUBRIK],
    ["Frågan om fonden när hon sålde", T.FRAGA_FOND_FORSALJNING],
    ["Hjälptexten, fonden när hon sålde", T.HJALP_FOND_FORSALJNING],
    ["Frågan om fonden när hon köpte", T.FRAGA_FOND_KOP],
    ["Hjälptexten, fonden när hon köpte", T.HJALP_FOND_KOP],
    ["Hjälptexten, fonden när hon köpte, den som köpt in sig", T.HJALP_FOND_KOP_KOPTE_IN],
    ["Kortvalet ja", T.KORTVAL_JA],
    ["Kortvalet nej, fonderna", T.KORTVAL_NEJ_FOND],
    ["Kortvalet vet inte", T.KORTVAL_VET_INTE],
    ["Fältet", T.FALTET],
    ["Ja utan belopp", T.FOND_JA_UTAN_BELOPP],
    ["Fonden vid försäljningen för stor", T.FOND_FORSALJNING_FOR_STOR],
    ["Fonden vid köpet för stor", T.FOND_KOP_FOR_STOR],
    ["Frågan om tillskott", T.FRAGA_TILLSKOTT],
    ["Hjälptexten, tillskott", T.HJALP_TILLSKOTT],
    ["Under listan", T.UNDER_LISTAN],
    ["Kortvalet nej, tillskott", T.KORTVAL_NEJ],
    ["Kortvalet med poster", T.KORTVAL_DET_AR_ALLA],
    ["Länken", T.LAGG_TILL],
    ["Fältet betaldag", T.FALTET_BETALDAG],
    ["Tillskott utan belopp", T.TILLSKOTT_UTAN_BELOPP],
    ["Tillskott utan betaldag", T.TILLSKOTT_UTAN_BETALDAG],
    ["Ja utan tillskott", T.JA_UTAN_TILLSKOTT],
    ["Skälet före tillträdet", T.SKALEN.fore_tilltradet],
    ["Skälet efter försäljningen", T.SKALEN.efter_forsaljningen],
    ["Skälet före 1974", T.SKALEN.fore_1974],
    ["Knappen ta bort", T.TA_BORT],
    ["Under Jag vet inte än", T.UNDER_VET_INTE],
    ["Checklistans rad, fonden när hon sålde", fragansText("fond_forsaljning", false)],
    ["Checklistans rad, fonden när hon köpte", fragansText("fond_kop", false)],
    ["Checklistans rad, tillskott", fragansText("kapitaltillskott", false)],
    ["Kortets rad, tillskott", T.KORT_TILLSKOTT],
    ["Kortets rad, fonden vid försäljningen", T.KORT_FOND_FORSALJNING],
    ["Kortets rad, fonden vid köpet", T.KORT_FOND_KOP],
    ["Under kortet, bostadsrätt", T.UNDER_KORTET],
    ["Startsidans rad under rubriken", T.STARTSIDAN_UNDERRAD],
    ["Startsidans sista rad vid fler än tre", T.STARTSIDAN_ALLA],
    ["Inställningarnas rad, exempel", T.installningarnasRad(2, 40_000 * 100)],
    ["Inställningarnas rad utan tillskott, besvarad", T.INSTALLNINGAR_INGA],
    ["Inställningarnas fält, fonden vid köpet", T.INSTALLNINGAR_FALT_FOND_KOP],
  ])("%s", (var_, kod) => {
    expect(kod.replace(/[  ]/g, " ")).toBe(lydelse(var_));
  });
});
