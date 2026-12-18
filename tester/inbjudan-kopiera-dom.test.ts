// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// "Kopiera länken" i inbjudan (Inbjudningskod: efter Skapa inbjudan och i
// arket "Visa länken igen"). Rapporterat av Kristoffer 2026-12-18: knappen
// gav "Länken gick inte att kopiera – markera den och kopiera själv." i
// produktionen.
//
// Uppmätt samma dag i Claude-appens inbyggda webbläsare, på en provsida med
// en enda knapp och ett riktigt klick: navigator.clipboard.writeText avvisas
// alltid med NotAllowedError ("Write permission denied"), medan
// document.execCommand("copy") på ett markerat fält kopierar (kontrollerat med
// pbpaste), också efter att writeText avvisats. Webbläsare kan alltså vägra
// Clipboard API:t helt och ändå kopiera den äldre vägen. Därför provar knappen
// den vägen innan den ger upp, och felet visas bara när båda vägrar.

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("@/app/inbjudan/actions", () => ({
  skapaInbjudanAction: vi.fn(),
  aterkallaInbjudanAction: vi.fn(),
  visaInbjudanAction: vi.fn(),
}));

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Inbjudningskod } from "@/app/installningar/dela-bostaden";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const LANK = "https://kvittobo.com/inbjudan/e0000000-0000-4000-8000-0000000000f1";
const FEL = "Länken gick inte att kopiera – markera den och kopiera själv.";

let behallare: HTMLDivElement;
let rot: Root;
/** Vad execCommand("copy") kopierade: den markerade texten när det anropas. */
let kopieratDenGamlaVagen: string | null;
let execSvar: boolean;

beforeEach(() => {
  kopieratDenGamlaVagen = null;
  execSvar = true;
  Object.defineProperty(document, "execCommand", {
    configurable: true,
    value: vi.fn((kommando: string) => {
      if (kommando !== "copy") return false;
      const a = document.activeElement;
      if (a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) {
        kopieratDenGamlaVagen = a.value.slice(a.selectionStart ?? 0, a.selectionEnd ?? 0);
      }
      return execSvar;
    }),
  });
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: undefined });
});

function clipboard(writeText: ((t: string) => Promise<void>) | null) {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: writeText ? { writeText: vi.fn(writeText) } : undefined,
  });
}

async function tryckKopiera() {
  await act(async () =>
    rot.render(
      createElement(Inbjudningskod, {
        resultat: { ok: true, lank: LANK, qrSvg: "<svg></svg>", epost: "ali@exempel.se", harKonto: false },
        onKlar: () => {},
      }),
    ),
  );
  const knapp = [...behallare.querySelectorAll("button")].find((b) => b.textContent === "Kopiera länken");
  if (!knapp) throw new Error("knappen Kopiera länken finns inte");
  knapp.focus();
  await act(async () => knapp.click());
  return knapp;
}

const larm = () => [...behallare.querySelectorAll('[role="alert"]')].map((e) => e.textContent);
const knappText = () =>
  [...behallare.querySelectorAll("button")].map((b) => b.textContent).find((t) => t?.startsWith("Länken") || t?.startsWith("Kopiera"));

describe("Kopiera länken", () => {
  it("Clipboard API:t fungerar: länken kopieras den vägen", async () => {
    let kopierat: string | null = null;
    clipboard(async (t) => {
      kopierat = t;
    });
    await tryckKopiera();
    expect(kopierat).toBe(LANK);
    expect(document.execCommand).not.toHaveBeenCalled();
    expect(knappText()).toBe("Länken är kopierad");
    expect(larm()).toEqual([]);
  });

  it("Clipboard API:t vägrar: länken kopieras från fältet, utan fel", async () => {
    clipboard(async () => {
      throw new DOMException("Write permission denied.", "NotAllowedError");
    });
    const knapp = await tryckKopiera();
    expect(kopieratDenGamlaVagen).toBe(LANK);
    expect(knappText()).toBe("Länken är kopierad");
    expect(larm()).toEqual([]);
    expect(document.activeElement, "fokus tillbaka på knappen").toBe(knapp);
  });

  it("Clipboard API:t saknas: länken kopieras från fältet", async () => {
    clipboard(null);
    await tryckKopiera();
    expect(kopieratDenGamlaVagen).toBe(LANK);
    expect(knappText()).toBe("Länken är kopierad");
    expect(larm()).toEqual([]);
  });

  it("båda vägarna vägrar: felet visas", async () => {
    clipboard(async () => {
      throw new DOMException("Write permission denied.", "NotAllowedError");
    });
    execSvar = false;
    await tryckKopiera();
    expect(knappText()).toBe("Kopiera länken");
    expect(larm()).toEqual([FEL]);
  });
});
