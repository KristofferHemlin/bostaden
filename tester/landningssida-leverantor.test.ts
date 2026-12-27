// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Landningssida } from "@/app/landningssida";

// Landningssidan visar en påhittad leverantör, inte ett riktigt varumärke
// (commit b145525, 2026-12-13). Kvittopappret i telefonbilden stod kvar som
// BYGGMAX medan avläsningen sa Bygghandeln – hittat av Kristoffer 2026-12-27.
function sida(): HTMLElement {
  const el = document.createElement("div");
  el.innerHTML = renderToStaticMarkup(createElement(Landningssida));
  return el;
}

describe("landningssidans leverantör", () => {
  it("Byggmax står ingenstans på sidan", () => {
    expect(sida().textContent ?? "").not.toMatch(/byggmax/i);
  });

  it("kvittopappret och avläsningen har samma leverantör", () => {
    const el = sida();
    const papper = el.querySelector("[data-telefon-papper] div.font-bold");
    const avlasning = [...el.querySelectorAll("[data-telefon-avlasning] span")].find((s) =>
      (s.textContent ?? "").startsWith("Leverantör"),
    );
    if (!papper) throw new Error("hittade inte kvittopapprets leverantör");
    if (!avlasning) throw new Error("hittade inte avläsningens leverantör");
    const iAvlasningen = avlasning.querySelector("strong")?.textContent ?? "";
    expect(papper.textContent).toBe(iAvlasningen.toUpperCase());
  });
});
