import { describe, expect, it } from "vitest";
import type { Agarperiod } from "@/doman/agarperioder";
import {
  kapitaltillskottBesvarat,
  resultatet,
  tillskottetsSkal,
  tillskottForDelforsaljning,
  tillskottForLasaren,
  type Kapitaltillskott,
} from "@/doman/foreningstal";
import { tolkaFondsvar } from "@/lib/foreningstal-svar";
import { FOND_JA_UTAN_BELOPP, VALJ_JA_ELLER_NEJ } from "@/lib/foreningstal-text";
import { deklarationer, type Deklarationsfakta } from "@/doman/deklarationer";

// Bostadsrättens föreningstal (CLAUDE.md, "Bostadsrättens föreningstal",
// beslutat av Kristoffer 2026-12-10). Talen i räkneexemplen står i CLAUDE.md
// och prövas här som de står.

const KR = 100;

const tillskott = (belopp: number, betaldag: string): Kapitaltillskott => ({ belopp: belopp * KR, betaldag });

describe("resultatet för en bostadsrätt", () => {
  it("ensam ägare: 3 200 000 − 30 000 − 60 000 − (2 700 000 − 0) − 40 000 − 58 000 = vinst 312 000 kr", () => {
    expect(
      resultatet({
        pris: 3_200_000 * KR,
        utgifter: 60_000 * KR,
        inkopspris: 2_700_000 * KR,
        rutor: [58_000 * KR],
        forening: { fondForsaljning: 30_000 * KR, fondKop: 0, tillskott: 40_000 * KR },
      }),
    ).toBe(312_000 * KR);
  });

  it("fonden vid köpet dras från inköpspriset, alltså läggs den tillbaka i resultatet", () => {
    expect(
      resultatet({
        pris: 3_200_000 * KR,
        utgifter: 0,
        inkopspris: 2_700_000 * KR,
        rutor: [],
        forening: { fondForsaljning: 0, fondKop: 25_000 * KR, tillskott: 0 },
      }),
    ).toBe(525_000 * KR);
  });

  it("utan föreningens tal räknas som förut: pris − utgifter − inköpspris − rutorna", () => {
    expect(resultatet({ pris: 1_000 * KR, utgifter: 100 * KR, inkopspris: 500 * KR, rutor: [50 * KR, 25 * KR] })).toBe(
      325 * KR,
    );
  });

  it("ett saknat tal ger inget resultat, också bland föreningens", () => {
    expect(
      resultatet({
        pris: 1_000 * KR,
        utgifter: 0,
        inkopspris: 500 * KR,
        rutor: [],
        forening: { fondForsaljning: null, fondKop: 0, tillskott: 0 },
      }),
    ).toBeNull();
  });
});

describe("vilka tillskott som räknas", () => {
  const bostad = { tilltradesdatum: "2020-03-01", forsaljningsdatum: "2026-06-01" };
  it.each([
    ["2020-02-29", "fore_tilltradet"],
    ["2026-06-02", "efter_forsaljningen"],
    ["2020-03-01", null],
    ["2026-06-01", null],
  ] as const)("betalt %s ger skälet %s", (dag, skal) => {
    expect(tillskottetsSkal(tillskott(1_000, dag), bostad)).toBe(skal);
  });

  it("före 1974 räknas inte, också för en bostad köpt före 1974", () => {
    expect(tillskottetsSkal(tillskott(1_000, "1973-12-31"), { tilltradesdatum: "1970-01-01", forsaljningsdatum: null })).toBe(
      "fore_1974",
    );
    expect(tillskottetsSkal(tillskott(1_000, "1974-01-01"), { tilltradesdatum: "1970-01-01", forsaljningsdatum: null })).toBeNull();
  });
});

