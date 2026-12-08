// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Försäljningspriset är hela bostadens (docs/design.md, Deklarationsresan,
// 2026-12-05). Uppmätt i produktionen: Ali visste inte om han skulle skriva
// hela priset eller sin del. Med fler än en medlem säger fältet det.

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {}, prefetch: () => {} }),
  usePathname: () => "/forsaljning",
}));
vi.mock("@/app/forsaljning/actions", () => ({ markeraSald: vi.fn(async () => ({})) }));

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ForsaljningForm } from "@/app/forsaljning/form";

function hjalptexten(): string {
  const cell = lydelseITabellrad(lasDesign(), "Hjälptexten till försäljningspriset, delad bostad");
  const m = cell.match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden är inget citat: ${cell}`);
  return m[1];
}

function formularet(delad: boolean): HTMLElement {
  const d = document.createElement("div");
  d.innerHTML = renderToStaticMarkup(
    createElement(ForsaljningForm, { forvaltDatum: "", forvaltPrisOren: null, redanSald: true, tillbaka: null, delad }),
  );
  return d;
}

const medText = (rot: HTMLElement, text: string) =>
  [...rot.querySelectorAll("*")].filter((e) => e.children.length === 0 && e.textContent?.trim() === text);

describe("försäljningspriset säger att det är hela bostadens", () => {
  it("med fler än en medlem står hjälptexten vid fältet", () => {
    expect(medText(formularet(true), hjalptexten())).toHaveLength(1);
  });

  it("ensam ägare: ingen hjälptext – det finns ingen annan del att skriva", () => {
    expect(medText(formularet(false), hjalptexten())).toHaveLength(0);
  });
});

// Ett sparat pris i hela kronor visas utan ",00" nar det andras, som
// kopeskillingen i installningarna (tillagt 2026-12-08). Ett pris som faktiskt
// har oren behaller dem – faltet far aldrig tappa ett sparat tal.
describe("forsaljningspriset i andringslaget", () => {
  const faltvarde = (forvaltPrisOren: bigint | null) => {
    const d = document.createElement("div");
    d.innerHTML = renderToStaticMarkup(
      createElement(ForsaljningForm, { forvaltDatum: "2026-10-01", forvaltPrisOren, redanSald: true, tillbaka: null, delad: false }),
    );
    const falt = d.querySelector<HTMLInputElement>('input[name="forsaljningspris"]');
    if (!falt) throw new Error("hittade inget falt forsaljningspris");
    return falt.getAttribute("value");
  };

  it("hela kronor visas utan oren", () => {
    expect(faltvarde(345_000_000n)).toBe("3 450 000");
  });

  it("ett pris med oren behaller dem", () => {
    expect(faltvarde(345_000_050n)).toBe("3 450 000,50");
  });

  it("inget sparat pris ger ett tomt falt", () => {
    expect(faltvarde(null)).toBe("");
  });
});
