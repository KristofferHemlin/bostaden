import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Landningssida } from "@/app/landningssida";
import tailwindKonfig from "../tailwind.config";
import {
  CHROME,
  kastaOmSidanKastade,
  startaWebblasare,
  TYPSNITT_LANK,
  VANTA_PA_TYPSNITT,
  type Webblasare,
} from "./_webblasare";

// docs/design.md, "Landningssidans luft", "Sidans sektioner ska synas som
// sektioner" och "Telefonen i hjälten". Hela primarknappen ska synas utan att
// rulla – inom 700 px vid 390 px bredd, och inom fonstret vid 1280 × 800.
//
// Det gar inte att prova i jsdom, som inte raknar ut layout. Testet bygger
// darfor appens riktiga CSS med Tailwind, renderar landningssidan med samma
// typsnitt som rotlayouten laddar, och mater i Chrome. Saknas Chrome, eller
// laddas inte typsnitten, FALLER testet: en matning med reservtypsnitt ger
// andra radbrytningar, och ett test som tyst hoppar over sig sjalvt kan inte
// falla.
//
// Sidan ar renderad pa servern och kor inget JavaScript har: raknaren star pa
// sitt forval och den klistrade knappen i sitt dolda lage, som innan React
// hunnit ta over. Att den klistrade knappen foljer hjaltens knapp provas i
// tester/landningssida-klister.test.ts.

const ROT = process.cwd();

let webblasare: Webblasare;
let adress: string;
const cdp: Webblasare["cdp"] = (method, params) => webblasare.cdp(method, params);

const vanta = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs för att mäta layouten – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);

  const css = (
    await postcss([tailwindcss(tailwindKonfig)]).process(readFileSync(join(ROT, "src/app/globals.css"), "utf-8"), {
      from: join(ROT, "src/app/globals.css"),
    })
  ).css;
  const html = `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${TYPSNITT_LANK}<style>${css}</style></head>
<body class="font-granssnitt">${renderToStaticMarkup(Landningssida())}</body></html>`;

  // Sidan och public/, sa att logotypen laddas som i appen.
  webblasare = await startaWebblasare({ "": html }, "kvittobo-layout-", { filkatalog: join(ROT, "public") });
  adress = webblasare.adress;
}, 60_000);

afterAll(async () => {
  await webblasare?.stang();
});

interface Ruta {
  vanster: number;
  hoger: number;
  bredd: number;
}

interface Matning {
  typsnittLaddade: boolean;
  fonsterBredd: number;
  fonsterHojd: number;
  /** Varje bands spalt, i sidans ordning. */
  spalter: Ruta[];
  /** Varje stycke med en lydelse i banden – deras bredd. */
  stycken: { text: string; bredd: number }[];
  meny: { text: string; syns: boolean }[];
  /** Varje band: dess bakgrund, om det har en linje overst, och korten i det. */
  band: { bakgrund: string; linje: boolean; kort: string[] }[];
  hjaltensBakgrund: string;
  knappOverkant: number;
  knappUnderkant: number;
  rubrikStorlek: string;
  /** Telefonens animationer som kor, och om den nya raden och avlasningen syns. */
  animationer: number;
  nyRadSyns: boolean;
  avlasningSyns: boolean;
  /** Den klistrade knappen: visas den, och ligger den inom fonstret. */
  klister: { visas: boolean; inomFonstret: boolean };
}

