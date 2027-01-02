// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import tailwindKonfig from "../tailwind.config";
import { CHROME, startaWebblasare, TYPSNITT_LANK, VANTA_PA_TYPSNITT, type Webblasare } from "./_webblasare";
import { REGELPARAMETRAR } from "./_hjalp";

// Två brytningar som sågs live 2026-12-14 vid 375 px, mätta i Chrome med
// appens CSS byggd av Tailwind och appens typsnitt (CLAUDE.md, "En klass är
// inte en layout"):
//
//   * Projektets Frågorna, utfällda: "Skick vid försäljningen" med
//     "4 – Nästan nytt skick" och Ändra. Etiketten och svaret bröts båda, och
//     Ändra kläms in mellan dem. Kravet: etiketten och svaret bryts aldrig
//     mitt i, och Ändra står efter svaret – på samma rad eller under det.
//   * Kvittolistan: "varav försäkringen 2 000 kr, avgår · 8 000 kr räknas med"
//     bröts så att "räknas med" stod ensamt sist. Kravet: "8 000 kr räknas
//     med" är en enhet på en rad när den ryms på en rad, ingen rad börjar med
//     punkten, och ett belopp bryts aldrig.
//
// Metoden, som i projektsumma-bredd-layout: varje ord får en egen Range, och
// ordets getClientRects() ger dess rad. Ett ord är det som står mellan vanliga
// mellanslag, så att ett belopp som hålls ihop av hårda mellanslag är ett ord;
// bryts det ger det två rektanglar och provet faller. Mätt vid 375 och 320 px
// med emulerad telefon. Sidorna renderas statiskt, så Frågornas dolda svar
// visas genom att hidden tas bort i sidan före mätningen.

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
  usePathname: () => "/projekt",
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
const { default: ProjektSida } = await import("@/app/projekt/[id]/page");
const { default: KvittolistaSida } = await import("@/app/kostnad/page");

const ROT = process.cwd();
const ANNA = "a0000000-0000-4000-8000-0000000000f7";
const X = "b0000000-0000-4000-8000-0000000000f7";
const BLANDAREN = "c0000000-0000-4000-8000-0000000000f7";
const BADRUM = "c0000000-0000-4000-8000-0000000000f8";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

// Som i produktionen 2026-12-14: en såld bostad, blandaren bytt mot
// likvärdig med skick 1 → 4, och ett badrum där försäkringen betalade
// 2 000 kr av ett kvitto på 10 000 kr.
function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se", aktiv_bostad_id: X });
  db.lagg("bostad", {
    id: X, adress: "Villagatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2020-01-01"),
    nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: false, kopeskilling: 300_000_000n,
    forsaljningsdatum: datum("2026-06-01"), forsaljningspris: 400_000_000n,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", {
    id: BLANDAREN, bostad_id: X, namn: "Bytte blandaren i köket", ar: 2026, atgardstyp: "utbytt",
    battre_kvalitet: false, skick_forvarv: 1, skick_forsaljning: 4, klassificerad_av: ANNA,
  });
  db.lagg("projekt", {
    id: BADRUM, bostad_id: X, namn: "Badrum", ar: 2026, atgardstyp: "nybyggnad", klassificerad_av: ANNA,
    forsakringsersattning: 200_000, forsakringsersattning_bas: 1_000_000,
  });
  for (const [leverantor, belopp, dag, projekt] of [
    ["Ahlsell", 700_000, "2026-01-15", BLANDAREN],
    ["Bauhaus", 1_000_000, "2026-03-12", BADRUM],
  ] as const) {
    const k = db.lagg("kostnad", {
      bostad_id: X, leverantor, totalbelopp: belopp, dokumentdatum: datum(dag), betaldatum: datum(dag), skapad_av: ANNA,
    });
    const r = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: leverantor, belopp });
    db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: projekt, privat: false, andel: 1 });
  }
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
  const sidor: Record<string, string> = {};
  // Ett osorterat kvitto till: da har projektets sida bada knapparna.
  const valbart = h.db.lagg("kostnad", {
    bostad_id: X, leverantor: "Biltema", totalbelopp: 45_000, dokumentdatum: datum("2025-03-12"), betaldatum: datum("2025-03-12"), skapad_av: ANNA,
  });
  h.db.lagg("kostnadsrad", { kostnad_id: valbart.id, artikel: "Biltema", belopp: 45_000 });
  for (const [namn, vy] of [
    ["projekt", await ProjektSida({ params: Promise.resolve({ id: BLANDAREN }), searchParams: Promise.resolve({}) })],
    ["kvitton", await KvittolistaSida({ searchParams: Promise.resolve({}) })],
  ] as const) {
    const kropp = renderToStaticMarkup(vy as Parameters<typeof renderToStaticMarkup>[0]);
    sidor[namn] = `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${TYPSNITT_LANK}<style>${css}</style></head><body class="font-granssnitt">${kropp}</body></html>`;
  }
  w = await startaWebblasare(sidor, "kvittobo-svarsrad-");
}, 60_000);

