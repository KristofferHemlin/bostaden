// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Väntande inbjudan i ett ark (docs/design.md, samma rubrik; beslutat av
// Kristoffer 2026-12-18). Ett tryck pa raden pa oversikten, eller pa "Visa
// länken igen" i Installningar, oppnar ett ark ovanpa sidan i samma ogonblick:
// rubriken direkt, grå ytor tills servern svarat, och raden byter aldrig text
// till "Hämtar…". Stangs med krysset, Stäng, Esc och ett tryck pa bakgrunden,
// och fokus gar tillbaka dit hon tryckte.
//
// Servern ar en attrapp vars svar provet slapper fram nar det vill, sa att
// laget medan det hamtas gar att se.

const h = vi.hoisted(() => ({
  visa: vi.fn(),
  aterkalla: vi.fn(async () => ({})),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  usePathname: () => "/",
}));
vi.mock("@/app/inbjudan/actions", () => ({
  skapaInbjudanAction: vi.fn(async () => ({})),
  aterkallaInbjudanAction: h.aterkalla,
  visaInbjudanAction: h.visa,
}));
vi.mock("@/app/bostaden/actions", () => ({}));

import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { VantandeInbjudan } from "@/app/inbjudan/vantande-inbjudan";
import { TillgangKort } from "@/app/installningar/dela-bostaden";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const EPOST = "ali@exempel.se";
const INBJUDAN = "e0000000-0000-4000-8000-0000000000e1";
const LANK = `https://kvittobo.com/inbjudan/${INBJUDAN}`;
const SVAR = { ok: true, lank: LANK, qrSvg: "<svg data-qr></svg>", epost: EPOST, harKonto: false, mejlad: true };

function lydelse(rad: string): string {
  const m = lydelseITabellrad(lasDesign(), rad).match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`raden "${rad}" i design.md har ingen citerad text`);
  return m[1];
}

let behallare: HTMLDivElement;
let rot: Root;
let slapp: (v: unknown) => void;

beforeEach(() => {
  h.visa.mockReset();
  // Svaret kommer forst nar provet slapper det.
  h.visa.mockImplementation(() => new Promise((r) => (slapp = r)));
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
  document.body.style.overflow = "";
});

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const allText = () => (document.body.textContent ?? "").replace(/\s+/g, " ");

async function svara(v: unknown = SVAR) {
  await act(async () => {
    slapp(v);
    await Promise.resolve();
  });
}

const platser: [string, () => ReactElement, () => HTMLElement][] = [
  [
    "raden pa oversikten",
    () => createElement(VantandeInbjudan, { id: INBJUDAN, epost: EPOST, mejlad: true }),
    () => behallare.querySelector<HTMLElement>("[data-vantande-inbjudan]")!,
  ],
  [
    "Visa länken igen i Installningar",
    () =>
      createElement(TillgangKort, {
        data: {
          medlemmar: [{ epost: "anna@exempel.se", du: true, andel: 50 }],
          inbjudningar: [{ id: INBJUDAN, epost: EPOST, andel: 50, franDig: true }],
        },
      }),
    () => [...behallare.querySelectorAll("button")].find((b) => b.textContent === "Visa länken igen")!,
  ],
];

for (const [namn, komponent, utlosare] of platser) {
  describe(namn, () => {
    beforeEach(async () => {
      await act(async () => rot.render(komponent()));
      expect(utlosare(), "knappen som oppnar arket").toBeTruthy();
    });

    it("ett tryck oppnar arket direkt, med rubriken, innan servern svarat", async () => {
      expect(dialog()).toBeNull();
      await act(async () => utlosare().click());
      const d = dialog();
      expect(d).not.toBeNull();
      expect(d!.getAttribute("aria-modal")).toBe("true");
      const rubrik = document.getElementById(d!.getAttribute("aria-labelledby")!);
      expect(rubrik?.textContent).toBe(lydelse("Arkets rubrik"));
      expect(d!.getAttribute("aria-busy")).toBe("true");
      expect(d!.querySelector("[data-qr]")).toBeNull();
      expect(h.visa).toHaveBeenCalledTimes(1);
      expect((h.visa.mock.calls[0] as [unknown, FormData])[1].get("inbjudan_id")).toBe(INBJUDAN);
    });

    it("ingenting sager Hämtar… medan det hamtas", async () => {
      await act(async () => utlosare().click());
      expect(allText()).not.toContain("Hämtar");
    });

    it("nar servern svarat star koden och lanken i arket, inte pa sidan", async () => {
      await act(async () => utlosare().click());
      await svara();
      const d = dialog()!;
      expect(d.getAttribute("aria-busy")).toBe("false");
      expect(d.querySelector("[data-qr]")).not.toBeNull();
      expect(d.querySelector<HTMLInputElement>('input[aria-label="Länk till inbjudan"]')!.value).toBe(LANK);
      expect(behallare.contains(d)).toBe(false);
      expect(behallare.querySelector('input[aria-label="Länk till inbjudan"]')).toBeNull();
    });

    it("ett fel star i arket", async () => {
      await act(async () => utlosare().click());
      await svara({ fel: "Inbjudan är redan använd eller återkallad." });
      expect(dialog()!.querySelector('[role="alert"]')?.textContent).toBe("Inbjudan är redan använd eller återkallad.");
    });

    it("Stäng stanger, och fokus gar tillbaka", async () => {
      await act(async () => utlosare().click());
      await svara();
      const stang = [...dialog()!.querySelectorAll("button")].filter((b) => b.textContent === lydelse("Arkets stängknapp"));
      expect(stang).toHaveLength(1);
      await act(async () => stang[0].click());
      expect(dialog()).toBeNull();
      expect(document.activeElement).toBe(utlosare());
    });

    it("krysset stanger", async () => {
      await act(async () => utlosare().click());
      const kryss = dialog()!.querySelector<HTMLButtonElement>('button[aria-label="Stäng"]');
      expect(kryss).not.toBeNull();
      await act(async () => kryss!.click());
      expect(dialog()).toBeNull();
    });

    it("Esc stanger", async () => {
      await act(async () => utlosare().click());
      await act(async () => {
        dialog()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      expect(dialog()).toBeNull();
      expect(document.activeElement).toBe(utlosare());
    });

    it("ett tryck pa bakgrunden stanger, ett tryck i arket gor det inte", async () => {
      await act(async () => utlosare().click());
      const bakgrund = dialog()!.parentElement!;
      await act(async () => {
        dialog()!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      });
      expect(dialog()).not.toBeNull();
      await act(async () => {
        bakgrund.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
      });
      expect(dialog()).toBeNull();
    });

    it("sidan bakom rullar inte medan arket ar oppet", async () => {
      await act(async () => utlosare().click());
      expect(document.body.style.overflow).toBe("hidden");
      await act(async () => {
        dialog()!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      expect(document.body.style.overflow).toBe("");
    });
  });
}
