// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { gorDeklarationenKlar } from "./_klar-deklaration";
import { REGELPARAMETRAR } from "./_hjalp";

// Sedan 2026-12-03 visas underlaget bara bakom en klar deklaration (CLAUDE.md,
// "Deklarationerna"), och sidans väntläge finns inte längre: en obesvarad
// bostadsfråga är en rad i checklistan. Kvar här är beräkningens del – att
// ingenting gissas – och underlagets egna regler för Preliminärt och Återstår.
//
// Ursprungligen: underlaget medan bostadsfrågorna är obesvarade (docs/design.md, Exportvyn,
// "Och sidan väntar på bostadsfrågorna också före försäljningen"; produktspec
// 4.1). Beräkningen kräver svaret och kastar utan det – det står kvar. Sidan
// väntar i stället för att misslyckas: raderna visas, summorna hålls tillbaka,
// och Återstår namnger det som fattas och leder till Frågor om bostaden.
//
// Ingenting gissas. Ett tal visas bara om det är detsamma vilket svaret än
// blir (src/doman/vantande-underlag.ts) – och förutsättningen prövas: med ett
// fall där svaret faktiskt ändrar summorna, annars bevisar likheten ingenting.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  class Omdirigering extends Error {
    constructor(public url: string) {
      super(`NEXT_REDIRECT ${url}`);
    }
  }
  return { db: skapaFalskDatabas(), Omdirigering, inloggad: null as { id: string; email: string } | null };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  redirect: (url: string) => {
    throw new h.Omdirigering(url);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/export",
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "bostad.test" }) }));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }) },
  }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));

import { renderToStaticMarkup } from "react-dom/server";
import ExportSida from "@/app/export/forsaljning/kvitton/page";
import DeklarationSida from "@/app/export/page";
import { sparaFragorOmBostaden } from "@/app/bostaden/fragor/actions";
import FragorSida from "@/app/bostaden/fragor/page";
import { byggK6aExport, VantarPaBostadsfragor, type K6aIndata } from "@/doman/export-k6a";
import { sammaRader, vantandeUnderlag } from "@/doman/vantande-underlag";
import { VANTAR_PA_BOSTADSFRAGOR_TEXT } from "@/doman/export-k6a";
import { formateraKronor, formateraKronorEllerStreck } from "@/lib/format";
import {
  tillDomanBostad,
  tillDomanKostnad,
  tillDomanProjekt,
  tillDomanRegelparameter,
} from "@/lib/doman-fran-db";

const ANNA = "a0000000-0000-4000-8000-000000000091";
const X = "b0000000-0000-4000-8000-000000000091";
const ALTAN = "c0000000-0000-4000-8000-000000000091";
const FONSTER = "c0000000-0000-4000-8000-000000000092";
const FORRAD = "c0000000-0000-4000-8000-000000000093";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const design = () => readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");

/** Beskedet om bostadsfrågorna, ur design.md under Exportvyn. */
// Rubriken läses där regeln om den bor sedan 2026-11-24 (docs/design.md,
// "Bandet och frågan ska heta samma sak": "Bandet ska säga: …"), raden och
// länken ur bandets citat under Exportvyn, som står kvar. Citatets egen rubrik
// läses inte: den bär fortfarande den bortvalda lydelsen. Punkten i regelns
// citat är meningens; bandets rubrik har ingen, som citatet under Exportvyn.
function aterstarRaden(): { rubrik: string; rad: string; lank: string } {
  const r = design().match(/^\*\*Bandet ska säga:\*\* \*"([^"]+?)\.?"\*/m);
  if (!r) throw new Error('design.md saknar "Bandet ska säga:" under "Bandet och frågan ska heta samma sak"');
  const m = design().match(/^> \*\*Vi vet inte om [^*]+\*\*\n> ([^*\n]+?) \*\*([^*]+)\*\*$/m);
  if (!m) throw new Error("design.md saknar raden om bostadsfrågorna under Exportvyn");
  return { rubrik: r[1], rad: m[1], lank: m[2] };
}

