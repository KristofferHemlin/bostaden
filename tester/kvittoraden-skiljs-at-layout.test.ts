import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import tailwindKonfig from "../tailwind.config";
import { CHROME, startaWebblasare, type Webblasare } from "./_webblasare";

// Kvittoraden ar samma rad pa tre skarmar sedan 2026-12-13 (docs/design.md,
// "Kvittosidorna, ny form" och "Översikten, ny form"): kvittolistan,
// startskarmens sex senaste och projektets egen kvittolista. Bilagan visas i
// en rundad ikonruta till vanster – ett dokument i gron kontur pa
// --yta-nedsankt nar kvittot ar bifogat, ett dokument med snedstreck pa ljust
// tegel (--fel-yta) nar det saknas – och raden under anteckningen ar
// "{leverantör} · {datum}" i rak stil. Till 2026-12-13 bar kvittolistan och
// projektet en kursiv forsta rad med ett marke sist pa den, och provet
// kravde det.
//
// Pa en riktig lista, inte pa en rad: tretton kvitton i ett ar, nagra med ROT,
// nagra med privat del, nagra med bilaga och nagra utan, ett utkast och ett
// kvitto som inte hor till bostaden. Sidan renderas mot en falsk databas,
// appens CSS byggs med Tailwind, och allt mats i Chrome. Saknas Chrome
// FALLER testet.
//
// Rutan mats som synlighet, inte som hojd (CLAUDE.md, "Mät rätt egenskap"):
// den syns nar checkVisibility() OCH en ruta storre an noll pa skarmen sager
// samma sak, och testet faller om de ar oense. Lage, yta, ton och
// snedstreck provas mot kvittots bilaga, sa att en ruta i fel lage faller.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return {
    db: skapaFalskDatabas(),
    inloggad: null as { id: string; email: string } | null,
  };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/kostnad",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test" }),
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => {} }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }) },
  }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({
    createSignedUrl: vi.fn(),
    createSignedUrls: vi.fn(async () => ({ data: [], error: null })),
    remove: vi.fn(),
    list: vi.fn(),
  }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));
vi.mock("@/lib/dokumentavlasning/analysera", () => ({ analyseraDokumentbuffert: vi.fn() }));

const { renderToStaticMarkup } = await import("react-dom/server");
const { default: KvittolistaSida } = await import("@/app/kostnad/page");
const { default: Oversikt } = await import("@/app/page");
const { default: ProjektSida } = await import("@/app/projekt/[id]/page");

const ROT = process.cwd();

const ANNA = "a0000000-0000-4000-8000-000000000001";
const X = "b0000000-0000-4000-8000-00000000000a";
const P = "c0000000-0000-4000-8000-00000000000a";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** Markets tva etiketter, ordagrant ur docs/design.md – lases inne i testet. */
function etiketterna(): { finns: string; saknas: string } {
  const design = readFileSync(join(ROT, "docs", "design.md"), "utf-8");
  const m = design.match(/\*\*Etiketterna är \*"([^"]+)"\* och \*"([^"]+)"\*\.\*\*/);
  if (!m) throw new Error('hittade inte meningen "Etiketterna är …" i docs/design.md');
  return { finns: m[1], saknas: m[2] };
}

interface Kvitto {
  anteckning: string;
  leverantor: string;
  dag: string;
  /** Totalbelopp i oren. */
  belopp: number;
  rot?: number;
  privat?: number;
  bilaga: boolean;
}

