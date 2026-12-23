// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
// Kortet "N kvitton utan projekt" räknar som knuffen på deklarationen –
// beslutat av Kristoffer 2026-12-20 (docs/design.md, Kvittolistan): kvitton
// som varken är arkiverade, kopplade till ett projekt eller har svaret "Räkna
// inte med det", och tomma utkast räknas inte. Samma tal i kvittolistan,
// projektlistan, på översikten och i knuffen.

import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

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
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test", "x-forwarded-proto": "https" }),
  cookies: async () => ({ getAll: () => [], get: () => undefined, set: vi.fn() }),
}));
vi.mock("@/app/bostadsval/actions", () => ({ bytBostad: vi.fn(async () => ({})), hamtaBostadsval: vi.fn(async () => null) }));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }), signOut: async () => ({ error: null }) },
  }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({
    createSignedUrl: vi.fn(async () => ({ data: { signedUrl: "https://x/y" }, error: null })),
    createSignedUrls: vi.fn(async () => ({ data: [], error: null })),
  }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import OversiktSida from "@/app/page";
import KvittolistaSida from "@/app/kostnad/page";
import HogarSida from "@/app/hogar/page";
import ValjKvittonSida from "@/app/hogar/valj/page";
import DeklarationSida from "@/app/export/page";

const ren = (t: string | null | undefined) => (t ?? "").replace(/[  ]/g, " ").replace(/\s+/g, " ").trim();

const ANNA = "a0000000-0000-4000-8000-0000000000f1";
const DORIS = "a0000000-0000-4000-8000-0000000000f2";
const X = "b0000000-0000-4000-8000-0000000000f1";
const P = "c0000000-0000-4000-8000-0000000000f1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

let n = 0;
const stampel = () => new Date(Date.UTC(2025, 0, 1, 0, 0, ++n));

function seeda({ delad = false, sald = false, projekt = false } = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Exempelgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false, forsta_agare: false, kopeskilling: 270_000_000n,
    ...(sald ? { forsaljningsdatum: datum("2026-09-15") } : {}),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: delad ? 50 : 100 });
  if (delad) {
    db.lagg("anvandare", { id: DORIS, epost: "doris@exempel.se" });
    db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 50 });
  }
  if (projekt) db.lagg("projekt", { id: P, bostad_id: X, namn: "Nytt badrum", ar: 2025, atgardstyp: "nybyggnad" });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

/** Ett ifyllt kvitto. `projekt` kopplar dess rad till badrummet. */
function kvitto({ projekt = false, arkiverad = false, raknasInte = false } = {}) {
  const k = h.db.lagg("kostnad", {
    bostad_id: X, leverantor: "Beijer Bygg", totalbelopp: 120_000, arkiverad,
    ...(raknasInte ? { raknas_inte_med: true } : {}),
    dokumentdatum: datum("2025-05-02"), betaldatum: datum("2025-05-02"), skapad_at: stampel(),
  });
  const rad = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp: 120_000 });
  if (projekt) h.db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: P, andel: 1 });
}
/** Ett tomt utkast: varken bilaga eller fält – finns inte för henne. */
function tomtUtkast() {
  h.db.lagg("kostnad", { bostad_id: X, totalbelopp: null, skapad_at: stampel() });
}

async function sida(vy: unknown): Promise<HTMLElement> {
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup((await vy) as ReactElement);
  return div;
}

const SIDORNA = {
  kvittolistan: () => sida(KvittolistaSida({ searchParams: Promise.resolve({}) })),
  översikten: () => sida(OversiktSida({ searchParams: Promise.resolve({}) })),
} as const;

/** Talet i högarnas rad överst (fliken som ersatte projektlistan
 *  2026-12-21), eller null när raden inte visas. Visas den ska valet av
 *  kvitton (/hogar/valj) säga samma tal i Att sortera. */
