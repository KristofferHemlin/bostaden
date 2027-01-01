// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Redovisningssatt, type TvaTal } from "@/app/export/redovisningssatt";
import { DelforsaljningKort } from "@/app/export/delforsaljning";
import type { Delforsaljning } from "@/doman/delforsaljning";
import { resultatetsDel } from "@/doman/resultatets-del";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Adressens val av redovisningssätt, som sidan läser (src/app/export/redovisningssatt.tsx).
const adress = vi.hoisted(() => ({ sok: new URLSearchParams() }));
vi.mock("next/navigation", () => ({ useSearchParams: () => adress.sok }));
afterEach(() => {
  adress.sok = new URLSearchParams();
});

// Förlustens och vinstens del (CLAUDE.md, "Förlustens och vinstens del";
// docs/design.md, "Så räknar Skatteverket resultatet"), beslutat av
// Kristoffer 2026-12-09. Talen i lydelserna är designens exempel: förlusten
// 500 000 kr ur designförslaget, vinsten 150 000 kr ur Skatteverkets exempel.

function lydelse(rad: string): string {
  const m = lydelseITabellrad(lasDesign(), rad).match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat`);
  return m[1];
}

const kr = (k: number) => k * 100;
const tal = (gemensamt: number | null, minAndel: number | null = gemensamt): TvaTal => ({
  gemensamt: gemensamt === null ? null : kr(gemensamt),
  minAndel: minAndel === null ? null : kr(minAndel),
});
const ruta = (gemensamt: number, minAndel: number = gemensamt) => ({
  gemensamt: { belopp: kr(gemensamt), avrundat: false },
  minAndel: { belopp: kr(minAndel), avrundat: false },
});
const n = (t: string | null | undefined) => (t ?? "").replace(/[  ]/g, " ").replace(/\s+/g, " ").trim();

/** Förklaringskortet: rubrik, stegen och hjälptexten som text. Null när det saknas. */
function forklaring(html: string): { rubrik: string; steg: string[]; hjalp: string } | null {
  const d = document.createElement("div");
  d.innerHTML = html;
  const k = d.querySelector("[data-resultatets-del]");
  if (!k) return null;
  const rubrik = k.querySelector("h2, h3");
  const hjalp = k.querySelector("[data-hjalp]");
  if (!rubrik || !hjalp) throw new Error("förklaringen saknar rubrik eller hjälptext");
  return {
    rubrik: n(rubrik.textContent),
    steg: [...k.querySelectorAll("[data-steg]")].map((s) => n(s.textContent)),
    hjalp: n(hjalp.textContent),
  };
}

const slut = (props: Partial<Parameters<typeof Redovisningssatt>[0]>) =>
  forklaring(
    renderToStaticMarkup(
      createElement(Redovisningssatt, {
        blankett: "K5",
        andel: null,
        ruta4: ruta(50_000),
        ruta5: ruta(0),
        preliminart: false,
        ...props,
      }),
    ),
  );

// Designförslagets förlust: 2 500 000 − 50 000 − 2 900 000 − 50 000 − 0.
const FORLUST = { pris: tal(2_500_000), utgifter: tal(50_000), inkopspris: tal(2_900_000) };
// Skatteverkets vinst: 1 150 000 − 0 − 1 000 000 − 0 − 0.
const VINST = { pris: tal(1_150_000), utgifter: tal(0), inkopspris: tal(1_000_000) };

describe("delen räknas och avrundas i hennes favör", () => {
  it("halva förlusten, uppåt till hela kronor", () => {
    expect(resultatetsDel(-kr(500_000))).toEqual({ slag: "forlust", hela: kr(500_000), del: kr(250_000) });
    expect(resultatetsDel(-kr(200_001))?.del).toBe(kr(100_001));
    expect(resultatetsDel(-(kr(1_000) + 50))?.del).toBe(kr(501));
  });

  it("vinsten × 22/30, nedåt till hela kronor", () => {
    expect(resultatetsDel(kr(150_000))).toEqual({ slag: "vinst", hela: kr(150_000), del: kr(110_000) });
    expect(resultatetsDel(kr(100))?.del).toBe(kr(73));
    expect(resultatetsDel(kr(149))?.del).toBe(kr(109));
  });

  it("0 kr och ett saknat resultat har ingen del", () => {
    expect(resultatetsDel(0)).toBeNull();
    expect(resultatetsDel(null)).toBeNull();
  });
});

describe("kortet under slutförsäljningens kort", () => {
  it("förlust: designens lydelser, med designens tal", () => {
    expect(slut({ forsaljning: FORLUST })).toEqual({
      rubrik: lydelse("Rubriken, förlust"),
      steg: [lydelse("Steg 1, förlust"), lydelse("Steg 2, förlust"), lydelse("Steg 3, förlust")],
      hjalp: lydelse("Hjälptexten, förlust"),
    });
  });

  it("vinst: designens lydelser, med Skatteverkets tal", () => {
    expect(slut({ ruta4: ruta(0), forsaljning: VINST })).toEqual({
      rubrik: lydelse("Rubriken, vinst"),
      steg: [lydelse("Steg 1, vinst"), lydelse("Steg 2, vinst"), lydelse("Steg 3, vinst")],
      hjalp: lydelse("Hjälptexten, vinst"),
    });
  });

  it("gemensamma belopp: hela bostadens tal, och andelen i procent i steg 1", () => {
    const f = slut({
      andel: 50,
      ruta4: ruta(50_000, 25_000),
      forsaljning: {
        pris: tal(2_500_000, 1_250_000),
        utgifter: tal(50_000, 25_000),
        inkopspris: tal(2_900_000, 1_450_000),
      },
    });
    expect(f?.steg[0]).toBe(lydelse("Steg 1 vid gemensamma belopp, förlust"));
    expect(f?.steg[1]).toBe(lydelse("Steg 2, förlust"));
  });

  it("delägarna fick andelarna vid olika tillfällen: hennes egna tal, Skriv din, inget tillägg", () => {
    const f = slut({
      andel: 50,
      olikaTillfallen: { inkopspris: kr(1_450_000) },
      ruta4: ruta(50_000, 25_000),
      forsaljning: {
        pris: tal(2_500_000, 1_250_000),
        utgifter: tal(50_000, 25_000),
        inkopspris: tal(null, 1_450_000),
      },
    });
    expect(f?.steg[0]).toBe(lydelse("Steg 1 vid bara min andel, förlust").replace("500 000", "250 000"));
    expect(f?.steg[1]).toBe(lydelse("Steg 2, förlust").replace("250 000", "125 000"));
  });

  it("bara min andel: hennes tal och Skriv din, för en vinst och en förlust", () => {
    adress.sok = new URLSearchParams("satt=egen");
    const andel = {
      andel: 50,
      ruta4: ruta(0),
    };
    const vinst = slut({ ...andel, forsaljning: { pris: tal(2_300_000, 1_150_000), utgifter: tal(0), inkopspris: tal(2_000_000, 1_000_000) } });
    expect(vinst?.steg[0]).toBe(lydelse("Steg 1 vid bara min andel, vinst"));
    expect(vinst?.steg[1]).toBe(lydelse("Steg 2, vinst"));
    const forlust = slut({ ...andel, ruta4: ruta(100_000, 50_000), forsaljning: { pris: tal(5_000_000, 2_500_000), utgifter: tal(100_000, 50_000), inkopspris: tal(5_800_000, 2_900_000) } });
    expect(forlust?.steg[0]).toBe(lydelse("Steg 1 vid bara min andel, förlust"));
    // Gemensamma belopp i samma läge: hela, med tillägget.
    adress.sok = new URLSearchParams();
    const gemensamt = slut({ ...andel, forsaljning: { pris: tal(2_300_000, 1_150_000), utgifter: tal(0), inkopspris: tal(2_000_000, 1_000_000) } });
    expect(gemensamt?.steg[0]).toBe(lydelse("Steg 1 vid gemensamma belopp, vinst").replace("150 000", "300 000"));
  });

  it("gemensamma belopp: meningen överst säger vems beloppen är, annars ingen mening", () => {
    const mening = (props: Partial<Parameters<typeof Redovisningssatt>[0]>) => {
      const d = document.createElement("div");
      d.innerHTML = renderToStaticMarkup(
        createElement(Redovisningssatt, { blankett: "K5", andel: null, ruta4: ruta(50_000), ruta5: ruta(0), preliminart: false, ...props }),
      );
      const p = d.querySelector("[data-hela-bostaden]");
      return p ? n(p.textContent) : null;
    };
    expect(mening({ andel: 50, forsaljning: VINST, ruta4: ruta(0) })).toBe(lydelse("Överst vid gemensamma belopp, vinst"));
    expect(mening({ andel: 50, forsaljning: FORLUST })).toBe(lydelse("Överst vid gemensamma belopp, förlust"));
    // En ensam ägare har ingen andel att tala om, och egna belopp är hennes.
    expect(mening({ andel: null, forsaljning: VINST, ruta4: ruta(0) })).toBeNull();
    expect(mening({ andel: 50, olikaTillfallen: { inkopspris: kr(1) }, forsaljning: VINST, ruta4: ruta(0) })).toBeNull();
    adress.sok = new URLSearchParams("satt=egen");
    expect(mening({ andel: 50, forsaljning: VINST, ruta4: ruta(0) })).toBeNull();
  });

  it("resultatet 0 kr: inget kort", () => {
    expect(slut({ ruta4: ruta(0), forsaljning: { ...VINST, pris: tal(1_000_000) } })).toBeNull();
  });

  it("ett tal saknas, resultatet står med streck: inget kort", () => {
    expect(slut({ forsaljning: { ...FORLUST, utgifter: tal(null) } })).toBeNull();
  });

  it("före försäljningen, utan försäljningens tal: inget kort", () => {
    expect(slut({})).toBeNull();
  });

  it("förklaringen har ingen Förs till, och kortet ovanför slutar fortfarande med resultatet", () => {
    const d = document.createElement("div");
    d.innerHTML = renderToStaticMarkup(
      createElement(Redovisningssatt, { blankett: "K5", andel: null, ruta4: ruta(50_000), ruta5: ruta(0), preliminart: false, forsaljning: FORLUST }),
    );
    expect(n(d.querySelector("[data-resultatets-del]")?.textContent)).not.toMatch(/Förs till/);
    const sista = d.querySelector("[data-redovisningssatt] > div.divide-y")?.lastElementChild;
    expect(sista?.hasAttribute("data-resultat")).toBe(true);
  });
});

describe("delförsäljningens kort får samma förklaring", () => {
  const d: Delforsaljning = {
    id: null,
    datum: "2024-01-01",
    ar: 2024,
    sald_andel: 50,
    forsaljningspris: kr(500_000),
    inkopspris: kr(510_000),
    forsaljningsutgifter: 0,
    redan_deklarerad: false,
    bostadsfragorKanAndra: true, bidragsprojekt: new Set<string>(),
    grundforbattringar: kr(50_000),
    reparationer: 0,
    skickfragor: [],
    resultat: -kr(60_000),
  } as Delforsaljning;

  it("förlust 60 000 kr: avdragsgill del 30 000 kr", () => {
    const f = forklaring(renderToStaticMarkup(createElement(DelforsaljningKort, { delforsaljning: d })));
    expect(f?.rubrik).toBe(lydelse("Rubriken, förlust"));
    expect(f?.steg[1]).toBe(lydelse("Steg 2, förlust").replace("250 000", "30 000"));
  });

  it("resultatet saknas: inget kort", () => {
    const f = forklaring(renderToStaticMarkup(createElement(DelforsaljningKort, { delforsaljning: { ...d, resultat: null } })));
    expect(f).toBeNull();
  });
});
