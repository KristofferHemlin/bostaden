// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Bjud in från Inställningar (docs/design.md, samma rubrik; beslutat av
// Kristoffer 2026-12-18): en egen sida i samma form som steget Bjud in en
// delägare. Det som skiljer provas har – rubriken, faltet for den egna
// andelen, cirkeln som foljer falten, ovrigas andelar i Resten och i rutan
// over 100 %, Avbryt, och skarmen efter Skapa inbjudan. Formularets fragor ar
// stegets och provas i tester/inbjudan-bjud-in-steget-dom.test.ts.

const h = vi.hoisted(() => ({
  skapa: vi.fn(async (_f: unknown, _fd: FormData): Promise<unknown> => ({})),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: h.push, refresh: () => {} }),
}));
vi.mock("@/app/inbjudan/actions", () => ({
  skapaInbjudanAction: h.skapa,
  aterkallaInbjudanAction: vi.fn(async () => ({})),
  visaInbjudanAction: vi.fn(async () => ({})),
}));
vi.mock("@/app/bostaden/actions", () => ({}));

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { BjudInFranInstallningar } from "@/app/installningar/bjud-in/formular";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function lydelse(rad: string): string {
  const m = lydelseITabellrad(lasDesign(), rad).match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`raden "${rad}" i design.md har ingen citerad text`);
  return m[1];
}
const SIDAN = "Inställningarnas inbjudningssida";
const sidan = (vad: string) => lydelse(`${SIDAN}, ${vad}`);

let behallare: HTMLDivElement;
let rot: Root;

beforeEach(() => {
  h.skapa.mockReset();
  h.skapa.mockImplementation(async () => ({}));
  h.push.mockReset();
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
});

const mellanslag = (t: string | null | undefined) => (t ?? "").replace(/[\u00a0\u202f]/g, " ").trim();

/** De andra delagarna och vantande inbjudningarna, med en adress var. */
const andraMed = (ovriga: (number | null)[]) =>
  ovriga.map((andel, i) => ({ epost: `person${i + 1}@exempel.se`, andel }));

async function sida({ egenAndel = 100 as number | null, ovriga = [] as (number | null)[] } = {}) {
  await act(async () =>
    rot.render(
      createElement(BjudInFranInstallningar, {
        egenAndel,
        andra: andraMed(ovriga),
        kopeskillingOren: 300_000_000,
        inkopsdatum: "2020-01-15",
      }),
    ),
  );
}

function input(namn: string): HTMLInputElement {
  const f = behallare.querySelector<HTMLInputElement>(`input[name="${namn}"]`);
  if (!f) throw new Error(`fältet ${namn} finns inte`);
  return f;
}
function knapp(text: string): HTMLButtonElement {
  const k = [...behallare.querySelectorAll("button")].find((b) => mellanslag(b.textContent) === text);
  if (!k) throw new Error(`knappen "${text}" finns inte`);
  return k;
}
const knappFinns = (text: string) => [...behallare.querySelectorAll("button")].some((b) => mellanslag(b.textContent) === text);

