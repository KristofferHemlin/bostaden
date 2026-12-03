import { describe, expect, it } from "vitest";
import {
  ANNAT_STODS_INTE,
  FORE_DIN_TID_RUBRIK,
  FORE_DIN_TID_TEXT,
  FRAGA_HUR,
  FRAGA_NAR,
  FRAGA_NYCKLAR,
  FRAGA_PRIS,
  KVAR_RUBRIK,
  SVAR_ANNAT,
  SVAR_KOP,
  SVAR_SAMMA_DAG,
  SVAR_SENARE,
  andelPaRaden,
  DELFORS_FORE_UTGIFTER,
  DELFORS_FORLUST,
  DELFORS_FORSALJNINGSPRIS,
  DELFORS_GRUND,
  DELFORS_INKOPSPRIS,
  DELFORS_REP,
  DELFORS_SKICK_FRAGA,
  delforsSkickHjalp,
  delforsSkickSaknas,
  DELFORS_SAKNAS,
  DELFORS_VINST,
  delforsaljningDeklareras,
  delforsaljningIngress,
  delforsaljningRubrik,
  HJALP_SKICK_FORSALJNING_EGET,
  SKICK_EGET_FRAGA,
  skickEgetHjalp,
  skickEgetRad,
  kopetsInnebord,
  kvarRad,
  olikaTillfallenText,
} from "@/lib/agarperioder-text";
import { lasDesign } from "./_designtabell";
import { varningEgetSkickSaknas } from "@/doman/agarperioder";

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
    ["Svaret samma dag, förvalt", SVAR_SAMMA_DAG],
    ["Svaret senare", SVAR_SENARE],
    ["Frågan om hur", FRAGA_HUR],
    ["Svaret köp", SVAR_KOP],
    ["Svaret annat", SVAR_ANNAT],
    ["Meningen vid annat", ANNAT_STODS_INTE],
    ["Frågan om datum", FRAGA_NAR],
    ["Frågan om pris", FRAGA_PRIS],
    ["Kortets rubrik", KVAR_RUBRIK],
    ["Rubriken före tillträdet", FORE_DIN_TID_RUBRIK],
    ["Raden före tillträdet", FORE_DIN_TID_TEXT],
    ["Frågan om eget skick", SKICK_EGET_FRAGA],
    ["Hjälpen till skicket vid försäljningen, för den som köpt in sig", HJALP_SKICK_FORSALJNING_EGET],
    ["Delförsäljningens rad 1", DELFORS_FORSALJNINGSPRIS],
    ["Delförsäljningens rad 2", DELFORS_INKOPSPRIS],
    ["Delförsäljningens rad 3", DELFORS_GRUND],
    ["Delförsäljningens rad 4", DELFORS_REP],
    ["Delförsäljningens resultat, vinst", DELFORS_VINST],
    ["Delförsäljningens resultat, förlust", DELFORS_FORLUST],
    ["Ett belopp som saknas", DELFORS_SAKNAS],
    ["Meningen om försäljningsutgifter", DELFORS_FORE_UTGIFTER],
    ["Frågan om skicket när andelen såldes", DELFORS_SKICK_FRAGA],
  ])("%s", (var_, kod) => {
    expect(kod).toBe(lydelse(var_));
  });

  it("meningen under köpet, Sara", () => {
    expect(kopetsInnebord({ salt: 50, kvar: 50, ar: 2024 })).toBe(lydelse("Meningen under köpet, Sara"));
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

  it("hjälpen till eget skick, Ali", () => {
    expect(skickEgetHjalp(2024)).toBe(lydelse("Hjälpen till eget skick, Ali"));
  });

  it("raden under åtgärden, Ali", () => {
    expect(skickEgetRad(2)).toBe(lydelse("Raden under åtgärden, Ali"));
  });

  it("varningen på raden, efter åtgärdens namn", () => {
    expect(varningEgetSkickSaknas("Fasadmålning")).toBe(
      `Projekt "Fasadmålning": ${lydelse("Varningen på raden, efter åtgärdens namn")}`,
    );
  });

  it("delförsäljningens rubrik, ingress och deklaration, Sara", () => {
    expect(delforsaljningRubrik(2024)).toBe(lydelse("Delförsäljningens rubrik, Sara"));
    expect(delforsaljningIngress(50, 2024)).toBe(lydelse("Delförsäljningens ingress, Sara"));
    expect(delforsaljningDeklareras(2024)).toBe(lydelse("Meningen om deklarationen, Sara"));
  });

  it("delförsäljningens skickfråga: hjälpen och raden utan svar, Sara", () => {
    expect(delforsSkickHjalp(2024)).toBe(lydelse("Hjälpen till skicket när andelen såldes, Sara"));
    expect(delforsSkickSaknas("Fasadmålning")).toBe(lydelse("Raden utan svar om skicket när andelen såldes"));
  });
});
