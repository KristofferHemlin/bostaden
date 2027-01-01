import { describe, expect, it } from "vitest";
import {
  deklarationer,
  type Deklaration,
  type Deklarationsfakta,
  type DelforsaljningsFakta,
} from "@/doman/deklarationer";

// Deklarationerna (CLAUDE.md, "Deklarationerna", beslutat 2026-12-03): en
// per försäljning, med obligatoriska frågor. Proven går mot fakta byggda för
// hand – hämtningen ur databasen prövas i deklarationsvyns prov.

const KR = 100;

/** En ensam ägare som sålt 2026 och svarat på allt. */
function fakta(over: Partial<Deklarationsfakta> = {}): Deklarationsfakta {
  return {
    blankett: "K5",
    forsaljningsdatum: "2026-01-01",
    forsaljningspris: 3_000_000 * KR,
    forsaljningsutgifter: 60_000 * KR,
    kopeskilling: 1_000_000 * KR,
    kopkostnader: 20_000 * KR,
    kopkostnaderGaller: "bostaden",
    kopteTillsammans: false,
    bostadsfragorBesvarade: true,
    bostadsfragorKanAndra: true,
    reparationsgrenenSlackt: false,
    delad: false,
    andelAngiven: true,
    andelarnaGarIhop: true,
    andelBekraftad: false,
    sammaDel: null,
    skickSlut: [],
    bidragSlut: [],
    antalKvitton: 3,
    delforsaljningar: [],
    efterForsaljningen: [],
    kvittofragor: [],
    ...over,
  };
}

const SARAS_DEL: DelforsaljningsFakta = {
  id: "p-sara-2024",
  datum: "2024-01-01",
  forsaljningspris: 500_000 * KR,
  forsaljningsutgifter: 0,
  redan_deklarerad: false,
  bostadsfragorKanAndra: true,
  skick: [],
  bidrag: [],
  kvittofragor: [],
};

const obesvarade = (d: Deklaration) => d.fragor.filter((f) => !f.besvarad).map((f) => f.nyckel);

describe("vilka deklarationer läsaren har", () => {
  it("ingenting sålt: ingen deklaration", () => {
    expect(deklarationer(fakta({ forsaljningsdatum: null }))).toEqual([]);
  });

  it("ensam ägare, såld: en – slutförsäljningen", () => {
    const [d, ...resten] = deklarationer(fakta());
    expect(resten).toEqual([]);
    expect(d).toMatchObject({ slag: "slut", ar: 2026, blankett: "K5", lage: "klar", kvar: 0 });
  });

  it("delägare som köpte samma dag: en, samma frågor om bostaden", () => {
    const ds = deklarationer(fakta({ delad: true, andelBekraftad: true }));
    expect(ds.map((d) => d.slag)).toEqual(["slut"]);
    expect(ds[0].lage).toBe("klar");
  });

  it("den som sålt en andel: två, nyast först – den som köpt: en", () => {
    const sara = deklarationer(fakta({ delad: true, andelBekraftad: true, delforsaljningar: [SARAS_DEL] }));
    expect(sara.map((d) => [d.slag, d.ar])).toEqual([
      ["slut", 2026],
      ["del", 2024],
    ]);
    const ali = deklarationer(fakta({ delad: true, andelBekraftad: true }));
    expect(ali.map((d) => d.slag)).toEqual(["slut"]);
  });

  it("en delförsäljning finns också innan hela bostaden är såld", () => {
    const ds = deklarationer(fakta({ forsaljningsdatum: null, delad: true, delforsaljningar: [SARAS_DEL] }));
    expect(ds.map((d) => [d.slag, d.id])).toEqual([["del", "p-sara-2024"]]);
    expect(ds[0].lage).toBe("klar");
  });
});

describe("frågan om första ägaren ställs bara när en reparation kan ändras av svaret (Kristoffer 2026-12-22)", () => {
  it("slutförsäljningen med bara grundförbättringar: ingen fråga om första ägaren, och klar utan svaret", () => {
    const [d] = deklarationer(fakta({ bostadsfragorBesvarade: false, bostadsfragorKanAndra: false }));
    expect(d.fragor.map((f) => f.nyckel)).not.toContain("forsta_agaren");
    expect(d).toMatchObject({ lage: "klar", kvar: 0 });
  });

  it("slutförsäljningen med en reparation: frågan står kvar och väntar på svaret", () => {
    const [d] = deklarationer(fakta({ bostadsfragorBesvarade: false, bostadsfragorKanAndra: true }));
    expect(obesvarade(d)).toEqual(["forsta_agaren"]);
  });

  it("delförsäljningen prövas för sig: frågan där beror på delförsäljningens egna kvitton", () => {
    const utan = { ...SARAS_DEL, bostadsfragorKanAndra: false };
    const med = { ...SARAS_DEL, bostadsfragorKanAndra: true };
    const f = { forsaljningsdatum: null, delad: true, bostadsfragorBesvarade: false } as const;
    expect(deklarationer(fakta({ ...f, delforsaljningar: [utan] }))[0]).toMatchObject({ lage: "klar", kvar: 0 });
    expect(obesvarade(deklarationer(fakta({ ...f, delforsaljningar: [med] }))[0])).toEqual(["forsta_agaren"]);
  });
});

