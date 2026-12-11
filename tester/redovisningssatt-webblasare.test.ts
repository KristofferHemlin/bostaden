import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import tailwindKonfig from "../tailwind.config";
import { paketera } from "./_paketera";
import { CHROME, startaWebblasare, TYPSNITT_LANK, VANTA_PA_TYPSNITT, type Webblasare } from "./_webblasare";

// Växeln i kortet "Det här förs till K6" (docs/design.md, "Två sätt att
// redovisa"), med riktiga klick i Chrome (CLAUDE.md, "Ett simulerat klick är
// inte ett tryck") och appens CSS byggd av Tailwind. Måtten: knappens höjd är
// getBoundingClientRect, "ryms" är att inget element i kortet når utanför
// kortets högerkant och att sidan inte rullar i sidled, och fokus är
// box-shadow efter en riktig Tab-tryckning jämfört med före. Ruta 4 är
// 10 000 000 kr med Preliminärt – det belopp Kristoffer angav som långt.

const ROT = process.cwd();

const ingang = (preliminart: boolean, avrundat = true) => `
import { createRoot } from "react-dom/client";
import { Redovisningssatt } from "@/app/export/redovisningssatt";
createRoot(document.getElementById("rot")!).render(
  <div className="p-4"><Redovisningssatt blankett="K6" andel={33.33} preliminart={${preliminart}}
    ruta4={{ gemensamt: { belopp: 1000000000, avrundat: ${avrundat} }, minAndel: { belopp: 333300000, avrundat: ${avrundat} } }}
    ruta5={{ gemensamt: { belopp: 23300000, avrundat: false }, minAndel: { belopp: 7765900, avrundat: false } }} /></div>,
);
`;

// En såld bostadsrätt: meningen om föreningens tal och meningen om
// avrundningen står båda under kortet (Kristoffer 2026-12-11: luft mellan dem
// på mobil).
const bostadsrattIngang = `
import { createRoot } from "react-dom/client";
import { Redovisningssatt } from "@/app/export/redovisningssatt";
const t = (g) => ({ gemensamt: g, minAndel: g });
createRoot(document.getElementById("rot")!).render(
  <div className="p-4"><Redovisningssatt blankett="K6" andel={null} preliminart={false} bostadsratt={true}
    forsaljning={{ pris: t(150000000), utgifter: t(0), inkopspris: t(100000000) }}
    ruta4={{ gemensamt: { belopp: 1265938, avrundat: true }, minAndel: { belopp: 1265938, avrundat: true } }}
    ruta5={{ gemensamt: { belopp: 1260000, avrundat: false }, minAndel: { belopp: 1260000, avrundat: false } }} /></div>,
);
`;

let w: Webblasare;

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);
  const css = (
    await postcss([tailwindcss(tailwindKonfig)]).process(readFileSync(join(ROT, "src/app/globals.css"), "utf-8"), {
      from: join(ROT, "src/app/globals.css"),
    })
  ).css;
  const sidor: Record<string, string> = {};
  for (const [namn, preliminart, avrundat] of [["klart", false, true], ["preliminart", true, true], ["oavrundat", false, false]] as const) {
    const skript = await paketera(ingang(preliminart, avrundat));
    sidor[namn] = `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">${TYPSNITT_LANK}<style>${css}</style></head>
<body class="font-granssnitt"><div id="rot"></div><script>window.process = { env: {} };</script>
<script>${skript.replace(/<\/script/g, "<\\/script")}</script></body></html>`;
  }
  {
    const skript = await paketera(bostadsrattIngang);
    sidor.bostadsratt = `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">${TYPSNITT_LANK}<style>${css}</style></head>
<body class="font-granssnitt"><div id="rot"></div><script>window.process = { env: {} };</script>
<script>${skript.replace(/<\/script/g, "<\\/script")}</script></body></html>`;
  }
  w = await startaWebblasare(sidor, "kvittobo-redovisningssatt-");
}, 120_000);

afterAll(async () => {
  await w?.stang();
});

const vanta = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function oppna(sida: string, bredd: number) {
  await w.cdp("Emulation.setDeviceMetricsOverride", { width: bredd, height: 844, deviceScaleFactor: 1, mobile: false });
  await w.cdp("Page.navigate", { url: `${w.adress}${sida}` });
  for (let i = 0; i < 50; i++) {
    if (await w.utvardera<boolean>("document.querySelector('[data-redovisningssatt]') !== null")) return;
    await vanta(100);
  }
  throw new Error("kortet renderades inte");
}

