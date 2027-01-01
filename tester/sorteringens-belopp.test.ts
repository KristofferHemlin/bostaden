// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

// Sorteringens rad om de valda kvittona visar det belopp frågorna räknar med –
// kvittona utan det som inte hörde till bostaden – och säger varför det
// skiljer sig från kvittona (docs/design.md, "Sortera kvittona", Kristoffer
// 2026-12-23). Testrundan 2026-12-21: badrummet stod som 66 380 kr här och
// 65 090 kr i merkostnadsfrågan.

vi.mock("@/app/hogar/actions", () => ({ laggIHog: vi.fn(), raknaInteMedKvittona: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }) }));

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { HogFlode } from "@/app/hogar/svara/hog-flode";
import type { ValbartKvitto } from "@/components/kvitto-kryssruta";

const kvitto = (id: string, belopp: number, bidrag: number): ValbartKvitto =>
  ({ id, kostnadId: id, rubrik: `Kvitto ${id}`, anteckning: false, underrad: "", belopp, bidrag, privat: belopp - bidrag, rot: false, betalt: bidrag, raknas: "" });

function rendera(kvitton: ValbartKvitto[]): HTMLElement {
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup(createElement(HogFlode, { kvitton, kop: "bostaden", namnForslag: "Nytt badrum", upplatelseform: "fastighet" }));
  return div.querySelector<HTMLElement>("[data-valda]")!;
}

function mening(): string {
  const d = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
  const m = d.match(/^\| Under flödets rad om de valda kvittona, när en del inte hörde till bostaden \| \*"([^"]+)"\* \|$/m);
  if (!m) throw new Error("design.md saknar raden om det som inte hörde till bostaden");
  return m[1];
}

describe("sorteringens rad om de valda kvittona", () => {
  it("visar beloppet utan den privata delen, och raden under säger hur mycket som inte hörde till bostaden", () => {
    const rad = rendera([kvitto("a", 6_638_000, 6_509_000), kvitto("b", 100_000, 100_000)]);
    expect(rad.querySelector("[data-valda-antal]")?.textContent).toBe("2 kvitton · 66\u00a0090\u00a0kr");
    expect(rad.querySelector("[data-valda-privat]")?.textContent).toBe(
      mening().replace("{belopp}", "1\u00a0290\u00a0kr"),
    );
  });

  it("utan privat del: kvittonas belopp och ingen rad under", () => {
    const rad = rendera([kvitto("a", 6_638_000, 6_638_000)]);
    expect(rad.querySelector("[data-valda-antal]")?.textContent).toBe("1 kvitto · 66\u00a0380\u00a0kr");
    expect(rad.querySelector("[data-valda-privat]")).toBeNull();
  });
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Namnet som sparas står i flödet från första frågan, med Byt namn
// (docs/design.md, "Sortera kvittona", Kristoffer 2026-12-23).
describe("arbetets namn i sorteringen", () => {
  const texten = (var_: string) => {
    const d = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const m = d.match(new RegExp(`^\\| ${var_} \\| \\*"([^"]+)"\\* \\|$`, "m"));
    if (!m) throw new Error(`design.md saknar raden ${var_}`);
    return m[1];
  };

  it("visar förslaget med Byt namn, och Byt namn öppnar ett fält med namnet som skickas", async () => {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const rot = createRoot(div);
    await act(async () =>
      rot.render(createElement(HogFlode, { kvitton: [kvitto("a", 100_000, 100_000)], kop: "bostaden", namnForslag: "Nytt badrum", upplatelseform: "fastighet" })),
    );
    const valda = div.querySelector("[data-valda]")!;
    expect(valda.firstElementChild?.textContent).toBe(texten("Flödet, ovanför namnet"));
    expect(valda.querySelector("[data-arbetets-namn]")?.textContent).toBe("Nytt badrum");
    // Inget namn skickas förrän hon bytt: då gäller förslaget på servern.
    expect(div.querySelector('input[name="namn"]')).toBeNull();
    const knapp = [...valda.querySelectorAll("button")].find((b) => b.textContent === texten("Flödet och arbetets sida, länken vid namnet"));
    expect(knapp, "Byt namn").toBeTruthy();
    await act(async () => knapp!.click());
    const falt = div.querySelector<HTMLInputElement>('input[name="namn"]');
    expect(falt?.value).toBe("Nytt badrum");
    expect(div.querySelector("[data-arbetets-namn]")).toBeNull();
    act(() => rot.unmount());
    div.remove();
  });
});