describe("tillskotten för läsaren", () => {
  it("ensam ägare: summan av det som räknas, ett tillskott före tillträdet räknas inte", () => {
    const t = tillskottForLasaren({
      tillskott: [tillskott(25_000, "2021-05-01"), tillskott(15_000, "2022-09-15"), tillskott(9_000, "2019-01-01")],
      tilltradesdatum: "2020-03-01",
      forsaljningsdatum: "2026-06-01",
      perioder: [],
      andelNu: 100,
    });
    expect(t).toEqual({ hela: 40_000 * KR, egen: 40_000 * KR });
  });

  it("köpte samma dag med 50 %: hela bostadens och hälften", () => {
    const t = tillskottForLasaren({
      tillskott: [tillskott(40_000, "2021-05-01")],
      tilltradesdatum: "2020-03-01",
      forsaljningsdatum: "2026-06-01",
      perioder: [],
      andelNu: 50,
    });
    expect(t).toEqual({ hela: 40_000 * KR, egen: 20_000 * KR });
  });

  // Sara köper 2023-01-01, säljer hälften till Ali 2024-01-01, bostaden säljs
  // 2026. Tillskott 20 000 kr 2023 och 10 000 kr 2025.
  const SARA: Agarperiod[] = [
    { fran: "2023-01-01", andel: 100, forvarvssatt: "samma_dag", inkopspris: null },
    { fran: "2024-01-01", andel: 50, forvarvssatt: "salde_del", inkopspris: null },
  ];
  const ALI: Agarperiod[] = [{ fran: "2024-01-01", andel: 50, forvarvssatt: "kop", inkopspris: 500_000 * KR }];
  const TILLSKOTT = [tillskott(20_000, "2023-06-01"), tillskott(10_000, "2025-06-01")];
  const bas = { tillskott: TILLSKOTT, tilltradesdatum: "2023-01-01", forsaljningsdatum: "2026-01-01", andelNu: 50 };

  it("Sara vid slutförsäljningen: 20 000 × 50 % + 10 000 × 50 % = 15 000 kr", () => {
    expect(tillskottForLasaren({ ...bas, perioder: SARA }).egen).toBe(15_000 * KR);
  });

  it("Ali: 0 för 2023, 10 000 × 50 % = 5 000 kr", () => {
    expect(tillskottForLasaren({ ...bas, perioder: ALI }).egen).toBe(5_000 * KR);
  });

  it("Sara i delförsäljningen 2024: 20 000 × (100 − 50) % = 10 000 kr, och summan med slutförsäljningen är 25 000", () => {
    const del = tillskottForDelforsaljning({
      tillskott: TILLSKOTT,
      tilltradesdatum: "2023-01-01",
      perioder: SARA,
      datum: "2024-01-01",
      fore: 100,
      efter: 50,
    });
    expect(del).toBe(10_000 * KR);
    expect(del + tillskottForLasaren({ ...bas, perioder: SARA }).egen!).toBe(25_000 * KR);
  });
});

describe("frågan om tillskotten är besvarad fram till ett datum", () => {
  it.each([
    [null, "2026-01-01", false],
    ["2025-12-31", "2026-01-01", false],
    ["2026-01-01", "2026-01-01", true],
    ["2026-03-01", "2026-01-01", true],
  ] as const)("komplett till %s, deklarationen %s: %s", (till, datum, svar) => {
    expect(kapitaltillskottBesvarat(till, datum)).toBe(svar);
  });
});

describe("svaret om fonden: Nej har inget belopp, Ja kräver ett", () => {
  const grans = { tak: 1_000_000 * KR, takFel: "för stor" };
  it("Nej sparar 0, vad som än står i fältet", () => {
    expect(tolkaFondsvar("nej", "45 000", grans)).toEqual({ varde: 0 });
  });
  it("Ja med ett belopp sparar beloppet", () => {
    expect(tolkaFondsvar("ja", "30 000", grans)).toEqual({ varde: 30_000 * KR });
  });
  it("Ja med 0 kr eller tomt avvisas med meningen ur design.md", () => {
    expect(tolkaFondsvar("ja", "0", grans)).toEqual({ fel: FOND_JA_UTAN_BELOPP });
    expect(tolkaFondsvar("ja", "", grans)).toEqual({ fel: FOND_JA_UTAN_BELOPP });
  });
  it("lika stort som taket avvisas, en krona under går igenom", () => {
    expect(tolkaFondsvar("ja", "1 000 000", grans)).toEqual({ fel: "för stor" });
    expect(tolkaFondsvar("ja", "999 999", grans)).toEqual({ varde: 999_999 * KR });
  });
  it("utan valt svar sparas ingenting", () => {
    expect(tolkaFondsvar("", "30 000", grans)).toEqual({ fel: VALJ_JA_ELLER_NEJ });
  });
});