/** Skriver i ett falt som en anvandare: Reacts egen setter, sedan input. */
async function skriv(f: HTMLInputElement, text: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setter.call(f, text);
    f.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/** Etiketten for ett falt: texten i <label> som omsluter det. */
const etikettFor = (f: HTMLInputElement) =>
  mellanslag(f.closest("label")?.querySelector("span, div")?.textContent);

const andelstal = () => mellanslag(behallare.querySelector("[data-andelstal]")?.textContent);
const cirkel = () => behallare.querySelector<HTMLElement>("[data-andelscirkel]")!;
/** conic-gradient(a 0 50%, b 50% 80%, …) -> [[a, "0", "50%"], [b, "50%", "80%"], …].
 *  Delas pa kommatecken utanfor parenteser, eftersom tonerna ar color-mix(…). */
function gradientensDelar(bild: string): string[][] {
  const m = bild.match(/^conic-gradient\((.*)\)$/);
  if (!m) throw new Error(`cirkelns bakgrund ar ingen conic-gradient: ${bild}`);
  const delar: string[] = [];
  let djup = 0;
  let start = 0;
  for (let i = 0; i < m[1].length; i++) {
    const t = m[1][i];
    if (t === "(") djup++;
    else if (t === ")") djup--;
    else if (t === "," && djup === 0) {
      delar.push(m[1].slice(start, i).trim());
      start = i + 1;
    }
  }
  delar.push(m[1].slice(start).trim());
  return delar.map((d) => {
    const ord = d.match(/^(.*) (\S+) (\S+)$/);
    if (!ord) throw new Error(`en del av cirkeln saknar sina granser: ${d}`);
    return [ord[1], ord[2], ord[3]];
  });
}
const resten = () => mellanslag(behallare.querySelector("[data-resten]")?.textContent);

describe("sidan Bjud in från Inställningar", () => {
  it("har rubriken som sidans h1, och inga steg", async () => {
    await sida();
    const h1 = behallare.querySelectorAll("h1");
    expect(h1).toHaveLength(1);
    expect(mellanslag(h1[0].textContent)).toBe(sidan("rubrik"));
    expect(knappFinns("Nästa")).toBe(false);
    expect(behallare.querySelector("[data-inbjudan-steg]")).toBeNull();
  });

  it("den egna andelen ar ett falt, forifyllt, med sin etikett och hjalptext", async () => {
    await sida({ egenAndel: 100 });
    const f = input("egen_andel");
    expect(f.type).not.toBe("hidden");
    expect(f.value).toBe("100");
    expect(etikettFor(f)).toBe(sidan("fältet för den egna andelen"));
    const text = mellanslag(f.closest("label")?.textContent);
    expect(text).toContain(sidan("hjälptexten under den egna andelen"));
  });

  // Till 2026-12-23 stod ett ensamt streck i rubrikens storlek, som lastes
  // som en rubrik (Kristoffer 2026-12-23).
  it("en andel som inte ar angiven ger ett tomt falt och en uppmaning i kortet, inte ett streck", async () => {
    await sida({ egenAndel: null });
    expect(input("egen_andel").value).toBe("");
    expect(andelstal()).toBe(sidan("i stället för talet när andelen saknas"));
    expect(behallare.querySelector("[data-andelstal]")?.className).not.toContain("text-3xl");
    await skriv(input("egen_andel"), "60");
    expect(andelstal()).toBe("60 %");
  });

  it("kortet overst foljer den egna andelen, och raden under sager Din andel", async () => {
    await sida({ egenAndel: 100 });
    expect(andelstal()).toBe("100 %");
    expect(mellanslag(behallare.querySelector("[data-andelstal]")?.nextElementSibling?.textContent)).toBe(
      sidan("raden under andelen"),
    );
    await skriv(input("egen_andel"), "60");
    expect(andelstal()).toBe("60 %");
  });

  it("cirkeln visar den egna andelen, delagarens och ovrigas", async () => {
    await sida({ egenAndel: 50, ovriga: [20] });
    await skriv(input("inbjuden_andel"), "30");
    // Tre delar och ingen rest: 0–50 egen, 50–80 delagaren, 80–100 ovriga.
    // Varje del lases med sin ton, sa att en del som faller bort inte doljs
    // av att resten tar dess plats.
    const delar = gradientensDelar(cirkel().style.background);
    expect(delar).toEqual([
      ["var(--text-primar)", "0", "50%"],
      // Med andra delagare star den nya i accentfargen (docs/design.md, "När
      // bostaden redan har andra delägare").
      ["var(--accent)", "50%", "80%"],
      ["color-mix(in srgb, var(--text-primar) 20%, var(--yta-nedsankt))", "80%", "100%"],
      ["var(--yta-nedsankt)", "100%", "100%"],
    ]);
    expect(cirkel().getAttribute("aria-hidden")).toBe("true");
  });

  it("Resten raknar med ovriga delagare", async () => {
    await sida({ egenAndel: 50, ovriga: [25] });
    expect(resten()).toBe("Resten: 25 %");
  });

  it("over 100 % med ovriga: rutan vid delagarens andel, och knappen ar avstangd", async () => {
    await sida({ egenAndel: 50, ovriga: [25] });
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("inbjuden_andel"), "30");
    await act(async () => knapp("Ja, samma dag").click());
    expect(mellanslag(behallare.textContent)).toContain("Tillsammans blir andelarna 105 %.");
    expect(knapp("Skapa inbjudan").disabled).toBe(true);
    await skriv(input("inbjuden_andel"), "25");
    expect(knapp("Skapa inbjudan").disabled).toBe(false);
  });

  it("Skapa inbjudan skickar den andrade egna andelen", async () => {
    await sida({ egenAndel: 100 });
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("egen_andel"), "50");
    await skriv(input("inbjuden_andel"), "50");
    await act(async () => knapp("Ja, samma dag").click());
    await act(async () => knapp("Skapa inbjudan").closest("form")!.requestSubmit());
    expect(h.skapa).toHaveBeenCalledTimes(1);
    const fd = h.skapa.mock.calls[0]![1];
    expect(fd.get("egen_andel")).toBe("50");
    expect(fd.get("inbjuden_andel")).toBe("50");
    expect(fd.get("epost")).toBe("ali@exempel.se");
  });

  it("en tom egen andel stanger knappen", async () => {
    await sida({ egenAndel: 50 });
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("inbjuden_andel"), "50");
    await act(async () => knapp("Ja, samma dag").click());
    expect(knapp("Skapa inbjudan").disabled).toBe(false);
    await skriv(input("egen_andel"), "");
    expect(knapp("Skapa inbjudan").disabled).toBe(true);
  });

  it("Avbryt leder tillbaka till installningarna", async () => {
    await sida();
    await act(async () => knapp(sidan("textknappen")).click());
    expect(h.push).toHaveBeenCalledWith("/installningar");
    expect(knappFinns("Inte nu")).toBe(false);
  });

  it("efter Skapa inbjudan: koden med rubriken, utan formularet och kortet, och Klar leder tillbaka", async () => {
    h.skapa.mockImplementation(async () => ({
      ok: true,
      lank: "https://kvittobo.com/inbjudan/x",
      qrSvg: "<svg data-qr></svg>",
      epost: "ali@exempel.se",
      harKonto: false,
      mejl: "skickat",
    }));
    await sida({ egenAndel: 100 });
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("egen_andel"), "50");
    await skriv(input("inbjuden_andel"), "50");
    await act(async () => knapp("Ja, samma dag").click());
    await act(async () => knapp("Skapa inbjudan").closest("form")!.requestSubmit());
    expect(mellanslag(behallare.querySelector("h2")?.textContent)).toBe("Inbjudan är skapad");
    expect(behallare.querySelector("svg[data-qr]")).not.toBeNull();
    expect(behallare.querySelector("input[name='epost']")).toBeNull();
    expect(behallare.querySelector("[data-andelscirkel]")).toBeNull();
    await act(async () => knapp("Klar").click());
    expect(h.push).toHaveBeenCalledWith("/installningar");
  });
});

