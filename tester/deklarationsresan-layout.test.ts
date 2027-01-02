// Deklarationsresan på telefon och dator (docs/design.md, "Deklarationsresan";
// CLAUDE.md, "Deklarationerna"). Varje sida i resan, i de lägen den kan ha,
// mätt i Chrome med appens CSS byggd av Tailwind och appens typsnitt
// (CLAUDE.md, "En klass är inte en layout"):
//
//   * listan före försäljningen, och med två deklarationer
//   * slutförsäljningens checklista och klara deklaration
//   * delförsäljningens checklista, klara deklaration och redan deklarerad
//
// vid 320 och 390 px med emulerad pekskärm (CLAUDE.md, "Bredd är inte
// inmatningssätt") och vid 1280 px utan.
//
// Tre krav, ur docs/design.md:
//   * Ingenting rullar i sidled, inget synligt element går utanför fönstret,
//     och ingen text rinner ut ur fönstret eller ur en förälder som klipper.
//   * Med pekskärm är varje fristående kontroll – länk, knapp, fält,
//     utfällning – minst 44 px hög ("Vad 44 px-regeln gäller"). En länk mitt
//     i en mening är undantagen. På datorn är kugghjulet medvetet 36 px
//     (src/components/toppnavigering.tsx, sm:h-9), så kravet gäller telefonen.
//   * Ingen synlig text är under 14 px ("Minsta textstorlek är 14 px").
//
// Hur talen tas fram: rektanglarna är getBoundingClientRect() efter att
// typsnitten laddats, synlighet är checkVisibility() och en yta större än
// noll. En länk räknas som mitt i en mening när dess förälder har text
// utanför den. Textstorleken läses med getComputedStyle på föräldern till
// varje textnod som inte är tom. Måtten skrivs ut, så att nästa mätning går
// att jämföra.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import tailwindKonfig from "../tailwind.config";
import { CHROME, startaWebblasare, TYPSNITT_LANK, VANTA_PA_TYPSNITT, type Webblasare } from "./_webblasare";
import { REGELPARAMETRAR } from "./_hjalp";

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas({ forslagForAlla: true }), inloggad: null as { id: string; email: string } | null };
});
vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/export",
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

const { renderToStaticMarkup } = await import("react-dom/server");
import UnderlagsSida from "@/app/export/underlag/[forsaljning]/page";
import ForslagsSida from "@/app/export/forslag/[forsaljning]/page";
import { LADDA_NER, NEDLADDAT, SA_GAR_DET_TILL } from "@/lib/underlag-text";
const { default: DeklarationSida } = await import("@/app/export/page");
const { default: SlutforsaljningSida } = await import("@/app/export/forsaljning/page");
const { default: DelforsaljningSida } = await import("@/app/export/delforsaljning/[id]/page");
const { default: DatumPrisSida } = await import("@/app/export/delforsaljning/[id]/datum-pris/page");
const { gorDeklarationenKlar } = await import("./_klar-deklaration");
const { default: BostadensAndelSida } = await import("@/app/bostaden/andel/page");
const { default: BjudInSida } = await import("@/app/bostaden/bjud-in/page");
const { default: FragorOmBostadenSida } = await import("@/app/bostaden/fragor/page");
const { default: KopeskillingSida } = await import("@/app/bostaden/kopeskilling/page");
const { default: ForsaljningSida } = await import("@/app/forsaljning/page");
const { default: ForsaljningensAndelSida } = await import("@/app/forsaljning/andel/page");
const { default: SkickForsaljningSida } = await import("@/app/forsaljning/skick/page");
const { default: SammaDelSida } = await import("@/app/forsaljning/samma-del/page");
const { default: InbjudanSida } = await import("@/app/inbjudan/[id]/page");
const { default: InstallningarSida } = await import("@/app/installningar/page");

