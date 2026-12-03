import { describe, expect, it } from "vitest";
import {
  andelIOrd,
  andelPaDatum,
  inkopsprisForLasaren,
  raknadAndel,
  tidslinje,
  type Agarperiod,
} from "@/doman/agarperioder";
import { byggK6aExport, type K6aExport, type K6aIndata } from "@/doman/export-k6a";
import { REGELPARAMETRAR, kostnad, projekt } from "./_hjalp";

// Delägare som fått sin andel vid olika tillfällen (branchen
// delagare-olika-kopdatum). Regeln: varje kvitto räknas för läsaren med
// min(andelen hon ägde på kvittots datum, andelen hon äger vid försäljningen),
// och 0 % före hennes tillträde. Tröskeln, femårsfönstret och skickfaktorn
// gäller hela bostaden som förut.
//
// Exemplet ur uppdraget: Sara köper 2023-01-01 för 1 000 000 kr. Badrum
// 100 000 kr 2023 (grundförbättring). Ali köper 50 % av Sara för 500 000 kr
// 2024-01-01. Altan 90 000 kr 2024 (grundförbättring), fasadmålning 60 000 kr
// 2025 (förbättrande reparation, skick 0 → 5). Såld 2026-01-01.
//
// Talen nedan är uppdragets facit, inte resultat av vår kod – därför står de
// som konstanter.

const KR = 100;

const SARA: Agarperiod[] = [
  { fran: "2023-01-01", andel: 100, forvarvssatt: "samma_dag", inkopspris: null },
  { fran: "2024-01-01", andel: 50, forvarvssatt: "salde_del", inkopspris: null },
];
const ALI: Agarperiod[] = [
  { fran: "2024-01-01", andel: 50, forvarvssatt: "kop", inkopspris: 500_000 * KR },
];

const BADRUM = projekt({ id: "badrum", namn: "Badrum", atgardstyp: "nybyggnad" });
const ALTAN = projekt({ id: "altan", namn: "Altan", atgardstyp: "nytt_tillagg" });
const FASAD = projekt({
  // id "fasad" används som nyckel i eget_skick_forvarv nedan.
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
      forsaljningsdatum: "2026-01-01",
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
    ...over,
  };
}

describe("andelen på ett datum", () => {
  it("är 0 före första perioden, och perioden som gällde därefter", () => {
    expect(andelPaDatum(ALI, "2023-06-01")).toBe(0);
    expect(andelPaDatum(ALI, "2024-01-01")).toBe(50);
    expect(andelPaDatum(SARA, "2023-06-01")).toBe(100);
    expect(andelPaDatum(SARA, "2025-06-01")).toBe(50);
  });

  it("räknas med den lägsta av då och nu", () => {
    expect(raknadAndel(SARA, "2023-06-01", 50)).toBe(50);
    expect(raknadAndel(ALI, "2023-06-01", 50)).toBe(0);
    expect(raknadAndel(ALI, "2024-06-01", 50)).toBe(50);
  });

  it("säger vanliga andelar i ord", () => {
    expect(andelIOrd(50)).toBe("hälften");
    expect(andelIOrd(25)).toBe("en fjärdedel");
    expect(andelIOrd(40)).toBe("40 %");
  });

  it("ritar tidslinjen år för år", () => {
    expect(tidslinje(SARA, "2026-01-01")).toEqual([
      { franAr: 2023, tillAr: 2023, andel: 100 },
      { franAr: 2024, tillAr: 2026, andel: 50 },
    ]);
  });
});