describe("frågorna som alltid gäller", () => {
  it.each([
    ["köpeskillingen saknas", { kopeskilling: null }, "tilltrade"],
    ["köpkostnaderna obesvarade", { kopkostnader: null }, "kopkostnader"],
    ["första ägaren obesvarad", { bostadsfragorBesvarade: false }, "forsta_agaren"],
    ["andelen inte angiven", { andelAngiven: false }, "andelar"],
    ["andelarna går inte ihop", { andelarnaGarIhop: false }, "andelar"],
  ] as const)("%s: en fråga kvar", (_namn, over, nyckel) => {
    const [d] = deklarationer(fakta(over));
    expect(obesvarade(d)).toEqual([nyckel]);
    expect(d).toMatchObject({ lage: "fragor_kvar", kvar: 1 });
  });

  it("en delad bostad: andelen ska vara bekräftad efter slutförsäljningen", () => {
    expect(obesvarade(deklarationer(fakta({ delad: true, andelBekraftad: false }))[0])).toEqual(["andelar"]);
    expect(deklarationer(fakta({ delad: true, andelBekraftad: true }))[0].lage).toBe("klar");
  });

  it("en ensam ägare behöver ingen bekräftelse", () => {
    expect(deklarationer(fakta({ delad: false, andelBekraftad: false }))[0].lage).toBe("klar");
  });

  it("delförsäljningen frågar om bostaden, men inte om en bekräftelse som hör till slutförsäljningen", () => {
    const [d] = deklarationer(
      fakta({ forsaljningsdatum: null, delad: true, andelBekraftad: false, delforsaljningar: [SARAS_DEL] }),
    );
    expect(d.fragor.filter((f) => f.grupp === "bostaden").map((f) => f.nyckel)).toEqual([
      "tilltrade",
      "kopkostnader",
      "forsta_agaren",
      "andelar",
    ]);
    expect(obesvarade(d)).toEqual([]);
  });
});

describe("frågorna per försäljning", () => {
  it("köpkostnaderna: null är obesvarat, 0 kr är ett svar – i båda deklarationerna", () => {
    const med = (kopkostnader: number | null) =>
      deklarationer(fakta({ kopkostnader, delforsaljningar: [{ ...SARAS_DEL, forsaljningsutgifter: 0, redan_deklarerad: false }] }));
    expect(med(null).map(obesvarade)).toEqual([["kopkostnader"], ["kopkostnader"]]);
    expect(med(0).map((d) => d.lage)).toEqual(["klar", "klar"]);
  });

  it("försäljningsutgifterna: null är obesvarat, 0 kr är ett svar", () => {
    expect(obesvarade(deklarationer(fakta({ forsaljningsutgifter: null }))[0])).toEqual(["utgifter"]);
    expect(deklarationer(fakta({ forsaljningsutgifter: 0 }))[0].lage).toBe("klar");
  });

  it("skicket idag: en fråga per projekt, obesvarad tills den har ett svar", () => {
    const [d] = deklarationer(
      fakta({
        skickSlut: [
          { projekt_id: "fasad", namn: "Fasadmålning", skick: null },
          { projekt_id: "golv", namn: "Golvet", skick: 4 },
        ],
      }),
    );
    expect(d.fragor.filter((f) => f.nyckel === "skick")).toEqual([
      { nyckel: "skick", grupp: "skicket", besvarad: false, projekt: { id: "fasad", namn: "Fasadmålning" } },
      { nyckel: "skick", grupp: "skicket", besvarad: true, projekt: { id: "golv", namn: "Golvet" } },
    ]);
    expect(d.kvar).toBe(1);
  });

  it("ingen skickfråga när reparationsgrenen är släckt", () => {
    const [d] = deklarationer(
      fakta({ reparationsgrenenSlackt: true, skickSlut: [{ projekt_id: "fasad", namn: "Fasadmålning", skick: null }] }),
    );
    expect(d.fragor.some((f) => f.nyckel === "skick")).toBe(false);
    expect(d.lage).toBe("klar");
  });

  it("samma del: bara när frågan ställer sig, obesvarad tills den är besvarad", () => {
    expect(deklarationer(fakta())[0].fragor.some((f) => f.nyckel === "samma_del")).toBe(false);
    expect(obesvarade(deklarationer(fakta({ sammaDel: "obesvarad" }))[0])).toEqual(["samma_del"]);
    expect(deklarationer(fakta({ sammaDel: "besvarad" }))[0].lage).toBe("klar");
  });

  it("delförsäljningen: redan deklarerad, utgifter och skicket när andelen såldes", () => {
    const [d] = deklarationer(
      fakta({
        forsaljningsdatum: null,
        delforsaljningar: [
          {
            ...SARAS_DEL,
            forsaljningsutgifter: null,
            redan_deklarerad: null,
            skick: [{ projekt_id: "fasad", namn: "Fasadmålning", skick: null }],
          },
        ],
      }),
    );
    expect(obesvarade(d)).toEqual(["utgifter", "redan_deklarerad", "skick"]);
    expect(d).toMatchObject({ lage: "fragor_kvar", kvar: 3 });
  });

  it("en redan deklarerad delförsäljning har inga frågor och är aldrig klar att räkna", () => {
    const [d] = deklarationer(
      fakta({
        forsaljningsdatum: null,
        bostadsfragorBesvarade: false,
        kopeskilling: null,
        delforsaljningar: [{ ...SARAS_DEL, redan_deklarerad: true, forsaljningsutgifter: null }],
      }),
    );
    expect(d).toMatchObject({ lage: "redan_deklarerad", fragor: [], kvar: 0 });
  });
});

describe("kvitton och projekt är aldrig ett krav", () => {
  it("en såld bostad utan ett enda kvitto kan vara klar", () => {
    const [d] = deklarationer(fakta({ antalKvitton: 0 }));
    expect(d.lage).toBe("klar");
  });
});
