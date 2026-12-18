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

// Återkallelsens ark (docs/design.md, "Återkallelsen frågar först"; beslutat
// av Kristoffer 2026-12-18): pa telefon mot underkanten over hela bredden, pa
// datorn ett centrerat kort, och i bada fallen Avbryt UNDER Återkalla
// inbjudan, aldrig bredvid. Ingenting i arket far sticka ut.
//
// jsdom tillampar ingen CSS (CLAUDE.md, "En klass är inte en layout"), sa
// arket renderas med appens riktiga CSS och mats i Chrome, med pekskarm vid
// telefonbredd och utan vid 1280 px. Arket lagger sig i body med
// createPortal, som renderToStaticMarkup inte kan; portalen byts darfor mot
// sitt innehall i den har filen. Det andrar inte var arket hamnar i
// layouten, eftersom bakgrunden ar fixed over hela fonstret.
//
// Hur talen tas fram: getBoundingClientRect i CSS-pixlar mot fonstrets
// innerWidth och innerHeight. "Sticker ut" ar ett element i arket vars
// hogerkant ligger mer an 0,5 px utanfor arkets hogerkant.

vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: (barn: unknown) => barn,
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("@/app/inbjudan/actions", () => ({
  skapaInbjudanAction: vi.fn(),
  aterkallaInbjudanAction: vi.fn(),
  visaInbjudanAction: vi.fn(),
}));

const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { AterkallaArk } = await import("@/app/installningar/dela-bostaden");

const ROT = process.cwd();
const EPOST = "anna-karin.lindqvist-ostberg@exempelforetaget.se";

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
  // Ark laser document.body for portalen; har finns ingen DOM, och portalen
  // ar utbytt, sa body behovs bara som argument.
  const g = globalThis as { document?: unknown };
  const fanns = "document" in g;
  if (!fanns) g.document = { body: null };
  const ark = renderToStaticMarkup(
    createElement(AterkallaArk, {
      id: "i1",
      epost: EPOST,
      andel: 30,
      egen: 40,
      franDig: true,
      andra: [{ epost: "bertil.langnamnsson@exempel.se", andel: 30 }],
      forslag: 70,
      onStang: () => {},
      onAterkallad: () => {},
    }),
  );
  if (!fanns) delete g.document;
  if (!ark.includes('role="dialog"')) throw new Error("arket renderades inte");
  webblasare = await startaWebblasare(
    {
      sidan: `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${TYPSNITT_LANK}<style>${css}</style><style>*,*::before,*::after{animation:none!important;transition:none!important}</style></head>
<body class="font-granssnitt bg-yta-bas"><main class="mx-auto max-w-md px-4 py-6"><h1>Inställningar</h1></main>${ark}</body></html>`,
    },
    "kvittobo-aterkalla-ark-",
  );
}, 60_000);

afterAll(async () => {
  await webblasare?.stang();
});

interface Matning {
  typsnittLaddade: boolean;
  fonster: { b: number; h: number };
  ark: { v: number; t: number; h: number; u: number };
  knapp: { v: number; h: number; t: number; u: number };
  avbryt: { v: number; h: number; t: number; u: number };
  utanfor: string[];
}

async function mat(bredd: number, hojd: number): Promise<Matning> {
  const telefon = bredd < 640;
  await cdp("Emulation.setDeviceMetricsOverride", { width: bredd, height: hojd, deviceScaleFactor: telefon ? 3 : 1, mobile: telefon });
  await cdp("Emulation.setTouchEmulationEnabled", { enabled: telefon });
  await cdp("Page.navigate", { url: `${webblasare.adress}sidan?${bredd}` });
  await vanta(500);
  const svar = await cdp<{ result: { value: Matning } }>("Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      ${VANTA_PA_TYPSNITT}
      const r = (e) => { const x = e.getBoundingClientRect(); return { v: x.left, t: x.top, h: x.right, u: x.bottom }; };
      const ark = document.querySelector('[role="dialog"]');
      if (!ark) throw new Error('inget ark');
      const knapp = (text) => {
        const e = [...ark.querySelectorAll('button')].find((b) => b.textContent.trim() === text);
        if (!e) throw new Error('hittade ingen knapp ' + text);
        return r(e);
      };
      return {
        typsnittLaddade: [...document.fonts].some(f => f.family.replace(/["']/g, '') === 'Instrument Sans' && f.status === 'loaded'),
        fonster: { b: innerWidth, h: innerHeight },
        ark: r(ark),
        knapp: knapp('Återkalla inbjudan'),
        avbryt: knapp('Avbryt'),
        utanfor: [...ark.querySelectorAll('*')]
          .filter((e) => e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > ark.getBoundingClientRect().right + 0.5)
          .map((e) => e.tagName + ':' + (e.textContent || '').slice(0, 30)),
      };
    })()`,
  });
  kastaOmSidanKastade(svar);
  const m = svar.result.value;
  expect(m.typsnittLaddade, "Instrument Sans måste laddas – med reservtypsnitt mäts fel").toBe(true);
  return m;
}

/** Avbryt star under knappen och centrerat under den – inte bredvid. */
function avbrytUnder(m: Matning) {
  expect(m.avbryt.t).toBeGreaterThanOrEqual(m.knapp.u);
  const mitt = (x: { v: number; h: number }) => (x.v + x.h) / 2;
  expect(Math.abs(mitt(m.avbryt) - mitt(m.knapp))).toBeLessThan(1);
}

describe("återkallelsens ark", () => {
  for (const [bredd, hojd] of [
    [320, 568],
    [390, 844],
  ] as const) {
    it(`${bredd} × ${hojd}: mot underkanten, över hela bredden, Avbryt under knappen, inget sticker ut`, async () => {
      const m = await mat(bredd, hojd);
      expect(m.ark.v).toBe(0);
      expect(m.ark.h).toBe(bredd);
      expect(Math.abs(m.ark.u - m.fonster.h)).toBeLessThan(1);
      avbrytUnder(m);
      // Arket gar aldrig over skarmens overkant; ar det hogre an 92 % av
      // skarmen rullar det inuti (vid 320 × 568 ligger Avbryt da under
      // vecket, och nas genom att rulla arket).
      expect(m.ark.t).toBeGreaterThanOrEqual(0);
      expect(m.utanfor).toEqual([]);
    }, 30_000);
  }

  it("1280 × 800: ett centrerat kort, högst 420 px brett, med Avbryt under knappen", async () => {
    const m = await mat(1280, 800);
    console.log(`1280: arket ${m.ark.h - m.ark.v} px brett, knappen slutar ${m.knapp.u}, Avbryt börjar ${m.avbryt.t}`);
    expect(m.ark.h - m.ark.v).toBeLessThanOrEqual(420);
    expect(Math.abs((m.ark.v + m.ark.h) / 2 - 640)).toBeLessThan(1);
    avbrytUnder(m);
    expect(m.utanfor).toEqual([]);
  }, 30_000);
});