describe("deklarationens frågor om föreningen", () => {
  function fakta(over: Partial<Deklarationsfakta> = {}): Deklarationsfakta {
    return {
      blankett: "K6",
      forsaljningsdatum: "2026-01-01",
      forsaljningspris: 3_000_000 * KR,
      forsaljningsutgifter: 0,
      kopeskilling: 1_000_000 * KR,
      kopkostnader: 0,
      kopkostnaderGaller: "bostaden",
      kopteTillsammans: false,
      bostadsfragorBesvarade: true,
      reparationsgrenenSlackt: false,
      delad: false,
      andelAngiven: true,
      andelarnaGarIhop: true,
      andelBekraftad: false,
      sammaDel: null,
      skickSlut: [],
      antalKvitton: 0,
      delforsaljningar: [],
      efterForsaljningen: [],
      ...over,
    };
  }
  const nycklar = (f: Deklarationsfakta) =>
    deklarationer(f)
      .find((d) => d.slag === "slut")!
      .fragor.filter((q) => !q.besvarad)
      .map((q) => q.nyckel);

  it("en bostadsrätt utan svar har tre frågor kvar om föreningen, och inga andra", () => {
    expect(
      nycklar(fakta({ forening: { inreFondKop: null, inreFondForsaljning: null, kapitaltillskottKomplettTill: null } })),
    ).toEqual(["fond_kop", "fond_forsaljning", "kapitaltillskott"]);
  });

  it("0 kr är ett svar, och en lista komplett till försäljningsdagen är besvarad", () => {
    const d = deklarationer(
      fakta({ forening: { inreFondKop: 0, inreFondForsaljning: 0, kapitaltillskottKomplettTill: "2026-01-01" } }),
    )[0];
    expect(d.lage).toBe("klar");
    expect(d.fragor.map((q) => q.nyckel)).toEqual(expect.arrayContaining(["fond_kop", "fond_forsaljning", "kapitaltillskott"]));
  });

  it("en fastighet får inga frågor om föreningen", () => {
    const d = deklarationer(fakta({ blankett: "K5" }))[0];
    expect(d.fragor.some((q) => ["fond_kop", "fond_forsaljning", "kapitaltillskott"].includes(q.nyckel))).toBe(false);
  });

  it("delförsäljningen frågar om tillskotten men inte om fonden", () => {
    const ds = deklarationer(
      fakta({
        forening: { inreFondKop: null, inreFondForsaljning: null, kapitaltillskottKomplettTill: "2024-01-01" },
        delforsaljningar: [
          { id: "p", datum: "2024-01-01", forsaljningspris: 1, forsaljningsutgifter: 0, redan_deklarerad: false, skick: [] },
        ],
      }),
    );
    const del = ds.find((d) => d.slag === "del")!;
    const slut = ds.find((d) => d.slag === "slut")!;
    expect(del.fragor.filter((q) => ["fond_kop", "fond_forsaljning"].includes(q.nyckel))).toEqual([]);
    expect(del.fragor.find((q) => q.nyckel === "kapitaltillskott")?.besvarad).toBe(true);
    // Samma svar täcker inte slutförsäljningen 2026.
    expect(slut.fragor.find((q) => q.nyckel === "kapitaltillskott")?.besvarad).toBe(false);
  });
});
