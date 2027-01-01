import { describe, expect, it } from "vitest";
import { inlagtForKostnad, projektSumma } from "@/doman/berakningar";
import { projektSomBidragsfraganGaller } from "@/doman/bidragsfragan";
import { bidragetBesvarat } from "@/doman/deklarationer";
import { delforsaljningar } from "@/doman/delforsaljning";
import { byggK6aExport, type K6aIndata } from "@/doman/export-k6a";
import { betaltEfterForsakringen, fordelaForsakring } from "@/doman/forsakring";
import type { Kostnad, Projekt } from "@/doman/typer";
import { PDF_KOSTNAD_FORKLARING } from "@/lib/underlagspdf";
import * as bidrag from "@/lib/bidrag-text";
import { lasDesign, lydelseITabellrad } from "./_designtabell";
import { REGELPARAMETRAR, kostnad, projekt } from "./_hjalp";

// Bidrag från stat eller kommun (CLAUDE.md, "Bidraget hör till projektet",
// beslutat av Kristoffer 2027-01-01). De två räkneexemplen, 60 000 kr och
// 0 kr, är regelns egna. De andra talen är uträknade för hand ur samma regel
// och står som konstanter.

const KR = 100;

function indata(p: Projekt[], k: Kostnad[], over: Partial<K6aIndata> = {}): K6aIndata {
  return {
    bostad: { upplatelseform: "fastighet", inkopsdatum: "2016-06-01", forsaljningsdatum: "2026-09-15", nybyggd_vid_forvarv: false },
    medlemskap: { agarandel: 100 },
    projekt: p,
    kostnader: k,
    utkast_som_inte_ar_tomma: [],
    regelparametrar: REGELPARAMETRAR,
    ...over,
  };
}
const ruta4 = (i: K6aIndata) => byggK6aExport(i).sida1.rader.reduce((s, r) => s + r.belopp_individuellt, 0) / KR;
const ruta5 = (i: K6aIndata) => byggK6aExport(i).sida2.rader.reduce((s, r) => s + r.belopp_individuellt, 0) / KR;
const ISOLERING = (over: Partial<Projekt> = {}) => projekt({ id: "iso", namn: "Tilläggsisolering", atgardstyp: "nybyggnad", ...over });
const kvitto = (kr: number, over: Parameters<typeof kostnad>[0] = {}) =>
  kostnad({ id: "k1", totalbelopp: kr * KR, dokumentdatum: "2025-03-01", projekt_id: "iso", ...over });

describe("bidraget dras innan tröskeln prövas", () => {
  it("80 000 kr med 20 000 kr i bidrag räknas med 60 000 kr", () => {
    expect(ruta4(indata([ISOLERING()], [kvitto(80_000)])), "utan bidraget").toBe(80_000);
    expect(ruta4(indata([ISOLERING({ erhallet_bidrag: 20_000 * KR })], [kvitto(80_000)]))).toBe(60_000);
  });

  it("12 000 kr med 8 000 kr i bidrag ger 0 kr: 4 000 kr är under tröskeln", () => {
    expect(ruta4(indata([ISOLERING()], [kvitto(12_000)])), "utan bidraget").toBe(12_000);
    expect(ruta4(indata([ISOLERING({ erhallet_bidrag: 8_000 * KR })], [kvitto(12_000)]))).toBe(0);
    // 5 000 kr kvar når den.
    expect(ruta4(indata([ISOLERING({ erhallet_bidrag: 7_000 * KR })], [kvitto(12_000)]))).toBe(5_000);
  });

  it("obesvarat och nej ger samma tal", () => {
    expect(ruta4(indata([ISOLERING({ erhallet_bidrag: null })], [kvitto(80_000)]))).toBe(80_000);
    expect(ruta4(indata([ISOLERING({ erhallet_bidrag: 0 })], [kvitto(80_000)]))).toBe(80_000);
  });
});