// Tretton kvitton i 2025, med anteckningar och belopp av det slag som ligger i
// testkontot. Blandningen ar det som gor att en rad blir tre till fem
// textrader.
const KVITTON: Kvitto[] = [
  { anteckning: "Målade om sovrummet, väggarna var slitna", leverantor: "Bauhaus Bromma", dag: "2025-03-14", belopp: 102_095, bilaga: true },
  { anteckning: "Nytt ekgolv i hallen", leverantor: "Byggmax", dag: "2025-04-02", belopp: 1_850_000, bilaga: false },
  { anteckning: "Badrumsrenovering, arbete", leverantor: "Rörmokarn i Väst AB", dag: "2025-04-20", belopp: 6_181_250, rot: 1_158_750, bilaga: true },
  { anteckning: "Färg till fasaden och en trädgårdsslang", leverantor: "Bauhaus Bromma", dag: "2025-05-02", belopp: 465_800, privat: 39_900, bilaga: true },
  { anteckning: "Fönsterbyte mot gatan", leverantor: "Fönsterfabriken", dag: "2025-05-18", belopp: 4_200_000, rot: 900_000, bilaga: false },
  { anteckning: "Kakel och fog till duschen", leverantor: "Beijer Bygg", dag: "2025-06-03", belopp: 742_500, bilaga: false },
  { anteckning: "Elarbete i köket", leverantor: "Elfirman Sverige", dag: "2025-06-21", belopp: 1_800_000, rot: 360_000, privat: 120_000, bilaga: true },
  { anteckning: "Lister och spik till vardagsrummet", leverantor: "Byggmax", dag: "2025-07-07", belopp: 98_900, bilaga: true },
  { anteckning: "Ny diskbänk och blandare, plus kökshanddukar", leverantor: "IKEA Barkarby", dag: "2025-08-15", belopp: 1_249_000, privat: 19_900, bilaga: false },
  { anteckning: "Tak över altanen", leverantor: "Snickeri Nord", dag: "2025-09-01", belopp: 3_400_000, rot: 600_000, bilaga: true },
  { anteckning: "Isolering till vinden", leverantor: "Beijer Bygg", dag: "2025-09-30", belopp: 512_000, bilaga: true },
  { anteckning: "Avfuktare till källaren", leverantor: "Clas Ohlson", dag: "2025-10-12", belopp: 299_000, bilaga: false },
  { anteckning: "Spackel och slippapper", leverantor: "Bauhaus Bromma", dag: "2025-11-05", belopp: 34_900, bilaga: true },
];
const UTKAST = "Kvitto från järnhandeln, fyller i senare";
// Ett kvitto som inte hor till bostaden, med bilaga – raden visar sitt
// tillstand i stallet for leverantor och datum, och bar inget marke.
const ARKIVERAT = "Ny kaffebryggare, den gamla läckte";

function seeda() {
  const { db } = h;
  db.nollstall();
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X,
    adress: "Storgatan 1",
    upplatelseform: "fastighet",
    tilltradesdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  // Ett projekt som bostadens del av varje kvitto hör till – projektsidans
  // egen kvittolista mäts med samma kvitton som de andra två skärmarna.
  db.lagg("projekt", { id: P, bostad_id: X, namn: "Huset 2025", ar: 2025, atgardstyp: "nybyggnad" });
  for (const k of KVITTON) {
    const kostnad = db.lagg("kostnad", {
      bostad_id: X,
      leverantor: k.leverantor,
      anteckning: k.anteckning,
      totalbelopp: k.belopp,
      rot_utnyttjat: k.rot ?? null,
      dokumentdatum: datum(k.dag),
      betaldatum: datum(k.dag),
      skapad_av: ANNA,
    });
    if (k.bilaga) db.lagg("bilaga", { kostnad_id: kostnad.id, sokvag: `x/${kostnad.id}.jpg`, filtyp: "image/jpeg" });
    const bostadens = db.lagg("kostnadsrad", { kostnad_id: kostnad.id, artikel: k.leverantor, belopp: k.belopp - (k.privat ?? 0) });
    db.lagg("radfordelning", { kostnadsrad_id: bostadens.id, projekt_id: P, andel: 1 });
    if (k.privat) {
      const rad = db.lagg("kostnadsrad", { kostnad_id: kostnad.id, artikel: "Privat", belopp: k.privat });
      db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: null, privat: true, andel: 1 });
    }
  }
  const arkiverat = db.lagg("kostnad", {
    bostad_id: X,
    leverantor: "Elgiganten",
    anteckning: ARKIVERAT,
    totalbelopp: 149_000,
    dokumentdatum: datum("2025-06-10"),
    betaldatum: datum("2025-06-10"),
    arkiverad: true,
    skapad_av: ANNA,
  });
  db.lagg("bilaga", { kostnad_id: arkiverat.id, sokvag: `x/${arkiverat.id}.jpg`, filtyp: "image/jpeg" });
  db.lagg("kostnadsrad", { kostnad_id: arkiverat.id, artikel: "Elgiganten", belopp: 149_000 });
  // Ett utkast med en anteckning: det bar atgardspricken.
  db.lagg("kostnad", { bostad_id: X, anteckning: UTKAST, totalbelopp: null, skapad_av: ANNA });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

