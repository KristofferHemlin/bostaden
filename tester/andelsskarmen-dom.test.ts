// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Andelsskarmen och inbjudningssteget efter den. Skarmen har sedan
// 2026-12-18 bara faltet och "Spara ägarandelen" (Kristoffers beslut, fore
// design.md): inget eko och inget erbjudande medan hon skriver, eftersom
// vantan pa att talet statt stilla upplevdes som hackig. Provat i en DOM med
// falska timers, sa att "ingenting visas" ar provat ocksa efter lang vantan.
// Och 0 slapps aldrig igenom: ett lagrat 0 ska avbryta berakningen
// (CLAUDE.md, "Andelen ar null tills den besvarats").
//
// Lydelsen for ekot lases ur design.md, inne i testet.

const h = vi.hoisted(() => ({ mottaget: [] as FormData[] }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("@/app/inbjudan/actions", () => ({
  skapaInbjudanAction: vi.fn(async () => ({})),
  aterkallaInbjudanAction: vi.fn(async () => ({})),
}));
vi.mock("@/app/bostaden/actions", () => ({
  sparaKopeskillingen: vi.fn(async () => ({})),
  sparaAndelen: vi.fn(async (_foreg: unknown, fd: FormData) => {
    h.mottaget.push(fd);
    return {};
  }),
}));

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { AndelFormular, BJUD_IN_KNAPPEN, Inbjudningserbjudande } from "@/app/bostaden/formular";
import { ANDEL_NOLL } from "@/lib/agarandel";
import { delagarlydelse } from "./_delagarlydelser";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Ekot for 50 %, ordagrant ur design.md. */
function ekotFor50(): string {
  const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
  const m = design.match(/\*\*Talet ekas tillbaka under fältet:\*\* \*"([^"]+)"\*/);
  if (!m) throw new Error("design.md saknar ekots lydelse");
  return m[1];
}

/** Meningen for 0, ordagrant ur design.md. */
function nollansLydelse(): string {
  const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
  const avsnitt = design.indexOf("#### Andelsskärmen svarar medan hon skriver");
  if (avsnitt < 0) throw new Error("design.md saknar avsnittet om andelsskärmen");
  const m = design.slice(avsnitt).match(/\*\*Lydelsen är:\*\* \*"([^"]+)"\*/);
  if (!m) throw new Error("design.md saknar lydelsen för 0");
  return m[1];
}

/** Bara mellanslagens sort normaliseras: appen satter hart mellanslag fore %,
 *  design.md vanligt. Texten jamfors i sin helhet. */
const mellanslag = (t: string | null) => t?.replace(/\u00a0/g, " ") ?? null;

let behallare: HTMLDivElement;
let rot: Root;

beforeEach(() => {
  vi.useFakeTimers();
  h.mottaget = [];
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
  vi.useRealTimers();
});

async function rendera({ forval = "" } = {}) {
  await act(async () =>
    rot.render(createElement(AndelFormular, { forval, franExport: false })),
  );
}

const falt = () => behallare.querySelector<HTMLInputElement>('input[name="agarandel"]')!;
/** Ekots hela text, eller null nar det inte visas. Appen satter ett hart
 *  mellanslag fore % (formateraAndel) sa att tecknet aldrig bryts till en egen
 *  rad; design.md skriver ett vanligt. Bara mellanslagets sort normaliseras –
 *  texten jamfors i sin helhet. */
const eko = () =>
  behallare.querySelector("[data-andelseko]")?.textContent?.replace(/\u00a0/g, " ") ?? null;
const erbjudande = () => behallare.querySelector("[data-inbjudningserbjudande]");
const knapp = (text: string) =>
  [...behallare.querySelectorAll("button")].find((b) => b.textContent === text) ?? null;
const fel = () => [...behallare.querySelectorAll('[role="alert"]')].map((e) => e.textContent);

