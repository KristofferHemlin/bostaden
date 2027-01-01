// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Deklarationens frågor i ny form (docs/design.md, "Checklistan", beslutat av
// Kristoffer 2026-12-16): ingenting i frågorna, reglerna eller beräkningen
// ändras – bara hur de visas och nås. Det här provet håller det:
//
// 1. Varje fråga nås via "Svara på frågorna", i checklistans ordning, och en
//    fråga i taget tar slut på deklarationen när ingen återstår.
// 2. Frågor som besvaras där sparas genom samma serveråtgärder som förut, med
//    de fält formuläret renderar. En fråga med en egen sida öppnar sidan, med
//    vägen tillbaka till frågorna.
// 3. När allt är besvarat är deklarationerna klara, och hela vyn – frågor,
//    fakta och underlag – är densamma som när svaren skrevs direkt.
// 4. Varje besvarad fråga nås via "Ändra", och leder tillbaka till checklistan.
//
// Anna köpte 2019, sålde hälften till Doris 2024-03-01 och hela bostaden
// 2026-06-01. Hon har två deklarationer, och tillsammans ställer de varje
// sorts fråga utom samma del, som prövas i samma-del-sidor.test.ts.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  class Omdirigering extends Error {
    constructor(public url: string) {
      super(`NEXT_REDIRECT ${url}`);
    }
  }
  return { db: skapaFalskDatabas({ forslagForAlla: true }), Omdirigering, inloggad: null as { id: string; email: string } | null };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new h.Omdirigering(url);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/export",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "bostad.test" }) }));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fragansId, ordnadeFragor } from "@/app/export/checklista";
import DelforsaljningSida from "@/app/export/delforsaljning/[id]/page";
import { sparaSkickVidDelforsaljning } from "@/app/export/delforsaljning-actions";
import {
  sparaArbeteForeForsaljningen,
  sparaBidrag,
  sparaForsaljningspriset,
  sparaForsaljningsutgifter,
  sparaKopkostnader,
  sparaRedanDeklarerad,
} from "@/app/export/deklaration-actions";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import { sparaSkickForsaljning } from "@/app/forsaljning/skick/actions";
import SkickForsaljningSida from "@/app/forsaljning/skick/page";
import { nastaFragansAdress } from "@/app/export/svarsvag";
import { lasDesign, lydelseITabellrad } from "./_designtabell";
import SvaraSida from "@/app/export/svara/[deklaration]/page";
import type { Deklaration } from "@/doman/deklarationer";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { deklarationensAdress, svaraAdress, tolkaTillbaka } from "@/lib/tillbaka";

const ANNA = "a0000000-0000-4000-8000-0000000000f1";
const DORIS = "a0000000-0000-4000-8000-0000000000f2";
const X = "b0000000-0000-4000-8000-0000000000f1";
const INBJUDAN = "c0000000-0000-4000-8000-0000000000f1";
const SALDE = "d0000000-0000-4000-8000-0000000000f1";
const PROJ = "e0000000-0000-4000-8000-0000000000f1";
const EFTER = "f0000000-0000-4000-8000-0000000000f1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function kvitto(id: string | undefined, dag: string, belopp: number) {
  const k = h.db.lagg("kostnad", {
    ...(id ? { id } : {}), bostad_id: X, leverantor: "Målarfirman", totalbelopp: belopp,
    dokumentdatum: datum(dag), betaldatum: datum(dag),
  });
  const rad = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Fasadmålning", belopp });
  h.db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: PROJ, andel: 1 });
}

beforeEach(async () => {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("anvandare", { id: DORIS, epost: "doris@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Kvarnvägen 3", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"),
    forsaljningsdatum: datum("2026-06-01"), forsaljningspris: 400_000_000n, kopeskilling: 300_000_000n,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 50 });
  db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 50 });
  db.lagg("inbjudan", { id: INBJUDAN, bostad_id: X, epost: "doris@exempel.se", inbjuden_av: ANNA, agarandel: 50, status: "accepterad" });
  db.lagg("agarperiod", { bostad_id: X, anvandare_id: ANNA, fran: datum("2019-06-01"), andel: 100, forvarvssatt: "samma_dag" });
  db.lagg("agarperiod", {
    id: SALDE, bostad_id: X, anvandare_id: ANNA, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50,
    forvarvssatt: "salde_del", redan_deklarerad: false, forsaljningsutgifter: 0n,
  });
  db.lagg("agarperiod", {
    bostad_id: X, anvandare_id: DORIS, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "kop",
    inkopspris: 150_000_000n,
  });
  db.lagg("projekt", { id: PROJ, bostad_id: X, namn: "Fasad", ar: 2022, atgardstyp: "utbytt", skick_forvarv: 0, battre_kvalitet: false, erhallet_bidrag: 0 });
  kvitto(undefined, "2022-05-01", 2_000_000);
  // Daterat efter försäljningen (CLAUDE.md, "Försäljningsgränsen").
  kvitto(EFTER, "2026-07-01", 1_000_000);
  db.lagg("skick_delforsaljning", { projekt_id: PROJ, anvandare_id: ANNA, datum: datum("2024-03-01"), skick: 5 });
  await gorDeklarationenKlar(db, X);
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
});

