// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Registreringen, inloggningen och valkomstrutan efter designforslaget
// 2026-12-13 (docs/design.md: Registreringsflodet, Inloggningssidan,
// Forstaskarmen). Provat i en DOM, med det anvandaren laser och trycker pa:
//
//   1. Kravraden under losenordet blir uppfylld vid 8 tecken, och sager det i
//      ord, inte bara i farg.
//   2. Rutan "Du har redan ett konto": Logga in far fokus, losenordet och
//      Skapa konto doljs, "andra" och en ny adress tar bort rutan, och
//      formularet skickas inte igen medan den star.
//   3. Valkommen tillbaka: bara for den som kommer fran rutan, en gang.
//   4. "Fel e-post eller lösenord." i en ruta ovanfor knappen, inte bunden
//      till ett falt, med en lank till Glömt lösenordet.
//   5. Valkomstrutan: en dialog med fokus pa primarknappen, kakan glomd nar
//      den visas, Esc, bakgrunden och Inte nu stanger, och fokus stannar i
//      rutan.

const h = vi.hoisted(() => ({
  hanteraAuth: vi.fn(),
  slutforRegistrering: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {}, prefetch: () => {} }),
  redirect: () => {},
}));
vi.mock("@/app/login/actions", () => ({ hanteraAuth: h.hanteraAuth }));
vi.mock("@/app/registrera/actions", () => ({
  slutforRegistrering: h.slutforRegistrering,
}));

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import LoginSida from "@/app/login/page";
import {
  INLOGGNINGENS_UNDERRAD,
  VALKOMMEN_TILLBAKA,
  VALKOMMEN_TILLBAKA_RAD,
} from "@/app/login/lydelser";
import { RegistreraFlode } from "@/app/registrera/flode";
import { VALKOMST_RAD, VALKOMST_RUBRIK, Valkomstruta } from "@/components/valkomstruta";
import { sparaFranUpptagenAdress, sparaEpostForFliken } from "@/lib/epost-for-fliken";
import { VALKOMST_KAKA } from "@/lib/valkomst";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ADRESS = "sara@exempel.se";
const UPPTAGEN = {
  fel: "E-postadressen har redan ett konto. Logga in i stället.",
  falt: "epost",
  epostUpptagen: true,
  epost: ADRESS,
};

let behallare: HTMLDivElement;
let rot: Root;
function stoppaNavigering(e: MouseEvent) {
  if ((e.target as Element).closest?.("a")) e.preventDefault();
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  document.cookie = `${VALKOMST_KAKA}=; Max-Age=0; path=/`;
  document.addEventListener("click", stoppaNavigering, true);
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
  document.removeEventListener("click", stoppaNavigering, true);
});

