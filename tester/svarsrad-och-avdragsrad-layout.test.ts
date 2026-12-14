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
    id: X, adress: "Villagatan 1", upplatelseform: "fastighet", tilltradesdatum: datum("2020-01-01"),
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

  it("kvittolistans avdragsrad: räknas med står med sitt belopp, efter avdraget", async () => {
    await oppna("kvitton", bredd);
    const m = await w.utvardera<{ fonster: number; rullar: boolean; text: string; ord: Ord[]; enheten: Ord[] }>(`(async () => {
      ${VANTA_PA_TYPSNITT}
      ${ORDEN}
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const rad = [...document.querySelectorAll('[data-avdragsrad]')].find((p) => p.querySelector('[data-raknas-med]'));
      if (!rad) throw new Error('ingen avdragsrad med räknas med');
      const enheten = rad.querySelector('[data-raknas-med]');
      return {
        fonster: window.innerWidth,
        rullar: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        text: rad.textContent.replace(/\\u00a0/g, ' '),
        ord: orden(rad),
        enheten: orden(enheten),
      };
    })()`);
    console.log(`Kvittolistan ${bredd} px: ${rader(m.ord).map((r) => `"${r}"`).join(" / ")}`);
    expect(m.fonster, "förutsättningen: emuleringen gav bredden").toBe(bredd);
    expect(m.text, "förutsättningen: raden från produktionen").toBe("varav försäkringen 2 000 kr, avgår · 8 000 kr räknas med");
    expect(rader(m.ord).length, "förutsättningen: raden ryms inte på en rad").toBeGreaterThan(1);
    expect(m.rullar).toBe(false);
    // Punkten hör till avdraget: ingen rad börjar med den.
    expect(rader(m.ord).some((r) => r.startsWith("·")), "en rad börjar med punkten").toBe(false);
    // Vid 375 px ryms enheten på en rad, och då står den på en rad: "räknas
    // med" aldrig ensamt. Vid 320 px är textspalten smalare än enheten
    // (uppmätt: "varav" och "försäkringen" står på var sin rad), och där
    // prövas bara att ingenting bryts mitt i ett ord eller ett belopp.
    if (bredd >= 375) {
      expect(rader(m.enheten), "enheten på en rad").toEqual(["8 000 kr räknas med"]);
      expect(rader(m.ord), "räknas med ensamt på en rad").not.toContain("räknas med");
    }
    // Beloppet bryts aldrig – ett brutet ord kastar redan i mätningen.
    expect(rader(m.enheten).some((r) => r.includes("8 000 kr")), "beloppet på en rad").toBe(true);
  }, 30_000);
});
