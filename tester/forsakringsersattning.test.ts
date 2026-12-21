import { describe, expect, it } from "vitest";
import {
  arssummaForBostad,
  inlagtForKostnad,
  projektSumma,
} from "@/doman/berakningar";
import { byggK6aExport } from "@/doman/export-k6a";
import {
  fordelaForsakring,
  forsakringBehoverBekraftas,
  projektetsBetalda,
} from "@/doman/forsakring";
import { provaForsakring } from "@/lib/forsakring-formdata";
import type { Kostnad, Projekt } from "@/doman/typer";
import { REGELPARAMETRAR, kostnad, projekt } from "./_hjalp";

// CLAUDE.md, "Försäkringsersättningen hör till projektet, inte till kvittot"
// (beslutat av Kristoffer 2026-12-09), och steg 1 per rad. Talen star som
// konstanter: de ar rakneexempel ur regeln, inte avlasningar av koden.

function exportMed(p: Projekt[], k: Kostnad[]) {
  return byggK6aExport({
    bostad: { upplatelseform: "fastighet", inkopsdatum: "2016-06-01", forsaljningsdatum: "2026-09-15", nybyggd_vid_forvarv: false },
    medlemskap: { agarandel: 100 },
    projekt: p,
    kostnader: k,
    utkast_som_inte_ar_tomma: [],
    regelparametrar: REGELPARAMETRAR,
  });
}

/** En faktura delad pa tva projekt: `a` kr till det ena, `b` kr till det andra. */
function delad(a: number, b: number, over: Partial<Kostnad> = {}): Kostnad {
  return kostnad({
    id: "f",
    totalbelopp: a + b,
    dokumentdatum: "2025-03-01",
    rader: [
      { artikel: "badrum", belopp: a, fordelningar: [{ projekt_id: "bad", privat: false, andel: 1 }] },
      { artikel: "kok", belopp: b, fordelningar: [{ projekt_id: "kok", privat: false, andel: 1 }] },
    ],
    ...over,
  });
}

const BADRUM = projekt({ id: "bad", namn: "Badrummet efter vattenskadan", atgardstyp: "nybyggnad", forsakringsersattning: 3_000_000 });
const KOKET = projekt({ id: "kok", namn: "Köket", atgardstyp: "nybyggnad" });

describe("ersättningen dras bara från raderna i projektet den gäller", () => {
  it("100 000 kr delat 60 000 / 40 000, 30 000 kr för badrummet: 30 000 och 40 000 kr", () => {
    const k = [delad(6_000_000, 4_000_000)];
    expect(projektSumma(k, BADRUM)).toBe(3_000_000);
    expect(projektSumma(k, KOKET)).toBe(4_000_000);

    const ex = exportMed([BADRUM, KOKET], k);
    const rad = (namn: string) => ex.sida1.rader.find((r) => r.atgard === namn)!;
    expect(rad("Badrummet efter vattenskadan").belopp_brutto).toBe(3_000_000);
    expect(rad("Köket").belopp_brutto).toBe(4_000_000);
  });

  it("ROT dras först från båda raderna, ersättningen sedan från badrummets: 18 000 och 32 000 kr", () => {
    // 100 000 kr med 20 000 kr ROT: faktorn 0,8. Badrummet betalade 48 000,
    // minus 30 000 i ersattning. Koket 32 000, ororda.
    const k = [delad(6_000_000, 4_000_000, { rot_utnyttjat: 2_000_000 })];
    expect(projektSumma(k, BADRUM)).toBe(1_800_000);
    expect(projektSumma(k, KOKET)).toBe(3_200_000);
  });

  it("utan ersättning är talen desamma som förut", () => {
    const k = [delad(6_000_000, 4_000_000, { rot_utnyttjat: 2_000_000 })];
    const utan = { ...BADRUM, forsakringsersattning: null };
    expect(projektSumma(k, utan)).toBe(4_800_000);
    expect(projektSumma(k, { ...BADRUM, forsakringsersattning: 0 })).toBe(4_800_000);
  });
});

