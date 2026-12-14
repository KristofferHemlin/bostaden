// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import tailwindKonfig from "../tailwind.config";
import { CHROME, startaWebblasare, TYPSNITT_LANK, VANTA_PA_TYPSNITT, type Webblasare } from "./_webblasare";
import { REGELPARAMETRAR } from "./_hjalp";

// Inställningssidan i ny form, mätt i Chrome med appens CSS byggd av Tailwind
// och appens typsnitt (docs/design.md, "Inställningssidan, ny form"; CLAUDE.md,
// "En klass är inte en layout" och "Ett dolt element är dolt först när appens
// riktiga CSS mäter det"):
//
//   * På datorn (1280 px) står etiketten i en kolumn på 210 px och värdet
//     direkt bredvid, vänsterställt: varje värdes vänsterkant ligger på samma
//     x, 210 px plus radens mellanrum från etikettens. På telefon (390 px, pekskärm) står
//     värdet mot radens högerkant som förut.
//   * Kortets skärm täcker sidan: punkten längst ned i mitten är i den fasta
//     foten, inte i flikraden, och punkten högst upp i toppraden.
//   * Inbjudans andra steg syns inte i det första: checkVisibility() och
//     höjden är överens.
//
// Sidorna renderas statiskt; kortets skärm och inbjudans steg genom att
// komponenterna renderas öppna och läggs sist i sidan.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas(), inloggad: null as { id: string; email: string } | null };
});
vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/installningar",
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
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));
vi.mock("@/lib/lagring/klient", () => ({ BILAGOR_BUCKET: "bilagor", bilagelager: () => ({}), lagringsklient: () => ({}) }));
vi.mock("@/lib/dokumentavlasning/analysera", () => ({ analyseraDokumentbuffert: vi.fn() }));

const { renderToStaticMarkup } = await import("react-dom/server");
const { createElement, createRef } = await import("react");
const { default: InstallningarSida } = await import("@/app/installningar/page");
const { ForvarvetKort } = await import("@/app/installningar/kort");
const { SkapaInbjudan } = await import("@/app/installningar/dela-bostaden");

const ROT = process.cwd();
const ANNA = "a0000000-0000-4000-8000-0000000001b1";
const DORIS = "a0000000-0000-4000-8000-0000000001b2";
const X = "b0000000-0000-4000-8000-0000000001b1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se", aktiv_bostad_id: X });
  db.lagg("anvandare", { id: DORIS, epost: "doris@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Kvarnvägen 3", ort: "Söderhamn", upplatelseform: "fastighet", tilltradesdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false, kopeskilling: 325_000_000n, kopkostnader: null,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 50 });
  db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 50 });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

let w: Webblasare;

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs för att mäta layouten – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);
  seeda();
  const css = (
    await postcss([tailwindcss(tailwindKonfig)]).process(readFileSync(join(ROT, "src/app/globals.css"), "utf-8"), {
      from: join(ROT, "src/app/globals.css"),
    })
  ).css;
  const sida = renderToStaticMarkup((await InstallningarSida({ searchParams: Promise.resolve({}) })) as Parameters<typeof renderToStaticMarkup>[0]);
  const kortet = renderToStaticMarkup(
    createElement(ForvarvetKort, {
      data: {
        tilltradesdatum: "2019-06-01", kopeskillingOren: 325_000_000n, kopkostnaderOren: null, arBostadsratt: false,
        agarandelProcent: 50, bostadsfragor: { upplatelseform: "fastighet", forstaAgare: false, ombildning: null }, kop: null,
      },
      oppen: true,
      formRef: createRef<HTMLFormElement>(),
      onAndra: () => {},
      onAvbryt: () => {},
      onDirty: () => {},
      onKlar: () => {},
    }),
  );
  const inbjudan = renderToStaticMarkup(createElement(SkapaInbjudan, { somSkarm: true, egenAndel: 100, ovriga: [], onKlar: () => {} }));
  const dok = (kropp: string) => `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${TYPSNITT_LANK}<style>${css}</style></head><body class="font-granssnitt">${kropp}</body></html>`;
  w = await startaWebblasare(
    { sidan: dok(sida), kortet: dok(sida + kortet), inbjudan: dok(sida + inbjudan) },
    "kvittobo-installningar-",
  );
}, 60_000);

afterAll(async () => {
  await w?.stang();
});

async function oppna(sida: string, bredd: number, telefon: boolean) {
  await w.cdp("Emulation.setDeviceMetricsOverride", { width: bredd, height: 844, deviceScaleFactor: telefon ? 3 : 1, mobile: telefon });
  await w.cdp("Emulation.setTouchEmulationEnabled", { enabled: telefon });
  await w.cdp("Page.navigate", { url: `${w.adress}${sida}` });
  await new Promise((r) => setTimeout(r, 300));
}

interface Rad {
  etikett: string;
  etikettV: number;
  etikettB: number;
  vardeV: number;
  vardeTextV: number;
  vardeH: number;
  radH: number;
  mellanrum: number;
  vantar: boolean;
}

