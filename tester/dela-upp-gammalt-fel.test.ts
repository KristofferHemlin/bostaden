// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Uppdelningens fel galler de rader som skickades. Funnet 2026-12-08 vid en
// genomklickning: servern avvisade raderna, hon andrade dem sa att de gick
// ihop, och sidan visade da "Raderna går ihop med totalbeloppet." och serverns
// gamla fel samtidigt – tva besked som sager emot varandra om samma rader.
// Felet ska bara sta kvar sa lange raderna ar de som avvisades.

const FEL = "Raderna går inte ihop med kvittots totalbelopp.";

const h = vi.hoisted(() => ({
  delaUppKostnad: vi.fn(async (_f: unknown, _fd: FormData) => ({
    fel: "Raderna går inte ihop med kvittots totalbelopp.",
  })),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  usePathname: () => "/",
}));
vi.mock("@/app/kostnad/[id]/actions", () => ({
  delaUppKostnad: h.delaUppKostnad,
}));

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { DelaUppForm } from "@/app/kostnad/[id]/dela/form";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let behallare: HTMLDivElement;
let rot: Root;

beforeEach(() => {
  vi.clearAllMocks();
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
});

function felrutan(): HTMLElement | null {
  return behallare.querySelector<HTMLElement>('[role="alert"]');
}

function beloppsfalt(): HTMLInputElement[] {
  return [...behallare.querySelectorAll<HTMLInputElement>('input[placeholder="0,00"]')];
}

async function skrivBelopp(index: number, text: string) {
  const e = beloppsfalt()[index];
  if (!e) throw new Error(`hittade inget beloppsfalt nummer ${index + 1}`);
  const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    satt.call(e, text);
    e.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function sparaOchVantaPaFel() {
  const knapp = [...behallare.querySelectorAll("button")].find(
    (b) => b.textContent === "Spara uppdelningen",
  );
  if (!knapp) throw new Error('hittade ingen knapp "Spara uppdelningen"');
  await act(async () => knapp.click());
  for (let i = 0; i < 20 && felrutan()?.textContent !== FEL; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
  // Forutsattningen: felet visades. Annars provar resten ingenting.
  if (felrutan()?.textContent !== FEL) throw new Error(`felet "${FEL}" visades aldrig`);
  expect(h.delaUppKostnad).toHaveBeenCalledTimes(1);
}

async function rendera() {
  await act(async () =>
    rot.render(
      createElement(DelaUppForm, {
        kostnadId: "k1",
        totalbelopp: 1_000_000,
        projekt: [{ id: "p1", namn: "Badrummet", arText: "2026" }],
        startRader: [
          { artikel: "Kakel", belopp: "6000", mal: "p1", andel: "100" },
          { artikel: "Fog", belopp: "3000", mal: "", andel: "" },
        ],
      }),
    ),
  );
}

describe("uppdelningens fel galler raderna som skickades", () => {
  it("felet forsvinner nar raderna andras, och bekraftelsen star ensam", async () => {
    await rendera();
    await sparaOchVantaPaFel();

    await skrivBelopp(1, "4000");

    expect(behallare.textContent).toContain("Raderna går ihop med totalbeloppet.");
    expect(felrutan()).toBeNull();
  });

  it("felet kommer tillbaka om raderna andras tillbaka till de som avvisades", async () => {
    await rendera();
    await sparaOchVantaPaFel();

    await skrivBelopp(1, "4000");
    expect(felrutan()).toBeNull();
    await skrivBelopp(1, "3000");

    expect(felrutan()?.textContent).toBe(FEL);
  });
});