/**
 * En såld bostad med en altan (sida 1) och ett fönsterbyte (sida 2) samma år.
 * Altanen ensam ligger under tröskeln; med fönstren passerar året. Svaret om
 * nybyggd avgör alltså om altanen räknas – precis det som inte får gissas.
 *
 * Ett förråd 2024 på 6 000 kr passerar tröskeln ensamt, vilket svaret än
 * blir: det är talet som ska synas redan nu. Utan altanen (medAltan: false)
 * beror summan på sida 1 inte heller av svaret – men sida 2 gör det fortfarande.
 */
/** Ett skäl att ligga under Återstår, utöver det fria kvittot (se tillagg nedan). */
type Tillagg = "fore_tilltradet" | "utan_datum" | "utkast" | "oklassificerad" | "hor_inte_till_bostaden";

function seeda({ nybyggd = null as boolean | null, sald = true, medAltan = true, agarandel = 100 as number | null, kvitton = true, fri = true, till = [] as Tillagg[] } = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: nybyggd, ...(sald ? { forsaljningsdatum: datum("2026-09-15") } : {}),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel });
  db.lagg("projekt", { id: ALTAN, bostad_id: X, namn: "Ny altan", ar: 2025, atgardstyp: "nybyggnad" });
  db.lagg("projekt", { id: FORRAD, bostad_id: X, namn: "Nytt förråd", ar: 2024, atgardstyp: "nybyggnad" });
  db.lagg("projekt", {
    id: FONSTER, bostad_id: X, namn: "Nya fönster", ar: 2025, atgardstyp: "utbytt",
    battre_kvalitet: false, skick_forvarv: 1, skick_forsaljning: 4,
  });
  if (!kvitton) {
    h.inloggad = { id: ANNA, email: "anna@exempel.se" };
    return;
  }
  const kostnader: [string, number, string][] = [
    [FORRAD, 600_000, "2024-04-12"],
    [FONSTER, 900_000, "2025-06-10"],
  ];
  if (medAltan) kostnader.push([ALTAN, 300_000, "2025-05-02"]);
  for (const [projekt, belopp, dag] of kostnader) {
    const k = db.lagg("kostnad", {
      bostad_id: X, leverantor: "Byggmax", totalbelopp: belopp,
      dokumentdatum: datum(dag), betaldatum: datum(dag),
    });
    const rad = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp });
    db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: projekt, andel: 1 });
  }
  // Ett kvitto per tillägg, vart och ett med ett eget skäl. Före tillträdet
  // är kopplat till förrådet, så att det inte också är "utan projekt".
  for (const t of till) {
    if (t === "fore_tilltradet") {
      const k = db.lagg("kostnad", {
        bostad_id: X, leverantor: "Beijer", anteckning: "Virke före tillträdet", totalbelopp: 120_000,
        dokumentdatum: datum("2019-03-01"), betaldatum: datum("2019-03-01"),
      });
      const r = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Virke", belopp: 120_000 });
      db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: FORRAD, andel: 1 });
    } else if (t === "utan_datum") {
      const k = db.lagg("kostnad", {
        bostad_id: X, leverantor: "Byggmax", anteckning: "Skruv utan datum", totalbelopp: 30_000,
        dokumentdatum: null,
      });
      const r = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Skruv", belopp: 30_000 });
      db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: FORRAD, andel: 1 });
    } else if (t === "utkast") {
      db.lagg("kostnad", {
        bostad_id: X, leverantor: null, anteckning: "Fotat kvitto att fylla i", totalbelopp: null,
        dokumentdatum: null, betaldatum: null,
      });
    } else if (t === "oklassificerad") {
      const p = db.lagg("projekt", { bostad_id: X, namn: "Nytt golv", ar: 2025, atgardstyp: null });
      const k = db.lagg("kostnad", {
        bostad_id: X, leverantor: "Golvpoolen", anteckning: "Golv", totalbelopp: 80_000,
        dokumentdatum: datum("2025-09-01"), betaldatum: datum("2025-09-01"),
      });
      const r = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Golv", belopp: 80_000 });
      db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: p.id, andel: 1 });
    } else {
      const k = db.lagg("kostnad", {
        bostad_id: X, leverantor: "Ica", anteckning: "Matkassen", totalbelopp: 50_000,
        dokumentdatum: datum("2025-04-01"), betaldatum: datum("2025-04-01"), arkiverad: true,
      });
      db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Mat", belopp: 50_000 });
    }
  }
  // Ett kvitto utan projekt – det som hamnar under Återstår.
  if (!fri) {
    h.inloggad = { id: ANNA, email: "anna@exempel.se" };
    return;
  }
  const friKvitto = db.lagg("kostnad", {
    bostad_id: X, leverantor: "Bauhaus", anteckning: "Färg till hallen", totalbelopp: 45_000,
    dokumentdatum: datum("2025-08-01"), betaldatum: datum("2025-08-01"),
  });
  db.lagg("kostnadsrad", { kostnad_id: friKvitto.id, artikel: "Färg", belopp: 45_000 });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