const SIDOR: Record<string, string> = {};

let webblasare: Webblasare;
let adress: string;
const cdp: Webblasare["cdp"] = (method, params) => webblasare.cdp(method, params);
const utvardera = <T,>(uttryck: string) => webblasare.utvardera<T>(uttryck);

const sida = (css: string, kropp: string) => `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>${css}</style></head><body class="font-granssnitt">${kropp}</body></html>`;

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs för att mäta vad som syns – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);
  const css = (
    await postcss([tailwindcss(tailwindKonfig)]).process(readFileSync(join(ROT, "src/app/globals.css"), "utf-8"), {
      from: join(ROT, "src/app/globals.css"),
    })
  ).css;
  seeda();
  SIDOR.kostnad = sida(css, renderToStaticMarkup(await KvittolistaSida({ searchParams: Promise.resolve({}) })));
  SIDOR.oversikt = sida(
    css,
    renderToStaticMarkup(await Oversikt({ searchParams: Promise.resolve({}) } as Parameters<typeof Oversikt>[0])),
  );

  SIDOR.projekt = sida(css, renderToStaticMarkup(await ProjektSida({ params: Promise.resolve({ id: P }), searchParams: Promise.resolve({}) })));

  webblasare = await startaWebblasare(SIDOR, "kvittobo-kvittoraden-");
  adress = webblasare.adress;
}, 60_000);

afterAll(async () => {
  await webblasare?.stang();
});


async function oppna(namn: string) {
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await cdp("Page.navigate", { url: `${adress}${namn}` });
  await utvardera(`(async () => {
    for (let i = 0; i < 100 && document.readyState !== 'complete'; i++) await new Promise(r => setTimeout(r, 50));
  })()`);
  if (namn === "kostnad") await fallUt();
}

/**
 * Fäller ut årssektionerna. Testet gäller raderna, inte fällningen – och
 * sedan Utan betaldatum räknas som en avdelare (2026-11-16) är den här listan
 * hopfälld från början, eftersom utkastet ger den en andra avdelare.
 */
async function fallUt() {
  const antal = await utvardera<number>(`(() => {
    const d = [...document.querySelectorAll('details')];
    d.forEach((e) => { e.open = true; });
    return d.length;
  })()`);
  expect(antal, "listan ska ha avdelare att fälla ut").toBeGreaterThan(1);
}

interface Marke {
  etikett: string;
  title: string;
  synligt: boolean;
  /** checkVisibility() och rutan pa skarmen var oense. */
  oense: boolean;
  sistPaForstaRaden: boolean;
  /** Konturens farg som Chrome raknat ut den. */
  farg: string;
  /** Synliga snedstreck: diagonala streck i markets egen farg. */
  snedstreck: { tjocklek: number; underTjocklek: number | null; underFarg: string | null }[];
}

interface Kvittorad {
  anteckning: string;
  /** Kvittoradens textrader under rubriken, uppifran. */
  rader: { text: string; stil: string }[];
  rubrikStil: string;
  marken: Marke[];
  /** Den yta raden ligger pa: narmaste forfaders bakgrund som inte ar genomskinlig. */
  yta: string;
  /** Atgardsprickens placering och farg, om raden har en. */
  prick: { forstPaForstaRaden: boolean; farg: string } | null;
}

/** Mater varje kvittorad, hittad pa sin anteckning – raden vars text ar
 *  exakt anteckningen. Saknas en rad fäller testet. Market hittas som det
 *  en skarmlasare moter: en bild med en etikett, i radens textkolumn. */
