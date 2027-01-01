import { describe, expect, it } from "vitest";
import { byggK6aExport, type K6aIndata } from "@/doman/export-k6a";
import { slutforsaljningen, type Deklarationsfakta } from "@/doman/deklarationer";
import type { Bostad, Kostnad } from "@/doman/typer";
import { jamforUnderlag } from "@/doman/underlagsandring";
import { arPreliminart } from "@/lib/aterstar";
import { raknasInteIUnderlaget } from "@/lib/raknas-inte-i-underlaget";
import { ATERSTAR_ORSAK } from "@/lib/aterstar";
import { ARBETE_FORE_FORSALJNINGEN_HJALP, arbeteForeForsaljningenFraga } from "@/lib/deklaration-text";
import { DATERAT_EFTER_FORSALJNINGEN, RAKNAS_INTE_EFTER_FORSALJNINGEN } from "@/lib/raknas-inte-i-underlaget";
import { lasDesign, lydelseITabellrad } from "./_designtabell";
import { REGELPARAMETRAR, kostnad, projekt } from "./_hjalp";

// CLAUDE.md, "Försäljningsgränsen" (beslutad 2026-12-07): ett kvitto daterat
// efter försäljningsdatumet räknas med bara när hon svarat att arbetet gjordes
// före försäljningen. Obesvarat räknas som nej. Gränsen ligger i steg 3, före
// tröskeln, och prövar kvittots datum.

const FORSALJNING = "2026-09-01";

function bostad(over: Partial<Bostad> = {}): Bostad {
  return {
    upplatelseform: "fastighet",
    inkopsdatum: "2019-06-01",
    forsaljningsdatum: FORSALJNING,
    nybyggd_vid_forvarv: false,
    ...over,
  };
}

function bygg(kostnader: Kostnad[], b: Partial<Bostad> = {}): K6aIndata {
  return {
    bostad: bostad(b),
    medlemskap: { agarandel: 100 },
    projekt: [projekt({ atgardstyp: "nybyggnad" })],
    kostnader,
    utkast_som_inte_ar_tomma: [],
    regelparametrar: REGELPARAMETRAR,
  };
}

function fasaden(datum: string, svar: boolean | null, belopp = 1_000_000): Kostnad {
  return kostnad({
    id: "fasaden",
    totalbelopp: belopp,
    dokumentdatum: datum,
    arbete_fore_forsaljning: svar,
  });
}

describe("försäljningsgränsen – testfallet i CLAUDE.md", () => {
  it("10 000 kr daterat 2026-09-10, obesvarat: 0 kr och kvittot under Återstår", () => {
    const ex = byggK6aExport(bygg([fasaden("2026-09-10", null)]));
    expect(ex.ruta4_brutto).toBe(0);
    expect(ex.aterstaende_kvitton).toEqual([
      { kostnad_id: "fasaden", ar: 2026, belopp_brutto: 1_000_000, orsak: "efter_forsaljningen_obesvarad" },
    ]);
  });

  it("svarat ja: 10 000 kr och ingenting under Återstår", () => {
    const ex = byggK6aExport(bygg([fasaden("2026-09-10", true)]));
    expect(ex.ruta4_brutto).toBe(1_000_000);
    expect(ex.aterstaende_kvitton).toEqual([]);
  });

  it("svarat nej: 0 kr och kvittot under Återstår med sitt skäl", () => {
    const ex = byggK6aExport(bygg([fasaden("2026-09-10", false)]));
    expect(ex.ruta4_brutto).toBe(0);
    expect(ex.aterstaende_kvitton).toEqual([
      { kostnad_id: "fasaden", ar: 2026, belopp_brutto: 1_000_000, orsak: "efter_forsaljningen" },
    ]);
  });

  it("daterat 2026-08-31: 10 000 kr, och svaret spelar ingen roll", () => {
    for (const svar of [null, false, true]) {
      expect(byggK6aExport(bygg([fasaden("2026-08-31", svar)])).ruta4_brutto).toBe(1_000_000);
    }
  });

  it("daterat samma dag som försäljningen räknas: gränsen är efter, inte på", () => {
    expect(byggK6aExport(bygg([fasaden(FORSALJNING, null)])).ruta4_brutto).toBe(1_000_000);
  });

  it("en osåld bostad har ingen gräns", () => {
    expect(byggK6aExport(bygg([fasaden("2026-09-10", null)], { forsaljningsdatum: null })).ruta4_brutto).toBe(
      1_000_000,
    );
  });

  it("prövar kvittots datum, inte betaldatumet", () => {
    const faktura = kostnad({
      id: "faktura",
      totalbelopp: 1_000_000,
      dokumentdatum: "2026-08-20",
      arbete_fore_forsaljning: null,
    });
    expect(byggK6aExport(bygg([faktura])).ruta4_brutto).toBe(1_000_000);
  });
});