afterAll(async () => {
  await w?.stang();
});

interface Ord {
  ord: string;
  topp: number;
  vanster: number;
  hoger: number;
}

/** Sidans skript: orden i ett element med sina rader, och ett fel om ett ord
 *  bryts. Ett ord är det som står mellan vanliga mellanslag. */
const ORDEN = `
  const orden = (el) => {
    const ut = [];
    const gang = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = gang.nextNode(); n; n = gang.nextNode()) {
      const t = n.textContent;
      const re = /[^ \\t\\n]+/g;
      for (let m = re.exec(t); m; m = re.exec(t)) {
        const r = document.createRange();
        r.setStart(n, m.index);
        r.setEnd(n, m.index + m[0].length);
        const rekt = [...r.getClientRects()];
        if (rekt.length !== 1) throw new Error('ordet "' + m[0] + '" bröts över ' + rekt.length + ' rader');
        ut.push({ ord: m[0].replace(/\\u00a0/g, ' '), topp: Math.round(rekt[0].top), vanster: rekt[0].left, hoger: rekt[0].right });
      }
    }
    return ut;
  };
`;

async function oppna(sida: string, bredd: number) {
  await w.cdp("Emulation.setDeviceMetricsOverride", { width: bredd, height: 844, deviceScaleFactor: 3, mobile: true });
  await w.cdp("Emulation.setTouchEmulationEnabled", { enabled: true });
  await w.cdp("Page.navigate", { url: `${w.adress}${sida}` });
  await new Promise((r) => setTimeout(r, 300));
}

const rader = (ord: Ord[]) =>
  [...new Set(ord.map((o) => o.topp))].sort((a, b) => a - b).map((t) => ord.filter((o) => o.topp === t).map((o) => o.ord).join(" "));

describe.each([375, 320])("vid %i px", (bredd) => {
  it("Frågornas svarsrad: etiketten och svaret bryts aldrig, och Ändra står efter svaret", async () => {
    await oppna("projekt", bredd);
    const m = await w.utvardera<{
      fonster: number;
      rullar: boolean;
      bredd: number;
      etikett: Ord[];
      svar: Ord[];
      andra: Ord[];
    }>(`(async () => {
      ${VANTA_PA_TYPSNITT}
      ${ORDEN}
      document.querySelectorAll('[hidden]').forEach((e) => e.removeAttribute('hidden'));
      const rad = [...document.querySelectorAll('div')].find((d) => d.children.length === 2
        && d.children[0].tagName === 'SPAN' && d.children[0].textContent === 'Skick vid försäljningen');
      if (!rad) throw new Error('raden Skick vid försäljningen finns inte');
      const varde = rad.children[1];
      const lank = [...varde.querySelectorAll('a')].find((a) => a.textContent === 'Ändra');
      if (!lank) throw new Error('Ändra finns inte på raden');
      // Svarets ord: värdets ord utom länkens, oberoende av hur värdet är
      // uppdelat i element.
      const andraOrd = orden(lank);
      const svar = orden(varde).filter((o) => !andraOrd.some((a) => a.vanster === o.vanster && a.topp === o.topp));
      return {
        fonster: window.innerWidth,
        rullar: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        bredd: rad.getBoundingClientRect().width,
        etikett: orden(rad.children[0]),
        svar,
        andra: andraOrd,
      };
    })()`);
    const bredden = (o: Ord[]) => o.reduce((s, x) => s + (x.hoger - x.vanster), 0);
    console.log(`Frågorna ${bredd} px: etiketten ${rader(m.etikett).join(" / ")} | svaret ${rader(m.svar).join(" / ")} | Ändra rad ${m.andra[0]?.topp}`);
    expect(m.fonster, "förutsättningen: emuleringen gav bredden").toBe(bredd);
    // Förutsättningen: allt på en rad ryms inte, så raden måste brytas någonstans.
    expect(bredden(m.etikett) + bredden(m.svar) + bredden(m.andra), "förutsättningen: raden ryms inte hel").toBeGreaterThan(m.bredd - 3 * 12);
    expect(m.rullar).toBe(false);
    expect(rader(m.etikett), "etiketten på en rad").toEqual(["Skick vid försäljningen"]);
    expect(rader(m.svar), "svaret på en rad").toEqual(["4 – Nästan nytt skick"]);
    const svaretsRad = m.svar[0].topp;
    const andra = m.andra[0];
    expect(andra.topp, "Ändra står inte ovanför svaret").toBeGreaterThanOrEqual(svaretsRad);
    if (andra.topp === svaretsRad) {
      expect(andra.vanster, "Ändra efter svaret på samma rad").toBeGreaterThan(m.svar.at(-1)!.hoger);
    }
    // Och Ändra står inte på etikettens rad före svaret.
    expect(andra.topp === m.etikett[0].topp && andra.topp < svaretsRad, "Ändra inklämd mellan etikett och svar").toBe(false);
  }, 30_000);

  it("kvittolistans rad: räknas med står med sitt belopp, och kvittots summa ryms till höger", async () => {
    await oppna("kvitton", bredd);
    const m = await w.utvardera<{ fonster: number; rullar: boolean; text: string; ord: Ord[]; belopp: Ord[] }>(`(async () => {
      ${VANTA_PA_TYPSNITT}
      ${ORDEN}
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const rad = [...document.querySelectorAll('[data-raknas-med]')].find((p) => p.textContent.startsWith('8'));
      if (!rad) throw new Error('ingen rad med 8 000 kr räknas med');
      const belopp = [...rad.closest('a').querySelectorAll('p')].at(-1);
      return {
        fonster: window.innerWidth,
        rullar: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        text: rad.textContent.replace(/\\u00a0/g, ' '),
        ord: orden(rad),
        belopp: orden(belopp),
      };
    })()`);
    expect(m.fonster, "förutsättningen: emuleringen gav bredden").toBe(bredd);
    // 10 000 kr minus försäkringens 2 000 kr.
    expect(m.text).toBe("8 000 kr räknas med");
    // I 320 px far den två rader: då bryts den mellan talet och orden.
    expect([["8 000 kr räknas med"], ["8 000 kr", "räknas med"]], rader(m.ord).join(" / ")).toContainEqual(rader(m.ord));
    expect(rader(m.belopp)).toEqual(["10 000 kr"]);
    expect(m.belopp.at(-1)!.hoger).toBeLessThanOrEqual(bredd);
    expect(m.rullar).toBe(false);
  }, 30_000);
});

