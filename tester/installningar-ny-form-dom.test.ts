// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Inställningssidan i ny form, det som bara syns när hon trycker
// (docs/design.md, "Inställningssidan, ny form", beslutat 2026-12-14):
//
//   * Ändra öppnar kortet som en egen skärm: Avbryt i toppraden, kortets namn
//     som titel och Spara – den enda orange knappen – i den fasta foten
//   * Avbryt utan ändringar stänger direkt; med ändringar frågar rutan
//     "Osparade ändringar" först, och Kasta stänger utan att spara
//   * Bjud in är en egen skärm i två steg: Nästa är avstängd utan giltig
//     adress och över 100 %, och Skapa inbjudan står i det andra steget
//
// Serverfunktionerna är attrapper.

const h = vi.hoisted(() => ({
  sparaBostaden: vi.fn(async () => ({})),
  sparaForvarvet: vi.fn(async () => ({})),
  skapa: vi.fn(async () => ({})),
}));

vi.mock("@/app/installningar/actions", () => ({ sparaBostaden: h.sparaBostaden, sparaForvarvet: h.sparaForvarvet }));
vi.mock("@/app/installningar/arkivexport-actions", () => ({ hamtaArkivexportlista: vi.fn() }));
vi.mock("@/app/login/actions", () => ({ loggaUt: vi.fn() }));
vi.mock("@/app/inbjudan/actions", () => ({
  skapaInbjudanAction: h.skapa,
  aterkallaInbjudanAction: vi.fn(async () => ({})),
  visaInbjudanAction: vi.fn(async () => ({})),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  usePathname: () => "/installningar",
  useSearchParams: () => new URLSearchParams(),
}));

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { InstallningarKort } from "@/app/installningar/kort";
import { FRAGA_NYCKLAR } from "@/lib/agarperioder-text";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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
  document.body.innerHTML = "";
});