describe("Sara – sålde halva bostaden 2024", () => {
  const ex = byggK6aExport(indata({ agarperioder: SARA }));

  it("grundförbättringar 95 000 kr", () => {
    expect(ex.ruta4_individuellt).toBe(95_000 * KR);
  });

  it("förbättrande reparationer 30 000 kr", () => {
    expect(ex.ruta5_individuellt).toBe(30_000 * KR);
  });

  it("hela bostadens tal är oförändrade", () => {
    expect(ex.ruta4_brutto).toBe(190_000 * KR);
    expect(ex.ruta5_brutto).toBe(60_000 * KR);
  });

  it("har 50 000 kr kvar från tiden innan hon sålde en andel – badrummet 2023", () => {
    expect(ex.kvar_fran_tidigare_summa).toBe(50_000 * KR);
    expect(ex.kvar_fran_tidigare).toEqual([
      {
        atgard: "Badrum",
        ar: 2023,
        kostnad: 100_000 * KR,
        agd_procent: 100,
        nu_procent: 50,
        sald_andel_procent: 50,
        sald_ar: 2024,
        kvar: 50_000 * KR,
      },
    ]);
  });

  it("badrumsraden säger du ägde 100 %, äger 50 % nu → 50 %", () => {
    const rad = ex.sida1.rader.find((r) => r.atgard === "Badrum");
    expect(rad?.andel_pa_kvittot).toEqual({ agd: 100, nu: 50, raknad: 50 });
    expect(rad?.belopp_individuellt).toBe(50_000 * KR);
  });

  it("inköpspriset är hennes andel av köpeskillingen: 500 000 kr", () => {
    expect(
      inkopsprisForLasaren({ perioder: SARA, kopeskilling: 1_000_000 * KR, andelNu: 50 }),
    ).toBe(500_000 * KR);
  });
});

describe("Ali – köpte halva bostaden av Sara 2024", () => {
  // I räkneexemplet var fasaden i skick 0 också när Ali köpte sin andel.
  const ex = byggK6aExport(indata({ agarperioder: ALI, eget_skick_forvarv: { fasad: 0 } }));

  it("grundförbättringar 45 000 kr", () => {
    expect(ex.ruta4_individuellt).toBe(45_000 * KR);
  });

  it("förbättrande reparationer 30 000 kr", () => {
    expect(ex.ruta5_individuellt).toBe(30_000 * KR);
  });

  it("badrummet 2023 är före hans tid och ger 0 kr", () => {
    const rad = ex.sida1.rader.find((r) => r.atgard === "Badrum");
    expect(rad?.fore_din_tid).toBe(true);
    expect(rad?.belopp_individuellt).toBe(0);
    expect(rad?.avdragsgill_del_individuellt).toBe(0);
  });

  it("har inget kvar från tidigare", () => {
    expect(ex.kvar_fran_tidigare).toEqual([]);
    expect(ex.kvar_fran_tidigare_summa).toBe(0);
  });

  it("inköpspriset är vad han betalade: 500 000 kr", () => {
    expect(
      inkopsprisForLasaren({ perioder: ALI, kopeskilling: 1_000_000 * KR, andelNu: 50 }),
    ).toBe(500_000 * KR);
  });

  it("regeln spelar roll: utan perioder hade han fått 95 000 kr", () => {
    // Förutsättningen för att talen ovan betyder något (CLAUDE.md, "Ett
    // sådant test måste först visa att svaret spelar roll").
    expect(byggK6aExport(indata()).ruta4_individuellt).toBe(95_000 * KR);
  });
});

/** Alla tal i exporten, utan de nya fälten – för att jämföra mot hur det
 *  räknades före perioderna. */
function talen(ex: K6aExport) {
  const rad = (r: K6aExport["sida1"]["rader"][number]) => ({
    atgard: r.atgard,
    ar: r.ar,
    belopp_brutto: r.belopp_brutto,
    kostnad_brutto: r.kostnad_brutto,
    belopp_individuellt: r.belopp_individuellt,
    avdragsgill_del_brutto: r.avdragsgill_del_brutto,
    avdragsgill_del_individuellt: r.avdragsgill_del_individuellt,
  });
  return {
    sida1: ex.sida1.rader.map(rad),
    sida2: ex.sida2.rader.map(rad),
    r4b: ex.ruta4_brutto,
    r4i: ex.ruta4_individuellt,
    r5b: ex.ruta5_brutto,
    r5i: ex.ruta5_individuellt,
  };
}