async function indata(): Promise<K6aIndata> {
  const k = h.db.klient;
  const bostad = await k.bostad.findUniqueOrThrow({ where: { id: X } });
  return {
    bostad: tillDomanBostad(bostad as never),
    medlemskap: { agarandel: 100 },
    projekt: ((await k.projekt.findMany({ where: { bostad_id: X } })) as never[]).map(tillDomanProjekt),
    kostnader: ((await k.kostnad.findMany({
      where: { bostad_id: X }, include: { rader: { include: { fordelningar: true } } },
    })) as never[]).map(tillDomanKostnad),
    utkast_som_inte_ar_tomma: [],
    regelparametrar: ((await k.regelparameter.findMany()) as never[]).map(tillDomanRegelparameter),
  };
}

/** Underlaget bakom den klara deklarationen. Provet besvarar de frågor som
 *  saknas med svar som inte ändrar något tal. */
async function sidan(): Promise<HTMLDivElement> {
  await gorDeklarationenKlar(h.db, X);
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup(await ExportSida());
  return div;
}

beforeEach(() => seeda());

/** Underlaget för ett av de två möjliga svaren. */
async function svaret(nybyggd: boolean) {
  const i = await indata();
  return byggK6aExport({ ...i, bostad: { ...i.bostad, nybyggd_vid_forvarv: nybyggd, ombildning_fran_hyresratt: false } });
}
const rad = (ex: Awaited<ReturnType<typeof svaret>>, sida: 1 | 2, atgard: string) =>
  (sida === 1 ? ex.sida1 : ex.sida2).rader.find((r) => r.atgard === atgard)!;

