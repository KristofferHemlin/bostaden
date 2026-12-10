import { describe, expect, it } from "vitest";
import { andelPaDatum, type Agarperiod } from "@/doman/agarperioder";
import { delforsaljningar, indataForDelforsaljning } from "@/doman/delforsaljning";
import { byggK6aExport, type K6aExport, type K6aIndata } from "@/doman/export-k6a";
import { REGELPARAMETRAR, kostnad, projekt } from "./_hjalp";

// Delförsäljningen (CLAUDE.md, "Delägare som fick sina andelar vid olika
// tillfällen"). Räkneexemplet: Sara köper 2023-01-01 för 1 000 000 kr, badrum
// 100 000 kr 2023. Ali köper hälften av Sara för 500 000 kr 2024-01-01.
// Saras delförsäljning 2024: försäljningspris 500 000, försäljningsutgifter 0,
// inköpspris 500 000, grundförbättringar 50 000, förlust 50 000 – och med
// 10 000 kr i försäljningsutgifter förlust 60 000 (CLAUDE.md, "Delförsäljningen"). Talen är uppdragets facit, inte
// resultat av vår kod – därför står de som konstanter.

const KR = 100;

const SARA: Agarperiod[] = [
  { fran: "2023-01-01", andel: 100, forvarvssatt: "samma_dag", inkopspris: null },
  {
    fran: "2024-01-01",
    andel: 50,
    forvarvssatt: "salde_del",
    inkopspris: null,
    forsaljningspris: 500_000 * KR,
    forsaljningsutgifter: 0,
  },
];

const BADRUM = projekt({ id: "badrum", namn: "Badrum", atgardstyp: "nybyggnad" });
const ALTAN = projekt({ id: "altan", namn: "Altan", atgardstyp: "nytt_tillagg" });
const FASAD = projekt({
  id: "fasad",
  namn: "Fasadmålning",
  atgardstyp: "utbytt",
  battre_kvalitet: false,
  skick_forvarv: 0,
  skick_forsaljning: 5,
});

function indata(over: Partial<K6aIndata> = {}): K6aIndata {
  return {
    bostad: {
      upplatelseform: "fastighet",
      tilltradesdatum: "2023-01-01",
      forsaljningsdatum: null,
      nybyggd_vid_forvarv: false,
    },
    medlemskap: { agarandel: 50 },
    projekt: [BADRUM, ALTAN, FASAD],
    kostnader: [
      kostnad({ id: "k-badrum", totalbelopp: 100_000 * KR, betaldatum: "2023-06-01", projekt_id: "badrum" }),
      kostnad({ id: "k-altan", totalbelopp: 90_000 * KR, betaldatum: "2024-06-01", projekt_id: "altan" }),
      kostnad({ id: "k-fasad", totalbelopp: 60_000 * KR, betaldatum: "2025-06-01", projekt_id: "fasad" }),
    ],
    utkast_som_inte_ar_tomma: [],
    regelparametrar: REGELPARAMETRAR,
    agarperioder: SARA,
    ...over,
  };
}

describe("Saras delförsäljning 2024", () => {
  const [d] = delforsaljningar(indata(), 1_000_000 * KR, 0);

  it("finns innan hela bostaden är såld, en gång", () => {
    expect(delforsaljningar(indata(), 1_000_000 * KR, 0)).toHaveLength(1);
    expect(d.ar).toBe(2024);
    expect(d.sald_andel).toBe(50);
  });

  it("försäljningspris 500 000, inköpspris 500 000", () => {
    expect(d.forsaljningspris).toBe(500_000 * KR);
    expect(d.inkopspris).toBe(500_000 * KR);
  });

  it("grundförbättringar 50 000 – badrummet, inte altanen 2024", () => {
    expect(d.grundforbattringar).toBe(50_000 * KR);
    expect(d.reparationer).toBe(0);
  });

  it("resultat: förlust 50 000", () => {
    expect(d.resultat).toBe(-50_000 * KR);
  });

  it("försäljningsutgifterna dras av, som Skatteverket: 10 000 kr ger förlust 60 000", () => {
    const [m] = delforsaljningar(
      indata({ agarperioder: [SARA[0], { ...SARA[1], forsaljningsutgifter: 10_000 * KR }] }),
      1_000_000 * KR,
      0,
    );
    expect(m.forsaljningsutgifter).toBe(10_000 * KR);
    expect(m.resultat).toBe(-60_000 * KR);
  });

  it("obesvarade försäljningsutgifter ger inget resultat – aldrig 0 kr antaget", () => {
    const [m] = delforsaljningar(
      indata({ agarperioder: [SARA[0], { ...SARA[1], forsaljningsutgifter: null }] }),
      1_000_000 * KR,
      0,
    );
    expect(m.forsaljningsutgifter).toBeNull();
    expect(m.resultat).toBeNull();
    expect(m.grundforbattringar).toBe(50_000 * KR);
  });

  it("samma tal när hela bostaden är såld", () => {
    const [efter] = delforsaljningar(
      indata({ bostad: { ...indata().bostad, forsaljningsdatum: "2026-01-01" } }),
      1_000_000 * KR,
      0,
    );
    expect(efter).toEqual(d);
  });

  it("den som aldrig sålt en andel har ingen delförsäljning", () => {
    expect(delforsaljningar(indata({ agarperioder: undefined }), 1_000_000 * KR, 0)).toEqual([]);
    expect(
      delforsaljningar(
        indata({ agarperioder: [{ fran: "2024-01-01", andel: 50, forvarvssatt: "kop", inkopspris: 500_000 * KR }] }),
        1_000_000 * KR,
      0,
      ),
    ).toEqual([]);
  });
});