async function matRader(anteckningar: string[]): Promise<Kvittorad[]> {
  const svar = await utvardera<{ saknas: string[]; rader: Kvittorad[] }>(`(() => {
    const saknas = [], rader = [];
    const synlig = e => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true, opacityProperty: true });
    const ytaFor = e => {
      for (let x = e; x; x = x.parentElement) {
        const bg = getComputedStyle(x).backgroundColor;
        if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
      }
      return 'ingen';
    };
    for (const anteckning of ${JSON.stringify(anteckningar)}) {
      const namn = [...document.body.querySelectorAll('p')].find(p => p.textContent === anteckning);
      if (!namn) { saknas.push(anteckning); continue; }
      const kolumn = namn.parentElement;
      const under = [...kolumn.children].filter(e => e !== namn);
      const forsta = under[0];
      const marken = [...kolumn.querySelectorAll('[role="img"]')].filter(e => e.getAttribute('aria-label')).map(m => {
        const r = m.getBoundingClientRect();
        const enligtWebblasaren = synlig(m);
        const harRuta = r.width > 0 && r.height > 0;
        // Sist pa raden, matt pa tva satt som ska vara overens: market ar
        // radens sista nod (textnoder raknas, inte bara element), och det
        // ligger till hoger om radens text pa skarmen.
        const noder = [...forsta.childNodes].filter(n => !(n.nodeType === 3 && n.textContent.trim() === ''));
        const sistNod = noder[noder.length - 1] === m;
        const text = [...forsta.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim() !== '');
        const textHoger = Math.max(...text.map(n => { const rr = document.createRange(); rr.selectNodeContents(n); return rr.getBoundingClientRect().right; }));
        const tillHoger = text.length > 0 && r.left >= textHoger - 0.5;
        const farg = getComputedStyle(m).color;
        // Snedstreck: ett streck vars ruta i bildens koordinater ar lika bred
        // som hog och diagonal (getBBox), synligt, i markets egen farg.
        // Konturen och hornvikningen ar inte kvadratiska och raknas inte.
        const streck = [...m.querySelectorAll('path')].map(p => ({
          p, box: p.getBBox(), cs: getComputedStyle(p),
        })).filter(x => x.box.width > 10 && Math.abs(x.box.width - x.box.height) < 0.5 && synlig(x.p));
        const snedstreck = streck.filter(x => x.cs.stroke === farg).map(x => {
          const under = streck.find(y => y !== x && y.cs.stroke !== farg
            && Math.abs(y.box.x - x.box.x) < 0.5 && Math.abs(y.box.y - x.box.y) < 0.5
            && (x.p.compareDocumentPosition(y.p) & Node.DOCUMENT_POSITION_PRECEDING));
          return {
            tjocklek: parseFloat(x.cs.strokeWidth),
            underTjocklek: under ? parseFloat(under.cs.strokeWidth) : null,
            underFarg: under ? under.cs.stroke : null,
          };
        });
        return {
          etikett: m.getAttribute('aria-label'),
          title: m.getAttribute('title'),
          synligt: enligtWebblasaren && harRuta,
          oense: enligtWebblasaren !== harRuta || sistNod !== tillHoger,
          sistPaForstaRaden: m.parentElement === forsta && sistNod && tillHoger,
          farg,
          snedstreck,
        };
      });
      const prickEl = forsta && [...forsta.children].find(e => e.getAttribute('role') !== 'img' && e.getAttribute('aria-hidden') !== null && e.getBoundingClientRect().width > 0);
      rader.push({
        anteckning,
        rubrikStil: getComputedStyle(namn).fontStyle,
        rader: under.map(e => ({ text: e.textContent, stil: getComputedStyle(e).fontStyle })),
        marken,
        yta: ytaFor(kolumn),
        prick: prickEl ? { forstPaForstaRaden: forsta.firstElementChild === prickEl, farg: getComputedStyle(prickEl).backgroundColor } : null,
      });
    }
    return { saknas, rader };
  })()`);
  expect(svar.saknas, "kvittoraderna ska finnas i sidan").toEqual([]);
  return svar.rader;
}

/** En palettvariabel som Chrome raknar ut den, i samma form som en beraknad farg. */
async function palett(variabel: string): Promise<string> {
  return utvardera<string>(`(() => {
    const e = document.createElement('span');
    e.style.color = 'var(${variabel})';
    document.body.appendChild(e);
    const c = getComputedStyle(e).color;
    e.remove();
    return c;
  })()`);
}