const ROT = process.cwd();
const ANNA = "a0000000-0000-4000-8000-0000000000d1";
const DORIS = "a0000000-0000-4000-8000-0000000000d2";
const X = "b0000000-0000-4000-8000-0000000000d1";
const INBJUDAN = "e0000000-0000-4000-8000-0000000000d1";
const SALDE = "f0000000-0000-4000-8000-0000000000d1";
const BADRUM = "c0000000-0000-4000-8000-0000000000d1";
const FASAD = "c0000000-0000-4000-8000-0000000000d2";
const FASAD_IGEN = "c0000000-0000-4000-8000-0000000000d3";
const ERIK = "a0000000-0000-4000-8000-0000000000d3";
const INBJUDAN_ERIK = "e0000000-0000-4000-8000-0000000000d2";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/**
 * Anna tillträdde 2019 och sålde hälften till Doris 2024 för 1 234 567,50 kr –
 * ett pris med ören, så att de längsta talen prövas. Ett badrum 2020
 * (grundförbättring) och en fasadmålning 2022 (byte, liknande kvalitet), båda
 * med ören och långa namn. `olika`: Doris finns, med sin andel köpt 2024.
 * `sald`: hela bostaden såld 2026.
 */
function seeda({ olika, sald }: { olika: boolean; sald: boolean }) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "annaanderssonlindqvist+bostaden@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Långa Kvarnbacksvägen 114", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"),
    kopeskilling: 412_345_678n, nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: false,
    forsaljningsdatum: sald ? datum("2026-06-01") : null, forsaljningspris: sald ? 598_765_432n : null,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: olika ? 50 : 100 });
  if (olika) {
    db.lagg("anvandare", { id: DORIS, epost: "dorisberggrenostlund+bostaden@exempel.se" });
    db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 50 });
    db.lagg("inbjudan", {
      id: INBJUDAN, bostad_id: X, epost: "dorisberggrenostlund+bostaden@exempel.se", inbjuden_av: ANNA, agarandel: 50, status: "accepterad",
    });
    db.lagg("agarperiod", { bostad_id: X, anvandare_id: ANNA, fran: datum("2019-06-01"), andel: 100, forvarvssatt: "samma_dag" });
    db.lagg("agarperiod", {
      id: SALDE, bostad_id: X, anvandare_id: ANNA, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "salde_del",
    });
    db.lagg("agarperiod", {
      bostad_id: X, anvandare_id: DORIS, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "kop",
      inkopspris: 123_456_750n,
    });
  }
  db.lagg("projekt", {
    id: BADRUM, bostad_id: X, namn: "Renoverade badrummet på övervåningen med golvvärme", ar: 2020, erhallet_bidrag: 0, atgardstyp: "nybyggnad",
    klassificerad_av: ANNA,
  });
  db.lagg("projekt", {
    id: FASAD, bostad_id: X, namn: "Målade om fasaden och bytte stuprännor", ar: 2022, erhallet_bidrag: 0, atgardstyp: "utbytt",
    battre_kvalitet: false, skick_forvarv: 1, klassificerad_av: ANNA,
  });
  for (const [projekt, belopp, dag] of [
    [BADRUM, 18_765_432, "2020-05-04"],
    [FASAD, 9_876_543, "2022-08-15"],
  ] as const) {
    const k = db.lagg("kostnad", {
      bostad_id: X, leverantor: "Byggfirman Norrland AB", totalbelopp: belopp, dokumentdatum: datum(dag), betaldatum: datum(dag),
      skapad_av: ANNA,
    });
    const r = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Arbete", belopp });
    db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: projekt, andel: 1 });
  }
  h.inloggad = { id: ANNA, email: "annaanderssonlindqvist+bostaden@exempel.se" };
}

const html = async (el: unknown) => renderToStaticMarkup(el as Parameters<typeof renderToStaticMarkup>[0]);
const sok = () => Promise.resolve({});
const delSida = () => DelforsaljningSida({ params: Promise.resolve({ id: SALDE }), searchParams: sok() });
const period = () => h.db.tabell("agarperiod").find((p) => p.id === SALDE)!;