describe("samma dag – exakt som förut", () => {
  it("en period från tillträdet ger samma tal som ingen period alls", () => {
    const fore = byggK6aExport(indata());
    const samma = byggK6aExport(
      indata({
        agarperioder: [{ fran: "2023-01-01", andel: 50, forvarvssatt: "samma_dag", inkopspris: null }],
      }),
    );
    expect(talen(samma)).toEqual(talen(fore));
    // Och talen är de väntade, så att likheten inte är två nollor.
    expect(talen(fore).r4i).toBe(95_000 * KR);
  });

  it("utan perioder har inga rader andelsfält och inget är kvar från tidigare", () => {
    const ex = byggK6aExport(indata());
    expect(ex.sida1.rader.every((r) => r.andel_pa_kvittot === null && !r.fore_din_tid)).toBe(true);
    expect(ex.kvar_fran_tidigare).toEqual([]);
    expect(ex.agarperioder_aktiva).toBe(false);
  });

  it("tröskeln prövas fortfarande på hela bostaden, inte på Alis del", () => {
    // 6 000 kr samma år: över tröskeln för bostaden, 3 000 kr för Ali.
    const ex = byggK6aExport(
      indata({
        agarperioder: ALI,
        projekt: [ALTAN],
        kostnader: [kostnad({ id: "k", totalbelopp: 6_000 * KR, betaldatum: "2024-06-01", projekt_id: "altan" })],
      }),
    );
    expect(ex.ruta4_individuellt).toBe(3_000 * KR);
  });
});

// Skicket vid eget förvärv (CLAUDE.md, "Delägare som fick sina andelar vid
// olika tillfällen"). Fasaden var i skick 0 när Sara köpte 2023, men hade
// hunnit bli 2 – ganska bra – när Ali köpte sin andel 2024. Ali räknar från 2:
// 60 000 × 50 % × (5 − 2) / 5 = 18 000 kr. Sara behåller bostadens tillträde,
// 0 → 5, och får 30 000 kr som förut.
describe("skicket när man köpte sin andel", () => {
  const ALIS_SKICK = { fasad: 2 };

  it("Ali räknar från skicket när han köpte: 18 000 kr", () => {
    const ex = byggK6aExport(indata({ agarperioder: ALI, eget_skick_forvarv: ALIS_SKICK }));
    expect(ex.ruta5_individuellt).toBe(18_000 * KR);
    expect(ex.sida2.rader[0].varningar).toEqual([]);
  });

  it("regeln spelar roll: med bostadens skick hade Ali fått 30 000 kr", () => {
    expect(byggK6aExport(indata({ agarperioder: ALI, eget_skick_forvarv: { fasad: 0 } })).ruta5_individuellt).toBe(
      30_000 * KR,
    );
  });

  it("Sara behåller bostadens tillträde även om ett eget skick skulle finnas", () => {
    const ex = byggK6aExport(indata({ agarperioder: SARA, eget_skick_forvarv: ALIS_SKICK }));
    expect(ex.ruta5_individuellt).toBe(30_000 * KR);
  });

  it("hela bostadens tal är oförändrade", () => {
    const ex = byggK6aExport(indata({ agarperioder: ALI, eget_skick_forvarv: ALIS_SKICK }));
    expect(ex.ruta5_brutto).toBe(60_000 * KR);
  });

  it("obesvarat skick ger 0 kr och en varning på raden, aldrig bostadens skick", () => {
    const ex = byggK6aExport(indata({ agarperioder: ALI }));
    expect(ex.ruta5_individuellt).toBe(0);
    expect(ex.sida2.rader[0].varningar).toEqual([
      'Projekt "Fasadmålning": frågan om skicket när du köpte din andel är inte besvarad.',
    ]);
  });

  it("ett eget skick som inte är sämre än vid försäljningen ger 0 kr med skälet", () => {
    const ex = byggK6aExport(indata({ agarperioder: ALI, eget_skick_forvarv: { fasad: 5 } }));
    expect(ex.ruta5_individuellt).toBe(0);
    expect(ex.sida2.rader[0].forklaring).toBe(
      "Det du bytte ut var i samma eller sämre skick vid försäljningen än vid förvärvet.",
    );
  });

  it("samma dag: ett eget skick ändrar ingenting", () => {
    const sammaDag: Agarperiod[] = [{ fran: "2023-01-01", andel: 50, forvarvssatt: "samma_dag", inkopspris: null }];
    const med = byggK6aExport(indata({ agarperioder: sammaDag, eget_skick_forvarv: ALIS_SKICK }));
    const utan = byggK6aExport(indata());
    expect(talen(med)).toEqual(talen(utan));
    expect(talen(utan).r5i).toBe(30_000 * KR);
  });
});
