import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import tailwindKonfig from "../tailwind.config";
import {
  CHROME,
  kastaOmSidanKastade,
  startaWebblasare,
  TYPSNITT_LANK,
  VANTA_PA_TYPSNITT,
  type Webblasare,
} from "./_webblasare";

// Sidan Bjud in från Inställningar (docs/design.md, samma rubrik) pa en
// telefon: kortet overst har cirkeln pa 64 px med talet bredvid, och
// ingenting pa sidan sticker ut at hoger – inte vid 320 px heller, med den
// langsta rubriken och det extra faltet for den egna andelen.
//
// jsdom tillampar ingen CSS (CLAUDE.md, "En klass är inte en layout"), sa
// sidan renderas med appens riktiga CSS och mats i Chrome med pekskarm.
//
// Hur talen tas fram: getBoundingClientRect i CSS-pixlar. "Sticker ut" ar ett
// synligt element vars hogerkant ligger mer an 0,5 px utanfor spaltens
// hogerkant, eller ett dokument vars scrollWidth ar storre an innerWidth.

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("@/app/inbjudan/actions", () => ({
  skapaInbjudanAction: vi.fn(),
  aterkallaInbjudanAction: vi.fn(),
  visaInbjudanAction: vi.fn(),
}));
vi.mock("@/app/bostaden/actions", () => ({}));

const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { BjudInFranInstallningar } = await import("@/app/installningar/bjud-in/formular");

const ROT = process.cwd();

let webblasare: Webblasare;
const cdp: Webblasare["cdp"] = (method, params) => webblasare.cdp(method, params);
const vanta = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs för att mäta layouten – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);
  const css = (
    await postcss([tailwindcss(tailwindKonfig)]).process(readFileSync(join(ROT, "src/app/globals.css"), "utf-8"), {
      from: join(ROT, "src/app/globals.css"),
    })
  ).css;
  const formular = renderToStaticMarkup(
    createElement(BjudInFranInstallningar, {
      egenAndel: 33.33,
      andra: [{ epost: "bertil.langnamnsson@exempel.se", andel: 20 }],
      kopeskillingOren: 350_000_000,
      tilltradesdatum: "2019-06-01",
    }),
  );
  // Tre delagare och inget kvar att ge (docs/design.md, "När bostaden redan
  // har andra delägare"): rutan star direkt.
  const ingetKvar = renderToStaticMarkup(
    createElement(BjudInFranInstallningar, {
      egenAndel: 31,
      andra: [
        { epost: "bertil.langnamnsson@exempel.se", andel: 40 },
        { epost: "cecilia@exempel.se", andel: 29 },
      ],
      kopeskillingOren: 350_000_000,
      tilltradesdatum: "2019-06-01",
    }),
  );
  // Spalten som Skarm ger: max-w-md pa telefon, max-w-2xl pa datorn.
  const sida = (innehall: string) => `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${TYPSNITT_LANK}<style>${css}</style><style>*,*::before,*::after{animation:none!important;transition:none!important}</style></head>
<body class="font-granssnitt bg-yta-bas"><main data-spalt class="mx-auto flex max-w-md flex-col gap-5 px-4 py-6 sm:max-w-2xl">${innehall}</main></body></html>`;
  webblasare = await startaWebblasare(
    {
      sidan: sida(formular),
      inget: sida(ingetKvar),
    },
    "kvittobo-installningar-bjud-in-",
  );
}, 60_000);

afterAll(async () => {
  await webblasare?.stang();
});

interface Matning {
  typsnittLaddade: boolean;
  fonster: number;
  scrollW: number;
  utanfor: string[];
  cirkel: { b: number; h: number; hoger: number } | null;
  tal: { vanster: number; text: string } | null;
}