// CLAUDE.md, "Delförsäljningen", räkneexemplet med köpkostnader: Saras
// köpkostnader 2023 är 20 000 kr, och den sålda hälften bär hälften av dem.
describe("Saras delförsäljning med köpkostnader", () => {
  it("inköpspris (1 000 000 + 20 000) × 50 % = 510 000 kr, och förlust 60 000 kr", () => {
    const [d] = delforsaljningar(indata(), 1_000_000 * KR, 20_000 * KR);
    expect(d.inkopspris).toBe(510_000 * KR);
    expect(d.resultat).toBe(-60_000 * KR);
    // Förbättringsutgifterna rörs inte av köpkostnaderna.
    expect(d.grundforbattringar).toBe(50_000 * KR);
  });

  it("obesvarade köpkostnader ger inget inköpspris och inget resultat", () => {
    const [d] = delforsaljningar(indata(), 1_000_000 * KR, null);
    expect(d.inkopspris).toBeNull();
    expect(d.resultat).toBeNull();
  });

  it("har hon själv köpt in sig är det hennes egna köpkostnader, aldrig bostadens", () => {
    // Hon köpte 50 % för 500 000 kr med 10 000 kr i köpkostnader, och sålde
    // hälften av sin andel: 25 %. Inköpspriset för den är (500 000 +
    // 10 000) × 25 / 50 = 255 000 kr – bostadens 20 000 kr ingår inte.
    const perioder = [
      { fran: "2023-01-01", andel: 50, forvarvssatt: "kop" as const, inkopspris: 500_000 * KR, kopkostnader: 10_000 * KR },
      { ...SARA[1], andel: 25 },
    ];
    const [d] = delforsaljningar(indata({ agarperioder: perioder }), 1_000_000 * KR, 20_000 * KR);
    expect(d.sald_andel).toBe(25);
    expect(d.inkopspris).toBe(255_000 * KR);
  });
});

describe("tröskeln och femårsfönstret utgår från delförsäljningen", () => {
  it("ett år under 5 000 kr för hela bostaden faller, fast Saras halva hade varit 2 000", () => {
    const [d] = delforsaljningar(
      indata({
        kostnader: [kostnad({ id: "k", totalbelopp: 4_000 * KR, betaldatum: "2023-06-01", projekt_id: "badrum" })],
      }),
      1_000_000 * KR,
      0,
    );
    expect(d.grundforbattringar).toBe(0);
  });

});

// En förbättrande reparation före delförsäljningen: fasaden 20 000 kr 2023,
// skick 0 när Sara köpte. Hon sålde hälften 2024. Skicket den dag hon sålde
// andelen avgör – aldrig skicket vid slutförsäljningen, som här är 5.
describe("förbättrande reparationer i delförsäljningen", () => {
  const FASAD_2023 = [kostnad({ id: "k", totalbelopp: 20_000 * KR, betaldatum: "2023-06-01", projekt_id: "fasad" })];
  const med = (skick?: number) =>
    delforsaljningar(
      indata({
        kostnader: FASAD_2023,
        ...(skick === undefined ? {} : { skick_vid_delforsaljning: { "2024-01-01": { fasad: skick } } }),
      }),
      1_000_000 * KR,
      0,
    )[0];

  it("skick 0 → 5 när hon sålde andelen: 20 000 × 50 % = 10 000 kr", () => {
    expect(med(5).reparationer).toBe(10_000 * KR);
    expect(med(5).skickfragor).toEqual([{ projekt_id: "fasad", atgard: "Fasadmålning", skick: 5 }]);
  });

  it("skick 0 → 3: 20 000 × 50 % × 3/5 = 6 000 kr", () => {
    expect(med(3).reparationer).toBe(6_000 * KR);
  });

  it("obesvarat ger 0 kr och en fråga – skicket vid slutförsäljningen används inte", () => {
    expect(FASAD.skick_forsaljning).toBe(5);
    expect(med().reparationer).toBe(0);
    expect(med().skickfragor).toEqual([{ projekt_id: "fasad", atgard: "Fasadmålning", skick: null }]);
  });

  it("resten, 10 000 kr, är kvar till slutförsäljningen", () => {
    const slut = byggK6aExport(
      indata({ kostnader: FASAD_2023, bostad: { ...indata().bostad, forsaljningsdatum: "2026-01-01" } }),
    );
    expect(slut.ruta5_individuellt).toBe(10_000 * KR);
  });
});

