// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { OppenLista } from "@/components/oppen-lista";

// docs/design.md, "Fliken Underlag": listan över kvitton som inte räknas med
// är öppen när hon kommer tillbaka från ett av dem, om hon lämnade den öppen.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let plats: HTMLDivElement;
let rot: Root;
beforeEach(() => {
  sessionStorage.clear();
  plats = document.body.appendChild(document.createElement("div"));
});
afterEach(() => {
  act(() => rot.unmount());
  plats.remove();
});

const visa = (id: string) => {
  rot = createRoot(plats);
  act(() => rot.render(createElement(OppenLista, { id, rubrik: "2 kvitton räknas inte med", rubrikKlass: "", children: "raderna" })));
  return plats.querySelector("details")!;
};
/** Som webbläsaren: läget ändras, sedan kommer toggle. */
const satt = (d: HTMLDetailsElement, oppen: boolean) =>
  act(() => {
    d.open = oppen;
    d.dispatchEvent(new Event("toggle"));
  });
const lamna = () => act(() => rot.unmount());

it("stängd från början, öppen efter återkomsten, och stängd igen när hon stängt den", () => {
  const forst = visa("a");
  expect(forst.open).toBe(false);
  satt(forst, true);
  lamna();
  const igen = visa("a");
  expect(igen.open).toBe(true);
  satt(igen, false);
  lamna();
  expect(visa("a").open).toBe(false);
});

it("en annan bostads lista påverkas inte", () => {
  satt(visa("a"), true);
  lamna();
  expect(visa("b").open).toBe(false);
});