describe("försäljningsgränsen ligger före tröskeln", () => {
  // 4 000 kr inom innehavet och 2 000 kr efter försäljningen, samma år.
  const inom = kostnad({ id: "inom", totalbelopp: 400_000, dokumentdatum: "2026-05-01" });
  const efter = (svar: boolean | null) =>
    kostnad({ id: "efter", totalbelopp: 200_000, dokumentdatum: "2026-09-10", arbete_fore_forsaljning: svar });

  it("nej: året blir 4 000 kr och faller under tröskeln, inte 6 000", () => {
    expect(byggK6aExport(bygg([inom, efter(false)])).ruta4_brutto).toBe(0);
  });

  it("obesvarat: samma sak som nej", () => {
    expect(byggK6aExport(bygg([inom, efter(null)])).ruta4_brutto).toBe(0);
  });

  it("ja: året blir 6 000 kr och passerar", () => {
    expect(byggK6aExport(bygg([inom, efter(true)])).ruta4_brutto).toBe(600_000);
  });
});

describe("Preliminärt följer bara det som kan ändras", () => {
  it("ett obesvarat kvitto kan ändra talen, ett nej kan inte", () => {
    expect(arPreliminart(byggK6aExport(bygg([fasaden("2026-09-10", null)])), new Set())).toBe(true);
    expect(arPreliminart(byggK6aExport(bygg([fasaden("2026-09-10", false)])), new Set())).toBe(false);
  });
});

describe("listornas rad: räknas inte i underlaget", () => {
  const granser = { inkopsdatum: "2019-06-01", forsaljningsdatum: FORSALJNING };
  it("obesvarat och nej räknas inte, ja och före försäljningen gör det", () => {
    expect(raknasInteIUnderlaget(fasaden("2026-09-10", null), granser)).toBe(true);
    expect(raknasInteIUnderlaget(fasaden("2026-09-10", false), granser)).toBe(true);
    expect(raknasInteIUnderlaget(fasaden("2026-09-10", true), granser)).toBe(false);
    expect(raknasInteIUnderlaget(fasaden("2026-08-31", null), granser)).toBe(false);
  });
  it("utan försäljning finns ingen gräns", () => {
    expect(raknasInteIUnderlaget(fasaden("2026-09-10", null), { ...granser, forsaljningsdatum: null })).toBe(false);
  });
});

describe("frågan i slutförsäljningens checklista", () => {
  const fakta = (efter: Deklarationsfakta["efterForsaljningen"]): Deklarationsfakta => ({
    blankett: "K5",
    forsaljningsdatum: FORSALJNING,
    forsaljningspris: 300_000_000,
    forsaljningsutgifter: 0,
    kopeskilling: 200_000_000,
    kopkostnader: 0,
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
    skickSlut: [], bidragSlut: [],
    antalKvitton: 1,
    delforsaljningar: [],
    efterForsaljningen: efter,
    kvittofragor: [],
  });

  it("en fråga per kvitto, obesvarad tills den har ett svar", () => {
    const d = slutforsaljningen(
      fakta([
        { kostnad_id: "a", namn: "Målarfirman", belopp: 1_000_000, datum: "2026-09-10", svar: null },
        { kostnad_id: "b", namn: "Byggvaruhuset", belopp: 500_000, datum: "2026-09-15", svar: false },
      ]),
    )!;
    const fragor = d.fragor.filter((f) => f.nyckel === "arbete_fore_forsaljning");
    expect(fragor.map((f) => [f.kvitto?.id, f.besvarad, f.grupp])).toEqual([
      ["a", false, "kvittona"],
      ["b", true, "kvittona"],
    ]);
    expect(d.lage).toBe("fragor_kvar");
    expect(d.kvar).toBe(1);
  });

  it("utan sådana kvitton finns ingen fråga, och deklarationen kan vara klar", () => {
    const d = slutforsaljningen(fakta([]))!;
    expect(d.fragor.some((f) => f.nyckel === "arbete_fore_forsaljning")).toBe(false);
    expect(d.lage).toBe("klar");
  });
});