// ---------------------------------------------------------------------------

const vyn = () => hamtaDeklarationerna(X, ANNA, 50);
const bigint = (_k: string, v: unknown) => (typeof v === "bigint" ? `${v}n` : v);
const ogonblick = async () => JSON.stringify(await vyn(), bigint);
const slugg = (d: Pick<Deklaration, "slag" | "id">) => (d.slag === "slut" ? "forsaljning" : d.id);

const bostaden = () => h.db.tabell("bostad")[0];
const anna = () => h.db.tabell("medlemskap").find((m) => m.anvandare_id === ANNA)!;
const salde = () => h.db.tabell("agarperiod").find((p) => p.id === SALDE)!;
const fasaden = () => h.db.tabell("projekt").find((p) => p.id === PROJ)!;
const doris = () => h.db.tabell("agarperiod").find((p) => p.anvandare_id === DORIS)!;
const efter = () => h.db.tabell("kostnad").find((k) => k.id === EFTER)!;

/** Var varje svar ligger, sa att det gar att tomma och skriva tillbaka. */
type Falt = { rad: () => Record<string, unknown>; falt: string };
const SVARENS_FALT: Record<string, Falt[]> = {
  tilltrade: [{ rad: bostaden, falt: "kopeskilling" }],
  kopkostnader: [{ rad: bostaden, falt: "kopkostnader" }],
  forsta_agaren: [{ rad: bostaden, falt: "nybyggd_vid_forvarv" }],
  andelar: [{ rad: anna, falt: "bekraftad_andel" }],
  // Delförsäljningens pris är köparens inköpspris (CLAUDE.md, "Datum och pris
  // för en delförsäljning är ett tal i två deklarationer").
  datum_pris: [
    { rad: bostaden, falt: "forsaljningspris" },
    { rad: doris, falt: "inkopspris" },
  ],
  utgifter: [
    { rad: bostaden, falt: "forsaljningsutgifter" },
    { rad: salde, falt: "forsaljningsutgifter" },
  ],
  redan_deklarerad: [{ rad: salde, falt: "redan_deklarerad" }],
  skick: [{ rad: fasaden, falt: "skick_forsaljning" }],
  arbete_fore_forsaljning: [{ rad: efter, falt: "arbete_fore_forsaljning" }],
  bidrag: [{ rad: fasaden, falt: "erhallet_bidrag" }],
};

/** Tommer varje svar och ger en funktion som skriver tillbaka en fragas. */
function tomAllaSvar() {
  const sparat = new Map<Falt, unknown>();
  for (const falt of Object.values(SVARENS_FALT).flat()) {
    sparat.set(falt, falt.rad()[falt.falt]);
    falt.rad()[falt.falt] = null;
  }
  const skickDel = h.db.tabell("skick_delforsaljning").splice(0);
  return {
    skickDel,
    aterstall: (nyckel: string) => {
      for (const falt of SVARENS_FALT[nyckel] ?? []) falt.rad()[falt.falt] = sparat.get(falt);
    },
  };
}

function dom(html: string): HTMLElement {
  const d = document.createElement("div");
  d.innerHTML = html;
  return d;
}

/** Sidan, eller omdirigeringens adress. */
async function svaraSidan(d: string, sok: { av?: string; kvar?: string; fraga?: string } = {}) {
  try {
    const el = await SvaraSida({ params: Promise.resolve({ deklaration: d }), searchParams: Promise.resolve(sok) });
    return { sida: dom(renderToStaticMarkup(el as ReactElement)), dit: null as string | null };
  } catch (e) {
    if (e instanceof h.Omdirigering) return { sida: null, dit: e.url };
    throw e;
  }
}