async function hogarnasTal(): Promise<number | null> {
  const s = await sida(HogarSida());
  const rader = [...s.querySelectorAll("h2")].filter((h) => / (?:är inte sorterat|är inte sorterade)\.$/.test(ren(h.textContent)));
  if (rader.length === 0) return null;
  if (rader.length !== 1) throw new Error(`${rader.length} rader om kvitton utan hög, väntade en`);
  const m = ren(rader[0].textContent).match(/^(\d+) kvitto(?:n)? är inte (?:sorterat|sorterade)\.$/);
  if (!m) throw new Error(`raden är "${ren(rader[0].textContent)}"`);
  const valet = await sida(ValjKvittonSida());
  const rubrik = valet.querySelector("#att-sortera");
  const v = ren(rubrik?.textContent).match(/^Att sortera · (\d+)$/);
  if (!v) throw new Error(`valets rubrik är "${ren(rubrik?.textContent)}"`);
  expect(Number(v[1]), "valet och raden säger olika").toBe(Number(m[1]));
  return Number(m[1]);
}

/** Talet i kortets rubrik, eller null när kortet inte visas. */
function kortetsTal(s: HTMLElement): number | null {
  const kort = s.querySelector("[data-kvitton-utan-projekt]");
  if (!kort) return null;
  const rubriker = kort.querySelectorAll("h2");
  if (rubriker.length !== 1) throw new Error(`kortet har ${rubriker.length} rubriker, väntade en`);
  const m = ren(rubriker[0].textContent).match(/^(\d+) kvitto(?:n)? att sortera$/);
  if (!m) throw new Error(`kortets rubrik är "${ren(rubriker[0].textContent)}"`);
  if ((m[1] === "1") !== ren(rubriker[0].textContent).startsWith("1 kvitto att")) {
    throw new Error(`kortets rubrik har fel numerus: "${ren(rubriker[0].textContent)}"`);
  }
  return Number(m[1]);
}

/** Talet i knuffens rubrik på deklarationen, eller null när den inte visas. */
async function knuffensTal(): Promise<number | null> {
  const s = await sida(DeklarationSida());
  const k = s.querySelector("[data-knuff-projekt]");
  if (!k) return null;
  const m = ren(k.querySelector("h2")?.textContent).match(/^(\d+) kvitto(?:n)? att sortera$/);
  if (!m) throw new Error(`knuffens rubrik är "${ren(k.querySelector("h2")?.textContent)}"`);
  return Number(m[1]);
}

describe.each(Object.keys(SIDORNA) as (keyof typeof SIDORNA)[])("kortet på %s räknar som knuffen", (namn) => {
  it("arkiverade, kopplade, Räkna inte med det och tomma utkast räknas inte: 2, som knuffen", async () => {
    seeda({ projekt: true });
    kvitto();
    kvitto();
    kvitto({ projekt: true });
    kvitto({ arkiverad: true });
    kvitto({ raknasInte: true });
    kvitto({ raknasInte: true });
    tomtUtkast();
    expect(kortetsTal(await SIDORNA[namn]())).toBe(2);
    expect(await knuffensTal()).toBe(2);
  });

  // Kvittolistan visar kortet från första kvittot sedan 2026-12-23
  // (Kristoffer, docs/design.md "Kvittolistans ingång"); startskärmen vid två.
  it("två utan projekt där det ena inte räknas med: knuffen säger 1, och kvittolistan också", async () => {
    seeda({ projekt: true });
    kvitto();
    kvitto({ raknasInte: true });
    expect(kortetsTal(await SIDORNA[namn]())).toBe(namn === "kvittolistan" ? 1 : null);
    expect(await knuffensTal()).toBe(1);
  });

  it("ett utkast med bilaga räknas inte, eftersom det inte går att sortera", async () => {
    seeda({ projekt: true });
    kvitto();
    kvitto();
    const u = h.db.lagg("kostnad", { bostad_id: X, totalbelopp: null, skapad_at: stampel() });
    h.db.lagg("bilaga", { kostnad_id: u.id, sokvag: `x/${u.id}.jpg`, filtyp: "image/jpeg" });
    // På översikten går utkastet först, som ett kvitto utan belopp.
    expect(kortetsTal(await SIDORNA[namn]())).toBe(namn === "kvittolistan" ? 2 : null);
    expect(await knuffensTal()).toBe(2);
  });

  it("förutsättningen: två utan projekt utan svar ger kortet med 2", async () => {
    seeda({ projekt: true });
    kvitto();
    kvitto();
    expect(kortetsTal(await SIDORNA[namn]())).toBe(2);
  });
});