async function tryck(text: string) {
  const punkt = await w.utvardera<{ x: number; y: number } | null>(`(() => {
    const k = [...document.querySelectorAll('button')].find((b) => b.textContent === ${JSON.stringify(text)});
    if (!k) return null;
    const r = k.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  })()`);
  if (!punkt) throw new Error(`ingen knapp "${text}"`);
  for (const type of ["mousePressed", "mouseReleased"]) {
    await w.cdp("Input.dispatchMouseEvent", { type, x: punkt.x, y: punkt.y, button: "left", clickCount: 1 });
  }
  await vanta(150);
}

/** Det som syns i kortet: knapparnas läge, raderna och tipset. */
const lage = () =>
  w.utvardera<{ knappar: string[]; rader: string[]; tips: string }>(`(() => {
    const kort = document.querySelector('[data-redovisningssatt]');
    const grupp = kort.querySelector('[role="group"]');
    const n = (t) => t.replace(/\\u00a0/g, ' ');
    return {
      knappar: [...grupp.querySelectorAll('button')].map((b) => b.textContent + ': ' + b.getAttribute('aria-pressed')),
      rader: [...grupp.nextElementSibling.children].map((r) => [...r.children].map((c) => n(c.textContent)).join(' | ')),
      tips: n(kort.lastElementChild.textContent),
    };
  })()`);

const GEMENSAMT = {
  knappar: ["Gemensamma belopp: true", "Bara min andel: false"],
  rader: ["Ruta 4 · grundförbättringar | 10 000 000 kr", "Ruta 5 · förbättrande reparationer | 233 000 kr", "Din andel att fylla i | 33,33 %"],
};
const MIN_ANDEL = {
  knappar: ["Gemensamma belopp: false", "Bara min andel: true"],
  rader: ["Ruta 4 · grundförbättringar | 3 333 000 kr", "Ruta 5 · förbättrande reparationer | 77 659 kr"],
};

/** Lydelsen ur design.md, läst inne i provet. */
function lydelse(var_: string): string {
  const design = readFileSync(join(ROT, "docs", "design.md"), "utf-8");
  const m = design.split("\n").find((r) => r.startsWith(`| ${var_} |`))?.match(/\| \*"([^"]+)"\* \|$/);
  if (!m) throw new Error(`design.md saknar lydelsen "${var_}"`);
  return m[1];
}

describe("växeln", () => {
  it("byter talen, andelsraden och tipset, och tillbaka igen", async () => {
    const forst = { ...GEMENSAMT, tips: lydelse("Tipset vid gemensamma belopp") };
    const andra = { ...MIN_ANDEL, tips: lydelse("Tipset vid bara min andel") };
    await oppna("klart", 390);
    expect(await lage()).toEqual(forst);
    await tryck("Bara min andel");
    expect(await lage()).toEqual(andra);
    await tryck("Gemensamma belopp");
    expect(await lage()).toEqual(forst);
  }, 30_000);

  it("valet sparas inte: sidan öppnas med gemensamma belopp igen", async () => {
    await oppna("klart", 390);
    await tryck("Bara min andel");
    expect((await lage()).knappar, "förutsättningen: växlat").toEqual(MIN_ANDEL.knappar);
    await oppna("klart", 390);
    expect((await lage()).knappar).toEqual(GEMENSAMT.knappar);
  }, 30_000);

  it("tangentbordet: fokus syns, och mellanslag väljer", async () => {
    await oppna("klart", 390);
    const skugga = () => w.utvardera<string[]>("[...document.querySelectorAll('button')].map((b) => getComputedStyle(b).boxShadow)");
    const fore = await skugga();
    for (let i = 0; i < 2; i++) {
      for (const type of ["keyDown", "keyUp"]) await w.cdp("Input.dispatchKeyEvent", { type, key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    }
    expect(await w.utvardera<string>("document.activeElement.textContent"), "förutsättningen").toBe("Bara min andel");
    const efter = await skugga();
    expect(efter[0], "knappen utan fokus").toBe(fore[0]);
    expect(efter[1], "ringen i --text-primar").toContain("rgb(12, 36, 48)");
    expect(fore[1]).not.toContain("rgb(12, 36, 48)");
    await w.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: " ", code: "Space", text: " ", windowsVirtualKeyCode: 32 });
    await w.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: " ", code: "Space", windowsVirtualKeyCode: 32 });
    await vanta(150);
    expect((await lage()).knappar).toEqual(MIN_ANDEL.knappar);
  }, 30_000);
});