describe("bidraget, ROT, försäkringen och merkostnaden på samma arbete", () => {
  it("efter ROT och försäkringen: 80 000 − 20 000 − 10 000 − 15 000 = 35 000 kr", () => {
    const p = ISOLERING({ forsakringsersattning: 10_000 * KR, erhallet_bidrag: 15_000 * KR });
    const k = [kvitto(80_000, { rot_utnyttjat: 20_000 * KR })];
    expect(betaltEfterForsakringen(k, p)).toBe(50_000 * KR);
    expect(projektSumma(k, p)).toBe(35_000 * KR);
    expect(ruta4(indata([p], k))).toBe(35_000);
  });

  it("merkostnaden minskar med samma faktor: 12 000 kr av 60 000 blir 8 000 kr, och reparationen 32 000 kr", () => {
    // 20 000 kr i bidrag på 60 000: faktorn 2/3. Merkostnaden 8 000, resten
    // 40 000 − 8 000 = 32 000, skick 0 → 5.
    const p = ISOLERING({
      atgardstyp: "utbytt", battre_kvalitet: true, merkostnad: 12_000 * KR, skick_forvarv: 0, skick_forsaljning: 5,
      erhallet_bidrag: 20_000 * KR,
    });
    const i = indata([p], [kvitto(60_000)]);
    expect(ruta4(i)).toBe(8_000);
    expect(ruta5(i)).toBe(32_000);
  });

  it("två kvitton i två år delar bidraget efter det hon betalade: 18 000 och 12 000 kr", () => {
    const p = ISOLERING({ erhallet_bidrag: 20_000 * KR });
    const i = indata([p], [kvitto(30_000, { dokumentdatum: "2024-03-01" }), kvitto(20_000, { id: "k2" })]);
    expect(byggK6aExport(i).sida1.rader.map((r) => [r.ar, r.belopp_individuellt / KR])).toEqual([[2024, 18_000], [2025, 12_000]]);
  });

  it("delarna summerar till exakt bidraget, resten på den största", () => {
    const tre = [10_000, 20_000, 10_000].map((t, n) => kostnad({ id: `t${n}`, totalbelopp: t, projekt_id: "iso" }));
    const delar = fordelaForsakring(tre, [ISOLERING({ erhallet_bidrag: 10_001 })]).map((x) => x.erhallet_bidrag!.iso);
    expect(delar).toEqual([2_500, 5_001, 2_500]);
  });

  it("ett kvitto delat på två arbeten: bara det ena bär bidraget", () => {
    const k = kostnad({
      id: "f", totalbelopp: 100_000 * KR, dokumentdatum: "2025-03-01",
      rader: [
        { artikel: "isolering", belopp: 60_000 * KR, fordelningar: [{ projekt_id: "iso", privat: false, andel: 1 }] },
        { artikel: "altan", belopp: 40_000 * KR, fordelningar: [{ projekt_id: "altan", privat: false, andel: 1 }] },
      ],
    });
    const iso = ISOLERING({ erhallet_bidrag: 20_000 * KR });
    const altan = projekt({ id: "altan", namn: "Altan", atgardstyp: "nybyggnad" });
    expect(projektSumma([k], iso)).toBe(40_000 * KR);
    expect(projektSumma([k], altan)).toBe(40_000 * KR);
    expect(inlagtForKostnad(fordelaForsakring([k], [iso, altan])[0])).toBe(80_000 * KR);
  });

  it("ett bidrag större än det hon betalade räknas som hela det betalda, aldrig negativt", () => {
    const i = indata([ISOLERING({ erhallet_bidrag: 90_000 * KR, erhallet_bidrag_bas: 100_000 * KR })], [kvitto(80_000)]);
    expect(ruta4(i)).toBe(0);
    expect(fordelaForsakring(i.kostnader, i.projekt)[0].erhallet_bidrag).toEqual({ iso: 80_000 * KR });
    expect(byggK6aExport(i).sida1.rader.every((r) => r.belopp_individuellt >= 0)).toBe(true);
  });
});

describe("vilka arbeten frågan gäller", () => {
  const gamla = kvitto(50_000, { id: "gammalt", dokumentdatum: "2015-03-01", projekt_id: "fore" });
  const FORE = projekt({ id: "fore", namn: "Före köpet", atgardstyp: "nybyggnad" });
  const MALNING = projekt({ id: "mal", namn: "Målning", atgardstyp: "utbytt", battre_kvalitet: false, skick_forvarv: 0, skick_forsaljning: 5 });

  it("bara de som räknas: inte före köpet, inte en reparation utanför fönstret, inte ett år under tröskeln", () => {
    const i = indata(
      [ISOLERING(), FORE, MALNING, projekt({ id: "liten", namn: "Hylla", atgardstyp: "nybyggnad" })],
      [
        kvitto(80_000), gamla,
        kvitto(40_000, { id: "m", dokumentdatum: "2019-03-01", projekt_id: "mal" }),
        kvitto(4_000, { id: "l", dokumentdatum: "2023-03-01", projekt_id: "liten" }),
      ],
    );
    expect([...projektSomBidragsfraganGaller(i)]).toEqual(["iso"]);
  });

  it("ett bidrag som täcker allt tar inte bort arbetet ur sin egen fråga", () => {
    const i = indata([ISOLERING({ erhallet_bidrag: 80_000 * KR })], [kvitto(80_000)]);
    expect(ruta4(i), "förutsättningen: inget räknas").toBe(0);
    expect([...projektSomBidragsfraganGaller(i)]).toEqual(["iso"]);
  });

  it("en osåld bostad har ingen fråga, och obesvarade bostadsfrågor döljer den inte", () => {
    const i = indata([ISOLERING(), MALNING], [kvitto(80_000), kvitto(40_000, { id: "m", projekt_id: "mal" })]);
    expect([...projektSomBidragsfraganGaller({ ...i, bostad: { ...i.bostad, forsaljningsdatum: null } })]).toEqual([]);
    const utanSvar = { ...i, bostad: { ...i.bostad, nybyggd_vid_forvarv: null } };
    expect([...projektSomBidragsfraganGaller(utanSvar)].sort()).toEqual(["iso", "mal"]);
  });

  // Sara köper 2023, Ali köper hälften 2024 (CLAUDE.md, "Delägare som fick
  // sina andelar vid olika tillfällen").
  it("köparen får inte frågan om arbetet från före sitt köp, och delförsäljningen bara om det som räknas där", () => {
    const bostad = { upplatelseform: "fastighet" as const, inkopsdatum: "2023-01-01", forsaljningsdatum: "2026-01-01", nybyggd_vid_forvarv: false };
    const p = [projekt({ id: "badrum", namn: "Badrum", erhallet_bidrag: 20_000 * KR }), projekt({ id: "altan", namn: "Altan" })];
    const k = [
      kvitto(100_000, { id: "b", dokumentdatum: "2023-05-10", projekt_id: "badrum" }),
      kvitto(90_000, { id: "a", dokumentdatum: "2024-06-15", projekt_id: "altan" }),
    ];
    const ali = indata(p, k, {
      bostad, medlemskap: { agarandel: 50 },
      agarperioder: [{ fran: "2024-01-01", andel: 50, forvarvssatt: "kop", inkopspris: 500_000 * KR }],
    });
    expect([...projektSomBidragsfraganGaller(ali)]).toEqual(["altan"]);
    const sara = indata(p, k, {
      bostad, medlemskap: { agarandel: 50 },
      agarperioder: [
        { fran: "2023-01-01", andel: 100, forvarvssatt: "samma_dag", inkopspris: null },
        { fran: "2024-01-01", andel: 50, forvarvssatt: "salde_del", inkopspris: null, forsaljningspris: 500_000 * KR, forsaljningsutgifter: 0 },
      ],
    });
    expect([...projektSomBidragsfraganGaller(sara)].sort()).toEqual(["altan", "badrum"]);
    const [d] = delforsaljningar(sara, 1_000_000 * KR, 0);
    expect([...d.bidragsprojekt]).toEqual(["badrum"]);
    // Badrummet 100 000 − 20 000, hälften i var försäljning.
    expect(d.grundforbattringar).toBe(40_000 * KR);
    expect(ruta4(sara)).toBe(40_000 + 45_000);
  });
});