describe("när bostaden redan har andra delägare", () => {
  const rader = () =>
    [...behallare.querySelectorAll("[data-andelsrader] li")].map(
      (li) => `${mellanslag(li.querySelector("[data-namn]")?.textContent)} | ${mellanslag(li.querySelector("[data-andel]")?.textContent)} | ${(li.querySelector<HTMLElement>("[data-prick]")?.style.background ?? "")}`,
    );
  const ruta = () => behallare.querySelector("[data-inget-kvar]");
  // Bocken ar aria-hidden och inte en del av meningen.
  const bockraden = () =>
    mellanslag(behallare.querySelector("h1")?.nextElementSibling?.querySelector("span:not([aria-hidden])")?.textContent);

  it("ensam ägare har inga rader, den gamla bockraden och den gamla hjälptexten", async () => {
    await sida({ egenAndel: 100 });
    expect(behallare.querySelector("[data-andelsrader]")).toBeNull();
    expect(bockraden()).toBe(lydelse("Raden om vad som delas"));
    expect(mellanslag(input("egen_andel").closest("label")?.textContent)).toContain(
      sidan("hjälptexten under den egna andelen"),
    );
    expect(input("inbjuden_andel").placeholder).toBe("t.ex. 50");
  });

  it("en rad per person i cirkelns toner, du först och den nya sist", async () => {
    await sida({ egenAndel: 31, ovriga: [40, 29] });
    const andra = "color-mix(in srgb, var(--text-primar) 20%, var(--yta-nedsankt))";
    expect(rader()).toEqual([
      "Du | 31 % | var(--text-primar)",
      `person1@exempel.se | 40 % | ${andra}`,
      `person2@exempel.se | 29 % | ${andra}`,
      `${sidan("raden för den nya")} | – | var(--accent)`,
    ]);
  });

  it("den nya delägarens rad följer fältet", async () => {
    await sida({ egenAndel: 50, ovriga: [25] });
    await skriv(input("inbjuden_andel"), "20");
    expect(rader().at(-1)).toBe(`${sidan("raden för den nya")} | 20 % | var(--accent)`);
  });

  it("när inget är kvar står rutan direkt, utan Resten och utan platshållare", async () => {
    await sida({ egenAndel: 31, ovriga: [40, 29] });
    expect(mellanslag(ruta()?.textContent)).toBe(sidan("rutan när inget är kvar"));
    expect(resten()).toBe("");
    expect(input("inbjuden_andel").placeholder).toBe("");
  });

  it("rutan försvinner när hon sänker sin andel, och platshållaren blir det som ryms", async () => {
    await sida({ egenAndel: 31, ovriga: [40, 29] });
    await skriv(input("egen_andel"), "21");
    expect(ruta()).toBeNull();
    expect(input("inbjuden_andel").placeholder).toBe("t.ex. 10");
    expect(resten()).toBe("Resten: 10 %");
  });

  it("platshållaren är det som är kvar, med decimalkomma", async () => {
    await sida({ egenAndel: 50, ovriga: [12.5] });
    expect(input("inbjuden_andel").placeholder).toBe("t.ex. 37,5");
  });

  it("bockraden säger alla och hjälptexten att delen tas från hennes", async () => {
    await sida({ egenAndel: 50, ovriga: [25] });
    expect(bockraden()).toBe(sidan("bockraden med fler delägare"));
    expect(mellanslag(input("egen_andel").closest("label")?.textContent)).toContain(
      sidan("hjälptexten med fler delägare"),
    );
  });
});
