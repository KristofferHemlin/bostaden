// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// docs/design.md, Typografi: "Det gäller även medan man skriver. Ett
// beloppsfält formaterar löpande: 4000000 blir 4 000 000 under inmatningen."
//
// Funnet av Kristoffer 2026-12-11 i produktionen: tillskottets belopp stod
// som 40000 medan han skrev, och listan visade sedan 40 000 kr. Samma sak
// gällde köpkostnaderna och försäljningsutgifterna i checklistan – vanliga
// <input> i stället för BeloppFalt. Tillskotten och fonderna frågas inte
// efter sedan 2026-12-11.
//
// Provet skriver 40000 i varje fält och läser fältets värde: det ska vara
// 40 000 med hårt mellanslag. Det prövar dessutom att ett belopp som servern
// avvisar står kvar i fältet. Formulären skickas via action-propen, och React
// nollställer okontrollerade fält när actionen är klar, så det hon skrev
// försvann (sett i produktionen samma dag, på ett fält som sedan dess är borttaget).
//
// Serverfunktionerna är attrapper som svarar med ett fel.

const h = vi.hoisted(() => ({ fel: { fel: "Avvisat i provet." } }));

vi.mock("@/app/export/deklaration-actions", () => ({
  sparaKopkostnader: vi.fn(async () => h.fel),
  sparaForsaljningsutgifter: vi.fn(async () => h.fel),
  sparaArbeteForeForsaljningen: vi.fn(async () => ({})),
  sparaRedanDeklarerad: vi.fn(async () => ({})),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  usePathname: () => "/export/forsaljning",
  useSearchParams: () => new URLSearchParams(),
}));

import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { KopkostnaderSvar, UtgifterSvar } from "@/app/export/deklaration-svar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const HÅRT = "\u00a0";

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
  document.body.innerHTML = "";
});

async function rendera(el: ReactElement) {
  await act(async () => rot.render(el));
}

function knapp(text: string): HTMLButtonElement {
  const k = [...behallare.querySelectorAll("button")].find((b) => b.textContent === text);
  if (!k) throw new Error(`knappen ${text} finns inte`);
  return k as HTMLButtonElement;
}

function falt(namn: string): HTMLInputElement {
  const f = behallare.querySelector<HTMLInputElement>(`input[name="${namn}"]`);
  if (!f) throw new Error(`fältet ${namn} finns inte`);
  return f;
}

async function skriv(namn: string, text: string) {
  const f = falt(namn);
  const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    satt.call(f, text);
    f.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function skicka(text: string) {
  await act(async () => knapp(text).click());
  for (let i = 0; i < 10; i++) await act(async () => new Promise((r) => setTimeout(r, 0)));
}

type Fall = { namn: string; falt: string; knapp: string; rendera: () => Promise<void> };

const FALLEN: Fall[] = [
  {
    namn: "köpkostnaderna",
    falt: "kopkostnader",
    knapp: "Spara",
    rendera: () => rendera(createElement(KopkostnaderSvar, { deklaration: "slut", kopkostnader: null, hjalp: "" })),
  },
  {
    namn: "försäljningsutgifterna",
    falt: "forsaljningsutgifter",
    knapp: "Spara",
    rendera: () => rendera(createElement(UtgifterSvar, { deklaration: "slut", utgifter: null, hjalp: "" })),
  },
];

describe("beloppsfälten formaterar medan man skriver", () => {
  for (const f of FALLEN) {
    it(`${f.namn}: 40000 blir 40 000 i fältet`, async () => {
      await f.rendera();
      await skriv(f.falt, "40000");
      expect(falt(f.falt).value).toBe(`40${HÅRT}000`);
    });

    it(`${f.namn}: ett avvisat belopp står kvar i fältet`, async () => {
      await f.rendera();
      await skriv(f.falt, "40000");
      await skicka(f.knapp);
      expect(behallare.textContent, "förutsättningen: servern avvisade").toContain("Avvisat i provet.");
      expect(falt(f.falt).value).toBe(`40${HÅRT}000`);
    });
  }
});

describe("ett sparat belopp visas formaterat", () => {
  it("köpkostnaderna med 0 kr sparat visar 0", async () => {
    await rendera(createElement(KopkostnaderSvar, { deklaration: "slut", kopkostnader: 0, hjalp: "" }));
    expect(falt("kopkostnader").value).toBe("0");
  });
});
