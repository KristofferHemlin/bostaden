// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

// Registreringens tva steg ligger i samma formular (src/app/registrera/flode.tsx),
// sa att varden bevaras nar hon bladdrar. Losenordsfaltet foljde darfor med
// aven nar bostaden skickades i steg 2 – kontot ar da redan skapat, och
// servern laser det aldrig dar (src/app/registrera/actions.ts, skapaKonto bara
// i fas "konto"). Fynd 13 i testrundan 2026-12-21: lösenordet ska inte skickas
// en gang till.
//
// Provet skickar hela flodet genom formularet med riktig useActionState och
// laser vad action faktiskt fick i varje steg.

const h = vi.hoisted(() => ({
  skickat: [] as FormData[],
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {}, prefetch: () => {}, replace: () => {} }),
  redirect: () => {},
}));
vi.mock("@/app/registrera/actions", () => ({
  slutforRegistrering: async (_foreg: unknown, data: FormData) => {
    h.skickat.push(data);
    return data.get("fas") === "konto"
      ? { kontoSkapat: true, authId: "00000000-0000-4000-8000-000000000001", harSession: false, epost: "test@exempel.se" }
      : {};
  },
}));

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { RegistreraFlode } from "@/app/registrera/flode";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Ett testvarde, inte nagons losenord.
const TESTLOSENORD = "testlosenord-steg2";

let behallare: HTMLDivElement;
let rot: Root;

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
  h.skickat = [];
});

const satt = () => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;

async function skriv(input: HTMLInputElement, text: string) {
  await act(async () => {
    satt().call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function falt(namn: string): HTMLInputElement {
  const el = behallare.querySelector<HTMLInputElement>(`input[name="${namn}"]`);
  if (!el) throw new Error(`Hittade inte fältet ${namn}`);
  return el;
}

async function skicka() {
  await act(async () => behallare.querySelector("form")!.requestSubmit());
}

async function genomKontosteget() {
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
  await act(async () => rot.render(createElement(RegistreraFlode, {})));
  await skriv(falt("epost"), "test@exempel.se");
  await skriv(falt("losenord"), TESTLOSENORD);
  await skicka();
  expect(h.skickat, "förutsättningen: steg 1 skickades").toHaveLength(1);
  expect(h.skickat[0].get("losenord"), "förutsättningen: steg 1 bär lösenordet").toBe(TESTLOSENORD);
  const rubrik = behallare.querySelector("h1")?.textContent;
  expect(rubrik, "förutsättningen: bostadssteget visas").toBe("Lägg upp din bostad");
}

async function fyllBostaden() {
  const villa = [...behallare.querySelectorAll("button")].find((b) => b.textContent?.includes("Villa eller radhus"));
  if (!villa) throw new Error("Hittade inte valet Villa eller radhus");
  await act(async () => villa.click());
  for (const [p, v] of [["ÅÅÅÅ", "2018"], ["MM", "05"], ["DD", "15"]] as const) {
    const ruta = behallare.querySelector<HTMLInputElement>(`input[placeholder="${p}"]`);
    if (!ruta) throw new Error(`Hittade inte datumrutan ${p}`);
    await skriv(ruta, v);
  }
  await skriv(falt("adress"), "Kungsgatan 52");
  await skriv(falt("kopeskilling"), "2400000");
}

describe("registreringens steg 2 skickar inte lösenordet", () => {
  it("bostaden skickas utan fältet losenord", async () => {
    await genomKontosteget();
    await fyllBostaden();
    await skicka();
    expect(h.skickat, "steg 2 skickades").toHaveLength(2);
    const steg2 = h.skickat[1];
    expect(steg2.get("fas")).toBe("bostad");
    expect(steg2.has("losenord")).toBe(false);
    expect([...steg2.values()].map(String)).not.toContain(TESTLOSENORD);
  });

  // Fynd 3, testrundan 2026-12-27: faltet var avstangt i steg 2 men bar
  // fortfarande losenordet, och det gick att lasa ur sidan. Nar kontot ar
  // skapat behovs losenordet inte langre nagonstans i flodet.
  it("när kontot är skapat finns lösenordet inte kvar någonstans i sidan", async () => {
    await genomKontosteget();
    const iSidan = () =>
      [...behallare.querySelectorAll<HTMLInputElement>("input")].filter((i) => i.value === TESTLOSENORD).length +
      (behallare.innerHTML.includes(TESTLOSENORD) ? 1 : 0);
    expect(iSidan(), "steg 2").toBe(0);
    expect(behallare.querySelector('input[name="losenord"]'), "steg 2: inget lösenordsfält").toBeNull();
    const bakat = [...behallare.querySelectorAll("button")].find((b) => b.textContent?.includes("Bakåt"));
    if (!bakat) throw new Error("Hittade inte knappen Bakåt");
    await act(async () => bakat.click());
    expect(behallare.querySelector("h1")?.textContent).toBe("Skapa konto");
    expect(iSidan(), "tillbaka i steg 1").toBe(0);
    expect(behallare.querySelector('input[name="losenord"]'), "steg 1: inget lösenordsfält").toBeNull();
  });

  it("tillbaka i steg 1 går det vidare igen utan lösenord och utan att kontot skapas en gång till", async () => {
    await genomKontosteget();
    const bakat = [...behallare.querySelectorAll("button")].find((b) => b.textContent?.includes("Bakåt"));
    if (!bakat) throw new Error("Hittade inte knappen Bakåt");
    await act(async () => bakat.click());
    expect(behallare.querySelector("h1")?.textContent).toBe("Skapa konto");
    await skicka();
    expect(behallare.querySelector("h1")?.textContent).toBe("Lägg upp din bostad");
    expect(h.skickat, "inget nytt anrop till servern").toHaveLength(1);
  });
});

// Steg 1 skapar en session, och da renderar Next om /registrera som inloggad
// utan bostad medan flodet star kvar (sett i Chrome 2026-12-27). Forloppet och
// Bakåt forsvann da i steg 2.
describe("flödet står kvar när kontot fått en session", () => {
  const bakat = () => [...behallare.querySelectorAll("button")].filter((k) => k.textContent?.includes("Bakåt")).length;

  it("steg 2 säger Steg 2 av 3 och har Bakåt också efter omrenderingen", async () => {
    await genomKontosteget();
    await act(async () => rot.render(createElement(RegistreraFlode, { endastBostad: true })));
    expect(behallare.textContent).toContain("Steg 2 av 3");
    expect(bakat()).toBe(1);
  });

  it("den som öppnar sidan inloggad utan bostad börjar på steg 2 av 3, utan Bakåt", async () => {
    behallare = document.createElement("div");
    document.body.appendChild(behallare);
    rot = createRoot(behallare);
    await act(async () => rot.render(createElement(RegistreraFlode, { endastBostad: true })));
    expect(behallare.textContent).toContain("Steg 2 av 3");
    expect(bakat()).toBe(0);
  });
});