describe("kvittoraden på /kostnad, mätt i Chrome vid 390 px", () => {
  it("utkastet har pricken i rutan och ingen bilaga; kvittot som inte hör till bostaden visar sin bilaga", async () => {
    await oppna("kostnad");
    const svar = await utvardera<{ namn: string; prick: string | null; bilaga: string | null; underText: string }[]>(`(() =>
      ${JSON.stringify([UTKAST, ARKIVERAT])}.map((namn) => {
        const p = [...document.body.querySelectorAll('p')].find((e) => e.textContent === namn);
        const rad = p && p.closest('a');
        if (!rad) return { namn, prick: 'saknas', bilaga: 'saknas', underText: '' };
        const prick = rad.querySelector('[data-utkastprick] > span');
        const bild = rad.querySelector('[role="img"]');
        return {
          namn,
          prick: prick ? getComputedStyle(prick).backgroundColor : null,
          bilaga: bild ? bild.getAttribute('data-bilaga') : null,
          underText: p.nextElementSibling ? p.nextElementSibling.textContent : '',
        };
      }))()`);
    const [utkast, arkiverat] = svar;
    const accent = await bakgrund("--accent");
    expect(utkast).toEqual({ namn: UTKAST, prick: accent, bilaga: null, underText: "Utkast · komplettera uppgifterna" });
    // Arkiverade rader visar bilagan som varje annan rad: att kvittot inte
    // hor till bostaden andrar inte om det ar bifogat.
    expect(arkiverat).toMatchObject({ namn: ARKIVERAT, prick: null, bilaga: "finns" });
  }, 60_000);

  // docs/design.md, "Raden visar tillståndet i stället för talet, inte utöver
  // det": leverantör och datum som varje annan rad, tillståndstexten, och
  // beloppet dämpat – ingen ROT-rad och ingen privatrad.
  it("kvittot som inte hör till bostaden: leverantör och datum, tillståndet, och beloppet dämpat", async () => {
    await oppna("kostnad");
    const [arkiverat] = await matRader([ARKIVERAT]);
    expect(arkiverat.rader.map((r) => r.text)).toEqual(["Elgiganten · 2025-06-10", "Hör inte till bostaden"]);
    const farger = await utvardera<{ arkiverat: string; annat: string; sekundar: string; primar: string }>(`(() => {
      const prov = document.createElement('span');
      document.body.appendChild(prov);
      const ton = (t) => { prov.style.color = 'var(' + t + ')'; return getComputedStyle(prov).color; };
      const sekundar = ton('--text-sekundar'), primar = ton('--text-primar');
      prov.remove();
      const belopp = (text) => {
        const p = [...document.body.querySelectorAll('p')].find((e) => e.textContent === text);
        // Beloppet står inne i radens länk – inte i föräldern, som är hela listan.
        const rad = p.closest('a');
        const tal = [...rad.querySelectorAll('p, span')].find((e) => /kr$/.test(e.textContent.trim()) && e.className.includes('font-rubrik'));
        return getComputedStyle(tal).color;
      };
      return { arkiverat: belopp(${JSON.stringify(ARKIVERAT)}), annat: belopp(${JSON.stringify(KVITTON[0].anteckning)}), sekundar, primar };
    })()`);
    // Förutsättningen: de två tonerna skiljer sig, och ett vanligt kvitto har den mörka.
    expect(farger.sekundar).not.toBe(farger.primar);
    expect(farger.annat).toBe(farger.primar);
    expect(farger.arkiverat).toBe(farger.sekundar);
  }, 60_000);

  it("utkastets prick och rutan för en saknad bilaga går att skilja på form och färg", async () => {
    await oppna("kostnad");
    const utan = KVITTON.find((k) => !k.bilaga)!.anteckning;
    const m = await utvardera<{ prick: string; prickBild: boolean; saknas: string; saknasYta: string }>(`(() => {
      const rad = (namn) => [...document.body.querySelectorAll('p')].find((e) => e.textContent === namn).closest('a');
      const prick = rad(${JSON.stringify(UTKAST)}).querySelector('[data-utkastprick]');
      const ruta = rad(${JSON.stringify(utan)}).querySelector('[role="img"]');
      return {
        prick: getComputedStyle(prick.firstElementChild).backgroundColor,
        prickBild: prick.getAttribute('role') === 'img',
        saknas: getComputedStyle(ruta).color,
        saknasYta: getComputedStyle(ruta).backgroundColor,
      };
    })()`);
    // Pricken ar en fylld punkt utan etikett; rutan ar en bild med etikett,
    // i en annan ton och pa en annan yta.
    expect(m.prickBild).toBe(false);
    expect(m.prick).not.toBe(m.saknas);
    expect(m.saknasYta).toBe(await bakgrund("--fel-yta"));
  }, 60_000);

  // Ingen prov pa att rutan GAR ATT UPPFATTA – det avgors med ogat
  // (docs/design.md). Satts SKARMBILDER_TILL tas en bild av en rad i varje
  // lage vid 390 px, i telefonens upplosning (3x) och i 1x, for den som ska
  // titta.
  it.runIf(!!process.env.SKARMBILDER_TILL)("skärmbilder av rutans två lägen", async () => {
    const { writeFileSync } = await import("node:fs");
    for (const skala of [3, 1]) {
      await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: skala, mobile: true });
      await cdp("Page.navigate", { url: `${adress}kostnad` });
      await new Promise((r) => setTimeout(r, 500));
      await fallUt();
      for (const [lage, k] of [["finns", KVITTON.find((x) => x.bilaga)!], ["saknas", KVITTON.find((x) => !x.bilaga)!]] as const) {
        const ruta = await utvardera<{ x: number; y: number; width: number; height: number }>(`(() => {
          const p = [...document.body.querySelectorAll('p')].find(p => p.textContent === ${JSON.stringify(k.anteckning)});
          const rad = p.closest('a');
          rad.scrollIntoView({ block: 'center' });
          const r = rad.getBoundingClientRect();
          return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height };
        })()`);
        const bild = await cdp<{ data: string }>("Page.captureScreenshot", { format: "png", clip: { ...ruta, scale: 1 }, captureBeyondViewport: true });
        const fil = join(process.env.SKARMBILDER_TILL!, `ruta-${lage}-${skala}x.png`);
        writeFileSync(fil, Buffer.from(bild.data, "base64"));
        console.log(`skärmbild: ${fil}`);
      }
    }
  }, 60_000);
});

