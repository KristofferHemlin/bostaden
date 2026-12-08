// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Adressen som foljer med mellan vagarna in ligger i flikens sessionStorage
// (src/lib/epost-for-fliken.ts). Beslutat av Kristoffer 2026-12-08: den toms
// vid utloggning, sa att nasta person i samma flik inte moter den forra
// personens adress ifylld pa inloggningen eller i Glömt lösenordet.

const h = vi.hoisted(() => ({ loggaUt: vi.fn(async () => {}) }));
vi.mock("@/app/login/actions", () => ({ loggaUt: h.loggaUt }));

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { LoggaUtKnapp } from "@/components/logga-ut-knapp";
import { lasEpostForFliken, sparaEpostForFliken } from "@/lib/epost-for-fliken";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let behallare: HTMLDivElement;
let rot: Root;

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
});

describe("Logga ut glommer flikens adress", () => {
  it("adressen ar borta efter trycket, och utloggningen kors", async () => {
    sparaEpostForFliken("anna@exempel.se");
    // Forutsattningen: adressen fanns innan trycket.
    expect(lasEpostForFliken()).toBe("anna@exempel.se");

    await act(async () => rot.render(createElement(LoggaUtKnapp)));
    const knapp = [...behallare.querySelectorAll("button")].find((b) => b.textContent === "Logga ut");
    if (!knapp) throw new Error('hittade ingen knapp "Logga ut"');
    await act(async () => knapp.click());
    for (let i = 0; i < 20 && h.loggaUt.mock.calls.length === 0; i++) {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 0));
      });
    }

    expect(lasEpostForFliken()).toBe("");
    expect(h.loggaUt).toHaveBeenCalledTimes(1);
  });
});

/** Alla .ts/.tsx under src, rakade ur tradet och inte ur en lista. */
function kallfiler(katalog: string): string[] {
  return readdirSync(katalog).flatMap((namn) => {
    const fil = path.join(katalog, namn);
    if (statSync(fil).isDirectory()) return kallfiler(fil);
    return /\.tsx?$/.test(namn) ? [fil] : [];
  });
}

describe("varje utloggning gar via LoggaUtKnapp", () => {
  it("ingen annan fil skickar ett formular direkt till loggaUt", () => {
    const src = path.join(process.cwd(), "src");
    const filer = kallfiler(src);
    // Forutsattningen: uppslaget hittar komponenten, annars bevisar ett tomt
    // utfall ingenting.
    const komponent = filer.filter((f) => /action=\{loggaUt\}/.test(readFileSync(f, "utf-8")));
    expect(komponent.map((f) => path.relative(src, f))).toEqual(["components/logga-ut-knapp.tsx"]);
  });
});
