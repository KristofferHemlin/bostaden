import { describe, expect, it } from "vitest";
import type { K6aIndata } from "@/doman/export-k6a";
import { bostadsfragornaKanAndra } from "@/doman/forsta-agaren-fragan";
import { REGELPARAMETRAR, kostnad, projekt } from "./_hjalp";

// Frågan om första ägaren ställs bara när det finns en reparation som svaret
// kan ändra (beslutat av Kristoffer 2026-12-22). Villkoret är beräkningens
// eget: den väntar på svaret bara när en reparationsdel räknas
// (src/doman/export-k6a.ts, VantarPaBostadsfragor). Proven går mot den
// riktiga beräkningen, inte mot en kopia av villkoret.

function bygg(nybyggd: boolean | null, over: Partial<K6aIndata> = {}): K6aIndata {
  return {
    bostad: {
      upplatelseform: "fastighet",
      inkopsdatum: "2010-01-01",
      forsaljningsdatum: "2032-06-01",
      nybyggd_vid_forvarv: nybyggd,
    },
    medlemskap: { agarandel: 100 },
    projekt: [],
    kostnader: [],
    utkast_som_inte_ar_tomma: [],
    regelparametrar: REGELPARAMETRAR,
    ...over,
  };
}

const ALTAN = projekt({ id: "p1", namn: "Altan", atgardstyp: "nybyggnad" });
const GOLV = projekt({
  id: "p2",
  namn: "Golv",
  atgardstyp: "utbytt",
  battre_kvalitet: false,
  skick_forvarv: 1,
  skick_forsaljning: 5,
});
const ALTANENS = kostnad({ id: "k1", projekt_id: "p1", totalbelopp: 800_000, dokumentdatum: "2030-03-01" });
const GOLVETS = kostnad({ id: "k2", projekt_id: "p2", totalbelopp: 600_000, dokumentdatum: "2030-03-01" });
const GAMLA_GOLVETS = kostnad({ id: "k3", projekt_id: "p2", totalbelopp: 600_000, dokumentdatum: "2020-03-01" });

describe("kan svaret om första ägaren ändra ett tal?", () => {
  it("bara grundförbättringar: nej, frågan ställs inte", () => {
    expect(bostadsfragornaKanAndra(bygg(null, { projekt: [ALTAN], kostnader: [ALTANENS] }))).toBe(false);
  });

  it("inga kvitton alls: nej", () => {
    expect(bostadsfragornaKanAndra(bygg(null))).toBe(false);
  });

  it("en reparation som räknas: ja", () => {
    expect(
      bostadsfragornaKanAndra(bygg(null, { projekt: [ALTAN, GOLV], kostnader: [ALTANENS, GOLVETS] })),
    ).toBe(true);
  });

  it("också när frågan redan är besvarad, åt vilket håll som helst – raden står kvar så att svaret syns", () => {
    const indata = { projekt: [GOLV], kostnader: [GOLVETS] };
    expect(bostadsfragornaKanAndra(bygg(true, indata))).toBe(true);
    expect(bostadsfragornaKanAndra(bygg(false, indata))).toBe(true);
  });

  it("en reparation utanför femårsfönstret ändras inte av svaret: nej", () => {
    expect(bostadsfragornaKanAndra(bygg(null, { projekt: [GOLV], kostnader: [GAMLA_GOLVETS] }))).toBe(false);
  });
});
