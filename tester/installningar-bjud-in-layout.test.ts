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
      ovriga: [20],
      kopeskillingOren: 350_000_000,
      tilltradesdatum: "2019-06-01",
    }),
  );
  webblasare = await startaWebblasare(
    {
      sidan: `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${TYPSNITT_LANK}<style>${css}</style><style>*,*::before,*::after{animation:none!important;transition:none!important}</style></head>
<body class="font-granssnitt bg-yta-bas"><main data-spalt class="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">${formular}</main></body></html>`,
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
