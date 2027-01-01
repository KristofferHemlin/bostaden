import { describe, expect, it } from "vitest";
import { svaretMasteKontrolleras } from "@/lib/projektets-svar";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Fragetradet, TOMMA_SVAR } from "@/app/projekt/fragetradet";
import {
  merkostnadBehoverBekraftas,
  projektetsBelopp,
} from "@/doman/atgardsberakning";
import { beloppIKolumnen, byggK6aExport } from "@/doman/export-k6a";
import {
  merkostnadAndratText,
  merkostnadOverBeloppetText,
} from "@/doman/regeltext";
import type { Kostnad, Projekt } from "@/doman/typer";
import {
  likvardigtMasteAngesFel,
  likvardigtOverBeloppetFel,
  tolkaFragetradetFormData,
} from "@/lib/fragetradet-formdata";
import { REGELPARAMETRAR, kostnad, projekt } from "./_hjalp";

// CLAUDE.md, steg 2: 0 < merkostnad < projektets belopp – strangt i bada
// andar. Avlast i Skatteverkets e-tjanst 2026-10-18: 10 000 kr i kostnad med
// 12 000 kr i merkostnad avvisas, och 10 000 mot 10 000 avvisas ocksa.
//
// Utan taket gav ett projekt med 10 000 kr kvar och 12 000 kr i merkostnad
// 12 000 kr pa sida 1 – mer an som betalats – och −2 000 kr i
// beloppkolumnen pa sida 2.

const NAMN = "Bytte fönster";

// Fragan ar vand sedan 2026-11-18 (docs/design.md, "Och frågan ställs
// bakvänt"): hon svarar vad ett likvardigt byte hade kostat, och merkostnaden
// ar beloppet minus svaret. Spärren 0 < merkostnad < belopp ar exakt
// 0 < svar < belopp. Avvisningarna lases ur design.md i
// tester/likvardigt-byte.test.ts.
function fragetradet(likvardigt: string): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    namn: NAMN,
    byggde_nytt: "nej",
    andrade_planlosning: "nej",
    nytt_eller_bytt: "bytt",
    battre_eller_liknande: "battre",
    likvardigt_byte: likvardigt,
    skick_forvarv: "1",
  })) {
    f.set(k, v);
  }
  return f;
}

describe("frågeträdet vägrar ett svar som inte ger en merkostnad mindre än projektets belopp", () => {
  const PROJEKT_10_000 = { belopp: 1_000_000, harRot: false };

  it("svaret 0 kr – merkostnaden hade varit hela beloppet – vägras, vid merkostnadsfrågan", () => {
    expect(tolkaFragetradetFormData(fragetradet("0"), PROJEKT_10_000)).toEqual({
      fel: likvardigtMasteAngesFel(1_000_000, false),
      falt: "merkostnad",
    });
  });

  it("svaret 10 000 kr – ingen merkostnad alls – vägras", () => {
    expect(tolkaFragetradetFormData(fragetradet("10 000"), PROJEKT_10_000)).toEqual({
      fel: likvardigtOverBeloppetFel(1_000_000, false),
      falt: "merkostnad",
    });
  });

  it("svaret 0,01 kr går igenom och ger merkostnaden 9 999,99 kr", () => {
    const t = tolkaFragetradetFormData(fragetradet("0,01"), PROJEKT_10_000);
    expect("fel" in t ? t.fel : t.merkostnad).toBe(999_999);
  });

  it("svaret 9 999,99 kr går igenom och ger merkostnaden 0,01 kr", () => {
    const t = tolkaFragetradetFormData(fragetradet("9 999,99"), PROJEKT_10_000);
    expect("fel" in t ? t.fel : t.merkostnad).toBe(1);
  });
});

describe("taket i beräkningen", () => {
  // Ett projekt som krympt efter att fragan besvarades: 10 000 kr kvar,
  // merkostnad 12 000 kr.
  const P: Projekt = projekt({
    id: "f",
    namn: NAMN,
    atgardstyp: "utbytt",
    battre_kvalitet: true,
    merkostnad: 1_200_000,
    merkostnad_bas: 5_000_000,
    skick_forvarv: 1,
    skick_forsaljning: 4,
  });
  const K: Kostnad[] = [
    kostnad({ id: "kvar", totalbelopp: 1_000_000, dokumentdatum: "2023-03-01", projekt_id: "f" }),
  ];
  const ex = byggK6aExport({
    bostad: { upplatelseform: "fastighet", inkopsdatum: "2016-06-01", forsaljningsdatum: "2026-09-15", nybyggd_vid_forvarv: false },
    medlemskap: { agarandel: 100 },
    projekt: [P],
    kostnader: K,
    utkast_som_inte_ar_tomma: [],
    regelparametrar: REGELPARAMETRAR,
  });

  it("inget negativt belopp i beloppkolumnen på sida 2", () => {
    for (const r of ex.sida2.rader) {
      expect(beloppIKolumnen(r)).toBeGreaterThanOrEqual(0);
    }
    expect(beloppIKolumnen(ex.sida2.rader[0])).toBe(0);
  });

  it("ingen grundförbättring större än det som betalats", () => {
    expect(ex.sida1.rader[0].avdragsgill_del_brutto).toBe(1_000_000);
    expect(ex.ruta4_brutto).toBe(1_000_000);
  });

  it("och en upplysning på projektets rad, med båda beloppen", () => {
    expect(ex.sida1.rader[0].varningar).toContain(
      merkostnadOverBeloppetText(NAMN, 1_200_000, 1_000_000),
    );
  });
});