describe("ingenting gissas, och ingenting döljs i onödan", () => {
  // Förutsättningen för varje tal som släpps fram: svaret ändrar andra tal i
  // samma underlag. Annars jämför testet två likadana körningar, och likheten
  // bevisar ingenting.
  it("förutsättningen: svaret ändrar altanen, fönstren och båda summorna", async () => {
    const obesvarad = await indata();
    expect(() => byggK6aExport(obesvarad)).toThrow(VantarPaBostadsfragor);
    const nej = await svaret(false);
    const ja = await svaret(true);
    expect([rad(nej, 1, "Ny altan").avdragsgill_del_brutto, rad(ja, 1, "Ny altan").avdragsgill_del_brutto]).toEqual([300_000, 0]);
    expect([rad(nej, 2, "Nya fönster").avdragsgill_del_brutto, rad(ja, 2, "Nya fönster").avdragsgill_del_brutto]).toEqual([540_000, 0]);
    expect([nej.ruta4_brutto, ja.ruta4_brutto]).toEqual([900_000, 600_000]);
    expect([nej.ruta5_brutto, ja.ruta5_brutto]).toEqual([540_000, 0]);
    // Och förrådet är detsamma i båda – det som ska synas.
    expect([rad(nej, 1, "Nytt förråd").avdragsgill_del_brutto, rad(ja, 1, "Nytt förråd").avdragsgill_del_brutto]).toEqual([600_000, 600_000]);
  });

  it("det som är lika visas, det som skiljer sig står som streck", async () => {
    const v = vantandeUnderlag(await indata(), "fastighet", true);
    const tal = (r: { atgard: string; belopp: number | null; avdragsgill: number | null }) => [r.atgard, r.belopp, r.avdragsgill];
    expect(v.sida1.map(tal)).toEqual([
      ["Nytt förråd", 600_000, 600_000],
      ["Ny altan", 300_000, null],
    ]);
    expect(v.sida2.map(tal)).toEqual([["Nya fönster", 900_000, null]]);
    expect(v.ruta4, "summan på sida 1 beror av altanen").toBeNull();
    expect(v.ruta5).toBeNull();
  });

  it("när summan på sida 1 inte beror av svaret visas den, med Förs till", async () => {
    seeda({ medAltan: false });
    // Förutsättningen i det här fallet: svaret ändrar fortfarande sida 2.
    expect([(await svaret(false)).ruta5_brutto, (await svaret(true)).ruta5_brutto]).toEqual([540_000, 0]);
    expect([(await svaret(false)).ruta4_brutto, (await svaret(true)).ruta4_brutto]).toEqual([600_000, 600_000]);
    const v = vantandeUnderlag(await indata(), "fastighet", true);
    expect(v.ruta4).toEqual({ ruta: { etikett: "Förs till K5, ruta 4", belopp: 600_000, avrundat: false }, brutto: 600_000 });
    expect(v.ruta5).toBeNull();
  });

  // Förklaringen under raden följer samma regel som talen. I fallet ovan har
  // bara det ena svaret en förklaring (tröskeln för altanen), så en förklaring
  // ur det andra svaret råkar se rätt ut. Därför också rader där båda svaren
  // har en förklaring, och de skiljer sig.
  it("en förklaring visas bara när den är densamma för båda svaren", async () => {
    const nej = await svaret(false);
    const ja = await svaret(true);
    const altanJa = rad(ja, 1, "Ny altan");
    expect(altanJa.forklaring, "förutsättningen: svaret ger altanen en förklaring").not.toBeNull();
    expect(rad(nej, 1, "Ny altan").forklaring).toBeNull();
    const medForklaring = (r: typeof altanJa, forklaring: string) => ({ ...r, forklaring });
    const a = nej.sida1.rader.map((r) => medForklaring(r, "Föll på tröskeln"));
    const b = ja.sida1.rader.map((r) => medForklaring(r, "Var nybyggd vid förvärvet"));
    expect(sammaRader(a, b, true).map((r) => r.forklaring)).toEqual([null, null]);
    expect(sammaRader(a, a, true).map((r) => r.forklaring)).toEqual(["Föll på tröskeln", "Föll på tröskeln"]);
  });

  // Skyddsnätet: skulle raderna inte motsvara varandra får ingen rad ett tal.
  // Beräkningen kan inte framkalla det, så det prövas med rader från två olika
  // bostäder.
  it("rader som inte motsvarar varandra får inga tal", async () => {
    const nej = await svaret(false);
    const v = sammaRader(nej.sida1.rader, nej.sida1.rader.slice(1), true);
    expect(v.map((r) => [r.belopp, r.avdragsgill, r.individuellt])).toEqual([[null, null, null], [null, null, null]]);
    expect(sammaRader(nej.sida1.rader, nej.sida1.rader, true).map((r) => r.belopp)).toEqual([600_000, 300_000]);
  });
});

describe("väntetexten i beräkningen", () => {
  // Felets egen text (PDF:en, felrapporter) säger samma sak som raden i
  // Återstår – aldrig att något misslyckades.
  it("väntetexten är designens rad, inte ett misslyckande", () => {
    const { rubrik, rad } = aterstarRaden();
    expect(VANTAR_PA_BOSTADSFRAGOR_TEXT).toBe(`${rubrik}. ${rad}`);
  });
});

