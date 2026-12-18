import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import QRCode from "qrcode";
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

// Väntande inbjudan i ett ark (docs/design.md, samma rubrik): pa telefon ett
// ark som ligger mot skarmens underkant over hela bredden, pa dator ett
// centrerat kort, och i bada fallen ovanpa sidan med en bakgrund som tacker
// hela fonstret. Ingenting i arket far sticka ut at sidan.
//
// jsdom tillampar ingen CSS (CLAUDE.md, "En klass är inte en layout"), sa
// arket renderas med appens riktiga CSS, byggd med Tailwind, och mats i
// Chrome med pekskarm vid telefonbredd. Animationerna stangs av i riggen, sa
// att inget mats mitt i glidet (CLAUDE.md, "Mät aldrig mitt i en övergång").
//
// Hur talen tas fram: getBoundingClientRect i CSS-pixlar mot fonstrets
// innerWidth och innerHeight. "Sticker ut" ar ett element i arket vars
// hogerkant ligger mer an 0,5 px utanfor arkets hogerkant, eller ett ark vars
// scrollWidth ar storre an clientWidth.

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
const { InbjudningsarkYta } = await import("@/app/inbjudan/inbjudningsark");

const ROT = process.cwd();
// Den langsta adress en rubrik rimligen bar, och en riktig lank.
const EPOST = "anna-karin.lindqvist-ostberg@exempelforetaget.se";
const LANK = "https://kvittobo.com/inbjudan/e0000000-0000-4000-8000-0000000000e1";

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
  const qrSvg = await QRCode.toString(LANK, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  const yta = (svar: Parameters<typeof InbjudningsarkYta>[0]["svar"]) =>
    renderToStaticMarkup(createElement(InbjudningsarkYta, { epost: EPOST, svar, rubrikId: "rubrik", onStang: () => {} }));
  const sida = (ark: string) => `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${TYPSNITT_LANK}<style>${css}</style><style>*,*::before,*::after{animation:none!important;transition:none!important}</style></head>
<body class="font-granssnitt bg-yta-bas"><main class="mx-auto max-w-md px-4 py-6"><h1>Översikt</h1></main>${ark}</body></html>`;
  webblasare = await startaWebblasare(
    {
      hamtar: sida(yta(null)),
      hamtad: sida(yta({ ok: true, lank: LANK, qrSvg, epost: EPOST, harKonto: false, mejlad: true })),
      fel: sida(yta({ fel: "Inbjudan är redan använd eller återkallad." })),
    },
    "kvittobo-inbjudningsark-",
  );
}, 60_000);

afterAll(async () => {
  await webblasare?.stang();
});

interface Matning {
  typsnittLaddade: boolean;
  fonster: { b: number; h: number };
  bakgrund: { v: number; t: number; h: number; u: number } | null;
  ark: { v: number; t: number; h: number; u: number; scrollW: number; clientW: number } | null;
  utanfor: string[];
  rubrik: string | null;
  stangKnappar: number;
}

async function mat(sida: string, bredd: number, hojd: number, telefon: boolean): Promise<Matning> {
  await cdp("Emulation.setDeviceMetricsOverride", { width: bredd, height: hojd, deviceScaleFactor: telefon ? 3 : 1, mobile: telefon });
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: telefon });
  await cdp("Page.navigate", { url: `${webblasare.adress}${sida}?${bredd}` });
  await vanta(500);
  const svar = await cdp<{ result: { value: Matning } }>("Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      ${VANTA_PA_TYPSNITT}
      const r = (e) => { const x = e.getBoundingClientRect(); return { v: x.left, t: x.top, h: x.right, u: x.bottom }; };
      const bakgrund = document.querySelector('[data-inbjudningsark]');
      const ark = document.querySelector('[role="dialog"]');
      const utanfor = ark ? [...ark.querySelectorAll('*')]
        .filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > ark.getBoundingClientRect().right + 0.5)
        .map((e) => e.tagName + ':' + (e.textContent || '').slice(0, 30)) : [];
      return {
        typsnittLaddade: [...document.fonts].some(f => f.family.replace(/["']/g, '') === 'Instrument Sans' && f.status === 'loaded'),
        fonster: { b: innerWidth, h: innerHeight },
        bakgrund: bakgrund ? r(bakgrund) : null,
        ark: ark ? { ...r(ark), scrollW: ark.scrollWidth, clientW: ark.clientWidth } : null,
        utanfor,
        rubrik: document.getElementById(ark?.getAttribute('aria-labelledby'))?.textContent ?? null,
        stangKnappar: ark ? [...ark.querySelectorAll('button')].filter((b) => b.textContent === 'Stäng' || b.getAttribute('aria-label') === 'Stäng').length : 0,
      };
    })()`,
  });
  kastaOmSidanKastade(svar);
  const m = svar.result.value;
  expect(m.typsnittLaddade, "Instrument Sans måste laddas – med reservtypsnitt mäts fel").toBe(true);
  expect(m.bakgrund, "bakgrunden renderas inte").not.toBeNull();
  expect(m.ark, "arket renderas inte").not.toBeNull();
  return m;
}

const LAGEN = ["hamtar", "hamtad", "fel"] as const;

describe("arket pa telefon", () => {
  for (const [bredd, hojd] of [
    [320, 568],
    [390, 844],
  ] as const) {
    for (const lage of LAGEN) {
      it(`${lage}, ${bredd} × ${hojd}: mot underkanten, over hela bredden, inget sticker ut`, async () => {
        const m = await mat(lage, bredd, hojd, true);
        const a = m.ark!;
        console.log(`${lage} ${bredd}×${hojd}: arket ${a.t.toFixed(1)}–${a.u.toFixed(1)} px, ${(a.u - a.t).toFixed(1)} px högt`);
        // Bakgrunden tacker hela fonstret.
        expect(m.bakgrund).toEqual({ v: 0, t: 0, h: m.fonster.b, u: m.fonster.h });
        // Arket ligger mot underkanten och over hela bredden.
        expect(a.v).toBe(0);
        expect(a.h).toBe(m.fonster.b);
        expect(Math.abs(a.u - m.fonster.h)).toBeLessThan(0.5);
        // Och lamnar sidan synlig ovanfor sig – annars ar det en helskarm.
        expect(a.t, "arket täcker hela skärmen").toBeGreaterThan(0);
        expect(a.scrollW).toBeLessThanOrEqual(a.clientW);
        expect(m.utanfor).toEqual([]);
        expect(m.rubrik).toBe(`Inbjudan till ${EPOST}`);
        expect(m.stangKnappar).toBe(2);
      }, 30_000);
    }
  }
});

describe("arket pa dator", () => {
  for (const lage of LAGEN) {
    it(`${lage}, 1280 × 800: ett centrerat kort, hogst 420 px brett`, async () => {
      const m = await mat(lage, 1280, 800, false);
      const a = m.ark!;
      expect(m.bakgrund).toEqual({ v: 0, t: 0, h: 1280, u: 800 });
      expect(a.h - a.v).toBeLessThanOrEqual(420);
      expect(Math.abs((a.v + a.h) / 2 - 640)).toBeLessThan(0.5);
      expect(Math.abs((a.t + a.u) / 2 - 400)).toBeLessThan(0.5);
      expect(a.scrollW).toBeLessThanOrEqual(a.clientW);
      expect(m.utanfor).toEqual([]);
    }, 30_000);
  }
});