describe("högarnas Att sortera räknar som knuffen", () => {
  it("arkiverade, kopplade, Räkna inte med det och tomma utkast räknas inte: 2, som knuffen", async () => {
    seeda({ projekt: true });
    kvitto();
    kvitto();
    kvitto({ projekt: true });
    kvitto({ arkiverad: true });
    kvitto({ raknasInte: true });
    kvitto({ raknasInte: true });
    tomtUtkast();
    expect(await hogarnasTal()).toBe(2);
    expect(await knuffensTal()).toBe(2);
  });

  it("ett utan hög och ett som inte räknas med: 1, som knuffen", async () => {
    seeda({ projekt: true });
    kvitto();
    kvitto({ raknasInte: true });
    expect(await hogarnasTal()).toBe(1);
    expect(await knuffensTal()).toBe(1);
  });

  it("inget kvar: ingen lista, och ingen knuff", async () => {
    seeda({ projekt: true });
    kvitto({ projekt: true });
    expect(await hogarnasTal()).toBeNull();
    expect(await knuffensTal()).toBeNull();
  });
});

// Fliken Högar togs bort 2026-12-21 (beslutat av Kristoffer). Kvittolistan
// leder till sorteringen: kortet vid två eller fler kvitton utan hög, och
// annars en tyst länk "Sortera kvittona" – aldrig båda, och aldrig i raderna.
describe("kvittolistans ingång till sorteringen", () => {
  const lankar = (s: HTMLElement) =>
    [...s.querySelectorAll("a")].filter((a) => a.getAttribute("href") === "/hogar").map((a) => ren(a.textContent));

  // Till 2026-12-23: länken och inget kort vid ett kvitto, medan
  // deklarationen sa "1 kvitto att sortera" (testrundan 2026-12-21).
  it("ett kvitto utan hög: kortet 1 kvitto att sortera, och ingen länk bredvid", async () => {
    seeda({ projekt: true });
    kvitto();
    const s = await SIDORNA.kvittolistan();
    expect(kortetsTal(s)).toBe(1);
    const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const rubrik = design.match(/med ett kvitto heter det \*([^*]+)\*/)?.[1];
    if (!rubrik) throw new Error("design.md saknar kortets rubrik för ett kvitto");
    expect(ren(s.querySelector("[data-kvitton-utan-projekt] h2")?.textContent)).toBe(rubrik);
    expect(await knuffensTal()).toBe(1);
    expect(lankar(s).filter((t) => t === "Sortera kvittona")).toEqual([]);
  });

  it("inga kvitton att sortera: länken Sortera kvittona, inget kort", async () => {
    seeda({ projekt: true });
    kvitto({ projekt: true });
    const s = await SIDORNA.kvittolistan();
    expect(kortetsTal(s)).toBeNull();
    expect(lankar(s)).toEqual(["Sortera kvittona"]);
  });

  it("två utan hög: kortet, och ingen länk bredvid", async () => {
    seeda({ projekt: true });
    kvitto();
    kvitto();
    const s = await SIDORNA.kvittolistan();
    expect(kortetsTal(s)).toBe(2);
    expect(lankar(s).filter((t) => t === "Sortera kvittona")).toEqual([]);
  });

  it("flikraden har ingen flik Högar", async () => {
    seeda({ projekt: true });
    const s = await SIDORNA.kvittolistan();
    const meny = s.querySelector('nav[aria-label="Huvudmeny"]');
    expect([...(meny?.querySelectorAll("a") ?? [])].map((a) => ren(a.textContent))).toEqual(["Översikt", "Kvitton", "Deklaration"]);
  });
});