// Ett underlag utan en enda post skriver ingen nolla (docs/design.md,
// Exportvyn). Uppmätt 2026-11-16 på ett nyskapat konto: "Förs till K6,
// ruta 4 — 0 kr". Lydelsen läses ur design.md.
describe("ett tomt underlag", () => {
  /** Lydelserna i tabellen under Deklarationsresan: "| {namn} | *"…"* |". */
  function tabellrad(namn: string): string {
    const m = design().match(new RegExp(`^\\| ${namn} \\| \\*"([^"]+)"\\* \\|$`, "m"));
    if (!m) throw new Error(`design.md saknar raden "${namn}" i lydelsetabellen`);
    return m[1];
  }

  // Sedan 2026-12-26 har en osåld bostad utan kvitton samma sida som med
  // kvitton: kortet Det du har samlat, med Inga kvitton än, Lägg till kvitto
  // och Markera som såld (docs/design.md, "Före försäljningen", Kristoffer
  // 2026-12-26). Till dess var det ett eget tomt tillstånd utan Markera som
  // såld, och en bostad utan kvitton gick inte att sälja härifrån.
  for (const nybyggd of [false, null]) {
    it(`utan kvitton: Det du har samlat med Inga kvitton än, Lägg till kvitto och Markera som såld, inget tal (nybyggd: ${nybyggd})`, async () => {
      seeda({ kvitton: false, nybyggd, sald: false });
      const s = document.createElement("div");
      s.innerHTML = renderToStaticMarkup(await DeklarationSida());
      const kort = s.querySelector("[data-samlat]");
      if (!kort) throw new Error("kortet Det du har samlat saknas");
      const texter = [...kort.querySelectorAll("h2, p")].map((p) => p.textContent!.replace(/\s+/g, " ").trim());
      expect(texter).toEqual([
        tabellrad("Det samlade kortets rubrik"),
        tabellrad("Antalet utan kvitton"),
        tabellrad("Raden om kvittona utan kvitton"),
        tabellrad("Raden om försäljningen"),
      ]);
      const lankar = [...kort.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href")]);
      expect(lankar).toEqual([
        ["Lägg till kvitto", "/kostnad/nytt"],
        ["Markera som såld", "/forsaljning"],
      ]);
      // Inga summor, ingen K-rad, inga sidrubriker, och inget belopp som
      // står för sig. Meningen om att avdraget blir 0 kr är en förklaring.
      expect(s.textContent).not.toMatch(/Förs till|Summa sida|Sida 1|Sida 2|ruta \d/);
      const belopp = [...s.querySelectorAll("*")].filter((e) => /^[\d\s\u00a0]+(,\d+)? kr$/.test(e.textContent ?? ""));
      expect(belopp.map((e) => e.textContent)).toEqual([]);
      expect(s.querySelectorAll("table")).toHaveLength(0);
    });
  }
});

describe("Frågor om bostaden", () => {
  function rubrikenIDesign(): string {
    const m = design().match(/Sidans rubrik är \*\*"([^"]+)"\*\*/);
    if (!m) throw new Error("design.md saknar sidans rubrik under Exportvyn");
    return m[1];
  }

  it("har designens rubrik, och heter inte försäljning", async () => {
    const div = document.createElement("div");
    div.innerHTML = renderToStaticMarkup(await FragorSida({ searchParams: Promise.resolve({ fran: "export" }) }));
    expect([...div.querySelectorAll("h1")].map((x) => x.textContent)).toEqual([rubrikenIDesign()]);
    expect(div.textContent).not.toMatch(/försäljning/i);
  });

  it("från underlaget leder svaret tillbaka dit, även för en såld bostad", async () => {
    const f = new FormData();
    f.set("forsta_agare", "nej");
    f.set("nasta", "export");
    await expect(sparaFragorOmBostaden({}, f)).rejects.toThrow("NEXT_REDIRECT /export");
    expect(h.db.tabell("bostad")[0].nybyggd_vid_forvarv).toBe(false);
  });

  it("ett okänt nasta-värde styr ingenting – den sålda bostaden går vidare i flödet", async () => {
    const f = new FormData();
    f.set("forsta_agare", "nej");
    f.set("nasta", "https://exempel.se");
    // Fönstren har sitt skick; nästa steg som gäller är andelen.
    await expect(sparaFragorOmBostaden({}, f)).rejects.toThrow("NEXT_REDIRECT /forsaljning/andel");
  });
});