describe("omfrågningen när projektet ändrats", () => {
  const BAS = projekt({
    id: "f",
    namn: NAMN,
    atgardstyp: "utbytt",
    battre_kvalitet: true,
    merkostnad: 1_200_000,
    skick_forvarv: 1,
    skick_forsaljning: 4,
  });
  const K: Kostnad[] = [
    kostnad({ id: "a", totalbelopp: 3_000_000, dokumentdatum: "2022-12-10", projekt_id: "f" }),
  ];

  it("projektets belopp är det kvittona bidrar med, före ROT", () => {
    expect(projektetsBelopp(K, "f")).toBe(3_000_000);
  });

  it("50 000 kr när frågan besvarades, 30 000 kr i dag: frågan ställs igen", () => {
    const p = { ...BAS, merkostnad_bas: 5_000_000 };
    expect(merkostnadBehoverBekraftas(p, 3_000_000)).toBe("projektet_andrat");
    const ex = byggK6aExport({
      bostad: { upplatelseform: "fastighet", inkopsdatum: "2016-06-01", forsaljningsdatum: "2026-09-15", nybyggd_vid_forvarv: false },
      medlemskap: { agarandel: 100 },
      projekt: [p],
      kostnader: K,
      utkast_som_inte_ar_tomma: [],
      regelparametrar: REGELPARAMETRAR,
    });
    expect(ex.sida1.rader[0].varningar).toEqual([merkostnadAndratText(NAMN)]);
    // Ingen nedskalning: merkostnaden raknas som den besvarades.
    expect(ex.sida1.rader[0].avdragsgill_del_brutto).toBe(1_200_000);
  });

  it("oförändrat projekt: ingen fråga", () => {
    expect(merkostnadBehoverBekraftas({ ...BAS, merkostnad_bas: 3_000_000 }, 3_000_000)).toBeNull();
  });

  it("svar från innan beloppet sparades går inte att jämföra och markeras inte", () => {
    expect(merkostnadBehoverBekraftas({ ...BAS, merkostnad_bas: null }, 3_000_000)).toBeNull();
  });

  it("men taket gäller också för dem", () => {
    expect(
      merkostnadBehoverBekraftas({ ...BAS, merkostnad: 3_000_000, merkostnad_bas: null }, 3_000_000),
    ).toBe("inte_mindre_an_beloppet");
  });
});

// Genomtestningen 2027-01-01: förslaget sa Klar medan svaret om merkostnaden
// väntade, och hela kostnaden hade blivit grundförbättring.
describe("när förslaget väntar på att svaret kontrolleras", () => {
  const P = projekt({ id: "f", namn: NAMN, atgardstyp: "utbytt", battre_kvalitet: true, merkostnad: 1_200_000, skick_forvarv: 1 });
  const K: Kostnad[] = [kostnad({ id: "a", totalbelopp: 3_000_000, dokumentdatum: "2022-12-10", projekt_id: "f" })];
  it.each([
    ["arbetet blev billigare", { merkostnad_bas: 5_000_000 }, true],
    ["arbetet blev dyrare", { merkostnad_bas: 2_000_000 }, false],
    ["oförändrat", { merkostnad_bas: 3_000_000 }, false],
    ["merkostnaden ryms inte längre", { merkostnad: 3_000_000, merkostnad_bas: null }, true],
    ["försäkringen gavs för ett annat belopp", { merkostnad_bas: 3_000_000, forsakringsersattning: 500_000, forsakringsersattning_bas: 2_000_000 }, true],
    ["försäkringen stämmer", { merkostnad_bas: 3_000_000, forsakringsersattning: 500_000, forsakringsersattning_bas: 3_000_000 }, false],
  ] as const)("%s: %o", (_, over, vantar) => {
    expect(svaretMasteKontrolleras({ ...P, ...over } as never, K)).toBe(vantar);
  });
});

describe("raden under ett svar som gör hela beloppet till grundförbättring", () => {
  const RADEN = "Hela beloppet, 85 000 kr, räknas då som grundförbättring.";
  const rendera = (varden: Partial<typeof TOMMA_SVAR>) =>
    renderToStaticMarkup(
      createElement(Fragetradet, {
        varden: { ...TOMMA_SVAR, ...varden },
        onChange: () => {},
        helaBeloppet: 8_500_000,
      }),
    );

  it("fråga 2: ja", () => {
    expect(rendera({ byggdeNytt: "ja" })).toContain(RADEN);
  });

  it("fråga 3: ja", () => {
    expect(rendera({ byggdeNytt: "nej", andradePlanlosning: "ja" })).toContain(RADEN);
  });

  it("fråga 4: det är nytt", () => {
    expect(
      rendera({ byggdeNytt: "nej", andradePlanlosning: "nej", nyttEllerBytt: "nytt" }),
    ).toContain(RADEN);
  });

  it("inte när svaret inte smittar hela beloppet", () => {
    expect(rendera({})).not.toContain("Hela beloppet");
    expect(rendera({ byggdeNytt: "nej" })).not.toContain("Hela beloppet");
    expect(
      rendera({ byggdeNytt: "nej", andradePlanlosning: "nej", nyttEllerBytt: "bytt" }),
    ).not.toContain("Hela beloppet");
  });

  it("ingen hänvisning till att dela upp kvittot", () => {
    expect(rendera({ byggdeNytt: "ja" })).not.toMatch(/dela upp/i);
  });
});
