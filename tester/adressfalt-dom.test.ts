// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Adressfaltets koppling, provad i en DOM: att valja ett forslag och se vad
// som star i ortfaltet. Regeln sjalv ar provad som funktion
// (tester/adress-ort.test.ts); har provas att komponenten foljer den – det
// som kraver en DOM, eftersom uppslagningen ar en klientinteraktion med
// asynkrona svar.
//
// Uppmatt i produktionen 2026-10-19: "Enköping" stod i ortfaltet, ett tryck
// landade pa ett forslag, och orten blev "Älta".
//
// INTE provat har: forslagslistans hojdgrans. jsdom raknar inte ut layout,
// och ett test som pastod sig prova overlappningen vore ett falskt test. Den
// kontrollen gors i produktionen.

const h = vi.hoisted(() => {
  // Nyckeln lases nar modulen laddas – den maste finnas fore importen.
  process.env.NEXT_PUBLIC_GOOGLE_PLACES_KEY = "testnyckel";
  return {
    /** Ort per platsid, som detaljuppslagningen svarar med. */
    orter: {} as Record<string, string>,
    /** Haller detaljsvaret tills testet slapper det, nar det behovs. */
    vanta: null as Promise<void> | null,
    /** Haller forslagssvaret tills testet slapper det. */
    vantaSok: null as Promise<void> | null,
  };
});

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { AdressFalt } from "@/app/registrera/adress-falt";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FORSLAG = [
  { placeId: "p-alta", text: "Storgatan 1", sekundar: "Älta" },
  { placeId: "p-solna", text: "Storgatan 1", sekundar: "Solna" },
];

function svar(data: unknown): Response {
  return new Response(JSON.stringify(data), { status: 200 });
}

let behallare: HTMLDivElement;
let rot: Root;

beforeEach(() => {
  h.orter = { "p-alta": "Älta", "p-solna": "Solna" };
  h.vanta = null;
  h.vantaSok = null;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.includes("places:autocomplete")) {
        if (h.vantaSok) await h.vantaSok;
        return svar({
          suggestions: FORSLAG.map((f) => ({
            placePrediction: {
              placeId: f.placeId,
              structuredFormat: { mainText: { text: f.text }, secondaryText: { text: f.sekundar } },
            },
          })),
        });
      }
      const placeId = decodeURIComponent(url.split("/").pop()!);
      if (h.vanta) await h.vanta;
      return svar({
        location: { latitude: 59.3, longitude: 18.1 },
        addressComponents: [{ longText: h.orter[placeId], types: ["postal_town"] }],
      });
    }),
  );
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
  vi.unstubAllGlobals();
});

const adressfalt = () => behallare.querySelector<HTMLInputElement>('input[name="adress"]')!;
const ortfalt = () => behallare.querySelector<HTMLInputElement>('input[name="ort"]')!;

async function rendera() {
  await act(async () => rot.render(createElement(AdressFalt, { obligatoriskt: true })));
}

/** Skriver som en anvandare: faltet far fokus, sedan ett input-event per
 *  tecken. Listan oppnas bara medan adressfaltet har fokus (2026-12-23), och
 *  en anvandare som skriver har alltid fokus i faltet. */