async function skriv(text: string) {
  const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    satt.call(falt(), text);
    falt().dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function vanta(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

async function lamna() {
  await act(async () => {
    falt().focus();
    falt().blur();
  });
}

describe("fältet bär sin enhet", () => {
  it("ett % står i fältet, utanför värdet", async () => {
    await rendera();
    const enhet = falt().parentElement!.querySelector("[data-enhet]");
    expect(enhet?.textContent).toBe("%");
    expect(falt().value).toBe("");
  });
});

// Beslutat av Kristoffer 2026-12-18 (förslag a och c), före design.md: skärmen
// har bara fältet och "Spara ägarandelen". Ekot och erbjudandet kom till dess
// när talet stått stilla en stund, och väntan upplevdes som hackig. Ekot står
// nu överst på inbjudningssteget, efter sparandet – se sist i filen.
describe("skärmen ändras inte medan hon skriver", () => {
  it("50 som står stilla länge: inget eko, inget erbjudande, ingen andra knapp", async () => {
    await rendera();
    await skriv("5");
    await skriv("50");
    await vanta(10_000);
    expect(eko()).toBeNull();
    expect(erbjudande()).toBeNull();
    expect(knapp(BJUD_IN_KNAPPEN)).toBeNull();
    expect([...behallare.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Spara ägarandelen"]);
  });

  it("att lämna fältet visar inte heller något", async () => {
    await rendera();
    await skriv("33,33");
    await lamna();
    await vanta(10_000);
    expect(eko()).toBeNull();
    expect(erbjudande()).toBeNull();
  });

  it("ett sparat svar ekas inte heller", async () => {
    await rendera({ forval: "50" });
    await vanta(10_000);
    expect(eko()).toBeNull();
    expect(falt().value).toBe("50");
  });
});

describe("0 avvisas", () => {
  it("meningen är design.md:s lydelse, och varken eko eller erbjudande visas", async () => {
    await rendera();
    await skriv("0");
    await lamna();
    expect(fel().map(mellanslag)).toEqual([nollansLydelse()]);
    expect(mellanslag(ANDEL_NOLL)).toBe(nollansLydelse());
    expect(eko()).toBeNull();
    expect(erbjudande()).toBeNull();
  });

  it("0 skickas aldrig till servern", async () => {
    await rendera();
    await skriv("0");
    await act(async () => knapp("Spara ägarandelen")!.click());
    expect(h.mottaget).toHaveLength(0);
  });
});

describe("ett gammalt fel står inte kvar under ett giltigt tal", () => {
  it("ett tomt svar ger meningen, och den försvinner när talet blir giltigt", async () => {
    await rendera();
    await act(async () => knapp("Spara ägarandelen")!.click());
    expect(h.mottaget).toHaveLength(0);
    expect(fel(), "förutsättningen: ett tomt svar ger ett fel").toHaveLength(1);
    await skriv("5");
    await skriv("50");
    expect(fel()).toEqual([]);
    expect(falt().getAttribute("aria-invalid")).not.toBe("true");
  });

  it("ett ogiltigt tal visar sitt eget fel, inte det gamla", async () => {
    await rendera();
    await act(async () => knapp("Spara ägarandelen")!.click());
    const tomt = fel();
    await skriv("0");
    expect(fel().map(mellanslag)).toEqual([nollansLydelse()]);
    expect(fel()).not.toEqual(tomt);
  });
});

describe("Spara ägarandelen sparar svaret", () => {
  it("talet skickas, utan något val om inbjudan – vart det leder avgör servern", async () => {
    await rendera();
    await skriv("50");
    await lamna();
    await act(async () => knapp("Spara ägarandelen")!.click());
    expect(h.mottaget).toHaveLength(1);
    expect(h.mottaget[0].get("agarandel")).toBe("50");
    expect(h.mottaget[0].has("bjud_in")).toBe(false);
  });

  it("Enter i fältet sparar: Spara ägarandelen är formulärets enda submitknapp", async () => {
    await rendera();
    const submit = [...behallare.querySelectorAll('button[type="submit"]')].map((b) => b.textContent);
    expect(submit).toEqual(["Spara ägarandelen"]);
  });
});

// Inbjudningssteget efter sparandet vid under 100 %: ekot överst, och
// erbjudandets text oförändrad under (docs/design.md, "Appen räknar aldrig
// de andra delägarna"). Texterna läses ur design.md och jämförs i sin helhet.
describe("inbjudningssteget visar ekot och erbjudandet", () => {
  async function renderaSteget(egenAndel: number) {
    await act(async () =>
      rot.render(createElement(Inbjudningserbjudande, { egenAndel, dit: "/" })),
    );
  }

  it("50 %: ekot är design.md:s lydelse, och erbjudandets text följer direkt under", async () => {
    await renderaSteget(50);
    expect(eko()).toBe(ekotFor50());
    const e = erbjudande();
    if (!e) throw new Error("erbjudandets text renderades inte på inbjudningssteget");
    expect([...e.querySelectorAll("p")].map((p) => p.textContent)).toEqual([delagarlydelse("Erbjudandets text")]);
    expect(behallare.querySelector("[data-andelseko]")!.nextElementSibling).toBe(e);
  });

  it("ekot säger den sparade andelen, med decimaler", async () => {
    await renderaSteget(33.33);
    expect(eko()).toBe(ekotFor50().replace("50 %", "33,33 %"));
  });

  it("Hoppa över finns – erbjudandet är aldrig ett krav", async () => {
    await renderaSteget(50);
    expect(knapp("Hoppa över")).not.toBeNull();
  });
});
