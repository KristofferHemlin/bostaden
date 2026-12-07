import { describe, expect, it } from "vitest";
import type { K6aIndata } from "@/doman/export-k6a";
import { projektSomSkickfraganGaller } from "@/doman/skickfragan";
import type { Bostad, Kostnad, Projekt } from "@/doman/typer";
import { REGELPARAMETRAR, kostnad, projekt } from "./_hjalp";

// Skickfrågan vid slutförsäljningen ställs bara för projekt som räknas
// (CLAUDE.md, "Deklarationerna", beslutat av Kristoffer 2026-12-07): ett
// reparationsunderlag kvar efter tidsgränserna, tillträdet och tröskeln.
// Fyndet från resa 2 i produktionen: Hammartallen frågade om skicket för en
// reparation utanför femårsfönstret och för en före tillträdet.

function bostad(over: Partial<Bostad> = {}): Bostad {
  return {
    upplatelseform: "fastighet",
    tilltradesdatum: "2018-06-01",
    forsaljningsdatum: "2026-09-15",
    nybyggd_vid_forvarv: false,
    ...over,
  };
}

const utbytt = (id: string) =>
  projekt({ id, namn: id, atgardstyp: "utbytt", battre_kvalitet: false, skick_forvarv: 1 });

function indata(projektLista: Projekt[], kostnader: Kostnad[], b: Partial<Bostad> = {}): K6aIndata {
  return {
    bostad: bostad(b),
    medlemskap: { agarandel: 100 },
    projekt: projektLista,
    kostnader,
    utkast_som_inte_ar_tomma: [],
    regelparametrar: REGELPARAMETRAR,
  };
}

// 20 000 kr, väl över tröskeln, samma år som datumet.
const kvitto = (id: string, projektId: string, datum: string, belopp = 2_000_000) =>
  kostnad({ id, projekt_id: projektId, totalbelopp: belopp, betaldatum: datum, dokumentdatum: datum });

describe("projekten skickfrågan gäller", () => {
  it("en reparation inom femårsfönstret: frågan ställs", () => {
    const ut = projektSomSkickfraganGaller(indata([utbytt("fonster")], [kvitto("k1", "fonster", "2024-05-01")]));
    expect([...ut]).toEqual(["fonster"]);
  });

  it("en reparation utanför femårsfönstret: ingen fråga", () => {
    // Försäljning 2026: fönstret är 2021–2026, så 2019 har underlag 0.
    const ut = projektSomSkickfraganGaller(
      indata([utbytt("fonster"), utbytt("fasad")], [kvitto("k1", "fonster", "2024-05-01"), kvitto("k2", "fasad", "2019-05-01")]),
    );
    expect([...ut]).toEqual(["fonster"]);
  });

  it("ett kvitto före tillträdet: ingen fråga", () => {
    const ut = projektSomSkickfraganGaller(
      indata([utbytt("fonster"), utbytt("golv")], [kvitto("k1", "fonster", "2024-05-01"), kvitto("k2", "golv", "2022-05-01")], {
        tilltradesdatum: "2023-01-01",
      }),
    );
    expect([...ut]).toEqual(["fonster"]);
  });

  it("ett år under tröskeln: ingen fråga", () => {
    // 4 210 kr ensamt 2023 – under 5 000 kr, allt det året faller bort.
    const ut = projektSomSkickfraganGaller(
      indata([utbytt("fonster"), utbytt("blandare")], [kvitto("k1", "fonster", "2024-05-01"), kvitto("k2", "blandare", "2023-05-01", 421_000)]),
    );
    expect([...ut]).toEqual(["fonster"]);
  });

  it("ett projekt utan kvitton: ingen fråga, inget tal att ändra", () => {
    const ut = projektSomSkickfraganGaller(indata([utbytt("fonster"), utbytt("tomt")], [kvitto("k1", "fonster", "2024-05-01")]));
    expect([...ut]).toEqual(["fonster"]);
  });

  it("obesvarade bostadsfrågor: frågan ställs, räknat som inte nybyggd", () => {
    const ut = projektSomSkickfraganGaller(
      indata([utbytt("fonster")], [kvitto("k1", "fonster", "2024-05-01")], { nybyggd_vid_forvarv: null }),
    );
    expect([...ut]).toEqual(["fonster"]);
  });

  it("nybyggd vid förvärvet: ingen fråga", () => {
    const ut = projektSomSkickfraganGaller(
      indata([utbytt("fonster")], [kvitto("k1", "fonster", "2024-05-01")], { nybyggd_vid_forvarv: true }),
    );
    expect([...ut]).toEqual([]);
  });

  it("en osåld bostad: ingen fråga", () => {
    const ut = projektSomSkickfraganGaller(
      indata([utbytt("fonster")], [kvitto("k1", "fonster", "2024-05-01")], { forsaljningsdatum: null }),
    );
    expect([...ut]).toEqual([]);
  });

  it("ett redan besvarat skick står kvar i urvalet: svaret går att ändra", () => {
    const p = { ...utbytt("fonster"), skick_forsaljning: 5 };
    const ut = projektSomSkickfraganGaller(indata([p], [kvitto("k1", "fonster", "2024-05-01")]));
    expect([...ut]).toEqual(["fonster"]);
  });
});