// docs/design.md, Exportvyn: "Men dämpningen är ett ord som fattas" (2026-11-24).
// Ett dämpat Förs till-tal bär ordet i samma element som beloppet. Två
// orsaker till 2026-12-03 – den ena, obesvarade bostadsfrågor, ger sedan dess
// inget underlag – och ordet ska försvinna när de är borta –
// en varning som alltid står där slutar betyda något. Ordet läses ur
// design.md, inne i provet.
/** Ett kvitto med svaret "Räkna inte med det": inte under Återstår, men i
 *  den hopfällda raden Räknas inte med (docs/design.md, "Återstår"). */
function bortvalt(s: HTMLElement, namn: string): void {
  const aterstar = s.querySelector("#aterstar");
  expect(aterstar?.textContent ?? "", `"${namn}" står inte under Återstår`).not.toContain(namn);
  const rad = [...s.querySelectorAll("[data-raknas-inte-med] li")].find((l) => l.textContent?.includes(namn));
  if (!rad) throw new Error(`"${namn}" står inte under Räknas inte med`);
}

describe("ett tal som inte är färdigt säger det vid talet", () => {
  function ordet(): string {
    const m = design().match(/följs av \*\*([^*]+)\*\* i samma element/);
    if (!m) throw new Error('design.md saknar "följs av **…** i samma element" under Exportvyn');
    return m[1];
  }
  /** Elementet som bär summans belopp: det vars hela text är ett belopp i
   *  kronor, med eller utan ett ord framför, i samma avsnitt som underraden. */
  function summan(s: HTMLElement, underrad: string): string {
    const rad = [...s.querySelectorAll("p")].find((p) => p.textContent === underrad);
    if (!rad) throw new Error(`underraden "${underrad}" finns inte`);
    const avsnitt = rad.closest("section");
    if (!avsnitt) throw new Error(`underraden "${underrad}" ligger inte i ett avsnitt`);
    const tal = [...avsnitt.querySelectorAll("span")].filter((e) => /^(\p{L}+ )?[\d\s]+ kr$/u.test((e.textContent ?? "").replace(/\u00a0/g, " ")));
    expect(tal, `ett belopp vid "${underrad}"`).toHaveLength(1);
    return (tal[0].textContent ?? "").replace(/\u00a0/g, " ");
  }
  const SIDA1 = "Summa sida 1 – grundförbättringar";
  const SIDA2 = "Summa sida 2 – avdragsgill del efter förslitning";

  // Sedan 2026-12-16 har en klar deklaration ett svar pa varje kvitto som
  // kan andra talen, och svaret "Räkna inte med det" slacker ordet
  // (docs/design.md, "Kvittona efter försäljningen", beslutat av
  // Kristoffer). Till dess stod ordet har framfor beloppet. Ordet vid ett
  // kvitto som kan andra talen provas renderat i kvittofragor-sidan.test.ts.
  // Sedan 2026-12-26 står ett bortvalt kvitto inte under Återstår utan i
  // den hopfällda raden Räknas inte med (docs/design.md, "Återstår",
  // Kristoffer 2026-12-26). Till dess stod det kvar under Återstår med
  // "· räknas inte med" efter skälet.
  it("något med svaret Räkna inte med det: beloppet står ensamt, och kvittot står under Räknas inte med, inte under Återstår", async () => {
    seeda({ nybyggd: false });
    const s = await sidan();
    bortvalt(s, "Färg till hallen");
    for (const u of [SIDA1, SIDA2]) expect(summan(s, u)).toMatch(/^\d[\d ]* kr$/);
    expect(s.textContent).not.toContain(ordet());
  });

  it("båda borta: beloppet står ensamt, och ordet finns inte på sidan", async () => {
    seeda({ nybyggd: false, fri: false });
    const s = await sidan();
    for (const u of [SIDA1, SIDA2]) expect(summan(s, u)).toMatch(/^\d[\d ]* kr$/);
    expect(s.textContent).not.toContain(ordet());
  });
});