async function mat(bredd: number, hojd: number, { reduceradRorelse = false } = {}): Promise<Matning> {
  const telefon = bredd < 500;
  await cdp("Emulation.setDeviceMetricsOverride", {
    width: bredd,
    height: hojd,
    deviceScaleFactor: telefon ? 3 : 1,
    mobile: telefon,
  });
  await cdp("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-motion", value: reduceradRorelse ? "reduce" : "no-preference" }],
  });
  await cdp("Page.navigate", { url: `${adress}?${bredd}x${hojd}${reduceradRorelse ? "r" : ""}` });
  await vanta(500);
  const svar = await cdp<{ result: { value: Matning }; exceptionDetails?: { exception?: { description?: string } } }>("Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      ${VANTA_PA_TYPSNITT}
      const knapp = document.querySelector('[data-hjaltens-knapp]');
      if (!knapp) throw new Error('hittar inte hjältens knapp ([data-hjaltens-knapp])');
      const k = knapp.getBoundingClientRect();
      const telefonen = document.querySelector('[data-telefon]');
      if (!telefonen) throw new Error('hittar inte telefonen ([data-telefon])');
      const ny = telefonen.querySelector('[data-ny-rad]');
      const avlast = [...telefonen.querySelectorAll('div')].find(d => d.textContent.trim().startsWith('✓Avläst'));
      if (!ny || !avlast) throw new Error('hittar inte den nya raden eller avläsningen i telefonen');
      const synlig = (el) => { const r = el.getBoundingClientRect(); return r.height > 0 && parseFloat(getComputedStyle(el).opacity) > 0.99; };
      const klister = document.querySelector('[data-klister]');
      const kr = klister.getBoundingClientRect();
      return {
        // Inte document.fonts.check(): den svarar sant aven nar typsnittet
        // inte finns deklarerat alls, till exempel utan natverk.
        typsnittLaddade: ['Fraunces', 'Instrument Sans'].every(namn =>
          [...document.fonts].some(f => f.family.replace(/["']/g, '') === namn && f.status === 'loaded')),
        fonsterHojd: window.innerHeight,
        fonsterBredd: document.documentElement.clientWidth,
        spalter: [...document.querySelectorAll('section > [data-spalt]')].map(e => {
          const r = e.getBoundingClientRect();
          return { vanster: r.left, hoger: r.right, bredd: r.width };
        }),
        // Brodtexten: stycken i Instrument Sans. De stora raderna i Fraunces
        // ar rubriker och far ta sidans bredd (docs/design.md).
        stycken: [...document.querySelectorAll('section p[data-lydelse]')]
          .filter(p => getComputedStyle(p).fontFamily.includes('Instrument Sans')).map(p => ({
          text: p.textContent.trim().slice(0, 40), bredd: p.getBoundingClientRect().width })),
        meny: [...document.querySelectorAll('[data-meny] a')].map(a => {
          const r = a.getBoundingClientRect();
          return { text: a.textContent.trim(), syns: r.width > 0 && r.height > 0 && getComputedStyle(a).visibility !== 'hidden' };
        }),
        band: [...document.querySelectorAll('section')].map(s => ({
          bakgrund: getComputedStyle(s).backgroundColor,
          linje: parseFloat(getComputedStyle(s).borderTopWidth) > 0,
          kort: [...s.querySelectorAll('[data-kort]')].map(e => getComputedStyle(e).backgroundColor),
        })),
        hjaltensBakgrund: getComputedStyle(document.querySelector('main').parentElement).backgroundColor,
        knappOverkant: k.top + window.scrollY,
        knappUnderkant: k.bottom + window.scrollY,
        rubrikStorlek: getComputedStyle(document.querySelector('h1')).fontSize,
        animationer: telefonen.getAnimations({ subtree: true }).filter(a => a.playState === 'running').length,
        nyRadSyns: synlig(ny),
        avlasningSyns: synlig(avlast),
        klister: {
          visas: getComputedStyle(klister).display !== 'none',
          inomFonstret: kr.top < window.innerHeight && kr.bottom > 0,
        },
      };
    })()`,
  });
  // Kastar uttrycket i webblasaren ar vardet tomt, och da skulle forsta
  // kontrollen nedan – typsnitten – fa skulden for nagot helt annat.
  kastaOmSidanKastade(svar);
  const m = svar.result.value;
  expect(m.typsnittLaddade, "Fraunces och Instrument Sans måste laddas – med reservtypsnitt mäts fel radbrytningar").toBe(true);
  return m;
}

// Talen lases ur docs/design.md, inte ur koden, och inne i testet: ett uppslag
// som kastar nar filen laddas tar hela filen med sig (CLAUDE.md, Tester).
function design(): string {
  return readFileSync(join(ROT, "docs/design.md"), "utf-8");
}
function tal(monster: RegExp, vad: string): number[] {
  const m = design().match(monster);
  if (!m) throw new Error(`design.md saknar ${vad}`);
  return m.slice(1).map(Number);
}

describe("Spara ditt första kvitto syns utan att rulla", () => {
  it("vid 390 × 844: hela knappen ligger inom 700 px", async () => {
    const m = await mat(390, 844);
    // Forutsattningen: hjalten ar inte sa kort att gransen inte provar nagot.
    expect(m.knappOverkant).toBeGreaterThan(300);
    expect(m.knappUnderkant).toBeLessThanOrEqual(700);
  }, 60_000);

  it("vid 1280 × 800: hela knappen ligger inom fönstret", async () => {
    const m = await mat(1280, 800);
    expect(m.fonsterHojd).toBe(800);
    expect(m.knappUnderkant).toBeLessThanOrEqual(m.fonsterHojd);
  }, 60_000);
});

describe("rubriken växer med bredden, som design.md säger", () => {
  it.each([
    [390, 844, 0],
    [700, 900, 1],
    [1024, 800, 1],
    [1280, 800, 2],
  ])("vid %i × %i", async (bredd, hojd, steg) => {
    const storlekar = tal(/(\d+) px på telefon, (\d+) px från `sm:` och (\d+) px från `xl:`/, "rubrikens tre storlekar");
    const m = await mat(bredd, hojd);
    expect(m.rubrikStorlek).toBe(`${storlekar[steg]}px`);
  }, 60_000);
});

describe("banden: centrerade, i sidans bredd, med brödtexten i sitt mått", () => {
  it.each([
    [1440, 900],
    [1280, 800],
  ])("vid %i × %i", async (bredd, hojd) => {
    const [TEXTENS_MATT] = tal(/(\d+) px är textens mått/, '"… px är textens mått"');
    const [SIDANS_BREDD] = tal(/Banden har sidans bredd, (\d+) px/, '"Banden har sidans bredd, … px"');
    expect([TEXTENS_MATT, SIDANS_BREDD]).toEqual([680, 1152]);
    const { spalter, stycken, fonsterBredd } = await mat(bredd, hojd);
    expect(spalter, "åtta band, vart och ett med sin spalt").toHaveLength(8);
    for (const s of spalter) {
      expect(s.bredd).toBeLessThanOrEqual(SIDANS_BREDD);
      // Lika mycket luft pa bada sidor, inom en pixels avrundning.
      expect(Math.abs(s.vanster - (fonsterBredd - s.hoger))).toBeLessThanOrEqual(1);
    }
    // Forutsattningen: minst ett band tar sidans bredd, annars provar
    // gransen for brodtexten ingenting.
    expect(Math.max(...spalter.map((s) => s.bredd))).toBeGreaterThan(TEXTENS_MATT + 100);
    expect(stycken.length).toBeGreaterThan(10);
    expect(stycken.filter((s) => s.bredd > TEXTENS_MATT)).toEqual([]);
  }, 60_000);
});

// Menyn i toppraden: tre ankarlankar och Guider fran surfplattans brytpunkt,
// och inga pa telefon – dar rymmer raden tva saker.
describe("menyn i toppraden", () => {
  it("syns inte vid 375 × 812", async () => {
    const { meny } = await mat(375, 812);
    expect(meny).toHaveLength(4);
    expect(meny.filter((l) => l.syns)).toEqual([]);
  }, 60_000);

  it.each([
    [768, 1024],
    [1440, 900],
  ])("syns vid %i × %i, alla fyra", async (bredd, hojd) => {
    const { meny } = await mat(bredd, hojd);
    expect(meny.map((l) => l.syns)).toEqual([true, true, true, true]);
  }, 60_000);
});

// Tva ytor som moter varandra ar aldrig samma, och da behovs ingen linje. Ett
// kort tar alltid motsatt yta mot sitt band. Hjaltedelen raknas som det forsta
// bandets granne.
describe("avsnitten är band", () => {
  it.each([
    [375, 812],
    [1440, 900],
  ])("vid %i × %i: varje gräns är ett ytbyte, ingen linje, och tre ytor", async (bredd, hojd) => {
    const { band, hjaltensBakgrund } = await mat(bredd, hojd);
    expect(band).toHaveLength(8);
    band.forEach((b, i) => {
      const fore = i === 0 ? hjaltensBakgrund : band[i - 1].bakgrund;
      expect({ band: i + 1, sammaYta: b.bakgrund === fore, linje: b.linje }).toEqual({ band: i + 1, sammaYta: false, linje: false });
    });
    expect(new Set(band.map((b) => b.bakgrund)).size).toBe(3);
  }, 60_000);

  it("vid 1440 × 900: varje kort har en annan yta än sitt band", async () => {
    const { band } = await mat(1440, 900);
    const kort = band.flatMap((b) => b.kort.map((k) => ({ kort: k, band: b.bakgrund })));
    expect(kort.length, "räknaren, stegen, reglerna och trygghetsrutorna har kort").toBeGreaterThanOrEqual(12);
    expect(kort.filter((k) => k.kort === k.band)).toEqual([]);
  }, 60_000);
});

// docs/design.md, "Telefonen i hjälten": rorelse bara for den som inte valt
// reducerad rorelse, och da samma bild frusen i sitt slutlage.
describe("telefonen rör sig bara för den som inte valt reducerad rörelse", () => {
  it("utan önskemål: fyra animationer kör", async () => {
    const m = await mat(1440, 900);
    expect(m.animationer).toBeGreaterThanOrEqual(4);
  }, 60_000);

  it("med reducerad rörelse: ingen animation, och raden och avläsningen syns", async () => {
    const m = await mat(1440, 900, { reduceradRorelse: true });
    expect(m.animationer).toBe(0);
    expect({ nyRad: m.nyRadSyns, avlasning: m.avlasningSyns }).toEqual({ nyRad: true, avlasning: true });
  }, 60_000);
});

// Den klistrade knappen finns bara under surfplattans bredd, och nar sidan
// laddas ligger den utanfor fonstret (hjaltens knapp syns).
describe("den klistrade knappen", () => {
  it("vid 390 × 844: finns, men ligger utanför fönstret när sidan laddas", async () => {
    const { klister } = await mat(390, 844);
    expect(klister).toEqual({ visas: true, inomFonstret: false });
  }, 60_000);

  it("vid 1280 × 800: visas inte alls", async () => {
    const { klister } = await mat(1280, 800);
    expect(klister.visas).toBe(false);
  }, 60_000);
});

// docs/design.md, "Telefonen i hjälten" och avsnitten under vikningen:
// kvittot och avlasningen sitter fast i telefonen och tacker aldrig dess
// innehall, ingenting gar utanfor fonstret, inget belopp bryts, och stegkorten
// och raknarens tva kort star bredvid varandra forst fran 1024 px. Beslutat av
// Kristoffer 2026-12-13, efter en genomgang av produktionen i tolv bredder.
//
// Matt med reducerad rorelse: da star kvittot och avlasningen stilla i sitt
// vilolage, samma lage som de har mellan animationens in- och utfart. Under
// utfarten krymper kvittot ned i listan och tonar bort – den passerar over
// innehallet med avsikt, och ar dar inte ett tacke.
//
// En ruta ar getBoundingClientRect(), alltsa den axelparallella lada som
// rymmer kvittot aven nar det ar snett. Det ar en overskattning av vad som
// tacks, aldrig en underskattning.

interface Bredder {
  fonsterBredd: number;
  sidled: number;
  papperVisas: boolean;
  /** Var kvittot eller avlasningen tacker innehall, och vad som gar utanfor fonstret. */
  krockar: string[];
  utanfor: string[];
  /** Belopp som bryts over mer an en rad. */
  brutnaBelopp: string[];
  rubrikRader: number;
  stegPerRad: number;
  raknarenPerRad: number;
  /** Forutsattningar: att det som ska matas finns – telefonens innehall och hjaltens text. */
  innehall: number;
  belopp: number;
}

async function matBredd(bredd: number): Promise<Bredder> {
  const telefon = bredd < 768;
  await cdp("Emulation.setDeviceMetricsOverride", { width: bredd, height: 900, deviceScaleFactor: 1, mobile: telefon });
  await cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await cdp("Page.navigate", { url: `${adress}?bredd-${bredd}` });
  await vanta(500);
  const svar = await cdp<{ result: { value: Bredder }; exceptionDetails?: { exception?: { description?: string } } }>("Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      ${VANTA_PA_TYPSNITT}
      const hitta = (s) => { const e = document.querySelector(s); if (!e) throw new Error('hittar inte ' + s); return e; };
      const papper = hitta('[data-telefon-papper]');
      const avlasning = hitta('[data-telefon-avlasning]');
      // Det som inte far tackas: telefonens innehall, och hjaltens text bredvid den.
      const hjaltetext = [...document.querySelectorAll('main > div:first-child > div:first-child [data-lydelse]')];
      if (hjaltetext.length < 5) throw new Error('hittar inte hjältens text (main > div > div [data-lydelse])');
      const innehall = [...document.querySelectorAll('[data-telefon-innehall]'), ...hjaltetext];
      const W = document.documentElement.clientWidth;
      const visas = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; };
      const namn = (e) => e.textContent.trim().replace(/\\s+/g, ' ').slice(0, 30);
      const krockar = [];
      const utanfor = [];
      for (const [vad, ruta] of [['kvittot', papper], ['avläsningen', avlasning]]) {
        if (!visas(ruta)) continue;
        const a = ruta.getBoundingClientRect();
        if (a.left < 0 || a.right > W) utanfor.push(vad + ' ' + Math.round(a.left) + '..' + Math.round(a.right));
        for (const e of innehall) {
          const b = e.getBoundingClientRect();
          const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (x > 0.5 && y > 0.5) krockar.push(vad + ' täcker "' + namn(e) + '" (' + Math.round(x) + ' × ' + Math.round(y) + ' px)');
        }
      }
      // Ett belopp: ett element vars hela text ar ett tal i kronor.
      const belopp = [...document.querySelectorAll('main *, section *')].filter(e =>
        e.children.length === 0 && /^\\d[\\d\\u00a0\\u202f ]*(,\\d+)? kr$/.test(e.textContent.trim()) && visas(e));
      const brutnaBelopp = belopp.filter(e => {
        const r = document.createRange(); r.selectNodeContents(e);
        return new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size > 1;
      }).map(namn);
      const h1 = hitta('h1');
      const radhojd = parseFloat(getComputedStyle(h1).lineHeight);
      const perRad = (element) => { const t = element.map(e => Math.round(e.getBoundingClientRect().top)); return t.filter(x => x === t[0]).length; };
      const steg = [...hitta('#sa-fungerar').closest('section').querySelectorAll('li[data-kort]')];
      const raknaren = [...hitta('#vad-ar-det-vart').closest('section').querySelector('[data-raknarens-utfall]').closest('.grid').children];
      return {
        fonsterBredd: W,
        sidled: document.documentElement.scrollWidth - W,
        papperVisas: visas(papper),
        krockar, utanfor, brutnaBelopp,
        rubrikRader: Math.round(h1.getBoundingClientRect().height / radhojd),
        stegPerRad: perRad(steg),
        raknarenPerRad: perRad(raknaren),
        innehall: innehall.length,
        belopp: belopp.length,
      };
    })()`,
  });
  kastaOmSidanKastade(svar);
  return svar.result.value;
}

describe("landningssidan i alla bredder", () => {
  it.each([320, 375, 640, 768, 900, 1024, 1180])("vid %i px", async (bredd) => {
    const m = await matBredd(bredd);
    expect(m.fonsterBredd).toBe(bredd);
    // Forutsattningarna: det finns innehall att tacka och belopp att bryta.
    expect(m.innehall).toBeGreaterThanOrEqual(13);
    expect(m.belopp).toBeGreaterThanOrEqual(8);
    expect({ sidled: m.sidled, utanfor: m.utanfor, krockar: m.krockar, brutnaBelopp: m.brutnaBelopp }).toEqual({
      sidled: 0,
      utanfor: [],
      krockar: [],
      brutnaBelopp: [],
    });
    expect(m.papperVisas, "kvittot visas från 640 px, inte under").toBe(bredd >= 640);
    expect(m.rubrikRader).toBeLessThanOrEqual(bredd < 360 ? 5 : 4);
    const flerISpalt = bredd >= 1024;
    expect([m.stegPerRad, m.raknarenPerRad]).toEqual(flerISpalt ? [3, 2] : [1, 1]);
  }, 60_000);
});
