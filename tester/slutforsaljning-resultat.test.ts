// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Redovisningssatt, type TvaTal } from "@/app/export/redovisningssatt";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Slutförsäljningens kort har resultatet sist (CLAUDE.md, "Slutförsäljningens
// kort har resultatet sist", beslutat av Kristoffer 2026-12-05). Talen är
// Alis, mätta i produktionen samma dag och skrivna i CLAUDE.md: egna belopp,
// 700 000 − 20 000 − 507 500 − 45 000 − 30 000 = vinst 97 500 kr.

function lydelse(rad: string): string {
  const m = lydelseITabellrad(lasDesign(), rad).match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat`);
  return m[1];
}

const kr = (k: number) => k * 100;
const tal = (gemensamt: number | null, minAndel: number | null): TvaTal => ({
  gemensamt: gemensamt === null ? null : kr(gemensamt),
  minAndel: minAndel === null ? null : kr(minAndel),
});
const ruta = (gemensamt: number, minAndel: number) => ({
  gemensamt: { belopp: kr(gemensamt), avrundat: false },
  minAndel: { belopp: kr(minAndel), avrundat: false },
});

/** Kortets rader som [etikett, tal], med hårda mellanslag som vanliga. */
function rader(props: Parameters<typeof Redovisningssatt>[0]): [string, string][] {
  const d = document.createElement("div");
  d.innerHTML = renderToStaticMarkup(createElement(Redovisningssatt, props));
  const lista = d.querySelector("section > div.divide-y");
  if (!lista) throw new Error("kortet saknar raderna");
  const n = (t: string | null) => (t ?? "").replace(/[  ]/g, " ").replace(/\s+/g, " ").trim();
  return [...lista.children].map((r) => [n(r.children[0]?.textContent), n(r.children[1]?.textContent)]);
}

describe("resultatet sist på slutförsäljningens kort", () => {
  it("Ali, egna belopp: vinst 97 500 kr, sist", () => {
    const r = rader({
      blankett: "K5",
      andel: 50,
      olikaTillfallen: { inkopspris: kr(507_500) },
      ruta4: ruta(90_000, 45_000),
      ruta5: ruta(60_000, 30_000),
      preliminart: false,
      forsaljning: { pris: tal(1_400_000, 700_000), utgifter: tal(40_000, 20_000), inkopspris: tal(null, 507_500) },
    });
    expect(r.at(-1)).toEqual([lydelse("Resultatet, vinst"), "97 500 kr"]);
  });

  it("en förlust står som förlust, utan minustecken", () => {
    const r = rader({
      blankett: "K5",
      andel: null,
      ruta4: ruta(100_000, 100_000),
      ruta5: ruta(0, 0),
      preliminart: false,
      forsaljning: { pris: tal(1_000_000, 1_000_000), utgifter: tal(0, 0), inkopspris: tal(950_000, 950_000) },
    });
    expect(r.at(-1)).toEqual([lydelse("Resultatet, förlust"), "50 000 kr"]);
  });

  it("gemensamma belopp: hela bostadens tal, efter andelsraden", () => {
    const r = rader({
      blankett: "K5",
      andel: 50,
      ruta4: ruta(90_000, 45_000),
      ruta5: ruta(60_000, 30_000),
      preliminart: false,
      forsaljning: { pris: tal(1_400_000, 700_000), utgifter: tal(40_000, 20_000), inkopspris: tal(1_000_000, 500_000) },
    });
    expect(r.at(-2)?.[0]).toBe("Din andel att fylla i");
    expect(r.at(-1)).toEqual([lydelse("Resultatet, vinst"), "210 000 kr"]);
  });

  it("utan försäljningens tal – underlaget före försäljningen – ingen resultatrad", () => {
    const r = rader({ blankett: "K5", andel: null, ruta4: ruta(1, 1), preliminart: false });
    expect(r.map((x) => x[0])).not.toContain(lydelse("Resultatet, vinst"));
  });
});