describe("när svaret är inaktuellt", () => {
  it("null är obesvarat, 0 ett svar, och ett ja gäller tills det hon betalade ändras", () => {
    expect(bidragetBesvarat({ betalt: 100, bidrag: null, bas: null })).toBe(false);
    expect(bidragetBesvarat({ betalt: 100, bidrag: 0, bas: null })).toBe(true);
    expect(bidragetBesvarat({ betalt: 100, bidrag: 50, bas: 100 })).toBe(true);
    expect(bidragetBesvarat({ betalt: 90, bidrag: 50, bas: 100 })).toBe(false);
  });
});

describe("gränsen vid fältet: 0 < bidrag ≤ betalat", () => {
  it.each([
    [null, true], [0, true], [1, false], [80_000 * KR, false], [80_000 * KR + 1, true],
  ])("%s öre av 80 000 kr avvisas: %s", (b, avvisas) => {
    expect(bidrag.bidragetsFel(b, 80_000 * KR, false) !== null).toBe(avvisas);
  });
});

describe("lydelserna är design.md:s", () => {
  const n = (t: string) => t.replace(/[\u00a0\u202f]/g, " ");
  const rad = (namn: string) => lydelseITabellrad(lasDesign(), `Bidraget, ${namn}`).replace(/^\*"|"\*$/g, "");
  it.each([
    ["frågan", bidrag.bidragsFraga(false)],
    ["frågan, delad bostad", bidrag.bidragsFraga(true)],
    ["hjälpen", bidrag.bidragsHjalp("fastighet")],
    ["när arbetet ändrats sedan svaret", bidrag.BIDRAG_ANDRAT],
    ["vilket arbete", bidrag.VILKET_ARBETE],
    ["vilket arbete, under rubriken", bidrag.VILKET_ARBETE_FLERA],
    ["inget arbete valt", bidrag.VALJ_ETT_ARBETE],
    ["beloppet", bidrag.hurMycketBidrag(false)],
    ["beloppet, delad bostad", bidrag.hurMycketBidrag(true)],
    ["fältets hjälp", bidrag.BIDRAG_FALT_HJALP],
    ["pdf:ens förklaring av Kostnad", PDF_KOSTNAD_FORKLARING],
    ["raden om det betalda", bidrag.bidragBetalade(false)],
    ["raden om det betalda, delad bostad", bidrag.bidragBetalade(true)],
    ["summan", bidrag.KVAR_EFTER_BIDRAGET],
    ["beloppet saknas", bidrag.bidragMasteAnges(false)],
    ["beloppet saknas, delad bostad", bidrag.bidragMasteAnges(true)],
    ["för högt, exempel", bidrag.bidragOverBetaltFel(80_000 * KR, false)],
    ["för högt, delad bostad, exempel", bidrag.bidragOverBetaltFel(80_000 * KR, true)],
  ])("%s", (namn, text) => {
    expect(n(text)).toBe(rad(namn));
  });
  it("en bostadsrätt får dessutom meningen om föreningen", () => {
    expect(bidrag.bidragsHjalp("bostadsratt")).toBe(`${rad("hjälpen")} ${rad("hjälpen, tillägg för en bostadsrätt")}`);
  });
});
