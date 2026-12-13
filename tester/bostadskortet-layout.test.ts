import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import tailwindKonfig from "../tailwind.config";
import { CHROME, kastaOmSidanKastade, startaWebblasare, TYPSNITT_LANK, VANTA_PA_TYPSNITT, type Webblasare } from "./_webblasare";

// Bostadskortets stora belopp får aldrig brytas (docs/design.md, "Översikten,
// ny form", 2026-12-13): "beloppet stort i Fraunces (omkring 34 px på
// telefon, får aldrig brytas)". Skälet var att tre lika rutor gjorde att "kr"
// bröts på egen rad.
//
// Mätt i Chrome med appens byggda CSS och typsnitt, på sidan som den renderas
// mot den falska databasen, vid 320, 390 och 1280 px. Beloppet är 12 345 678
// kr – åtta siffror, större än någon bostad i testkontot. Tre mått som ska
// vara överens om att det håller:
//
//   * en rad: textens rutor ligger alla på samma höjd
//   * inom kortet: textens egen ruta – inte elementets, som ligger kvar inom
//     kortet när en rad som inte bryts rinner ut ur det – ligger innanför
//     kortets innerkant
//   * ingen vågrät rullning: sidan är inte bredare än fönstret
//
// Och storleken: 34 px på alla bredder. Mätt 2026-12-13 med det här provet:
// åtta siffror i 34 px ryms på en rad inom kortet också vid 320 px, så
// beloppet krymper inte på smala skärmar. Med 48 px faller provet vid 320 px.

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
  usePathname: () => "/",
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
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));

const { renderToStaticMarkup } = await import("react-dom/server");
const { default: Oversikt } = await import("@/app/page");
const { formateraKronor } = await import("@/lib/format");

const ROT = process.cwd();
const ANNA = "a0000000-0000-4000-8000-0000000000b9";
const X = "b0000000-0000-4000-8000-0000000000b9";
const BELOPP = 1_234_567_800;
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

let webblasare: Webblasare;

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs för att mäta layouten – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);
  const { db } = h;
  db.nollstall();
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", tilltradesdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false, kopeskilling: 350_000_000n,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  const k = db.lagg("kostnad", {
    bostad_id: X, leverantor: "Totalentreprenad AB", anteckning: "Tillbyggnad", totalbelopp: BELOPP,
    dokumentdatum: datum("2025-05-02"), betaldatum: datum("2025-05-02"),
  });
  db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Tillbyggnad", belopp: BELOPP });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };

  const css = (
    await postcss([tailwindcss(tailwindKonfig)]).process(readFileSync(join(ROT, "src/app/globals.css"), "utf-8"), {
      from: join(ROT, "src/app/globals.css"),
    })
  ).css;
  const kropp = renderToStaticMarkup(await Oversikt({ searchParams: Promise.resolve({}) }));
  expect(kropp, "bostadskortet ska renderas").toContain("data-bostadskort");
  const sida = `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${TYPSNITT_LANK}<style>${css}</style></head><body class="font-granssnitt">${kropp}</body></html>`;
  webblasare = await startaWebblasare({ oversikt: sida }, "kvittobo-bostadskortet-");
}, 60_000);

afterAll(async () => {
  await webblasare?.stang();
});

interface Matt {
  text: string;
  storlek: number;
  rader: number;
  inomKortet: boolean;
  sidbredd: number;
  fonster: number;
  typsnitt: string;
  bredd: number;
  inre: number;
}

async function mat(bredd: number): Promise<Matt> {
  await webblasare.cdp("Emulation.setDeviceMetricsOverride", { width: bredd, height: 844, deviceScaleFactor: 1, mobile: bredd < 768 });
  await webblasare.cdp("Page.navigate", { url: `${webblasare.adress}oversikt` });
  const svar = await webblasare.cdp<{ result: { value: Matt } }>("Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      ${VANTA_PA_TYPSNITT}
      const kort = document.querySelector('[data-bostadskort]');
      if (!kort) throw new Error('bostadskortet saknas');
      const vantat = ${JSON.stringify(formateraKronor(BELOPP))};
      const el = [...kort.querySelectorAll('*')].find(e => e.textContent === vantat && e.children.length === 0);
      if (!el) throw new Error('beloppet ' + vantat + ' står inte i bostadskortet');
      const cs = getComputedStyle(el);
      // Textens egen ruta, inte elementets: en rad som inte bryts kan rinna
      // ut ur sitt element medan elementets ruta ligger kvar inom kortet.
      const omrade = document.createRange();
      omrade.selectNodeContents(el);
      const r = omrade.getBoundingClientRect();
      const k = kort.getBoundingClientRect();
      const kcs = getComputedStyle(kort);
      return {
        text: el.textContent,
        storlek: parseFloat(cs.fontSize),
        rader: omrade.getClientRects().length === 0 ? 0 : new Set([...omrade.getClientRects()].map(x => Math.round(x.top))).size,
        bredd: Math.round(r.width), inre: Math.round(k.width - parseFloat(kcs.paddingLeft) - parseFloat(kcs.paddingRight)),
        inomKortet: r.right <= k.right - parseFloat(kcs.paddingRight) + 0.5 && r.left >= k.left + parseFloat(kcs.paddingLeft) - 0.5,
        sidbredd: document.documentElement.scrollWidth,
        fonster: window.innerWidth,
        typsnitt: cs.fontFamily,
      };
    })()`,
  });
  kastaOmSidanKastade(svar);
  return svar.result.value;
}

describe("bostadskortets belopp", () => {
  it.each([
    [320, 34],
    [390, 34],
    [1280, 34],
  ])("vid %s px: en rad, inom kortet, %s px", async (bredd, storlek) => {
    const m = await mat(bredd);
    console.log(`${bredd} px: ${m.text} i ${m.storlek} px, ${m.bredd} av ${m.inre} px, ${m.rader} rad(er), ${m.inomKortet ? "inom kortet" : "UTANFÖR kortet"}, sidan ${m.sidbredd} av ${m.fonster} px`);
    expect(m.typsnitt, "beloppet står i Fraunces").toMatch(/Fraunces/);
    expect(m.storlek).toBe(storlek);
    expect(m.rader, "beloppet på en rad").toBe(1);
    expect(m.inomKortet, "beloppet innanför kortets innerkant").toBe(true);
    expect(m.sidbredd, "ingen vågrät rullning").toBeLessThanOrEqual(m.fonster);
  }, 60_000);
});