/** Varje sida: hur den ställs i ordning, och vad som visar att den är rätt sida. */
const SIDOR: Record<string, { bygg: () => Promise<string>; kanne: string }> = {
  // Flera försäljningar: listan. En: underlaget direkt.
  "underlag-tva-forsaljningar": {
    bygg: async () => {
      seeda({ olika: true, sald: true });
      return html(await DeklarationSida({ searchParams: Promise.resolve({}) }));
    },
    kanne: `/export/underlag/${SALDE}`,
  },
  "underlag": {
    bygg: async () => {
      seeda({ olika: false, sald: true });
      return html(await UnderlagsSida({ params: Promise.resolve({ forsaljning: "forsaljning" }), searchParams: sok() }));
    },
    kanne: LADDA_NER,
  },
  // "Till {mejladress}" bredvid Ändra (hittat på kvittobo.com 2027-01-02).
  "underlag-andelen-sald": {
    bygg: async () => {
      seeda({ olika: true, sald: true });
      return html(await UnderlagsSida({ params: Promise.resolve({ forsaljning: SALDE }), searchParams: sok() }));
    },
    kanne: "Till dorisberggrenostlund+bostaden@exempel.se",
  },
  "underlag-nedladdat": {
    bygg: async () => {
      seeda({ olika: false, sald: true });
      return html(await UnderlagsSida({ params: Promise.resolve({ forsaljning: "forsaljning" }), searchParams: Promise.resolve({ nedladdat: "1" }) }));
    },
    kanne: NEDLADDAT,
  },
  "forslaget-fore": {
    bygg: async () => {
      seeda({ olika: false, sald: true });
      // Före Börja finns ingen rad om förslaget.
      const delegat = h.db.klient.deklarationsforslag as { findMany: unknown };
      const alla = delegat.findMany;
      delegat.findMany = async () => [];
      try {
        return await html(await ForslagsSida({ params: Promise.resolve({ forsaljning: "forsaljning" }) }));
      } finally {
        delegat.findMany = alla;
      }
    },
    kanne: SA_GAR_DET_TILL,
  },
  "slut-checklista": {
    bygg: async () => {
      seeda({ olika: true, sald: true });
      return html(await SlutforsaljningSida({ searchParams: sok() }));
    },
    kanne: "data-fraga=",
  },
  "slut-klar": {
    bygg: async () => {
      seeda({ olika: true, sald: true });
      await gorDeklarationenKlar(h.db, X);
      return html(await SlutforsaljningSida({ searchParams: sok() }));
    },
    // Resultatraden sist (CLAUDE.md, beslutat 2026-12-05) mäts med kortet.
    kanne: "data-resultat",
  },
  "slut-klar-ensam": {
    bygg: async () => {
      seeda({ olika: false, sald: true });
      await gorDeklarationenKlar(h.db, X);
      return html(await SlutforsaljningSida({ searchParams: sok() }));
    },
    kanne: "data-redovisningssatt",
  },
  "del-checklista": {
    bygg: async () => {
      seeda({ olika: true, sald: false });
      return html(await delSida());
    },
    kanne: "data-fraga=",
  },
  "del-klar": {
    bygg: async () => {
      seeda({ olika: true, sald: false });
      Object.assign(period(), { forsaljningsutgifter: 4_567_850n, redan_deklarerad: false });
      h.db.tabell("bostad")[0].kopkostnader = 4_512_300n;
      // Skicket den dag andelen såldes, för fasaden – delförsäljningens egen fråga.
      h.db.lagg("skick_delforsaljning", { projekt_id: FASAD, anvandare_id: ANNA, datum: datum("2024-03-01"), skick: 4 });
      return html(await delSida());
    },
    kanne: "Förlust",
  },
  // Sidorna checklistan leder till.
  "bostaden-fragor": {
    bygg: async () => {
      seeda({ olika: false, sald: true });
      Object.assign(h.db.tabell("bostad")[0], { nybyggd_vid_forvarv: null, ombildning_fran_hyresratt: null });
      return html(await FragorOmBostadenSida({ searchParams: Promise.resolve({ fran: "export" }) }));
    },
    kanne: "<form",
  },
  "bostaden-kopeskilling": {
    bygg: async () => {
      seeda({ olika: false, sald: true });
      return html(await KopeskillingSida());
    },
    kanne: "<form",
  },
  "bostaden-andel": {
    bygg: async () => {
      seeda({ olika: false, sald: false });
      h.db.tabell("medlemskap")[0].agarandel = null;
      return html(await BostadensAndelSida({ searchParams: Promise.resolve({ fran: "export" }) }));
    },
    kanne: "<form",
  },
  "bostaden-bjud-in": {
    bygg: async () => {
      seeda({ olika: false, sald: false });
      h.db.tabell("medlemskap")[0].agarandel = 50;
      return html(await BjudInSida({ searchParams: Promise.resolve({}) }));
    },
    kanne: "<form",
  },
  installningar: {
    bygg: async () => {
      seeda({ olika: true, sald: false });
      return html(await InstallningarSida({ searchParams: Promise.resolve({}) }));
    },
    kanne: "<form",
  },
  // Den som köpt in sig ser sitt eget köp i Förvärvet (docs/design.md,
  // 2026-12-05): de långa etiketterna mäts på telefon.
  "installningar-kopt-in": {
    bygg: async () => {
      seeda({ olika: true, sald: false });
      h.inloggad = { id: DORIS, email: "doris@exempel.se" };
      return html(await InstallningarSida({ searchParams: Promise.resolve({}) }));
    },
    kanne: "Köpeskilling när bostaden köptes",
  },
  "inbjudan-mottagaren": {
    bygg: async () => {
      seeda({ olika: false, sald: false });
      h.db.lagg("anvandare", { id: ERIK, epost: "eriksvenssonholmgren+bostaden@exempel.se" });
      h.db.lagg("inbjudan", {
        id: INBJUDAN_ERIK, bostad_id: X, epost: "eriksvenssonholmgren+bostaden@exempel.se", inbjuden_av: ANNA, agarandel: 50,
        status: "utestaende",
      });
      h.inloggad = { id: ERIK, email: "eriksvenssonholmgren+bostaden@exempel.se" };
      return html(await InbjudanSida({ params: Promise.resolve({ id: INBJUDAN_ERIK }) }));
    },
    kanne: "Anslut till bostaden",
  },
  "forsaljning-markera": {
    bygg: async () => {
      seeda({ olika: false, sald: false });
      return html(await ForsaljningSida({ searchParams: Promise.resolve({}) }));
    },
    kanne: "<form",
  },
  "forsaljning-andel": {
    bygg: async () => {
      seeda({ olika: true, sald: true });
      return html(await ForsaljningensAndelSida({ searchParams: Promise.resolve({}) }));
    },
    kanne: "<form",
  },
  "forsaljning-skick": {
    bygg: async () => {
      seeda({ olika: false, sald: true });
      return html(await SkickForsaljningSida({ searchParams: Promise.resolve({}) }));
    },
    kanne: "<form",
  },
  "forsaljning-samma-del": {
    bygg: async () => {
      seeda({ olika: false, sald: true });
      // Två målningar av fasaden inom fönstret: frågan om samma del ställs.
      h.db.lagg("projekt", {
        id: FASAD_IGEN, bostad_id: X, namn: "Målade om fasaden igen inför försäljningen", ar: 2025, erhallet_bidrag: 0, atgardstyp: "utbytt",
        battre_kvalitet: false, skick_forvarv: 1, skick_forsaljning: 4, klassificerad_av: ANNA,
      });
      h.db.tabell("projekt").find((p) => p.id === FASAD)!.skick_forsaljning = 4;
      const k = h.db.lagg("kostnad", {
        bostad_id: X, leverantor: "Måleri Söder AB", totalbelopp: 7_654_321, dokumentdatum: datum("2025-04-02"),
        betaldatum: datum("2025-04-02"), skapad_av: ANNA,
      });
      const r = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Arbete", belopp: 7_654_321 });
      h.db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: FASAD_IGEN, andel: 1 });
      return html(await SammaDelSida({ searchParams: Promise.resolve({}) }));
    },
    kanne: "<form",
  },
  // Delförsäljningens datum och pris, ändrade av den som sålde
  // (docs/design.md, "Delförsäljningens datum och pris", 2026-12-05).
  "del-datum-pris": {
    bygg: async () => {
      seeda({ olika: true, sald: true });
      return html(
        await DatumPrisSida({
          params: Promise.resolve({ id: SALDE }),
          searchParams: Promise.resolve({ tillbaka: `/export/delforsaljning/${SALDE}` }),
        }),
      );
    },
    kanne: 'name="pris"',
  },
};