// Startskärmens sex senaste sedan 2026-12-13 (docs/design.md, "Översikten,
// ny form"): bilagan visas i en rundad ikonruta till vänster – ett dokument i
// grön kontur på --yta-nedsankt när kvittot är bifogat, ett dokument med
// snedstreck på ljust tegel (--fel-yta) när det saknas – och raden under
// anteckningen är "{leverantör} · {datum}" i rak stil. Till 2026-12-13 bar
// översikten samma kursiva rad och samma märke som kvittolistan, och det här
// provet krävde det.
//
// Ikonrutan mäts i Chrome: etiketten, synligheten (två mått som ska vara
// överens), rutans yta och konturens ton mot sidans egna tokens, och
// snedstrecket med sitt bredare streck under – i rutans egen yta, så att det
// skär igenom konturen. Rutan behåller sin yta när raden hovras, så strecket
// under följer rutan och inte raden.
interface Ikonruta {
  etikett: string | null;
  title: string | null;
  lage: string | null;
  synlig: boolean;
  oense: boolean;
  yta: string;
  farg: string;
  snedstreck: { tjocklek: number; underTjocklek: number | null; underFarg: string | null }[];
  /** Raderna under anteckningen, med sin stil. */
  rader: { text: string; stil: string }[];
  /** Radens egen yta (länken). */
  radensYta: string;
}