async function rendera(element: ReturnType<typeof createElement>) {
  await act(async () => rot.render(element));
}
async function byt(element: ReturnType<typeof createElement>) {
  act(() => rot.unmount());
  rot = createRoot(behallare);
  await rendera(element);
}
async function skriv(input: HTMLInputElement, text: string) {
  const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    satt.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function tryck(el: Element) {
  await act(async () => (el as HTMLElement).click());
}
const falt = (namn: string) => behallare.querySelector<HTMLInputElement>(`input[name="${namn}"]`);
function lastText(el: Element): string {
  const kopia = el.cloneNode(true) as Element;
  kopia.querySelectorAll('[aria-hidden="true"]').forEach((d) => d.replaceWith(" "));
  return (kopia.textContent ?? "").replace(/\s+/g, " ").trim();
}
/** Alla element av ett slag med exakt den har texten. */
function medText(selektor: string, text: string, i: ParentNode = behallare): HTMLElement[] {
  return [...i.querySelectorAll<HTMLElement>(selektor)].filter((e) => lastText(e) === text);
}
function ett(selektor: string, text: string, i: ParentNode = behallare): HTMLElement {
  const t = medText(selektor, text, i);
  expect(t, `${selektor} "${text}"`).toHaveLength(1);
  return t[0];
}

// --- 1. Kravraden ------------------------------------------------------------

describe("kravraden under lösenordet", () => {
  const kravrad = () => behallare.querySelector<HTMLElement>("[data-kravrad]")!;

  it("tom ring under 8 tecken, bock och 'uppfyllt' från 8", async () => {
    await rendera(createElement(RegistreraFlode, {}));
    expect(kravrad().dataset.kravrad).toBe("ej");
    expect(lastText(kravrad())).toBe("Minst 8 tecken – inte uppfyllt än");
    expect(kravrad().querySelector('[aria-hidden="true"]')!.textContent).toBe("");

    await skriv(falt("losenord")!, "1234567");
    expect(kravrad().dataset.kravrad).toBe("ej");

    await skriv(falt("losenord")!, "12345678");
    expect(kravrad().dataset.kravrad).toBe("uppfyllt");
    expect(lastText(kravrad())).toBe("Minst 8 tecken – uppfyllt");
    expect(kravrad().querySelector('[aria-hidden="true"]')!.textContent).toBe("✓");
  });
});

// --- 2. Rutan for en upptagen adress -----------------------------------------

describe("rutan Du har redan ett konto", () => {
  async function tillRutan() {
    h.slutforRegistrering.mockResolvedValue(UPPTAGEN);
    await rendera(createElement(RegistreraFlode, {}));
    await skriv(falt("epost")!, ADRESS);
    await skriv(falt("losenord")!, "hemligt123");
    await act(async () => behallare.querySelector("form")!.requestSubmit());
  }
  const ruta = () =>
    [...behallare.querySelectorAll<HTMLElement>('[role="alert"]')].find((r) =>
      lastText(r).startsWith("Du har redan ett konto"),
    ) ?? null;

  it("visas med Logga in i fokus, och lösenordet, Skapa konto och villkoren är borta", async () => {
    await tillRutan();
    expect(ruta()).not.toBeNull();
    const logga = ett("a", "Logga in", ruta()!);
    expect(document.activeElement).toBe(logga);
    expect(falt("losenord")!.closest("[hidden]")).not.toBeNull();
    expect(medText("button", "Skapa konto")).toHaveLength(0);
    expect(behallare.textContent).not.toContain("villkor");
    // Ingen brodtext och ingen Glomt-lank i rutan.
    expect(medText("a", "Glömt lösenordet?", ruta()!)).toHaveLength(0);
  });

  it("'Det är inte min adress – ändra' tar bort rutan och ställer markören i E-post", async () => {
    await tillRutan();
    await tryck(ett("button", "Det är inte min adress – ändra"));
    expect(ruta()).toBeNull();
    expect(document.activeElement).toBe(falt("epost"));
    expect(falt("losenord")!.closest("[hidden]")).toBeNull();
    expect(medText("button", "Skapa konto")).toHaveLength(1);
  });

  it("en ny adress i fältet tar också bort rutan", async () => {
    await tillRutan();
    await skriv(falt("epost")!, "annan@exempel.se");
    expect(ruta()).toBeNull();
  });

  it("formuläret skickas inte igen medan rutan står", async () => {
    await tillRutan();
    expect(h.slutforRegistrering).toHaveBeenCalledTimes(1);
    await act(async () => behallare.querySelector("form")!.requestSubmit());
    expect(h.slutforRegistrering).toHaveBeenCalledTimes(1);
    expect(ruta()).not.toBeNull();
  });
});

// --- 3. Valkommen tillbaka ---------------------------------------------------

describe("Välkommen tillbaka", () => {
  const rubrik = () => behallare.querySelector("h1")!.textContent;

  it("från rutan: egen rubrik och rad, adressen ifylld och ändringsbar, markören i lösenordet, ingen Skapa konto", async () => {
    sparaEpostForFliken(ADRESS);
    sparaFranUpptagenAdress();
    await rendera(createElement(LoginSida));
    expect(rubrik()).toBe(VALKOMMEN_TILLBAKA);
    expect(behallare.textContent).toContain(VALKOMMEN_TILLBAKA_RAD);
    expect(falt("epost")!.value).toBe(ADRESS);
    expect(falt("epost")!.readOnly).toBe(false);
    expect(document.activeElement).toBe(falt("losenord"));
    expect(medText("a", "Skapa konto")).toHaveLength(0);
    expect(behallare.textContent).not.toContain("Ny här?");
  });

  it("läses en gång: nästa besök på inloggningen är den vanliga", async () => {
    sparaEpostForFliken(ADRESS);
    sparaFranUpptagenAdress();
    await rendera(createElement(LoginSida));
    expect(rubrik()).toBe(VALKOMMEN_TILLBAKA);
    await byt(createElement(LoginSida));
    expect(rubrik()).toBe("Kvittobo");
    expect(behallare.textContent).toContain(INLOGGNINGENS_UNDERRAD);
    expect(medText("a", "Skapa konto")).toHaveLength(1);
  });

  it("en adress i fliken utan markören ger den vanliga inloggningen", async () => {
    sparaEpostForFliken(ADRESS);
    await rendera(createElement(LoginSida));
    expect(rubrik()).toBe("Kvittobo");
    expect(falt("epost")!.value).toBe(ADRESS);
    expect(behallare.textContent).toContain("Ny här?");
  });
});

// --- 4. Fel e-post eller losenord --------------------------------------------

describe("Fel e-post eller lösenord", () => {
  it("står i en ruta före Logga in, med en länk till Glömt lösenordet, och är inte bundet till något fält", async () => {
    h.hanteraAuth.mockResolvedValue({ fel: "Fel e-post eller lösenord.", orsak: "uppgifter", epost: ADRESS });
    await rendera(createElement(LoginSida));
    await skriv(falt("epost")!, ADRESS);
    await skriv(falt("losenord")!, "fel-losenord");
    await act(async () => behallare.querySelector("form")!.requestSubmit());

    const ruta = behallare.querySelector<HTMLElement>("[data-fel-uppgifter]")!;
    expect(ruta).not.toBeNull();
    expect(lastText(ett("p", "Fel e-post eller lösenord.", ruta))).toBe("Fel e-post eller lösenord.");
    expect(ett("p", "Fel e-post eller lösenord.", ruta).getAttribute("role")).toBe("alert");
    expect(ett("a", "Glömt lösenordet?", ruta).getAttribute("href")).toBe("/losenord/glomt");

    const loggaIn = ett("button", "Logga in");
    expect(ruta.compareDocumentPosition(loggaIn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    for (const namn of ["epost", "losenord"]) {
      expect(falt(namn)!.getAttribute("aria-invalid")).not.toBe("true");
    }
  });
});

// --- 5. Valkomstrutan --------------------------------------------------------

describe("välkomstrutan", () => {
  const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
  async function oppna() {
    document.cookie = `${VALKOMST_KAKA}=1; path=/`;
    await rendera(createElement(Valkomstruta));
  }

  it("är en modal dialog med rubrik och rad, och Lägg till kvitto i fokus", async () => {
    await oppna();
    const d = dialog()!;
    expect(d.getAttribute("aria-modal")).toBe("true");
    expect(document.getElementById(d.getAttribute("aria-labelledby")!)!.textContent).toBe(VALKOMST_RUBRIK);
    expect(document.getElementById(d.getAttribute("aria-describedby")!)!.textContent).toBe(VALKOMST_RAD);
    const primar = ett("a", "Lägg till kvitto", d);
    // Fran oversikten, sa att Spara leder tillbaka dit (docs/design.md,
    // "Kvittosidorna, ny form").
    expect(primar.getAttribute("href")).toBe("/kostnad/nytt?fran=/");
    expect(document.activeElement).toBe(primar);
  });

  it("kakan glöms i samma stund rutan visas, så den syns en gång", async () => {
    await oppna();
    expect(document.cookie).not.toContain(`${VALKOMST_KAKA}=1`);
  });

  it("Inte nu stänger", async () => {
    await oppna();
    await tryck(ett("button", "Inte nu", dialog()!));
    expect(dialog()).toBeNull();
  });

  it("Esc stänger", async () => {
    await oppna();
    await act(async () =>
      document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    );
    expect(dialog()).toBeNull();
  });

  it("ett tryck på bakgrunden stänger, ett i rutan gör det inte", async () => {
    await oppna();
    await act(async () => dialog()!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
    expect(dialog()).not.toBeNull();
    const bakgrund = document.querySelector<HTMLElement>("[data-valkomst]")!;
    await act(async () => bakgrund.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })));
    expect(dialog()).toBeNull();
  });

  it("fokus stannar i rutan: Tab från sista går till första, Skift+Tab från första till sista", async () => {
    await oppna();
    const primar = ett("a", "Lägg till kvitto", dialog()!);
    const inteNu = ett("button", "Inte nu", dialog()!);
    const tab = (shiftKey: boolean) =>
      act(async () =>
        document.activeElement!.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true }),
        ),
      );
    await tab(true);
    expect(document.activeElement).toBe(inteNu);
    await tab(false);
    expect(document.activeElement).toBe(primar);
  });
});