describe("beskedet när försäljningsdatumet ändras", () => {
  it("flyttas försäljningen förbi ett obesvarat kvitto säger beskedet att det hamnar utanför innehavet", () => {
    const fore = bygg([fasaden("2026-09-10", null)], { forsaljningsdatum: "2026-09-15" });
    const efter = bygg([fasaden("2026-09-10", null)], { forsaljningsdatum: FORSALJNING });
    const b = jamforUnderlag(fore, efter)!;
    expect(b.slutarRaknas).toBe(1_000_000);
    expect(b.kvittonUtanforInnehavet).toBe(1);
  });

  it("med ett ja händer ingenting: svaret gäller arbetet, inte datumet", () => {
    const fore = bygg([fasaden("2026-09-10", true)], { forsaljningsdatum: "2026-09-15" });
    const efter = bygg([fasaden("2026-09-10", true)], { forsaljningsdatum: FORSALJNING });
    expect(jamforUnderlag(fore, efter)).toBeNull();
  });

  // Hittat i genomtestningen 2026-12-31: beskedet sa "Två kvitton" när det
  // ena redan hade svaret "Räkna inte med det".
  it("ett kvitto med svaret Räkna inte med det nämns inte, åt något håll", () => {
    const bortvalt = {
      ...kostnad({ id: "bortvalt", totalbelopp: 250_000, dokumentdatum: "2026-09-11", projekt_id: null }),
      raknas_inte_med: true,
    };
    const kvitton = [fasaden("2026-09-10", null), bortvalt];
    const sent = bygg(kvitton, { forsaljningsdatum: "2026-09-15" });
    const tidigt = bygg(kvitton, { forsaljningsdatum: FORSALJNING });

    // Förutsättningen: utan svaret räknas båda, annars kan provet inte falla.
    const utanSvar = kvitton.map((k) => ({ ...k, raknas_inte_med: null }));
    expect(
      jamforUnderlag(
        bygg(utanSvar, { forsaljningsdatum: "2026-09-15" }),
        bygg(utanSvar, { forsaljningsdatum: FORSALJNING }),
      )!.kvittonUtanforInnehavet,
    ).toBe(2);

    const ut = jamforUnderlag(sent, tidigt)!;
    expect(ut.slutarRaknas).toBe(1_000_000);
    expect(ut.kvittonUtanforInnehavet).toBe(1);
    const inn = jamforUnderlag(tidigt, sent)!;
    expect(inn.borjarRaknas).toBe(1_000_000);
    expect(inn.kvittonInnanforInnehavet).toBe(1);
  });
});

describe("lydelserna står i design.md", () => {
  // Avsnittet "Kvittodatum utanför innehavet", läst inne i provet.
  const avsnitt = () => {
    const md = lasDesign();
    const start = md.indexOf("### Kvittodatum utanför innehavet");
    if (start < 0) throw new Error("design.md saknar avsnittet Kvittodatum utanför innehavet");
    const slut = md.indexOf("\n### ", start + 10);
    return md.slice(start, slut < 0 ? undefined : slut);
  };
  const citat = (rad: string) => {
    const cell = lydelseITabellrad(avsnitt(), rad);
    const m = cell.match(/^\*"(.+)"\*$/);
    if (!m) throw new Error(`raden "${rad}" har ingen citerad text`);
    return m[1];
  };

  it("frågan på raden, med exemplets namn och datum", () => {
    const fraga = arbeteForeForsaljningenFraga("Fönsterfabriken", 10_000_000, "2026-02-10");
    expect(fraga.replace(/\u00a0/g, " ")).toBe(citat("Raden, exempel"));
  });
  it("meningen under", () => {
    expect(ARBETE_FORE_FORSALJNINGEN_HJALP).toBe(citat("Meningen under"));
  });
  it("skälen under Återstår", () => {
    expect(ATERSTAR_ORSAK.efter_forsaljningen_obesvarad).toBe(citat("Under *Återstår*, obesvarat"));
    expect(ATERSTAR_ORSAK.efter_forsaljningen).toBe(citat("Under *Återstår*, svarat nej"));
  });
  it("kvittots rad i listorna", () => {
    expect(DATERAT_EFTER_FORSALJNINGEN).toBe(citat("Kvittots rad i listorna, obesvarat"));
    expect(RAKNAS_INTE_EFTER_FORSALJNINGEN).toBe(citat("Kvittots rad i listorna, nej"));
  });
});