async function skriv(input: HTMLInputElement, text: string) {
  await act(async () => input.focus());
  const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  for (const tecken of text) {
    await act(async () => {
      satt.call(input, input.value + tecken);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
}

/** Skriver en adress och vantar ut fordrojningen tills forslagen visas. */
async function sokAdress(text: string) {
  await skriv(adressfalt(), text);
  await act(async () => {
    await new Promise((r) => setTimeout(r, 400));
  });
}

/** Trycker pa forslaget med den har sekundartexten, och vantar ut detaljsvaret. */
async function valjForslag(sekundar: string) {
  const knapp = [...behallare.querySelectorAll<HTMLButtonElement>('[role="option"] button')].find(
    (b) => b.textContent?.includes(sekundar),
  );
  expect(knapp, `inget forslag ${sekundar}`).toBeTruthy();
  await act(async () => {
    knapp!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    knapp!.click();
  });
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

describe("uppslagningen och ortfaltet", () => {
  it("en ort anvandaren skrivit star kvar nar en adress valjs", async () => {
    await rendera();
    await skriv(ortfalt(), "Enköping");
    await sokAdress("Storg");
    await valjForslag("Älta");
    expect(adressfalt().value).toBe("Storgatan 1");
    expect(ortfalt().value).toBe("Enköping");
  });

  it("ett tomt ortfalt fylls i av uppslagningen", async () => {
    await rendera();
    await sokAdress("Storg");
    await valjForslag("Älta");
    expect(ortfalt().value).toBe("Älta");
  });

  it("ett andra adressval ersatter orten fran det forsta", async () => {
    await rendera();
    await sokAdress("Storg");
    await valjForslag("Älta");
    await sokAdress("a");
    await valjForslag("Solna");
    expect(ortfalt().value).toBe("Solna");
  });

  it("en ort som skrivs medan svaret ar pa vag star kvar", async () => {
    let slapp!: () => void;
    h.vanta = new Promise<void>((r) => {
      slapp = r;
    });
    await rendera();
    await sokAdress("Storg");
    await valjForslag("Älta");
    // Svaret har inte kommit an – anvandaren skriver orten under tiden.
    await skriv(ortfalt(), "Enköping");
    await act(async () => {
      slapp();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(ortfalt().value).toBe("Enköping");
  });
});

// Inställningarnas kort Bostaden, testrundan 2026-12-21: Svartbäcksgatan 15 i
// Uppsala fick stå kvar med den sparade orten Borås (Kristoffer 2026-12-23).
// Meningen under ortfältet läses ur design.md.
describe("en sparad ort och ett valt förslag", () => {
  const mening = () => {
    const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const m = design.match(/^\| Under ortfältet, när ett valt förslag bytt orten \| \*"([^"]+)"\* \|$/m);
    if (!m) throw new Error("design.md saknar meningen under ortfältet");
    return m[1];
  };
  async function renderaSparad() {
    await act(async () =>
      rot.render(createElement(AdressFalt, { obligatoriskt: true, forval: { adress: "Allégatan 30", ort: "Borås" } })),
    );
  }
  const meningen = () => behallare.querySelector("[data-ort-ifylld]")?.textContent ?? null;

  it("ett valt förslag ersätter den sparade orten, och meningen säger det", async () => {
    await renderaSparad();
    expect(meningen()).toBeNull();
    await sokAdress("Storg");
    await valjForslag("Solna");
    expect(ortfalt().value).toBe("Solna");
    expect(meningen()).toBe(mening());
  });

  it("fritext i adressen rör inte den sparade orten", async () => {
    await renderaSparad();
    await skriv(adressfalt(), "x");
    expect(ortfalt().value).toBe("Borås");
    expect(meningen()).toBeNull();
  });

  it("en ort hon skrivit nu står kvar, också över en sparad", async () => {
    await renderaSparad();
    const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      satt.call(ortfalt(), "");
      ortfalt().dispatchEvent(new Event("input", { bubbles: true }));
    });
    await skriv(ortfalt(), "Enköping");
    await sokAdress("Storg");
    await valjForslag("Älta");
    expect(ortfalt().value).toBe("Enköping");
    expect(meningen()).toBeNull();
  });
});

// Testrundan 2026-12-21: i registreringen låg listan kvar över datumfältet.
// Mekanismen framkallas med flit: hon skriver och lämnar fältet innan svaret
// kommit, och svaret kommer sedan.
describe("ett sent svar", () => {
  const sokningar = () =>
    (fetch as unknown as { mock: { calls: [string][] } }).mock.calls.filter(([u]) => u.includes("places:autocomplete")).length;

  it("lämnar hon fältet innan sökningen gått iväg, går den aldrig iväg", async () => {
    await rendera();
    await skriv(adressfalt(), "Storg");
    await act(async () => adressfalt().blur());
    await act(async () => {
      await new Promise((r) => setTimeout(r, 400));
    });
    expect(sokningar()).toBe(0);
    expect(behallare.querySelector('[role="listbox"]')).toBeNull();
  });

  it("kommer svaret efter att hon lämnat fältet, öppnas inte listan", async () => {
    let slapp!: () => void;
    h.vantaSok = new Promise<void>((r) => {
      slapp = r;
    });
    await rendera();
    await skriv(adressfalt(), "Storg");
    await act(async () => {
      await new Promise((r) => setTimeout(r, 400));
    });
    expect(sokningar()).toBe(1);
    await act(async () => adressfalt().blur());
    await act(async () => {
      slapp();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(behallare.querySelector('[role="listbox"]')).toBeNull();
    expect(adressfalt().getAttribute("aria-expanded")).toBe("false");
  });

  it("öppnar listan medan hon står kvar i fältet – förutsättningen", async () => {
    await rendera();
    await sokAdress("Storg");
    expect(behallare.querySelector('[role="listbox"]')).not.toBeNull();
  });
});

// Registreringens ortrad (docs/design.md, Registreringsflodet, 2026-12-13):
// orten ar inte ett eget falt pa skarmen. Ett valt forslag ger raden "Ort:
// Älta · Ändra", Ändra oppnar faltet, och fritext ger faltet nar hon lamnat
// adressfaltet.
describe("registreringens ortrad", () => {
  async function renderaRegistreringen() {
    await act(async () => rot.render(createElement(AdressFalt, { ortSomRad: true })));
  }
  const synligtOrtfalt = () =>
    behallare.querySelector<HTMLInputElement>('input[name="ort"]:not([type="hidden"])');
  const dolOrt = () => behallare.querySelector<HTMLInputElement>('input[type="hidden"][name="ort"]');
  /** Raden, som den lases: utan punkten mellan, som ar dold for upplasare. */
  function ortrad(): string | null {
    const p = [...behallare.querySelectorAll("p")].find((x) => x.textContent?.startsWith("Ort:"));
    if (!p) return null;
    const kopia = p.cloneNode(true) as Element;
    kopia.querySelectorAll('[aria-hidden="true"]').forEach((d) => d.replaceWith(" "));
    return kopia.textContent!.replace(/\s+/g, " ").trim();
  }
  const andra = () =>
    [...behallare.querySelectorAll("button")].find((b) => b.textContent?.trim() === "Ändra");

  it("innan adressen är skriven syns ingenting om orten, men värdet följer med formuläret", async () => {
    await renderaRegistreringen();
    expect(synligtOrtfalt()).toBeNull();
    expect(ortrad()).toBeNull();
    expect(dolOrt()!.value).toBe("");
  });

  it("ett valt förslag ger raden med orten, och Ändra öppnar fältet med markören i det", async () => {
    await renderaRegistreringen();
    await sokAdress("Storg");
    await valjForslag("Älta");
    expect(ortrad()).toBe("Ort: Älta Ändra");
    expect(synligtOrtfalt()).toBeNull();
    expect(dolOrt()!.value).toBe("Älta");

    await act(async () => andra()!.click());
    await act(async () => {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
    });
    expect(ortrad()).toBeNull();
    expect(synligtOrtfalt()!.value).toBe("Älta");
    expect(document.activeElement).toBe(synligtOrtfalt());
  });

  it("fritext: fältet visas när hon lämnat adressfältet", async () => {
    await renderaRegistreringen();
    await skriv(adressfalt(), "Skogsstigen, torpet");
    expect(synligtOrtfalt()).toBeNull();
    await act(async () => adressfalt().dispatchEvent(new FocusEvent("focusout", { bubbles: true })));
    expect(synligtOrtfalt()).not.toBeNull();
    expect(ortrad()).toBeNull();
  });

  it("hittar uppslagningen ingen ort visas fältet, så att orten går att skriva", async () => {
    h.orter = {};
    await renderaRegistreringen();
    await sokAdress("Storg");
    await valjForslag("Älta");
    expect(ortrad()).toBeNull();
    expect(synligtOrtfalt()).not.toBeNull();
  });

  // Listan oppnas uppat i registreringen. Att den inte nar "Spara bostad"
  // eller rubriken ar matt i Chrome (tester/adressforslag-layout.test.ts),
  // pa listan Forslagslista ritar med `uppat`. Har provas att det ar just den
  // listan registreringen visar – och att installningarnas inte ar det.
  it("den öppna listan är den som layoutprovet mäter: uppåt i registreringen, nedåt annars", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { Forslagslista } = await import("@/app/registrera/adress-falt");
    const klassFor = (uppat: boolean) =>
      renderToStaticMarkup(
        createElement(Forslagslista, { uppat, forslag: [], aktiv: -1, onValj: () => {}, onPeka: () => {} }),
      ).match(/class="([^"]+)"/)![1];
    expect(klassFor(true)).not.toBe(klassFor(false));

    await renderaRegistreringen();
    await sokAdress("Storg");
    expect(behallare.querySelector("#adress-forslag")!.getAttribute("class")).toBe(klassFor(true));

    act(() => rot.unmount());
    rot = createRoot(behallare);
    await rendera();
    await sokAdress("Storg");
    expect(behallare.querySelector("#adress-forslag")!.getAttribute("class")).toBe(klassFor(false));
  });
});