// 600 px är med för knapparnas höjd: på telefon bryts etiketterna till två
// rader och når 44 px av sig själva, så där kan höjdkravet inte falla.
describe.each([1024, 640, 600, 390, 360, 320])("vid %i px", (bredd) => {
  it.each(["klart", "preliminart", "oavrundat"])("%s: knapparna är minst 44 px, lika höga, och allt ryms i kortet", async (sida) => {
    await oppna(sida, bredd);
    for (const knapp of ["Gemensamma belopp", "Bara min andel"]) {
      await tryck(knapp);
      const m = await w.utvardera<{ fonster: number; hojder: number[]; rullar: boolean; utanfor: string[]; antal: number; luft: number; avrundning: boolean; rader: { under: boolean; bredvid: boolean; vanster: number }[] }>(`(async () => {
        ${VANTA_PA_TYPSNITT}
        const kort = document.querySelector('[data-redovisningssatt]');
        const ram = kort.getBoundingClientRect();
        const alla = [...kort.querySelectorAll('*')];
        // Plats: talets topp mot etikettens botten, per rad.
        const rader = [...kort.querySelector('[role="group"]').nextElementSibling.children].map((rad) => {
          const [e, t] = [...rad.children].map((c) => c.getBoundingClientRect());
          return { under: t.top >= e.bottom - 0.5, bredvid: t.left >= e.right - 0.5, vanster: t.left - e.left };
        });
        // Luften ovanför tipsrutan: dess topp mot nederkanten på det som står
        // närmast ovanför, raderna eller meningen om avrundningen.
        const tips = kort.lastElementChild;
        const luft = tips.getBoundingClientRect().top - tips.previousElementSibling.getBoundingClientRect().bottom;
        const avrundning = [...kort.querySelectorAll('p')].some((p) => p.textContent.startsWith('Avrundat'));
        return {
          luft,
          avrundning,
          fonster: window.innerWidth,
          hojder: [...kort.querySelectorAll('button')].map((b) => b.getBoundingClientRect().height),
          rullar: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          antal: alla.length,
          rader,
          utanfor: alla.filter((e) => { const r = e.getBoundingClientRect(); return r.right > ram.right - 15.5 || r.left < ram.left + 15.5; }).map((e) => e.textContent),
        };
      })()`);
      console.log(`${sida} ${bredd} px, ${knapp}: knapparna ${m.hojder.join(" och ")} px`);
      expect(m.fonster, "förutsättningen: bredden").toBe(bredd);
      expect(m.antal, "förutsättningen: kortet har innehåll").toBeGreaterThan(10);
      expect(m.hojder).toHaveLength(2);
      expect(Math.min(...m.hojder)).toBeGreaterThanOrEqual(44);
      expect(m.hojder[0]).toBe(m.hojder[1]);
      expect(m.rullar).toBe(false);
      // Alla rader lika: under etiketten på telefon, bredvid från 640 px.
      expect(m.rader).toHaveLength(knapp === "Bara min andel" ? 2 : 3);
      for (const r of m.rader) {
        if (bredd < 640) expect(r).toEqual({ under: true, bredvid: false, vanster: 0 });
        else expect([r.under, r.bredvid]).toEqual([false, true]);
      }
      // Förutsättningen: sidan har meningen om avrundningen när den ska, och
      // luften ovanför tipset är densamma med och utan den – minst 12 px.
      expect(m.avrundning).toBe(sida !== "oavrundat");
      expect(m.luft, "luften ovanför tipset").toBeGreaterThanOrEqual(12);
      expect(m.utanfor, "når in i kortets utfyllnad").toEqual([]);
    }
  }, 30_000);
});

// Luften mellan de två meningarna under kortet: avrundningsmeningens topp mot
// föreningsmeningens nederkant, getBoundingClientRect i Chrome med appens CSS.
// 12 px är samma luft som ovanför tipset; före rättelsen 2026-12-11 var den 4
// px, och de två lästes som ett stycke.
describe.each([390, 375, 320])("bostadsrätt vid %i px", (bredd) => {
  it("meningen om föreningens tal och meningen om avrundningen har luft emellan", async () => {
    await oppna("bostadsratt", bredd);
    const m = await w.utvardera<{ forening: boolean; avrundning: boolean; luft: number }>(`(async () => {
      ${VANTA_PA_TYPSNITT}
      const f = document.querySelector('[data-foreningens-tal]');
      const a = [...document.querySelectorAll('[data-redovisningssatt] p')].find((p) => p.textContent.startsWith('Avrundat'));
      return { forening: !!f, avrundning: !!a, luft: f && a ? a.getBoundingClientRect().top - f.getBoundingClientRect().bottom : -1 };
    })()`);
    expect([m.forening, m.avrundning], "förutsättningen: båda meningarna står där").toEqual([true, true]);
    expect(m.luft).toBe(12);
  }, 30_000);
});