async function mat(bredd: number): Promise<Matning> {
  await cdp("Emulation.setDeviceMetricsOverride", { width: bredd, height: 844, deviceScaleFactor: 3, mobile: true });
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: true });
  await cdp("Page.navigate", { url: `${webblasare.adress}sidan?${bredd}` });
  await vanta(500);
  const svar = await cdp<{ result: { value: Matning } }>("Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      ${VANTA_PA_TYPSNITT}
      const spalt = document.querySelector('[data-spalt]').getBoundingClientRect();
      const utanfor = [...document.querySelectorAll('[data-spalt] *')]
        .filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > spalt.right + 0.5)
        .map((e) => e.tagName + ':' + (e.textContent || '').slice(0, 30));
      const c = document.querySelector('[data-andelscirkel]');
      const t = document.querySelector('[data-andelstal]');
      return {
        typsnittLaddade: [...document.fonts].some(f => f.family.replace(/["']/g, '') === 'Instrument Sans' && f.status === 'loaded'),
        fonster: innerWidth,
        scrollW: document.documentElement.scrollWidth,
        utanfor,
        cirkel: c ? { b: c.getBoundingClientRect().width, h: c.getBoundingClientRect().height, hoger: c.getBoundingClientRect().right } : null,
        tal: t ? { vanster: t.getBoundingClientRect().left, text: t.textContent } : null,
      };
    })()`,
  });
  kastaOmSidanKastade(svar);
  const m = svar.result.value;
  expect(m.typsnittLaddade, "Instrument Sans måste laddas – med reservtypsnitt mäts fel").toBe(true);
  return m;
}

describe("sidan Bjud in från Inställningar på telefon", () => {
  for (const bredd of [320, 390]) {
    it(`${bredd} px: cirkeln är 64 px med talet bredvid, och inget sticker ut`, async () => {
      const m = await mat(bredd);
      console.log(`${bredd} px: dokumentet ${m.scrollW} px brett, cirkeln ${m.cirkel?.b} × ${m.cirkel?.h}`);
      expect(m.fonster).toBe(bredd);
      if (!m.cirkel || !m.tal) throw new Error("kortet med cirkeln och talet renderas inte");
      expect(m.cirkel.b).toBe(64);
      expect(m.cirkel.h).toBe(64);
      expect(m.tal.vanster).toBeGreaterThan(m.cirkel.hoger);
      expect(m.utanfor).toEqual([]);
      expect(m.scrollW).toBeLessThanOrEqual(bredd);
    }, 30_000);
  }
});

interface Dator {
  typsnittLaddade: boolean;
  scrollW: number;
  utanfor: string[];
  cirkel: { hoger: number; topp: number; botten: number };
  rader: { vanster: number; topp: number; botten: number };
  egen: { topp: number; vanster: number; hoger: number };
  inbjuden: { topp: number; vanster: number };
  skapa: { botten: number; mitt: number };
  avbryt: { topp: number; mitt: number };
  ruta: { bredd: number } | null;
  spaltBredd: number;
}

/** Matt pa sidan med andra delagare. Hur talen tas fram: getBoundingClientRect
 *  i CSS-pixlar, utan pekskarm vid 1280 px och med pekskarm vid 320 och 390. */
async function matFler(sidnamn: string, bredd: number): Promise<Dator> {
  const telefon = bredd < 640;
  await cdp("Emulation.setDeviceMetricsOverride", { width: bredd, height: 900, deviceScaleFactor: telefon ? 3 : 1, mobile: telefon });
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: telefon });
  await cdp("Page.navigate", { url: `${webblasare.adress}${sidnamn}?${bredd}` });
  await vanta(500);
  const svar = await cdp<{ result: { value: Dator } }>("Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      ${VANTA_PA_TYPSNITT}
      const r = (sel) => {
        const e = document.querySelector(sel);
        if (!e) throw new Error('hittade inte ' + sel);
        return e.getBoundingClientRect();
      };
      const knapp = (text) => {
        const e = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
        if (!e) throw new Error('hittade ingen knapp ' + text);
        return e.getBoundingClientRect();
      };
      const spalt = r('[data-spalt]');
      const utanfor = [...document.querySelectorAll('[data-spalt] *')]
        .filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > spalt.right + 0.5)
        .map((e) => e.tagName + ':' + (e.textContent || '').slice(0, 30));
      const c = r('[data-andelscirkel]'), ra = r('[data-andelsrader]');
      const eg = r('input[name="egen_andel"]'), in_ = r('input[name="inbjuden_andel"]');
      const s = knapp('Skapa inbjudan'), a = knapp('Avbryt');
      const ruta = document.querySelector('[data-inget-kvar] [data-andelar-gar-inte-ihop]');
      return {
        typsnittLaddade: [...document.fonts].some(f => f.family.replace(/["']/g, '') === 'Instrument Sans' && f.status === 'loaded'),
        scrollW: document.documentElement.scrollWidth,
        utanfor,
        cirkel: { hoger: c.right, topp: c.top, botten: c.bottom },
        rader: { vanster: ra.left, topp: ra.top, botten: ra.bottom },
        egen: { topp: eg.top, vanster: eg.left, hoger: eg.right },
        inbjuden: { topp: in_.top, vanster: in_.left },
        skapa: { botten: s.bottom, mitt: s.left + s.width / 2 },
        avbryt: { topp: a.top, mitt: a.left + a.width / 2 },
        ruta: ruta ? { bredd: ruta.getBoundingClientRect().width } : null,
        spaltBredd: spalt.width,
      };
    })()`,
  });
  kastaOmSidanKastade(svar);
  const m = svar.result.value;
  expect(m.typsnittLaddade, "Instrument Sans måste laddas – med reservtypsnitt mäts fel").toBe(true);
  return m;
}