describe("inom projektet fördelas ersättningen efter det hon betalade", () => {
  const p = projekt({ id: "bad", atgardstyp: "nybyggnad", forsakringsersattning: 8_000_000 });
  const k = [
    kostnad({ id: "ror", totalbelopp: 7_200_000, projekt_id: "bad", dokumentdatum: "2025-03-02" }),
    kostnad({ id: "kakel", totalbelopp: 4_800_000, projekt_id: "bad", dokumentdatum: "2025-03-20" }),
  ];

  it("72 000 och 48 000 kr med 80 000 kr i ersättning: 48 000 och 32 000 kr", () => {
    const delade = fordelaForsakring(k, [p]);
    expect(delade.find((x) => x.id === "ror")!.forsakring).toEqual({ bad: 4_800_000 });
    expect(delade.find((x) => x.id === "kakel")!.forsakring).toEqual({ bad: 3_200_000 });
    expect(projektSumma(k, p)).toBe(4_000_000);
  });

  it("basen är det betalda efter ROT, inte bruttot", () => {
    // Samma brutto, men det forsta kvittot har 36 000 kr i ROT: betalt
    // 36 000 och 48 000. 42 000 kr i ersattning delas 18 000 / 24 000.
    const medRot = [{ ...k[0], rot_utnyttjat: 3_600_000 }, k[1]];
    const delade = fordelaForsakring(medRot, [{ ...p, forsakringsersattning: 4_200_000 }]);
    expect(delade.map((x) => x.forsakring)).toEqual([{ bad: 1_800_000 }, { bad: 2_400_000 }]);
  });

  it("delarna summerar till exakt ersättningen, resten på den största", () => {
    const tre = [
      kostnad({ id: "a", totalbelopp: 10_000, projekt_id: "bad" }),
      kostnad({ id: "b", totalbelopp: 20_000, projekt_id: "bad" }),
      kostnad({ id: "c", totalbelopp: 10_000, projekt_id: "bad" }),
    ];
    const delade = fordelaForsakring(tre, [{ ...p, forsakringsersattning: 10_000 }]);
    // 2 500 / 5 000 / 2 500 gar jamnt upp; med 10 001 hamnar oret pa b.
    expect(delade.map((x) => x.forsakring!.bad)).toEqual([2_500, 5_000, 2_500]);
    const udda = fordelaForsakring(tre, [{ ...p, forsakringsersattning: 10_001 }]);
    expect(udda.map((x) => x.forsakring!.bad)).toEqual([2_500, 5_001, 2_500]);
  });

  it("arkiverade kostnader och kostnader utan betaldatum deltar inte", () => {
    const med = [
      ...k,
      kostnad({ id: "ark", totalbelopp: 5_000_000, projekt_id: "bad", arkiverad: true }),
      kostnad({ id: "obetald", totalbelopp: 5_000_000, projekt_id: "bad", dokumentdatum: null }),
    ];
    const delade = fordelaForsakring(med, [p]);
    expect(delade.find((x) => x.id === "ark")!.forsakring ?? {}).toEqual({});
    expect(delade.find((x) => x.id === "obetald")!.forsakring ?? {}).toEqual({});
    expect(delade.find((x) => x.id === "ror")!.forsakring).toEqual({ bad: 4_800_000 });
  });

  it("en ersättning större än det betalda räknas som hela det betalda, och inget blir negativt", () => {
    const over = { ...p, forsakringsersattning: 13_000_000 };
    expect(projektSumma(k, over)).toBe(0);
    const delade = fordelaForsakring(k, [over]);
    expect(delade.map((x) => x.forsakring!.bad)).toEqual([7_200_000, 4_800_000]);
  });
});