// Hittat på kvittobo.com 2027-01-02: Välj bland dina klipptes till höger vid
// 320 och 344 px. Knapparnas rektanglar jämförs med kortet de står i, och
// texten med sin knapp (scrollWidth).
describe.each([320, 344, 360, 390])("projektets två knappar vid %i px", (bredd) => {
  it("ryms helt i kortet, utan bruten text", async () => {
    await oppna("projekt", bredd);
    const m = await w.utvardera<{ fonster: number; kort: { v: number; h: number }; knappar: { text: string; v: number; h: number; topp: number; rader: number; hojd: number }[] }>(`(async () => {
      ${VANTA_PA_TYPSNITT}
      const lankar = ['Lägg till kvitto', 'Välj bland dina kvitton'].map((t) => {
        const a = [...document.querySelectorAll('a')].find((x) => x.textContent.trim() === t);
        if (!a) throw new Error('knappen ' + t + ' finns inte');
        return a;
      });
      const kort = lankar[0].parentElement.getBoundingClientRect();
      return {
        fonster: window.innerWidth,
        kort: { v: kort.left, h: Math.min(kort.right, document.documentElement.clientWidth) },
        knappar: lankar.map((a) => {
          const r = a.getBoundingClientRect();
          const o = document.createRange();
          const text = [...a.childNodes].find((n) => n.nodeType === 3);
          o.selectNodeContents(text);
          return { text: text.textContent, v: r.left, h: r.right, topp: r.top, rader: o.getClientRects().length, hojd: r.height };
        }),
      };
    })()`);
    console.log(`knapparna ${bredd} px: ${m.knappar.map((k) => `${k.text} ${Math.round(k.v)}–${Math.round(k.h)} topp ${Math.round(k.topp)}`).join(" | ")}`);
    expect(m.fonster).toBe(bredd);
    for (const k of m.knappar) {
      expect(k.v, `${k.text} vänster`).toBeGreaterThanOrEqual(m.kort.v + 15);
      expect(k.h, `${k.text} höger`).toBeLessThanOrEqual(m.kort.h - 15);
      expect(k.rader, `${k.text} på en rad`).toBe(1);
      expect(k.hojd).toBeGreaterThanOrEqual(44);
    }
    if (bredd === 390) expect(m.knappar[0].topp, "bredvid varandra när de ryms").toBe(m.knappar[1].topp);
  }, 30_000);
});