// docs/design.md, "Preliminärt följer bara de skäl som kan ändra talen"
// (2026-11-24). Varje skäl i tabellen prövas ensamt, med bostadsfrågorna
// besvarade och utan det fria kvittot, så att skälet är det enda under
// Återstår. Förutsättningen prövas i varje fall: raden står under Återstår
// med sitt skäl – annars säger ett uteblivet ord ingenting.
//
// Dämpningen följer samma villkor som ordet sedan 2026-11-24 ("Dämpningen
// följer samma villkor som ordet"). Provet läser dämpningen på klassen
// (text-text-sekundar), alltså i koden och inte mätt, och varje läsning av
// summan kräver att färgen och ordet säger samma sak – så att ett tal som
// dämpas utan ord, eller bär ord utan dämpning, fäller vilket fall som helst.
describe("Preliminärt följer bara det som kan ändra talen", () => {
  function ordet(): string {
    const m = design().match(/följs av \*\*([^*]+)\*\* i samma element/);
    if (!m) throw new Error('design.md saknar "följs av **…** i samma element" under Exportvyn');
    return m[1];
  }
  function summan(s: HTMLElement): { text: string; dampad: boolean } {
    const rad = [...s.querySelectorAll("p")].find((p) => p.textContent === "Summa sida 1 – grundförbättringar");
    if (!rad) throw new Error("underraden för sida 1 finns inte");
    const tal = [...rad.closest("section")!.querySelectorAll("span")].filter((e) =>
      /^(\p{L}+ )?[\d\s]+ kr$/u.test((e.textContent ?? "").replace(/\u00a0/g, " ")),
    );
    expect(tal, "ett belopp vid sida 1").toHaveLength(1);
    const text = (tal[0].textContent ?? "").replace(/\u00a0/g, " ");
    const dampad = tal[0].classList.contains("text-text-sekundar");
    expect(dampad, `färgen och ordet säger samma sak: "${text}"`).toBe(text.startsWith(`${ordet()} `));
    return { text, dampad };
  }
  /** Raden under Återstår med namnet, och skälet under den. */
  function aterstarSkal(s: HTMLElement, namn: string): string {
    const li = [...s.querySelectorAll("li")].find((l) => l.textContent?.includes(namn));
    if (!li) throw new Error(`"${namn}" står inte under Återstår`);
    return li.textContent ?? "";
  }

  const MED_ORDET: [string, Tillagg, string, string][] = [
    ["kvitto utan datum", "utan_datum", "Skruv utan datum", "Saknar datum"],
    ["utkast", "utkast", "Fotat kvitto att fylla i", "Saknar belopp"],
  ];
  // Ett projekt som vantar pa sina fragor ar sedan 2026-12-16 en fraga i
  // deklarationen, och underlaget bakom en klar deklaration har inget sadant
  // (CLAUDE.md, "Kvittona efter försäljningen"). Till dess stod det har med
  // ordet och dampningen.
  it("projekt som väntar på frågor: deklarationen är inte klar, och underlaget visas inte", async () => {
    seeda({ nybyggd: false, fri: false, till: ["oklassificerad"] });
    await expect(sidan()).rejects.toThrow("/export/forsaljning");
  });
  // Med svaret "Räkna inte med det" – som en klar deklaration har – ar
  // talen fardiga sedan 2026-12-16 (se ovan). Till dess stod ordet vid
  // talet och talet var dampat.
  for (const [namn, till, rad, skal] of MED_ORDET) {
    it(`${namn} med svaret Räkna inte med det: inget ord, odämpat, och kvittot står under Räknas inte med`, async () => {
      seeda({ nybyggd: false, fri: false, till: [till] });
      const s = await sidan();
      bortvalt(s, rad);
      void skal;
      const t = summan(s);
      expect(t.text).toMatch(/^\d[\d ]* kr$/);
      expect(t.dampad).toBe(false);
    });
  }
  // Kvitto utan projekt prövas ensamt i blocket ovan ("något under
  // Återstår"). Obesvarade bostadsfrågor ger sedan 2026-12-03 inget underlag.

  it("kvitto före tillträdet: talet är färdigt och ser färdigt ut – odämpat, ordlöst, och raden står kvar under Återstår", async () => {
    seeda({ nybyggd: false, fri: false, till: ["fore_tilltradet"] });
    const s = await sidan();
    expect(aterstarSkal(s, "Virke före tillträdet"), "förutsättningen: raden står under Återstår").toContain(
      "Daterat före köpet",
    );
    const t = summan(s);
    expect(t.text).toMatch(/^\d[\d ]* kr$/);
    expect(t.dampad, "ett färdigt tal dämpas inte").toBe(false);
    expect(s.textContent).not.toContain(ordet());
  });

  it("kvitto markerat Hör inte till bostaden: inget ord, och ingenting under Återstår", async () => {
    seeda({ nybyggd: false, fri: false, till: ["hor_inte_till_bostaden"] });
    const s = await sidan();
    expect(s.textContent).not.toContain("Matkassen");
    const t = summan(s);
    expect(t.text).toMatch(/^\d[\d ]* kr$/);
    expect(t.dampad).toBe(false);
    expect(s.textContent).not.toContain(ordet());
  });

  // Fallet en naiv lösning tappar: ett skäl som inte ger ordet får inte
  // släcka ett som gör det, oavsett ordningen under Återstår. Sedan
  // 2026-12-16 har varje sadant kvitto svaret "Räkna inte med det" i en
  // klar deklaration, och da ar talen fardiga i alla tre blandningarna.
  // Ordningen provas utan svaret i kvittofragor.test.ts (arPreliminart).
  for (const [namn, till, fri] of [
    ["före tillträdet och utan projekt", ["fore_tilltradet"], true],
    ["före tillträdet och utan datum", ["fore_tilltradet", "utan_datum"], false],
    ["utan datum och före tillträdet", ["utan_datum", "fore_tilltradet"], false],
  ] as [string, Tillagg[], boolean][]) {
    it(`blandningen ${namn}, med svaret Räkna inte med det: varken ordet eller dämpningen`, async () => {
      seeda({ nybyggd: false, fri, till });
      const s = await sidan();
      expect(aterstarSkal(s, "Virke före tillträdet"), "förutsättningen").toContain("Daterat före köpet");
      expect(s.querySelectorAll("[data-raknas-inte-med] li"), "förutsättningen: det andra kvittot är bortvalt").toHaveLength(1);
      const t = summan(s);
      expect(t.text).toMatch(/^\d[\d ]* kr$/);
      expect(t.dampad).toBe(false);
    });
  }

  it("inledningen över Återstår är designens mening, utan ett än", async () => {
    const m = design().match(/\*\*Meningen lyder därför \*"([^"]+)"\*\*\*/);
    if (!m) throw new Error('design.md saknar "Meningen lyder därför *"…"*" under Återstår');
    seeda({ nybyggd: false, fri: false, till: ["fore_tilltradet"] });
    const s = await sidan();
    const rubrik = [...s.querySelectorAll("p")].find((p) => p.textContent === "Återstår");
    if (!rubrik) throw new Error("rubriken Återstår finns inte");
    expect(rubrik.nextElementSibling?.textContent).toBe(m[1]);
  });
});