describe("kvittots egna tal räknar med dess delar av ersättningen", () => {
  it("det kvittot räknas med är bostadens del minus ROT minus ersättningen", () => {
    const [f] = fordelaForsakring([delad(6_000_000, 4_000_000)], [BADRUM, KOKET]);
    expect(f.forsakring).toEqual({ bad: 3_000_000 });
    expect(inlagtForKostnad(f)).toBe(7_000_000);
  });

  it("årssumman fördelar själv, utan att kvittona förberetts", () => {
    expect(arssummaForBostad({ kostnader: [delad(6_000_000, 4_000_000)], projekt: [BADRUM, KOKET] }, 2025)).toBe(7_000_000);
  });

  it("exporten fördelar själv och litar inte på en fördelning som följt med in", () => {
    const fel = { ...delad(6_000_000, 4_000_000), forsakring: { kok: 4_000_000 } };
    const ex = exportMed([BADRUM, KOKET], [fel]);
    expect(ex.sida1.rader.find((r) => r.atgard === "Köket")!.belopp_brutto).toBe(4_000_000);
  });
});

describe("merkostnaden och ersättningen på samma projekt", () => {
  it("10 000 kr, merkostnad 4 000 kr, ersättning 5 000 kr: 2 000 kr grundförbättring och 3 000 kr underlag", () => {
    const p = projekt({
      id: "bad",
      atgardstyp: "utbytt",
      battre_kvalitet: true,
      merkostnad: 400_000,
      skick_forvarv: 0,
      skick_forsaljning: 5,
      forsakringsersattning: 500_000,
    });
    const ex = exportMed([p], [kostnad({ totalbelopp: 1_000_000, projekt_id: "bad", dokumentdatum: "2025-03-01" }), kostnad({ id: "k2", totalbelopp: 1_000_000, projekt_id: null, dokumentdatum: "2025-03-01" })]);
    // Faktorn ar (10 000 − 5 000) / 10 000 = 0,5 for projektets rader.
    expect(ex.sida1.rader[0].kostnad_brutto).toBe(200_000);
    expect(ex.sida2.rader[0].kostnad_brutto).toBe(300_000);
  });
});

describe("gränsen och frågan igen", () => {
  const k = [
    kostnad({ id: "a", totalbelopp: 7_200_000, projekt_id: "bad", rot_utnyttjat: 1_200_000 }),
    kostnad({ id: "b", totalbelopp: 4_800_000, projekt_id: "bad" }),
  ];

  it("det hon betalade är summan efter ROT: 60 000 + 48 000 = 108 000 kr", () => {
    expect(projektetsBetalda(k, "bad")).toBe(10_800_000);
  });

  it("0 < ersättning ≤ det betalda; lika med är tillåtet", () => {
    expect(provaForsakring(10_800_000, 10_800_000)).toEqual({ forsakringsersattning: 10_800_000 });
    expect(provaForsakring(1, 10_800_000)).toEqual({ forsakringsersattning: 1 });
    expect("fel" in provaForsakring(10_800_001, 10_800_000)).toBe(true);
    expect("fel" in provaForsakring(0, 10_800_000)).toBe(true);
    expect("fel" in provaForsakring(null, 10_800_000)).toBe(true);
  });

  it("ändras det betalda efter svaret ställs frågan igen", () => {
    const p = projekt({ id: "bad", forsakringsersattning: 5_000_000, forsakringsersattning_bas: 10_800_000 });
    expect(forsakringBehoverBekraftas(p, 10_800_000)).toBeNull();
    expect(forsakringBehoverBekraftas(p, 6_000_000)).toBe("projektet_andrat");
    expect(forsakringBehoverBekraftas(p, 12_000_000)).toBe("projektet_andrat");
  });

  it("ett nej och ett obesvarat svar ställs inte igen", () => {
    expect(forsakringBehoverBekraftas(projekt({ forsakringsersattning: 0 }), 5)).toBeNull();
    expect(forsakringBehoverBekraftas(projekt({ forsakringsersattning: null }), 5)).toBeNull();
  });
});
