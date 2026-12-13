// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import tailwindKonfig from "../tailwind.config";
import { CHROME, startaWebblasare, TYPSNITT_LANK, VANTA_PA_TYPSNITT, type Webblasare } from "./_webblasare";
import { REGELPARAMETRAR } from "./_hjalp";

// Kvittots sida: "{x} räknas med" står under totalbeloppet, aldrig bredvid
// (docs/design.md, "Kvittosidorna, ny form"). Live 2026-12-13 stod raden
// bredvid beloppet vid 375 px, eftersom den bara bröts ned när platsen tog
// slut – och sidan hade sett rätt ut i ett prov som läste klassnamn.
//
// Mätt i Chrome med appens CSS byggd av Tailwind och appens typsnitt, vid 390
// och 1280 px (CLAUDE.md, "En klass är inte en layout"). Metoden: beloppets
// och radens getBoundingClientRect(). Två mått ska vara överens: radens
// överkant ligger vid eller under beloppets underkant, och radens vänsterkant
// är beloppets. Förutsättningen prövas också: raden och beloppet ryms bredvid
// varandra i kortet, så att provet säger något – annars stod raden under
// beloppet bara för att platsen tog slut.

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
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({}),
}));
vi.mock("@/lib/dokumentavlasning/analysera", () => ({ analyseraDokumentbuffert: vi.fn() }));

const { renderToStaticMarkup } = await import("react-dom/server");
const { default: KostnadSida } = await import("@/app/kostnad/[id]/page");

const ROT = process.cwd();
const ANNA = "a0000000-0000-4000-8000-0000000000f6";
const X = "b0000000-0000-4000-8000-0000000000f6";
const P = "c0000000-0000-4000-8000-0000000000f6";
const K = "d0000000-0000-4000-8000-0000000000f6";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

// Som kvittot i produktionen där felet syntes: 10 000 kr, varav 2 000 kr
// avgår, 8 000 kr räknas med – kort belopp, kort rad, gott om plats bredvid.
function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", tilltradesdatum: datum("2019-06-01"), nybyggd_vid_forvarv: false,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", { id: P, bostad_id: X, namn: "Badrum", ar: 2025, atgardstyp: "nybyggnad" });
  db.lagg("kostnad", {
    id: K, bostad_id: X, leverantor: "Bauhaus", anteckning: null, totalbelopp: 1_000_000, rot_utnyttjat: 200_000,
    dokumentdatum: datum("2025-03-12"), betaldatum: datum("2025-03-12"), arkiverad: false, skapad_av: ANNA,
  });
  const r = db.lagg("kostnadsrad", { kostnad_id: K, artikel: "Badrum", belopp: 1_000_000 });
  db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: P, andel: 1 });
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
  const vy = await KostnadSida({ params: Promise.resolve({ id: K }), searchParams: Promise.resolve({}) });
  const kropp = renderToStaticMarkup(vy as Parameters<typeof renderToStaticMarkup>[0]);
  w = await startaWebblasare(
    {
      kvittot: `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${TYPSNITT_LANK}<style>${css}</style></head><body class="font-granssnitt bg-yta-bas">${kropp}</body></html>`,
    },
    "kvittobo-raknas-med-",
  );
}, 60_000);

afterAll(async () => {
  await w?.stang();
});

interface Matning {
  belopp: { text: string; vanster: number; botten: number; bredd: number };
  rad: { text: string; vanster: number; topp: number; bredd: number };
  kortetsInnerbredd: number;
}

describe.each([390, 1280])("vid %i px", (bredd) => {
  it("räknas med står under beloppet, inte bredvid", async () => {
    await w.cdp("Emulation.setDeviceMetricsOverride", { width: bredd, height: 844, deviceScaleFactor: 1, mobile: bredd < 768 });
    await w.cdp("Page.navigate", { url: `${w.adress}kvittot` });
    const m = await w.utvardera<Matning>(`(async () => {
      ${VANTA_PA_TYPSNITT}
      const belopp = document.querySelector('[data-huvudkort] [data-totalbelopp]');
      const rad = document.querySelector('[data-huvudkort] [data-raknas-med]');
      if (!belopp) throw new Error('beloppet finns inte i huvudkortet');
      if (!rad) throw new Error('raden räknas med finns inte i huvudkortet');
      // Bredden av innehallet, inte elementet: ett blockelement ar alltid
      // fullbrett, sa textens egen bredd mats med en Range.
      const textbredd = (el) => { const r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; };
      const b = belopp.getBoundingClientRect(), r = rad.getBoundingClientRect();
      const kort = belopp.closest('[data-huvudkort]').firstElementChild;
      const stil = getComputedStyle(kort);
      return {
        belopp: { text: belopp.textContent, vanster: b.left, botten: b.bottom, bredd: textbredd(belopp) },
        rad: { text: rad.textContent, vanster: r.left, topp: r.top, bredd: textbredd(rad) },
        kortetsInnerbredd: kort.clientWidth - parseFloat(stil.paddingLeft) - parseFloat(stil.paddingRight),
      };
    })()`);
    console.log(
      `${bredd} px: beloppet "${m.belopp.text}" ${Math.round(m.belopp.bredd)} px, underkant ${Math.round(m.belopp.botten)}; ` +
        `"${m.rad.text}" ${Math.round(m.rad.bredd)} px, överkant ${Math.round(m.rad.topp)}; kortet ${Math.round(m.kortetsInnerbredd)} px`,
    );
    // Forutsattningen: de ryms bredvid varandra, med luft.
    expect(m.belopp.bredd + m.rad.bredd + 24, "beloppet och raden ska rymmas bredvid varandra").toBeLessThan(m.kortetsInnerbredd);
    // Under, och i samma vansterkant.
    expect(m.rad.topp).toBeGreaterThanOrEqual(m.belopp.botten - 0.5);
    expect(Math.abs(m.rad.vanster - m.belopp.vanster)).toBeLessThan(0.5);
  }, 60_000);
});