function lydelse(rad: string): string {
  const m = lydelseITabellrad(lasDesign(), rad).match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat`);
  return m[1];
}

async function rendera(andelar: { egen: number; annan: number } = { egen: 50, annan: 0 }) {
  await act(async () =>
    rot.render(
      createElement(InstallningarKort, {
        bostaden: {
          adress: "Kvarnvägen 3", ort: "Söderhamn", platsId: "", lat: "", lng: "",
          upplatelseform: "fastighet", identifiering: "", storlek: "", sald: false,
        },
        forvarvet: {
          tilltradesdatum: "2019-06-01", kopeskillingOren: 300_000_000n, kopkostnaderOren: 2_000_000n,
          arBostadsratt: false, agarandelProcent: andelar.egen,
          bostadsfragor: { upplatelseform: "fastighet", forstaAgare: false, ombildning: null }, kop: null,
        },
        tillgang: {
          medlemmar: [
            { epost: "anna@exempel.se", du: true, andel: andelar.egen },
            ...(andelar.annan ? [{ epost: "doris@exempel.se", du: false, andel: andelar.annan }] : []),
          ],
          inbjudningar: [],
        },
        bostadsnamn: "Kvarnvägen 3",
        bostader: {
          lista: [{ id: "b0000000-0000-4000-8000-0000000001a1", namn: "Kvarnvägen 3", upplatelseform: "fastighet", saldDatum: null }],
          aktivId: "b0000000-0000-4000-8000-0000000001a1",
        },
      }),
    ),
  );
}

const knapp = (text: string, i = behallare as ParentNode) =>
  [...i.querySelectorAll("button")].find((b) => b.textContent === text);
async function tryck(text: string, i: ParentNode = behallare) {
  const b = knapp(text, i);
  if (!b) throw new Error(`hittade ingen knapp "${text}"`);
  await act(async () => b.click());
}
const skarm = () => behallare.querySelector("[data-helskarm]");
const orange = (i: ParentNode) => [...i.querySelectorAll("button")].filter((b) => b.className.split(" ").includes("bg-accent"));

async function skriv(namn: string, text: string) {
  const e = behallare.querySelector<HTMLInputElement>(`input[name="${namn}"]:not([type="hidden"])`);
  if (!e) throw new Error(`hittade inget falt ${namn}`);
  const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    satt.call(e, text);
    e.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/** "Ändra" i kortet med rubriken. */
async function andra(kort: string) {
  const rubrik = [...behallare.querySelectorAll("h2")].find((e) => e.textContent === kort);
  if (!rubrik) throw new Error(`kortet ${kort} finns inte`);
  await tryck("Ändra", rubrik.parentElement!);
}

describe.each(["Bostaden", "Förvärvet"])("Ändra i %s", (kort) => {
  it("öppnar en egen skärm med Avbryt i toppraden, namnet som titel och Spara i foten", async () => {
    await rendera();
    expect(skarm(), "förutsättningen: ingen skärm före trycket").toBeNull();
    await andra(kort);
    const s = skarm()!;
    expect(s, "skärmen öppnades").toBeTruthy();
    const topp = s.querySelector("[data-topprad]")!;
    expect(topp.querySelector("h1")?.textContent).toBe(kort);
    expect(knapp("Avbryt", topp)).toBeTruthy();
    const fot = s.querySelector("[data-fast-fot]")!;
    expect(knapp("Spara", fot)?.type).toBe("submit");
    expect(knapp("Spara", fot)?.closest("form"), "Spara skickar kortets formulär").toBeTruthy();
    expect(orange(s).map((b) => b.textContent)).toEqual(["Spara"]);
  });

  it("Avbryt utan ändringar stänger skärmen utan att fråga och utan att spara", async () => {
    await rendera();
    await andra(kort);
    await tryck("Avbryt", skarm()!.querySelector("[data-topprad]")!);
    expect(skarm()).toBeNull();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(h.sparaBostaden).not.toHaveBeenCalled();
    expect(h.sparaForvarvet).not.toHaveBeenCalled();
  });

  it("Avbryt efter en ändring frågar först, och Kasta stänger utan att spara", async () => {
    await rendera();
    await andra(kort);
    const falt = skarm()!.querySelector<HTMLInputElement>(kort === "Bostaden" ? 'input[name="storlek"]' : 'input[name="agarandel"]')!;
    await skriv(falt.name, "60");
    await tryck("Avbryt", skarm()!.querySelector("[data-topprad]")!);
    const fraga = document.querySelector('[role="dialog"]');
    expect(fraga?.querySelector("h2")?.textContent).toBe("Osparade ändringar");
    expect(skarm(), "skärmen står kvar medan frågan visas").toBeTruthy();
    await tryck("Kasta ändringarna", fraga!);
    expect(skarm()).toBeNull();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(h.sparaBostaden).not.toHaveBeenCalled();
    expect(h.sparaForvarvet).not.toHaveBeenCalled();
  });
});

describe("att bjuda in är en egen skärm i två steg", () => {
  async function oppna(andelar?: { egen: number; annan: number }) {
    await rendera(andelar);
    await tryck("Bjud in någon till bostaden");
    const s = skarm();
    if (!s) throw new Error("inbjudans skärm öppnades inte");
    return s;
  }
  const steg = (n: number) => behallare.querySelector(`[data-inbjudan-steg="${n}"]`)!;
  const fot = () => skarm()!.querySelector("[data-fast-fot]")!;

  it("titeln, stegens namn ur design.md, och Nästa avstängd tills adressen är giltig", async () => {
    const s = await oppna();
    expect(s.querySelector("[data-topprad] h1")?.textContent).toBe("Bjud in");
    expect([...s.querySelectorAll("[data-stegindikator] li")].map((l) => l.textContent)).toEqual([
      `1. ${lydelse("Inbjudans steg 1")}`,
      `2. ${lydelse("Inbjudans steg 2")}`,
    ]);
    expect(steg(1).hasAttribute("hidden")).toBe(false);
    expect(steg(2).hasAttribute("hidden")).toBe(true);
    expect(knapp("Nästa", fot())?.disabled).toBe(true);
    await skriv("epost", "bertil@");
    expect(knapp("Nästa", fot())?.disabled, "en ofullständig adress").toBe(true);
    await skriv("epost", "bertil@exempel.se");
    await skriv("inbjuden_andel", "50");
    expect(knapp("Nästa", fot())?.disabled).toBe(false);
    expect(knapp("Skapa inbjudan"), "Skapa inbjudan står i andra steget").toBeUndefined();
    expect(orange(s).map((b) => b.textContent)).toEqual(["Nästa"]);
  });

  it("Nästa är avstängd över 100 %, med serverns mening vid fältet", async () => {
    await oppna();
    await skriv("epost", "bertil@exempel.se");
    await skriv("inbjuden_andel", "60");
    expect(knapp("Nästa", fot())?.disabled).toBe(true);
    expect(steg(1).textContent).toContain("Tillsammans blir andelarna 110");
  });

  it("andra steget har nycklarna, Tillbaka och en orange Skapa inbjudan; Tillbaka går till första", async () => {
    const s = await oppna();
    await skriv("epost", "bertil@exempel.se");
    await skriv("inbjuden_andel", "50");
    await tryck("Nästa", fot());
    expect(steg(1).hasAttribute("hidden")).toBe(true);
    expect(steg(2).hasAttribute("hidden")).toBe(false);
    expect(steg(2).textContent).toContain(FRAGA_NYCKLAR);
    expect(orange(s).map((b) => b.textContent)).toEqual(["Skapa inbjudan"]);
    expect(knapp("Skapa inbjudan", fot())?.type).toBe("submit");
    await tryck("Tillbaka", fot());
    expect(steg(1).hasAttribute("hidden")).toBe(false);
    // Det hon skrev står kvar.
    expect(behallare.querySelector<HTMLInputElement>('input[name="epost"]')?.value).toBe("bertil@exempel.se");
  });

  it("Skapa inbjudan skickar båda stegens fält", async () => {
    await oppna();
    await skriv("epost", "bertil@exempel.se");
    await skriv("inbjuden_andel", "50");
    await tryck("Nästa", fot());
    // Nyckelfrågan har inget förval sedan 2026-12-18.
    await tryck("Ja, samma dag", steg(2));
    await tryck("Skapa inbjudan", fot());
    for (let i = 0; i < 10 && h.skapa.mock.calls.length === 0; i++) await act(async () => new Promise((r) => setTimeout(r, 0)));
    expect(h.skapa).toHaveBeenCalledOnce();
    const fd = (h.skapa.mock.calls[0] as unknown as [unknown, FormData])[1];
    expect([fd.get("epost"), fd.get("egen_andel"), fd.get("inbjuden_andel"), fd.get("nycklar")]).toEqual([
      "bertil@exempel.se", "50", "50", "samma",
    ]);
  });

  it("efter skapad inbjudan står koden kvar med Klar i foten, och Klar stänger skärmen", async () => {
    h.skapa.mockResolvedValueOnce({
      ok: true, lank: "https://bostad.test/inbjudan/x", qrSvg: "<svg data-qr></svg>", epost: "bertil@exempel.se", harKonto: false,
    } as never);
    await oppna();
    await skriv("epost", "bertil@exempel.se");
    await skriv("inbjuden_andel", "50");
    await tryck("Nästa", fot());
    // Nyckelfrågan har inget förval sedan 2026-12-18.
    await tryck("Ja, samma dag", steg(2));
    await tryck("Skapa inbjudan", fot());
    for (let i = 0; i < 20 && !behallare.querySelector("[data-qr]"); i++) await act(async () => new Promise((r) => setTimeout(r, 0)));
    expect(behallare.querySelector("[data-qr]"), "koden visas").toBeTruthy();
    expect(knapp("Kopiera länken", skarm()!)).toBeTruthy();
    expect([...fot().querySelectorAll("button")].map((b) => b.textContent)).toEqual([lydelse("Foten efter koden")]);
    expect(orange(skarm()!).map((b) => b.textContent)).toEqual([lydelse("Foten efter koden")]);
    await tryck(lydelse("Foten efter koden"), fot());
    expect(skarm()).toBeNull();
  });

  it("Avbryt stänger skärmen", async () => {
    await oppna();
    await tryck("Avbryt", skarm()!.querySelector("[data-topprad]")!);
    expect(skarm()).toBeNull();
  });
});