async function raderna(): Promise<{ fonster: number; rader: Rad[] }> {
  return w.utvardera(`(async () => {
    ${VANTA_PA_TYPSNITT}
    // Värdets text, inte elementets låda: ett vänsterställt värde och ett
    // högerställt skiljer sig i var texten står.
    const text = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect(); };
    const rader = [...document.querySelectorAll('[data-rad]')].map((d) => ({
      etikett: d.children[0].textContent,
      etikettV: d.children[0].getBoundingClientRect().left,
      etikettB: d.children[0].getBoundingClientRect().width,
      vardeV: d.children[1].getBoundingClientRect().left,
      vardeTextV: text(d.children[1]).left,
      vardeH: text(d.children[1]).right,
      radH: d.getBoundingClientRect().right,
      mellanrum: parseFloat(getComputedStyle(d).columnGap),
      vantar: d.hasAttribute('data-vantar'),
    }));
    if (rader.length < 8) throw new Error('för få rader: ' + rader.length);
    return { fonster: window.innerWidth, rader };
  })()`);
}

describe("läsraderna", () => {
  it("på datorn: etiketten i en kolumn på 210 px och värdet direkt bredvid, vänsterställt", async () => {
    await oppna("sidan", 1280, false);
    const m = await raderna();
    expect(m.fonster, "förutsättningen: emuleringen gav bredden").toBe(1280);
    // Förutsättningen: radens högerkant ligger långt från kolumnen, så att
    // ett högerställt värde inte råkar hamna där ett vänsterställt står.
    expect(m.rader[0].radH - m.rader[0].etikettV, "förutsättningen: raden är bredare än kolumnen").toBeGreaterThan(400);
    for (const r of m.rader) {
      expect(Math.abs(r.etikettB - 210), `${r.etikett}: etikettens bredd`).toBeLessThan(1);
      // Mellanrummet är gap-x-3, 0,75 rem – 13,5 px på datorn, där
      // grundstorleken är 18 px.
      expect(r.mellanrum, `${r.etikett}: förutsättningen: ett mellanrum`).toBeGreaterThan(10);
      expect(Math.abs(r.vardeV - (r.etikettV + 210 + r.mellanrum)), `${r.etikett}: värdet direkt efter kolumnen`).toBeLessThan(0.5);
      // Texten står mot elementets vänsterkant – glyfens egen marginal är
      // under 2 px (uppmätt 1,5 px för "Kvarnvägen 3").
      // En rad som väntar har pricken först, och texten efter den.
      if (!r.vantar) expect(r.vardeTextV - r.vardeV, `${r.etikett}: värdet vänsterställt`).toBeLessThan(2);
    }
  }, 30_000);

  it("på telefon: värdet mot radens högerkant", async () => {
    await oppna("sidan", 390, true);
    const m = await raderna();
    expect(m.fonster).toBe(390);
    for (const r of m.rader) {
      expect(Math.abs(r.vardeH - r.radH), `${r.etikett}: värdet högerställt`).toBeLessThan(1);
      expect(r.etikettB, `${r.etikett}: ingen fast kolumn`).toBeLessThan(210);
    }
  }, 30_000);
});

describe("kortets skärm täcker sidan", () => {
  it("längst ned är den fasta foten med Spara, inte flikraden; högst upp toppraden", async () => {
    await oppna("kortet", 390, true);
    const m = await w.utvardera<{ fliker: boolean; nere: string | null; uppe: string | null; spara: string | null }>(`(async () => {
      ${VANTA_PA_TYPSNITT}
      const mitt = window.innerWidth / 2;
      const nere = document.elementFromPoint(mitt, window.innerHeight - 30);
      const uppe = document.elementFromPoint(mitt, 12);
      const fot = nere && nere.closest('[data-fast-fot]');
      return {
        // Förutsättningen: flikraden finns på sidan bakom, på samma ställe.
        fliker: [...document.querySelectorAll('nav, div')].some((e) => getComputedStyle(e).position === 'fixed'
          && e.getBoundingClientRect().bottom >= window.innerHeight - 1 && !e.closest('[data-helskarm]')),
        nere: fot ? 'fot' : (nere ? nere.outerHTML.slice(0, 80) : null),
        uppe: uppe && uppe.closest('[data-topprad]') ? 'topprad' : (uppe ? uppe.outerHTML.slice(0, 80) : null),
        spara: fot ? [...fot.querySelectorAll('button')].map((b) => b.textContent).join('|') : null,
      };
    })()`);
    expect(m.fliker, "förutsättningen: flikraden ligger fast längst ned bakom skärmen").toBe(true);
    expect(m.nere).toBe("fot");
    expect(m.spara).toBe("Spara");
    expect(m.uppe).toBe("topprad");
  }, 30_000);
});

describe("inbjudans steg", () => {
  it("andra steget syns inte i det första, mätt två oberoende sätt", async () => {
    await oppna("inbjudan", 390, true);
    const m = await w.utvardera<{ steg: { n: string; synlig: boolean; hojd: number }[] }>(`(async () => {
      ${VANTA_PA_TYPSNITT}
      return { steg: [...document.querySelectorAll('[data-inbjudan-steg]')].map((e) => ({
        n: e.getAttribute('data-inbjudan-steg'),
        synlig: e.checkVisibility(),
        hojd: e.getBoundingClientRect().height,
      })) };
    })()`);
    expect(m.steg.map((s) => s.n)).toEqual(["1", "2"]);
    expect(m.steg[0].synlig, "förutsättningen: första steget syns").toBe(true);
    expect(m.steg[0].hojd).toBeGreaterThan(100);
    expect(m.steg[1].synlig).toBe(false);
    expect(m.steg[1].hojd).toBe(0);
  }, 30_000);
});
