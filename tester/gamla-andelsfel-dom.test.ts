// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Ett fel från ett tidigare försök står inte kvar under ett giltigt tal – i
// varje andelsfält, inte bara på andelssidan (docs/design.md, "Ett fel från
// ett tidigare försök försvinner när hon ändrar talet"; beslutat av Kristoffer
// 2026-12-09). Andelssidan prövas i andelsskarmen-dom.test.ts.
//
// Varje fall: servern avvisar första försöket med ett fel, hon skriver ett
// giltigt tal, och felet ska vara borta. Förutsättningen – att felet syntes –
// prövas först, annars kunde provet gå igenom på ett fel som aldrig visades.

const h = vi.hoisted(() => ({
  bekrafta: vi.fn(async (): Promise<Record<string, string>> => ({})),
  skapa: vi.fn(async (): Promise<Record<string, string>> => ({})),
  aterkalla: vi.fn(async (): Promise<Record<string, string>> => ({})),
  forvarvet: vi.fn(async (): Promise<Record<string, string>> => ({})),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  usePathname: () => "/",
}));
vi.mock("@/app/forsaljning/andel/actions", () => ({ bekraftaAndel: h.bekrafta }));
vi.mock("@/app/inbjudan/actions", () => ({
  skapaInbjudanAction: h.skapa,
  aterkallaInbjudanAction: h.aterkalla,
  visaInbjudanAction: vi.fn(async () => ({})),
}));
vi.mock("@/app/installningar/actions", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  sparaForvarvet: h.forvarvet,
}));

import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { BekraftaAndel } from "@/app/forsaljning/andel/form";
import { SkapaInbjudan, TillgangKort } from "@/app/installningar/dela-bostaden";
import { ForvarvetKort } from "@/app/installningar/kort";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SERVERNS_FEL = "Ange ägarandelen i procent, t.ex. 100 om du äger hela bostaden.";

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

async function rendera(el: ReactElement) {
  await act(async () => rot.render(el));
}
// I hela dokumentet: aterkallelsens ark ligger i body, utanfor behallaren.
const falt = (namn: string) => {
  const f = document.querySelector<HTMLInputElement>(`input[name="${namn}"]`);
  if (!f) throw new Error(`fältet ${namn} finns inte`);
  return f;
};
const knapp = (text: string) => {
  const k = [...behallare.querySelectorAll("button")].find((b) => b.textContent === text);
  if (!k) throw new Error(`knappen "${text}" finns inte`);
  return k;
};
/** Varje text som läses upp som ett fel, hel. */
const larm = () => [...document.querySelectorAll('[role="alert"]')].map((e) => e.textContent ?? "");

async function skriv(input: HTMLInputElement, varde: string) {
  const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    satt.call(input, varde);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function tryck(k: HTMLButtonElement) {
  await act(async () => k.click());
  await act(async () => {});
}

describe("bekräftelsen av andelen vid försäljningen", () => {
  it("serverns fel försvinner när talet blir giltigt", async () => {
    h.bekrafta.mockResolvedValueOnce({ fel: SERVERNS_FEL, falt: "agarandel" });
    await rendera(
      createElement(BekraftaAndel, {
        egenAndel: null,
        medlemmar: [{ epost: "a@exempel.se", andel: null, du: true }],
        inbjudningar: [],
        nasta: "skick" as never,
      }),
    );
    await tryck(knapp("Bekräfta ägarandelen"));
    expect(h.bekrafta).toHaveBeenCalledTimes(1);
    expect(larm(), "förutsättningen: serverns fel visades").toEqual([SERVERNS_FEL]);
    await skriv(falt("agarandel"), "50");
    expect(larm()).toEqual([]);
    expect(falt("agarandel").getAttribute("aria-invalid")).not.toBe("true");
  });
});

describe("inbjudan", () => {
  it("serverns fel om andelen försvinner när talet ändras", async () => {
    h.skapa.mockResolvedValueOnce({ fel: "Ange andelen för den du bjuder in." });
    // Knappen är avstängd tills andelen är ifylld (docs/design.md, "Steget
    // Bjud in en delägare"), så servern vägrar här ett svar formuläret
    // släppte igenom – till exempel en andel som hunnit tas av någon annan.
    await rendera(
      createElement(SkapaInbjudan, { egenAndel: 50, ovriga: [], egenAndelFalt: true, onKlar: () => {} }),
    );
    await skriv(falt("epost"), "doris@exempel.se");
    await skriv(falt("inbjuden_andel"), "50");
    await tryck(knapp("Ja, samma dag"));
    await tryck(knapp("Skapa inbjudan"));
    expect(h.skapa).toHaveBeenCalledTimes(1);
    expect(larm(), "förutsättningen: serverns fel visades").toEqual(["Ange andelen för den du bjuder in."]);
    await skriv(falt("inbjuden_andel"), "40");
    expect(larm()).toEqual([]);
  });
});

describe("frågan före en återkallelse", () => {
  it("serverns fel försvinner när andelen ändras", async () => {
    h.aterkalla.mockResolvedValueOnce({ fel: `Din andel: ${SERVERNS_FEL}` });
    await rendera(
      createElement(TillgangKort, {
        data: {
          medlemmar: [{ epost: "anna@exempel.se", du: true, andel: 50 }],
          inbjudningar: [{ id: "i1", epost: "bertil@exempel.se", andel: 50, franDig: true }],
        },
      }),
    );
    await tryck(knapp("Återkalla"));
    // Arket ligger i body sedan 2026-12-18 (tester/aterkalla-ark-dom.test.ts).
    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog) throw new Error("ingen fråga öppen");
    const ja = [...dialog.querySelectorAll("button")].find((b) => b.type === "submit");
    if (!ja) throw new Error("frågan saknar en knapp som skickar");
    await tryck(ja as HTMLButtonElement);
    expect(h.aterkalla).toHaveBeenCalledTimes(1);
    expect(larm(), "förutsättningen: serverns fel visades").toEqual([`Din andel: ${SERVERNS_FEL}`]);
    await skriv(falt("egen_andel"), "60");
    expect(larm()).toEqual([]);
  });
});

describe("kortet Förvärvet i inställningarna", () => {
  it("serverns fel vid andelen försvinner när talet ändras", async () => {
    h.forvarvet.mockResolvedValueOnce({ fel: SERVERNS_FEL, falt: "agarandel" });
    const formRef: { current: HTMLFormElement | null } = { current: null };
    const ingenting = () => {};
    await rendera(
      createElement(ForvarvetKort, {
        data: {
          tilltradesdatum: "2018-06-01",
          kopeskillingOren: null,
          kopkostnaderOren: null,
          kop: null,
          arBostadsratt: false,
          agarandelProcent: 50,
          bostadsfragor: { upplatelseform: "fastighet", forstaAgare: false, ombildning: null } as never,
        },
        oppen: true,
        formRef,
        onAndra: ingenting,
        onAvbryt: ingenting,
        onDirty: ingenting,
        onKlar: ingenting,
      }),
    );
    if (!formRef.current) throw new Error("kortet gav inget formulär");
    await act(async () => formRef.current!.requestSubmit());
    await act(async () => {});
    expect(h.forvarvet).toHaveBeenCalledTimes(1);
    expect(larm(), "förutsättningen: serverns fel visades").toEqual([SERVERNS_FEL]);
    await skriv(falt("agarandel"), "40");
    expect(larm()).toEqual([]);
  });
});
