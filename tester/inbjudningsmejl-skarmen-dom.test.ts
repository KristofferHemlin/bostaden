// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Skarmen efter Skapa inbjudan och lanken som visas igen (docs/design.md,
// "Inbjudningsmejlet"). Den vantade texten lases ur designfilen, inne i
// provet, och jamfors mot hela elementets text – aldrig en delstrang. Exemplet
// i tabellen ar ali@exempel.se; provet anvander samma adress.

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  usePathname: () => "/",
}));
vi.mock("@/app/inbjudan/actions", () => ({
  skapaInbjudanAction: vi.fn(async () => ({})),
  aterkallaInbjudanAction: vi.fn(async () => ({})),
  visaInbjudanAction: vi.fn(async () => ({})),
}));
vi.mock("@/app/bostaden/actions", () => ({}));

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Inbjudningskod } from "@/app/installningar/dela-bostaden";
import { VantandeInbjudan } from "@/app/inbjudan/vantande-inbjudan";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const EPOST = "ali@exempel.se";

/** Cellens citat utan *"…"*. */
function lydelse(rad: string): string {
  const cell = lydelseITabellrad(lasDesign(), rad);
  const m = cell.match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`raden "${rad}" i design.md har ingen citerad text`);
  return m[1];
}

let behallare: HTMLDivElement;
let rot: Root;

beforeEach(() => {
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});
afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
});

function visaKod(extra: { mejl?: "skickat" | "fel" | "sparr"; mejlad?: boolean }) {
  act(() =>
    rot.render(
      createElement(Inbjudningskod, {
        resultat: {
          ok: true,
          lank: "https://kvittobo.com/inbjudan/e0000000-0000-4000-8000-0000000000e1",
          qrSvg: "<svg data-qr></svg>",
          epost: EPOST,
          harKonto: false,
          ...extra,
        },
        onKlar: () => {},
      }),
    ),
  );
}

/** Hela texten i elementet med data-mejlrad, med mellanrum som i webblasaren. */
function mejlraden(): string {
  const el = behallare.querySelector("[data-mejlrad]");
  if (!el) throw new Error("hittade ingen rad om mejlet");
  return (el.textContent ?? "").replace(/\s+/g, " ").trim();
}

const texter = () => [...behallare.querySelectorAll("h2, p")].map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim());

describe("efter Skapa inbjudan", () => {
  it("mejlet skickat: rubriken, raden om mejlet och raden om koden, fore koden", () => {
    visaKod({ mejl: "skickat" });
    expect(behallare.querySelector("h2")?.textContent).toBe(lydelse("Rubriken efter Skapa inbjudan"));
    // Bocken ar aria-hidden; raden ar texten bredvid den.
    const text = behallare.querySelector("[data-mejlrad] > span:not([aria-hidden])");
    expect((text?.textContent ?? "").replace(/\s+/g, " ").trim()).toBe(lydelse("Raden när mejlet är skickat"));
    expect(texter()).toContain(lydelse("Raden under, när mejlet är skickat"));
    const rad = behallare.querySelector("[data-mejlrad]")!;
    const qr = behallare.querySelector("[role=img]")!;
    expect(rad.compareDocumentPosition(qr) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("bocken lases inte upp", () => {
    visaKod({ mejl: "skickat" });
    const bock = [...behallare.querySelectorAll("[data-mejlrad] span")].find((s) => s.textContent === "✓");
    expect(bock?.getAttribute("aria-hidden")).toBe("true");
  });

  it("mejlet gick inte fram: rutan, och koden och lanken finns kvar", () => {
    visaKod({ mejl: "fel" });
    expect(behallare.querySelector("h2")?.textContent).toBe(lydelse("Rubriken efter Skapa inbjudan"));
    expect(mejlraden()).toBe(lydelse("Rutan när mejlet inte gick fram"));
    expect(behallare.querySelector("[data-qr]")).not.toBeNull();
    expect(texter()).not.toContain(lydelse("Raden under, när mejlet är skickat"));
  });

  it("sparren: rutan, och koden och lanken finns kvar", () => {
    visaKod({ mejl: "sparr" });
    expect(mejlraden()).toBe(lydelse("Rutan vid spärren"));
    expect(behallare.querySelector("[data-qr]")).not.toBeNull();
  });

  it("rutans forsta mening ar i fetstil", () => {
    visaKod({ mejl: "fel" });
    expect(behallare.querySelector("[data-mejlrad] b")?.textContent).toBe("Mejlet kunde inte skickas.");
  });

  it("beskedet nar den som lyssnar pa sidan", () => {
    visaKod({ mejl: "fel" });
    expect(behallare.querySelector("[data-mejlrad]")?.getAttribute("role")).toBe("status");
  });
});

describe("nar lanken visas igen", () => {
  it("mejlad", () => {
    visaKod({ mejlad: true });
    expect(mejlraden()).toBe(lydelse("Raden när länken visas igen, mejlat"));
    expect(behallare.querySelector("h2")).toBeNull();
  });

  it("inte mejlad", () => {
    visaKod({ mejlad: false });
    expect(mejlraden()).toBe(lydelse("Raden när länken visas igen, inte mejlat"));
  });

  it("ingen rad sager att appen inte skickar nagot", () => {
    for (const mejlad of [true, false]) {
      visaKod({ mejlad });
      expect(behallare.textContent).not.toMatch(/skickar ingenting/);
    }
  });
});

describe("raden pa oversikten", () => {
  function visaRad(mejlad: boolean) {
    act(() => rot.render(createElement(VantandeInbjudan, { id: "e0000000-0000-4000-8000-0000000000e1", epost: EPOST, mejlad })));
    const knapp = behallare.querySelector("[data-vantande-inbjudan]");
    if (!knapp) throw new Error("hittade ingen vantande inbjudan");
    return [...knapp.querySelectorAll("span")].map((s) => s.textContent);
  }

  it("mejlad", () => {
    expect(visaRad(true)).toContain(lydelse("Översiktens rad, mejlat"));
  });

  it("inte mejlad", () => {
    expect(visaRad(false)).toContain(lydelse("Översiktens rad, inte mejlat"));
  });
});