describe("sidan Bjud in med andra delägare", () => {
  for (const sidnamn of ["sidan", "inget"]) {
    it(`${sidnamn}, 1280 px: cirkeln och raderna bredvid varandra, andelsfälten på samma rad, Avbryt under Skapa inbjudan`, async () => {
      const m = await matFler(sidnamn, 1280);
      console.log(`${sidnamn} 1280: cirkeln slutar ${m.cirkel.hoger}, raderna börjar ${m.rader.vanster}; fälten ${m.egen.topp}/${m.inbjuden.topp}`);
      expect(m.rader.vanster).toBeGreaterThan(m.cirkel.hoger);
      // Raderna och cirkeln delar hojd: ingen ligger helt under den andra.
      expect(m.rader.topp).toBeLessThan(m.cirkel.botten);
      expect(m.cirkel.topp).toBeLessThan(m.rader.botten);
      expect(m.inbjuden.topp).toBe(m.egen.topp);
      expect(m.inbjuden.vanster).toBeGreaterThan(m.egen.hoger);
      expect(m.avbryt.topp).toBeGreaterThanOrEqual(m.skapa.botten);
      expect(Math.abs(m.avbryt.mitt - m.skapa.mitt)).toBeLessThan(1);
      expect(m.utanfor).toEqual([]);
      expect(m.scrollW).toBeLessThanOrEqual(1280);
      if (sidnamn === "inget") {
        if (!m.ruta) throw new Error("rutan när inget är kvar renderas inte");
        // Rutan spanner over bada falten, inte bara det ena.
        expect(m.ruta.bredd).toBeGreaterThan(m.egen.hoger - m.egen.vanster + 40);
      }
    }, 30_000);
  }

  for (const bredd of [320, 390]) {
    it(`inget kvar, ${bredd} px: raderna under cirkeln, fälten under varandra, och inget sticker ut`, async () => {
      const m = await matFler("inget", bredd);
      expect(m.rader.topp).toBeGreaterThanOrEqual(m.cirkel.botten);
      expect(m.inbjuden.topp).toBeGreaterThan(m.egen.topp);
      expect(m.avbryt.topp).toBeGreaterThanOrEqual(m.skapa.botten);
      expect(m.ruta).not.toBeNull();
      expect(m.utanfor).toEqual([]);
      expect(m.scrollW).toBeLessThanOrEqual(bredd);
    }, 30_000);
  }
});
