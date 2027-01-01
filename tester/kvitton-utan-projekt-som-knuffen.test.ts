// @vitest-environment jsdom
// Högarnas "Att sortera" räknar som deklarationen: kvitton som varken är
// arkiverade, kopplade till ett projekt eller har svaret "Räkna inte med det",
// och tomma utkast räknas inte. Till 2026-12-31 gällde samma tal också korten
// i kvittolistan och på översikten och knuffen på deklarationen. De finns inte
// längre, och provet längst ned vaktar att de inte kommer tillbaka.

import { describe, expect, it, vi } from "vitest";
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
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import HogarSida from "@/app/hogar/page";
import ValjKvittonSida from "@/app/hogar/valj/page";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { antalAttSortera } from "@/lib/forslagets-vag";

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

/** Så många kvitton utan sortering som deklarationen väntar på – talet
 *  förslagets väg avgörs av (src/lib/forslagets-vag.ts). */
async function deklarationensTal(): Promise<number> {
  const d = (await hamtaDeklarationerna(X, ANNA, 100)).deklarationer.find((x) => x.slag === "slut");
  if (!d) throw new Error("slutförsäljningens deklaration finns inte");
  return antalAttSortera(d);
}

describe("högarnas Att sortera räknar som deklarationen", () => {
  it("arkiverade, kopplade, Räkna inte med det och tomma utkast räknas inte: 2", async () => {
    seeda({ projekt: true, sald: true });
    kvitto();
    kvitto();
    kvitto({ projekt: true });
    kvitto({ arkiverad: true });
    kvitto({ raknasInte: true });
    kvitto({ raknasInte: true });
    tomtUtkast();
    expect(await hogarnasTal()).toBe(2);
    expect(await deklarationensTal()).toBe(2);
  });

  it("ett utan hög och ett som inte räknas med: 1", async () => {
    seeda({ projekt: true, sald: true });
    kvitto();
    kvitto({ raknasInte: true });
    expect(await hogarnasTal()).toBe(1);
    expect(await deklarationensTal()).toBe(1);
  });

  it("inget kvar: ingen lista, och deklarationen väntar inte på något", async () => {
    seeda({ projekt: true, sald: true });
    kvitto({ projekt: true });
    expect(await hogarnasTal()).toBeNull();
    expect(await deklarationensTal()).toBe(0);
  });
});

// Sorteringen hör till deklarationsförslaget sedan 2026-12-31 (docs/design.md,
// "Fliken Underlag och deklarationsförslaget"). Till dess hade kvittolistan
// och översikten ett kort om kvitton att sortera, också före försäljningen.
// En såld bostad utan förslag provas i tester/deklarationsforslaget.test.ts.
describe("checklistan slår ihop kvittona att sortera", () => {
  async function rutan(antal: number) {
    seeda({ projekt: true, sald: true });
    for (let i = 0; i < antal; i++) kvitto();
    const s = await sida(SlutforsaljningSida({ searchParams: Promise.resolve({}) }));
    const rader = [...s.querySelectorAll("[data-att-svara-pa] [data-fraga]")].map((r) => ren(r.textContent));
    const [, besvarade, totalt] = ren(s.querySelector("[data-raknare]")?.textContent).match(/^(\d+) av (\d+) besvarade$/)!;
    return {
      rader,
      kvar: Number(totalt) - Number(besvarade),
      antal: ren(s.querySelector("[data-att-svara-pa] p")?.textContent),
      slut: ren(s.querySelector("[data-beloppen-raknas]")?.textContent),
    };
  }

  it("24 kvitton är en rad och en fråga, och räknarna säger samma tal som raderna", async () => {
    const utan = await rutan(0);
    const r = await rutan(24);
    expect(r.rader).toContain("24 kvitton att sortera");
    expect(r.rader).toHaveLength(utan.rader.length + 1);
    expect(r.kvar).toBe(r.rader.length);
    expect(r.antal).toBe(`${r.rader.length} frågor`);
    expect(r.slut).toBe(`Beloppen räknas fram när ${r.rader.length} frågor till är besvarade.`);
  });

  it("ett ensamt kvitto har kvar sin egen rad", async () => {
    const r = await rutan(1);
    expect(r.rader.filter((x) => x.includes("Beijer Bygg"))).toHaveLength(1);
    expect(r.rader.join()).not.toContain("att sortera");
    expect(r.kvar).toBe(r.rader.length);
  });
});

describe("före försäljningen ber ingen skärm om sortering", () => {
  it.each([
    ["kvittolistan", () => sida(KvittolistaSida({ searchParams: Promise.resolve({}) }))],
    ["översikten", () => sida(OversiktSida({ searchParams: Promise.resolve({}) }))],
  ] as const)("%s", async (_namn, visa) => {
    seeda({ projekt: true });
    kvitto();
    kvitto();
    const s = await visa();
    expect([...s.querySelectorAll("a")].filter((a) => (a.getAttribute("href") ?? "").startsWith("/hogar"))).toEqual([]);
    expect(ren(s.textContent)).not.toMatch(/sorter/i);
  });
});