/** Formularets falt som det renderas, med svaret ovanpa. */
function formular(form: Element, svar: Record<string, string>): FormData {
  const fd = new FormData();
  for (const input of form.querySelectorAll("input[name]")) {
    const i = input as HTMLInputElement;
    fd.set(i.name, i.value);
  }
  for (const [k, v] of Object.entries(svar)) fd.set(k, v);
  return fd;
}

/** Svarar pa fragan genom formularet som renderades, med samma atgard som
 *  komponenten anvander. Ger atgardens svar, eller null for en sida. */
async function svaraIFormularet(sida: HTMLElement, deklaration: string): Promise<string | null> {
  // Frågan om bidrag har inget formulär i första steget: Nej sparas direkt.
  if (sida.querySelector('[data-svar="bidrag"]')) {
    const fd = new FormData();
    fd.set("deklaration", deklaration);
    fd.set("svar", "nej");
    const r = await sparaBidrag({}, fd);
    expect(r.fel).toBeUndefined();
    return "bidrag";
  }
  const form = sida.querySelector("form");
  if (!form) return null;
  const slag = form.getAttribute("data-svar") ?? (form.querySelector('input[name="projekt_id"]') ? "skick_del" : "");
  const r =
    slag === "utgifter"
      ? await sparaForsaljningsutgifter({}, formular(form, { forsaljningsutgifter: "0" }))
      : slag === "kopkostnader"
        ? await sparaKopkostnader({}, formular(form, { kopkostnader: "0" }))
        : slag === "redan_deklarerad"
          ? await sparaRedanDeklarerad({}, formular(form, { redan_deklarerad: "nej" }))
          : slag === "arbete_fore_forsaljning"
            ? await sparaArbeteForeForsaljningen({}, formular(form, { arbete_fore_forsaljning: "ja" }))
            : slag === "skick_del"
              ? await sparaSkickVidDelforsaljning({}, formular(form, { skick: "5" }))
              : slag === "pris"
                ? await sparaForsaljningspriset({}, formular(form, { forsaljningspris: "4 000 000" }))
              : (() => {
                  throw new Error(`okänt formulär: ${form.outerHTML.slice(0, 200)}`);
                })();
  expect(r.fel, `${slag}: ${r.fel}`).toBeUndefined();
  return slag;
}

// ---------------------------------------------------------------------------