async function matIkonrutor(anteckningar: string[]): Promise<Ikonruta[]> {
  const svar = await utvardera<{ saknas: string[]; rutor: Ikonruta[] }>(`(() => {
    const saknas = [], rutor = [];
    const synlig = e => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true, opacityProperty: true });
    for (const anteckning of ${JSON.stringify(anteckningar)}) {
      const namn = [...document.body.querySelectorAll('p')].find(p => p.textContent === anteckning);
      const rad = namn && namn.closest('a');
      const m = rad && rad.querySelector('[role="img"]');
      if (!m) { saknas.push(anteckning); continue; }
      const r = m.getBoundingClientRect();
      const harRuta = r.width > 0 && r.height > 0;
      const farg = getComputedStyle(m).color;
      const streck = [...m.querySelectorAll('path')].map(p => ({
        p, box: p.getBBox(), cs: getComputedStyle(p),
      })).filter(x => x.box.width > 10 && Math.abs(x.box.width - x.box.height) < 0.5 && synlig(x.p));
      const snedstreck = streck.filter(x => x.cs.stroke === farg).map(x => {
        const under = streck.find(y => y !== x && y.cs.stroke !== farg
          && Math.abs(y.box.x - x.box.x) < 0.5 && Math.abs(y.box.y - x.box.y) < 0.5
          && (x.p.compareDocumentPosition(y.p) & Node.DOCUMENT_POSITION_PRECEDING));
        return {
          tjocklek: parseFloat(x.cs.strokeWidth),
          underTjocklek: under ? parseFloat(under.cs.strokeWidth) : null,
          underFarg: under ? under.cs.stroke : null,
        };
      });
      rutor.push({
        etikett: m.getAttribute('aria-label'),
        title: m.getAttribute('title'),
        lage: m.getAttribute('data-bilaga'),
        synlig: synlig(m) && harRuta,
        oense: synlig(m) !== harRuta,
        yta: getComputedStyle(m).backgroundColor,
        farg,
        snedstreck,
        rader: [...namn.parentElement.children].filter(e => e !== namn)
          .map(e => ({ text: e.textContent, stil: getComputedStyle(e).fontStyle })),
        radensYta: getComputedStyle(rad).backgroundColor,
      });
    }
    return { saknas, rutor };
  })()`);
  expect(svar.saknas, "kvittoraderna och deras ikonrutor ska finnas på översikten").toEqual([]);
  return svar.rutor;
}

/** En palettvariabel som bakgrund, i samma form som en beräknad bakgrund. */
async function bakgrund(variabel: string): Promise<string> {
  return utvardera<string>(`(() => {
    const e = document.createElement('span');
    e.style.backgroundColor = 'var(${variabel})';
    document.body.appendChild(e);
    const c = getComputedStyle(e).backgroundColor;
    e.remove();
    return c;
  })()`);
}