const BREDDER = [
  { bredd: 320, telefon: true },
  { bredd: 390, telefon: true },
  { bredd: 1280, telefon: false },
];

let w: Webblasare;
const kroppar: Record<string, string> = {};

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs för att mäta layouten – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);
  const css = (
    await postcss([tailwindcss(tailwindKonfig)]).process(readFileSync(join(ROT, "src/app/globals.css"), "utf-8"), {
      from: join(ROT, "src/app/globals.css"),
    })
  ).css;
  const sidor: Record<string, string> = {};
  for (const [namn, s] of Object.entries(SIDOR)) {
    const kropp = await s.bygg();
    kroppar[namn] = kropp;
    sidor[namn] = `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${TYPSNITT_LANK}<style>${css}</style></head><body class="font-granssnitt">${kropp}</body></html>`;
  }
  w = await startaWebblasare(sidor, "kvittobo-deklarationsresan-");
}, 90_000);

afterAll(async () => {
  await w?.stang();
});

interface Matning {
  fonster: number;
  rullar: boolean;
  utanfor: string[];
  kontroller: number;
  smala: string[];
  minstaText: number;
  smaText: string[];
}

async function mat(sida: string, bredd: number, telefon: boolean): Promise<Matning> {
  await w.cdp("Emulation.setDeviceMetricsOverride", { width: bredd, height: 844, deviceScaleFactor: telefon ? 3 : 1, mobile: telefon });
  await w.cdp("Emulation.setTouchEmulationEnabled", { enabled: telefon });
  await w.cdp("Page.navigate", { url: `${w.adress}${sida}` });
  await new Promise((r) => setTimeout(r, 300));
  return w.utvardera<Matning>(`(async () => {
    ${VANTA_PA_TYPSNITT}
    const synlig = (e) => { if (!e.checkVisibility()) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const namn = (e) => (e.getAttribute('aria-label') || e.textContent || e.getAttribute('name') || e.tagName).trim().replace(/\\s+/g, ' ').slice(0, 60);
    const fonster = window.innerWidth;
    const utanfor = [];
    for (const e of document.body.querySelectorAll('*')) {
      if (!synlig(e)) continue;
      const r = e.getBoundingClientRect();
      if (r.right > fonster + 0.5 || r.left < -0.5) utanfor.push(e.tagName + ' ' + namn(e) + ' (' + Math.round(r.left) + '–' + Math.round(r.right) + ')');
    }
    // Text som rinner ur sin ruta syns inte på elementens rektanglar: varje
    // textnods rader mäts för sig, mot fönstret och mot närmaste förälder som
    // klipper i sidled. Avsiktlig avkortning med ellips är undantagen.
    const klipper = (e) => {
      for (let a = e; a && a !== document.body; a = a.parentElement) {
        const st = getComputedStyle(a);
        if (st.textOverflow === 'ellipsis') return 'ellips';
        if (st.overflowX !== 'visible') return a;
      }
      return null;
    };
    const textgang = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = textgang.nextNode(); n; n = textgang.nextNode()) {
      if (!n.textContent.trim() || !synlig(n.parentElement)) continue;
      const k = klipper(n.parentElement);
      if (k === 'ellips') continue;
      const grans = Math.min(fonster, k ? k.getBoundingClientRect().right : Infinity);
      const rg = document.createRange();
      rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) {
        if (r.width > 0 && r.right > grans + 0.5) {
          utanfor.push('text "' + n.textContent.trim().slice(0, 40) + '" till ' + Math.round(r.right) + ' px, gräns ' + Math.round(grans));
          break;
        }
      }
    }
    // Fristående kontroller. En länk vars förälder har text utanför den står
    // mitt i en mening och är undantagen.
    const smala = [];
    let kontroller = 0;
    for (const e of document.body.querySelectorAll('a, button, summary, input:not([type=hidden]), select, textarea')) {
      if (!synlig(e)) continue;
      if (e.tagName === 'A') {
        const foralder = e.parentElement;
        const utanfor = foralder.textContent.replace(e.textContent, '').trim();
        if (utanfor.length > 0 && getComputedStyle(e).display === 'inline') continue;
      }
      kontroller++;
      // En radioknapp eller kryssruta trycks via sin etikett.
      const yta = (e.type === 'radio' || e.type === 'checkbox') && e.closest('label') ? e.closest('label') : e;
      const h = yta.getBoundingClientRect().height;
      if (h < 44 - 0.5) smala.push(namn(e) + ': ' + Math.round(h * 10) / 10 + ' px');
    }
    let minstaText = Infinity;
    const smaText = [];
    const gang = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = gang.nextNode(); n; n = gang.nextNode()) {
      if (!n.textContent.trim()) continue;
      const e = n.parentElement;
      if (!synlig(e)) continue;
      // Tecknet i en informationsknapp är en ikon, inte text (docs/design.md:
      // "Ett undantag, och bara ett: en bokstav som används som ikon"). Det
      // är dolt för uppläsare inne i en knapp med eget namn.
      if (e.closest('button[aria-label] [aria-hidden="true"]')) continue;
      const s = parseFloat(getComputedStyle(e).fontSize);
      minstaText = Math.min(minstaText, s);
      if (s < 14) smaText.push(n.textContent.trim().slice(0, 40) + ': ' + s + ' px');
    }
    return { fonster, rullar: document.documentElement.scrollWidth > document.documentElement.clientWidth, utanfor, kontroller, smala, minstaText, smaText };
  })()`);
}