/** Varje kvittos del per rad (atgärd och år), i öre. */
function delar(ex: K6aExport): Map<string, { brutto: number; lasaren: number }> {
  const m = new Map<string, { brutto: number; lasaren: number }>();
  for (const r of [...ex.sida1.rader, ...ex.sida2.rader]) {
    const k = `${r.sida}|${r.atgard}|${r.ar}`;
    m.set(k, { brutto: r.kostnad_brutto, lasaren: r.belopp_individuellt });
  }
  return m;
}

describe("delförsäljning och slutförsäljning tar aldrig mer än hela kvittot", () => {
  // Två delförsäljningar: 100 % → 60 % 2024 → 25 % 2025. Kvitton före,
  // mellan och efter.
  const TVA: Agarperiod[] = [
    { fran: "2023-01-01", andel: 100, forvarvssatt: "samma_dag", inkopspris: null },
    { fran: "2024-01-01", andel: 60, forvarvssatt: "salde_del", inkopspris: null, forsaljningspris: 400_000 * KR },
    { fran: "2025-01-01", andel: 25, forvarvssatt: "salde_del", inkopspris: null, forsaljningspris: 350_000 * KR },
  ];
  const KVITTON = [
    kostnad({ id: "a", totalbelopp: 100_000 * KR, betaldatum: "2023-06-01", projekt_id: "badrum" }),
    kostnad({ id: "b", totalbelopp: 90_000 * KR, betaldatum: "2024-06-01", projekt_id: "altan" }),
  ];

  it.each([
    ["Sara, en delförsäljning", SARA, 50, indata().kostnader],
    ["två delförsäljningar", TVA, 25, KVITTON],
  ])("%s: summan av delarna per rad är högst raden", (_namn, perioder, nu, kostnader) => {
    const bas = indata({
      agarperioder: perioder,
      medlemskap: { agarandel: nu },
      kostnader,
      bostad: { ...indata().bostad, forsaljningsdatum: "2026-01-01" },
    });
    const slut = delar(byggK6aExport(bas));
    const summa = new Map<string, number>();
    for (const [k, v] of slut) summa.set(k, v.lasaren);
    const sorterade = [...perioder].sort((a, b) => a.fran.localeCompare(b.fran));
    let antalDel = 0;
    for (let i = 1; i < sorterade.length; i++) {
      const ex = byggK6aExport(
        indataForDelforsaljning(bas, { datum: sorterade[i].fran, fore: sorterade[i - 1].andel, efter: sorterade[i].andel }),
      );
      for (const [k, v] of delar(ex)) {
        summa.set(k, (summa.get(k) ?? 0) + v.lasaren);
        antalDel += v.lasaren;
      }
    }
    // Förutsättningen: delförsäljningarna tar något, annars är provet tomt.
    expect(antalDel).toBeGreaterThan(0);
    for (const [k, v] of slut) {
      // Grundförbättringarna summerar exakt till den andel hon ägde på
      // kvittots datum – kvittona i provet är betalda 1 juni – och aldrig mer.
      const ar = k.split("|")[2];
      if (k.startsWith("1|")) {
        expect(summa.get(k)).toBe(Math.round((v.brutto * andelPaDatum(perioder, `${ar}-06-01`)) / 100));
      }
      expect(summa.get(k)!).toBeLessThanOrEqual(v.brutto);
    }
  });
});

// Bostadsrättens kapitaltillskott i delförsäljningen (CLAUDE.md,
// "Bostadsrättens föreningstal"): Sara som en bostadsrätt, tillskott 20 000 kr
// 2023 och 10 000 kr 2025. Bara 2023 är före delförsäljningen 2024.
describe("Saras delförsäljning som en bostadsrätt", () => {
  const TILLSKOTT = [
    { belopp: 20_000 * KR, betaldag: "2023-06-01" },
    { belopp: 10_000 * KR, betaldag: "2025-06-01" },
  ];
  it("tillskotten 20 000 × (100 − 50) % = 10 000 kr dras från resultatet", () => {
    const [utan] = delforsaljningar(indata(), 1_000_000 * KR, 0);
    const [med] = delforsaljningar(indata(), 1_000_000 * KR, 0, TILLSKOTT);
    expect(med.kapitaltillskott).toBe(10_000 * KR);
    expect(utan.kapitaltillskott).toBeNull();
    expect(med.resultat).toBe((utan.resultat as number) - 10_000 * KR);
  });
});