describe.each(["oversikt", "kostnad", "projekt"])("%s: ikonrutan visar bilagan", (namn) => {
  it("rutans läge, yta och ton följer bilagan, och raden under är rak", async () => {
    const etiketter = etiketterna();
    await oppna(namn);
    const toner = { finns: await palett("--bilaga-finns"), saknas: await palett("--bilaga-saknas") };
    const ytor = { finns: await bakgrund("--yta-nedsankt"), saknas: await bakgrund("--fel-yta") };
    // Förutsättningen: tonerna och ytorna går att skilja åt.
    expect(toner.finns).not.toBe(toner.saknas);
    expect(ytor.finns).not.toBe(ytor.saknas);
    // Bara de rader som syns: projektsidan visar sedan 2026-12-13 högst fyra
    // kvitton och resten bakom "Visa N till" (docs/design.md, "Projektsidorna,
    // ny form"). Ett dolt kvitto har ingen ruta att mäta.
    const synliga = await utvardera<string[]>(
      `[...document.body.querySelectorAll('p')].filter(p => p.checkVisibility()).map(p => p.textContent)`,
    );
    const pa = KVITTON.filter((k) => synliga.includes(k.anteckning));
    expect(pa.length, `${namn} ska visa några av kvittona`).toBeGreaterThan(0);
    expect(pa.some((k) => k.bilaga), "minst ett av dem ska ha bilaga").toBe(true);
    expect(pa.some((k) => !k.bilaga), "minst ett av dem ska sakna bilaga").toBe(true);
    const rutor = await matIkonrutor(pa.map((k) => k.anteckning));
    for (const [i, r] of rutor.entries()) {
      const k = pa[i];
      console.log(`${namn}, ${k.bilaga ? "med bilaga " : "utan bilaga"} | ${r.rader.map((x) => `${x.text} [${x.stil}]`).join(" / ")} | ruta ${r.yta}, kontur ${r.farg}`);
      expect(r.oense, `${k.anteckning}: måtten är oense om rutan`).toBe(false);
      expect(r.synlig, `${k.anteckning}: rutan ska synas`).toBe(true);
      expect(r.title, `${k.anteckning}: beskrivningen vid hovring är etiketten`).toBe(r.etikett);
      expect(r.rader[0], `${k.anteckning}: raden under anteckningen`).toEqual({ text: `${k.leverantor} · ${k.dag}`, stil: "normal" });
      if (k.bilaga) {
        expect(r).toMatchObject({ lage: "finns", etikett: etiketter.finns, yta: ytor.finns, farg: toner.finns, snedstreck: [] });
      } else {
        expect(r).toMatchObject({ lage: "saknas", etikett: etiketter.saknas, yta: ytor.saknas, farg: toner.saknas });
        expect(r.snedstreck, `${k.anteckning}: ett snedstreck, med rutans yta under`).toEqual([
          { tjocklek: 2, underTjocklek: r.snedstreck[0]?.underTjocklek ?? null, underFarg: r.yta },
        ]);
        expect(r.snedstreck[0].underTjocklek!).toBeGreaterThan(2);
      }
    }
  }, 60_000);

  it("vid hovring byter raden yta men rutan inte, och strecket under följer rutan", async () => {
    await cdp("Emulation.setDeviceMetricsOverride", { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await cdp("Page.navigate", { url: `${adress}${namn}` });
    await utvardera(`(async () => {
      for (let i = 0; i < 100 && document.readyState !== 'complete'; i++) await new Promise(r => setTimeout(r, 50));
    })()`);
    if (namn === "kostnad") await fallUt();
    expect(
      await utvardera<boolean>(`matchMedia('(hover: hover) and (pointer: fine)').matches`),
      "förutsättningen: enheten kan hovra",
    ).toBe(true);
    // Bara de rader som syns: projektsidan visar sedan 2026-12-13 högst fyra
    // kvitton och resten bakom "Visa N till" (docs/design.md, "Projektsidorna,
    // ny form"). Ett dolt kvitto har ingen ruta att mäta.
    const synliga = await utvardera<string[]>(
      `[...document.body.querySelectorAll('p')].filter(p => p.checkVisibility()).map(p => p.textContent)`,
    );
    const utan = KVITTON.find((k) => !k.bilaga && synliga.includes(k.anteckning));
    expect(utan, `ett kvitto utan bilaga ska stå på ${namn}`).toBeTruthy();
    await cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 });
    const [vila] = await matIkonrutor([utan!.anteckning]);
    const punkt = await utvardera<{ x: number; y: number }>(`(() => {
      const p = [...document.body.querySelectorAll('p')].find(p => p.textContent === ${JSON.stringify(utan!.anteckning)});
      p.scrollIntoView({ block: 'center' });
      const r = p.getBoundingClientRect();
      return { x: r.left + 5, y: r.top + r.height / 2 };
    })()`);
    await cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: punkt.x, y: punkt.y });
    await new Promise((r) => setTimeout(r, 300));
    const [hover] = await matIkonrutor([utan!.anteckning]);
    console.log(`${namn}: raden ${vila.radensYta} → ${hover.radensYta}; rutan ${vila.yta} → ${hover.yta}; strecket under ${vila.snedstreck[0]?.underFarg} → ${hover.snedstreck[0]?.underFarg}`);
    // Förutsättningen: hovringen byter radens yta – annars prövas ingen söm.
    expect(hover.radensYta, "hovringen ska byta radens yta").not.toBe(vila.radensYta);
    expect(hover.yta).toBe(vila.yta);
    expect(vila.snedstreck[0]?.underFarg, "i vila").toBe(vila.yta);
    expect(hover.snedstreck[0]?.underFarg, "vid hovring").toBe(hover.yta);
    await cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: 1, y: 1 });
  }, 60_000);
});