describe("förutsättningen: varje sida är den sida den heter", () => {
  it.each(Object.keys(SIDOR))("%s", (namn) => {
    expect(kroppar[namn], `${namn}: väntade ${SIDOR[namn].kanne}`).toContain(SIDOR[namn].kanne);
  });
});

describe.each(BREDDER)("vid $bredd px", ({ bredd, telefon }) => {
  it.each(Object.keys(SIDOR))("%s: ryms, kontrollerna är minst 44 px och texten minst 14 px", async (sida) => {
    const m = await mat(sida, bredd, telefon);
    console.log(
      `${sida} ${bredd} px: ${m.kontroller} kontroller, minsta text ${m.minstaText} px` +
        (m.smala.length ? `, smala: ${m.smala.join("; ")}` : "") +
        (m.utanfor.length ? `, utanför: ${m.utanfor.slice(0, 3).join("; ")}` : ""),
    );
    expect(m.fonster, "förutsättningen: emuleringen gav bredden").toBe(bredd);
    expect(m.kontroller, "förutsättningen: sidan har kontroller att mäta").toBeGreaterThan(0);
    expect(m.rullar, "sidan rullar i sidled").toBe(false);
    expect(m.utanfor, "element utanför fönstret").toEqual([]);
    if (telefon) expect(m.smala, "fristående kontroller under 44 px").toEqual([]);
    expect(m.smaText, "text under 14 px").toEqual([]);
  }, 60_000);
});