describe("en fråga i taget nås, sparar som förut och gör deklarationerna klara", () => {
  it("förutsättningen: båda deklarationerna är klara, och tillsammans ställer de varje sorts fråga", async () => {
    const vy = await vyn();
    expect(vy.deklarationer.map((d) => `${d.slag} ${d.lage}`).sort()).toEqual(["del klar", "slut klar"]);
    const nycklar = new Set(vy.deklarationer.flatMap((d) => d.fragor.map((f) => f.nyckel)));
    expect([...nycklar].sort()).toEqual(Object.keys(SVARENS_FALT).concat("skick").filter((v, i, a) => a.indexOf(v) === i).sort());
  });

  it("varje fråga nås via Svara på frågorna, i checklistans ordning, och svaren ger samma deklarationer", async () => {
    const fore = await ogonblick();
    const { aterstall } = tomAllaSvar();

    // Alla frågor är obesvarade: förutsättningen för att flödet prövar dem alla.
    const tomma = await vyn();
    for (const d of tomma.deklarationer) {
      // Undantaget: andelen i delförsäljningen frågar bara om andelen är
      // angiven, och den tas inte bort här – hela underlaget hänger på den.
      const besvarade = d.fragor.filter((f) => f.besvarad).map((f) => f.nyckel);
      expect(besvarade, `${d.slag}: besvarade`).toEqual(d.slag === "del" ? ["andelar"] : []);
      expect(d.kvar).toBeGreaterThan(0);
    }

    const sett: string[] = [];
    const slagen = new Set<string>();
    for (const forst of tomma.deklarationer) {
      const av = (await vyn()).deklarationer.find((x) => x.id === forst.id)!.kvar;
      for (let steg = 1; ; steg++) {
        expect(steg, "flödet tar aldrig slut").toBeLessThan(30);
        const d = (await vyn()).deklarationer.find((x) => x.id === forst.id)!;
        const { sida, dit } = await svaraSidan(slugg(d), { av: String(av) });
        const vantad = ordnadeFragor(d).find((f) => !f.besvarad);
        if (dit !== null && vantad === undefined) {
          // Ingen fråga kvar: tillbaka till deklarationen.
          expect(d.kvar).toBe(0);
          expect(dit).toBe(deklarationensAdress(d));
          break;
        }
        if (dit !== null) {
          // Andelen, samma del och skicket öppnas direkt, utan ett extra
          // Svara (beslutat av Kristoffer 2026-12-27), med vägen tillbaka
          // till frågorna. En obesvarad andel sparas i inställningarna.
          expect(["andelar", "samma_del", "skick"], `${d.slag}, steg ${steg}: ${dit}`).toContain(vantad!.nyckel);
          if (!dit.startsWith("/installningar")) {
            expect(dit, vantad!.nyckel).toContain(`tillbaka=${encodeURIComponent(svaraAdress(d, av, d.kvar))}`);
          }
          sett.push(`${d.slag}:${vantad!.nyckel}`);
          slagen.add("direkt");
          aterstall(vantad!.nyckel);
          continue;
        }
        if (vantad === undefined) throw new Error(`${d.slag}: sidan visas utan en obesvarad fråga`);
        const id = sida!.querySelector("[data-en-fraga]")?.getAttribute("data-en-fraga");
        expect(id, `${d.slag}, steg ${steg}`).toBe(fragansId(vantad));
        expect(sida!.querySelector("[data-fraga-nr]")?.textContent).toBe(`Fråga ${av - d.kvar + 1} av ${av}`);
        sett.push(`${d.slag}:${vantad.nyckel}`);

        const slag = await svaraIFormularet(sida!, d.id);
        if (slag !== null) {
          slagen.add(slag);
          continue;
        }
        // En egen sida: knappen öppnar den, med vägen tillbaka till frågorna.
        const href = sida!.querySelector("[data-en-fraga] a")?.getAttribute("href") ?? "";
        expect(href, vantad.nyckel).not.toBe("");
        slagen.add("sida");
        // Tillträdet och en obesvarad andel sparas i inställningarna, som förut
        // (docs/design.md, "Checklistan", "En fråga i taget").
        if (vantad.nyckel !== "tilltrade" && vantad.nyckel !== "andelar") {
          expect(href, vantad.nyckel).toContain(`tillbaka=${encodeURIComponent(svaraAdress(d, av, d.kvar))}`);
        }
        // Svaret ges på sidan, som inte har ändrats – här skrivs det tillbaka.
        aterstall(vantad.nyckel);
      }
    }

    // Varje sorts svar prövades, och varje fråga i båda deklarationerna nåddes.
    expect([...slagen].sort()).toEqual(
      ["arbete_fore_forsaljning", "bidrag", "direkt", "kopkostnader", "pris", "redan_deklarerad", "sida", "skick_del", "utgifter"].sort(),
    );
    expect(sett).toContain("del:skick");
    expect(sett).toContain("slut:skick");
    expect(sett).toContain("slut:arbete_fore_forsaljning");
    // Samma deklarationer, frågor, fakta och underlag som innan svaren tömdes.
    expect(await ogonblick()).toBe(fore);
  });

  // docs/design.md, "En räknare på alla frågor" (Kristoffer 2027-01-01).
  it("gav det förra svaret nya frågor växer antalet i adressen, så att numret går framåt", async () => {
    tomAllaSvar();
    const kvar = (await vyn()).deklarationer.find((d) => d.slag === "slut")!.kvar;
    // Hon lämnade fråga 3 av kvar+2 med lika många kvar som nu.
    const { dit } = await svaraSidan("forsaljning", { av: String(kvar + 2), kvar: String(kvar) });
    expect(dit).toBe(`/export/svara/forsaljning?av=${kvar + 3}`);
    const { sida } = await svaraSidan("forsaljning", { av: String(kvar + 3) });
    expect(sida!.querySelector("[data-fraga-nr]")?.textContent).toBe(`Fråga 4 av ${kvar + 3}`);
    // Utan nya frågor går hon rakt på nästa.
    const utan = await svaraSidan("forsaljning", { av: String(kvar + 2), kvar: String(kvar + 1) });
    expect(utan.sida!.querySelector("[data-fraga-nr]")?.textContent).toBe(`Fråga 3 av ${kvar + 2}`);
  });

  // docs/design.md, "Ingen tom skärm mellan två frågor" (Kristoffer 2027-01-01).
  it("Svara på frågorna leder dit en fråga i taget hade skickat henne, utan omdirigering", async () => {
    const knappen = async () => {
      const el = await SlutforsaljningSida({ searchParams: Promise.resolve({}) });
      return dom(renderToStaticMarkup(el as ReactElement)).querySelector("[data-svara-pa-fragorna]")!.getAttribute("href")!;
    };
    // Bara skicket är kvar: det har en egen sida.
    fasaden().skick_forsaljning = null;
    const kvar = async () => (await vyn()).deklarationer.find((d) => d.slag === "slut")!.fragor.filter((f) => !f.besvarad).map((f) => f.nyckel);
    expect(await kvar()).toEqual(["skick"]);
    const { dit } = await svaraSidan("forsaljning", { av: "1" });
    expect(dit, "förutsättningen: frågan i taget skickar vidare").toMatch(/^\/forsaljning\/skick\?/);
    expect(await knappen()).toBe(dit);
    // Är utgifterna först leder knappen till frågan i taget, som inte skickar vidare.
    bostaden().forsaljningsutgifter = null;
    expect(await knappen()).toBe("/export/svara/forsaljning?av=2");
    expect((await svaraSidan("forsaljning", { av: "2" })).dit).toBeNull();
    // Och Nästa där går direkt till skicket, med samma nummer i raden.
    const vy = await vyn();
    const slut = vy.deklarationer.find((d) => d.slag === "slut")!;
    const utgifter = slut.fragor.find((f) => f.nyckel === "utgifter")!;
    bostaden().forsaljningsutgifter = 0n;
    expect(nastaFragansAdress(slut, vy, utgifter, 2)).toBe((await svaraSidan("forsaljning", { av: "2", kvar: "2" })).dit);
  });

  it("skicket för en såld andel: arbetet, dagen i rubriken, svaret från köpet och hjälpen", async () => {
    h.db.tabell("skick_delforsaljning").splice(0);
    const cell = (rad: string) => lydelseITabellrad(lasDesign(), rad).slice(2, -2);
    const { sida } = await svaraSidan(SALDE, { av: "1" });
    expect(sida!.querySelectorAll("h1")).toHaveLength(1);
    expect(sida!.querySelector("h1")!.textContent).toBe(cell("Frågan om skicket när andelen såldes"));
    expect(sida!.querySelector("legend")!.textContent).toMatch(/^FasadHur var skicket/);
    expect(sida!.querySelector("[data-skick-vid-kop]")!.textContent).toBe("När du köpte: 0 – Mycket dåligt skick");
    expect(sida!.querySelector("[data-hjalpruta]")!.textContent).toBe(cell("Hjälpen till skicket när andelen såldes, Sara"));
    // Utan ett svar från köpet står raden inte där.
    fasaden().skick_forvarv = null;
    expect((await svaraSidan(SALDE, { av: "1" })).sida!.querySelector("[data-skick-vid-kop]")).toBeNull();
  });

  it("varje besvarad fråga nås via Ändra, och Ändra leder tillbaka till checklistan", async () => {
    const vy = await vyn();
    for (const d of vy.deklarationer) {
      const adress = deklarationensAdress(d);
      const el =
        d.slag === "slut"
          ? await SlutforsaljningSida({ searchParams: Promise.resolve({ fragor: "1" }) })
          : await DelforsaljningSida({ params: Promise.resolve({ id: d.id }), searchParams: Promise.resolve({ fragor: "1" }) });
      const lista = dom(renderToStaticMarkup(el as ReactElement));
      const rader = [...lista.querySelectorAll("li[data-besvarad]")];
      // Varje fråga står besvarad i listan, med sin Ändra-länk.
      expect(rader.length, `${d.slag}: besvarade rader`).toBe(d.fragor.length);
      for (const f of ordnadeFragor(d)) {
        const rad = rader.shift()!;
        expect(rad.getAttribute("data-fraga")).toBe(f.nyckel);
        const lank = rad.querySelector("a");
        expect(lank?.textContent).toBe("Ändra");
        const href = lank!.getAttribute("href")!;
        if (href.startsWith("/export/svara/")) {
          // En fråga som besvaras i en fråga i taget: just den frågan.
          expect(href).toBe(`${svaraAdress(d)}?fraga=${encodeURIComponent(fragansId(f))}`);
          const { sida, dit } = await svaraSidan(slugg(d), { fraga: fragansId(f) });
          expect(dit).toBeNull();
          expect(sida!.querySelector("[data-en-fraga]")?.getAttribute("data-en-fraga")).toBe(fragansId(f));
          expect(sida!.querySelector("form, [data-svar]"), f.nyckel).not.toBeNull();
          // Ingen "Fråga N av M" när hon ändrar ett svar.
          expect(sida!.querySelector("[data-fraga-nr]")).toBeNull();
        } else if (f.nyckel !== "tilltrade" && f.nyckel !== "andelar") {
          // Tillträdet och andelen ändras i inställningarna. Ett bedömt skick
          // ändras sedan 2026-12-23 i skickfrågan och leder tillbaka hit; till
          // dess på projektets sida, utan väg tillbaka.
          expect(href, f.nyckel).toContain(`tillbaka=${encodeURIComponent(adress)}`);
        }
      }
    }
  });

  // Svaret under en besvarad fråga (docs/design.md, "Svaret under frågan").
  it("besvarade rader visar svaret, och kvittoraden antalet och Visa", async () => {
    const el = await SlutforsaljningSida({ searchParams: Promise.resolve({ fragor: "1" }) });
    const lista = dom(renderToStaticMarkup(el as ReactElement));
    const svar = (nyckel: string) =>
      lista.querySelector(`li[data-fraga="${nyckel}"] [data-svaret]`)?.textContent?.replace(/[\u00a0\u202f]/g, " ") ?? null;
    expect(svar("tilltrade")).toBe("2019-06-01 · 3 000 000 kr");
    expect(svar("kopkostnader")).toBe("0 kr");
    expect(svar("forsta_agaren")).toBe("Nej");
    expect(svar("andelar")).toBe("50 %");
    expect(svar("datum_pris")).toBe("2026-06-01 · 4 000 000 kr");
    expect(svar("utgifter")).toBe("0 kr");
    expect(svar("arbete_fore_forsaljning")).toBe("Ja");
    expect(svar("bidrag")).toBe("Nej");
    expect(svar("skick")).toBe("0 Mycket dåligt skick → 0 Mycket dåligt skick");
    const kvitton = lista.querySelector('[data-fraga="kvitton"]')!;
    expect(kvitton.querySelector("[data-svaret]")?.textContent).toBe("1 arbete · 2 kvitton");
    expect(kvitton.querySelector("a")?.getAttribute("href")).toBe("/hogar");
    // Allt besvarat: ingen ruta med det som återstår, och länken till beloppen.
    expect(lista.querySelector("[data-att-svara-pa]")).toBeNull();
    expect(lista.querySelector("[data-raknare]")?.textContent).toBe("9 av 9 besvarade");
  });

  // Testrundan 2026-12-26: Ali såg bostadens köp, inte sitt eget
  // (Kristoffer 2026-12-26: "där måste det vara rätt för Ali då de har olika
  // köpdatum och köpeskillingar"). Den som köpt in sig ser överlåtelseavtalets
  // datum och sitt pris för andelen.
  it("den som köpt in sig ser sitt eget köp under köpekontraktet, inte bostadens", async () => {
    const forut = h.inloggad;
    h.inloggad = { id: DORIS, email: "doris@exempel.se" };
    try {
      const el = await SlutforsaljningSida({ searchParams: Promise.resolve({ fragor: "1" }) });
      const lista = dom(renderToStaticMarkup(el as ReactElement));
      const svar = lista.querySelector('li[data-fraga="tilltrade"] [data-svaret]')?.textContent?.replace(/[\u00a0\u202f]/g, " ");
      expect(svar).toBe("2024-03-01 · 1 500 000 kr");
    } finally {
      h.inloggad = forut;
    }
  });

  // Testrundan 2026-12-21: delförsäljningens svar var bara "50 %"
  // (Kristoffer 2026-12-23). Mallen läses ur design.md.
  it("delförsäljningens svar om andelarna säger vad hon ägde, vad hon sålde, till vem och när", async () => {
    const el = await DelforsaljningSida({ params: Promise.resolve({ id: SALDE }), searchParams: Promise.resolve({ fragor: "1" }) });
    const lista = dom(renderToStaticMarkup(el as ReactElement));
    const svar = lista.querySelector('li[data-fraga="andelar"] [data-svaret]')?.textContent?.replace(/[\u00a0\u202f]/g, " ");
    const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const mall = design.match(/delförsäljning: vad hon ägde före och vad hon sålde, till vem och vilken dag, \*"([^"]+)"\*/)?.[1];
    if (!mall) throw new Error("design.md saknar mallen för delförsäljningens andelar");
    expect(svar).toBe(
      mall.replace("{före}", "100 %").replace("{såld}", "50 %").replace("{köpare}", "doris@exempel.se").replace("{datum}", "2024-03-01"),
    );
  });

  // Testrundan 2026-12-21: Ändra vid skicket ledde till arbetets sida
  // (Kristoffer 2026-12-23). Knappens ord läses ur design.md.
  it("Ändra vid skicket öppnar skickfrågan för arbetet med svaret valt, och sparandet leder tillbaka", async () => {
    const el = await SlutforsaljningSida({ searchParams: Promise.resolve({ fragor: "1" }) });
    const lista = dom(renderToStaticMarkup(el as ReactElement));
    const href = lista.querySelector('li[data-fraga="skick"] a')?.getAttribute("href");
    // Webbgenomgången 2026-12-23: sparandet ledde till beloppen, inte till
    // frågelistan där hon tryckte på Ändra (Kristoffer 2026-12-23).
    const adress = "/export/forsaljning?fragor=1";
    expect(href).toBe(`/forsaljning/skick?projekt=${PROJ}&tillbaka=${encodeURIComponent(adress)}`);
    expect(tolkaTillbaka(adress)).toBe(adress);
    expect(tolkaTillbaka("/export/forsaljning?fragor=2")).toBeNull();
    expect(tolkaTillbaka("/export/forsaljning?fragor=1&x=1")).toBeNull();

    const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const knapp = design.match(/med svaret markerat – och knappen \*"([^"]+)"\*/)?.[1];
    if (!knapp) throw new Error("design.md saknar knappen för Ändra vid skicket");
    const sida = dom(
      renderToStaticMarkup(
        (await SkickForsaljningSida({ searchParams: Promise.resolve({ projekt: PROJ, tillbaka: adress }) })) as ReactElement,
      ),
    );
    const knappar = [...sida.querySelectorAll("button")].map((b) => b.textContent);
    expect(knappar).toContain(knapp);
    expect(knappar).not.toContain("Hoppa över");
    expect(sida.querySelector("[data-raknare]"), "ingen räknare när ett svar ändras").toBeNull();
    expect(sida.querySelector('input[name="andra"]')?.getAttribute("value")).toBe("1");
    expect(sida.querySelector('input[name="skick_forsaljning"]')?.getAttribute("value")).not.toBe("");

    const p = h.db.tabell("projekt").find((x) => x.id === PROJ)!;
    const fore = p.skick_forsaljning;
    expect(fore).not.toBe(4);
    const fd = new FormData();
    fd.set("projekt_id", PROJ);
    fd.set("skick_forsaljning", "4");
    fd.set("tillbaka", adress);
    // Utan andra=1 är ett svar som redan finns ett dubbelinskick.
    expect(await sparaSkickForsaljning({}, fd)).toEqual({ fel: "Skicket vid försäljningen är redan bedömt för det här arbetet." });
    expect(p.skick_forsaljning).toBe(fore);
    fd.set("andra", "1");
    await expect(sparaSkickForsaljning({}, fd)).rejects.toThrow(`NEXT_REDIRECT ${adress}`);
    expect(p.skick_forsaljning).toBe(4);
  });

  it("i en delförsäljnings frågelista leder en fråga med egen sida tillbaka till frågelistan", async () => {
    const el = await DelforsaljningSida({ params: Promise.resolve({ id: SALDE }), searchParams: Promise.resolve({ fragor: "1" }) });
    const lista = dom(renderToStaticMarkup(el as ReactElement));
    const href = lista.querySelector('li[data-fraga="datum_pris"] a')?.getAttribute("href");
    const adress = `/export/delforsaljning/${SALDE}?fragor=1`;
    expect(href).toBe(`/export/delforsaljning/${SALDE}/datum-pris?tillbaka=${encodeURIComponent(adress)}`);
    expect(tolkaTillbaka(adress)).toBe(adress);
  });

  it("en fråga som inte finns i deklarationen leder tillbaka till listan, och en främmande deklaration ger 404", async () => {
    expect((await svaraSidan("forsaljning", { fraga: "finns-inte" })).dit).toBe("/export/forsaljning?fragor=1");
    await expect(svaraSidan("d0000000-0000-4000-8000-0000000000ff")).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
