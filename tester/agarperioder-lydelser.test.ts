import { describe, expect, it } from "vitest";
import {
  ANNAT_STODS_INTE,
  FORE_DIN_TID_RUBRIK,
  FORE_DIN_TID_TEXT,
  FRAGA_HUR,
  FRAGA_NAR,
  HJALP_NAR,
  FRAGA_NYCKLAR,
  FRAGA_PRIS,
  KVAR_RUBRIK,
  SVAR_ANNAT,
  SVAR_KOP,
  SVAR_SAMMA_DAG,
  SVAR_SENARE,
  andelPaRaden,
  DELFORS_UTGIFTER,
  DELFORS_FORLUST,
  DELFORS_FORSALJNINGSPRIS,
  DELFORS_INKOPSPRIS,
  DELFORS_SKICK_FRAGA,
  delforsSkickHjalp,
  DELFORS_SAKNAS,
  DELFORS_VINST,
  blankettensIngress,
  FEL_FORE_TILLTRADET,
  FEL_HUR,
  FEL_NYCKLAR,
  FORKLARING_HUR,
  FORKLARING_NYCKLAR,
  INFO_HUR,
  INFO_NYCKLAR,
  kvarRad,
  olikaTillfallenText,
} from "@/lib/agarperioder-text";
import { deklarationensRubrik } from "@/lib/deklaration-text";
import { lasDesign } from "./_designtabell";

// Lydelserna för delägare som fick sina andelar vid olika tillfällen
// (docs/design.md, samma rubrik). Den väntade texten läses ur designfilen,
// inne i provet, aldrig ur koden. Texter med tal står där med räkneexemplets
// tal ur CLAUDE.md – Sara som sålde hälften 2024, Ali som köpte den – och
// provet bygger dem med samma tal.

const AVSNITT = "#### Delägare som fick sina andelar vid olika tillfällen";

function lydelse(var_: string): string {
  const design = lasDesign();
  const start = design.indexOf(AVSNITT);
  if (start < 0) throw new Error(`design.md saknar avsnittet ${AVSNITT}`);
  const slut = design.indexOf("\n#", start + AVSNITT.length);
  const avsnitt = design.slice(start, slut < 0 ? undefined : slut);
  const rad = avsnitt.split("\n").find((r) => r.startsWith(`| ${var_} |`));
  if (!rad) throw new Error(`design.md saknar raden "${var_}" i ${AVSNITT}`);
  const m = rad.match(/\| \*"([^"]+)"\* \|$/);
  if (!m) throw new Error(`raden "${var_}" i design.md har ingen citerad text`);
  return m[1];
}

/** Hårda mellanslag i beloppen som vanliga – designfilen skriver vanliga. */
const normal = (s: string) => s.replace(/ /g, " ");

describe("lydelserna står i design.md och koden säger samma sak", () => {
  it.each([
    ["Frågan om nycklarna", FRAGA_NYCKLAR],
    ["Svaret samma dag", SVAR_SAMMA_DAG],
    ["Förklaringen bakom informationsknappen vid nycklarna", FORKLARING_NYCKLAR],
    ["Förklaringen bakom informationsknappen vid hur", FORKLARING_HUR],
    ["Informationsknappens namn vid nycklarna", INFO_NYCKLAR],
    ["Informationsknappens namn vid hur", INFO_HUR],
    ["Felet utan svar om nycklarna", FEL_NYCKLAR],
    ["Felet utan svar om hur", FEL_HUR],
    ["Felet när datumet inte ligger efter tillträdet", FEL_FORE_TILLTRADET],
    ["Svaret senare", SVAR_SENARE],
    ["Frågan om hur", FRAGA_HUR],
    ["Svaret köp", SVAR_KOP],
    ["Svaret annat", SVAR_ANNAT],
    ["Meningen vid annat", ANNAT_STODS_INTE],
    ["Frågan om datum", FRAGA_NAR],
    ["Hjälptexten till datum", HJALP_NAR],
    ["Frågan om pris", FRAGA_PRIS],
    ["Kortets rubrik", KVAR_RUBRIK],
    ["Rubriken före tillträdet", FORE_DIN_TID_RUBRIK],
    ["Raden före tillträdet", FORE_DIN_TID_TEXT],
    ["Delförsäljningens rad 1", DELFORS_FORSALJNINGSPRIS],
    ["Delförsäljningens rad 2", DELFORS_INKOPSPRIS],
    ["Delförsäljningens resultat, vinst", DELFORS_VINST],
    ["Delförsäljningens resultat, förlust", DELFORS_FORLUST],
    ["Ett belopp som saknas", DELFORS_SAKNAS],
    ["Delförsäljningens rad om försäljningsutgifter", DELFORS_UTGIFTER],
    ["Frågan om skicket när andelen såldes", DELFORS_SKICK_FRAGA],
  ])("%s", (var_, kod) => {
    expect(kod).toBe(lydelse(var_));
  });

  it("kortets mening per åtgärd, Sara", () => {
    const text = kvarRad({ atgard: "Badrum", ar: 2023, kostnad: 10_000_000, sald_andel_procent: 50, sald_ar: 2024 });
    expect(normal(text)).toBe(lydelse("Kortets mening per åtgärd, Sara"));
  });

  it("andelen på raden, Sara", () => {
    expect(normal(andelPaRaden({ agd: 100, nu: 50, raknad: 50 }))).toBe(lydelse("Andelen på raden, Sara"));
  });

  it("tipset i kortet Det här förs till, Ali", () => {
    expect(normal(olikaTillfallenText(50_000_000))).toBe(lydelse("Tipset i kortet Det här förs till, Ali"));
  });

  it("den sålda andelens rubrik och rad om blanketten", () => {
    expect(deklarationensRubrik({ slag: "del", ar: 2024 }, true)).toBe(lydelse("Delförsäljningens rubrik, Sara"));
    expect(blankettensIngress("K5")).toBe(lydelse("Delförsäljningens kort, under rubriken, villa"));
    expect(blankettensIngress("K6")).toBe(lydelse("Delförsäljningens kort, under rubriken, bostadsrätt"));
  });

  it("delförsäljningens skickfråga: hjälpen, Sara", () => {
    expect(delforsSkickHjalp(2024)).toBe(lydelse("Hjälpen till skicket när andelen såldes, Sara"));
  });

  // Den som själv köpt in sig och säljer vidare jämför med sitt eget köp
  // (CLAUDE.md, "Skicket när var och en köpte", 2026-12-29).
  it("delförsäljningens skickfråga: hjälpen, köpte själv in sig", () => {
    expect(delforsSkickHjalp(2025, true)).toBe(
      lydelse("Hjälpen till skicket när andelen såldes, köpte själv in sig").replace("{år}", "2025"),
    );
  });
});
