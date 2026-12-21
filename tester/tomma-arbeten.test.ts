// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

// "Ett arbete som blir tomt tas bort" (docs/design.md, beslutat av Kristoffer
// 2026-12-21, fynd 24 i testrundan). Ett arbete skapas bara nar kvitton
// sorteras, sa det sista kvittot som lamnar det tar arbetet med sig – nar det
// lyfts ut, flyttas till ett annat arbete, markeras Hör inte till bostaden
// eller raderas. Ett arbete med kvar ett kvitto rors aldrig, och inte heller
// ett arbete i en annan bostad.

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
  redirect: (url: string) => {
    throw new h.Omdirigering(url);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/kostnad",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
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
  bilagelager: () => ({
    createSignedUrl: vi.fn(async () => ({ data: { signedUrl: "https://x/y" }, error: null })),
    createSignedUrls: vi.fn(async () => ({ data: [], error: null })),
  }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));

import { lyftUtKvitto } from "@/app/projekt/actions";
import { delaUppKostnad, redigeraKostnad, sattHorInteTillBostaden, taBortKostnad } from "@/app/kostnad/[id]/actions";

const ANNA = "a0000000-0000-4000-8000-0000000002a1";
const X = "b0000000-0000-4000-8000-0000000002a1";
const Y = "b0000000-0000-4000-8000-0000000002a2";
const FASAD = "c0000000-0000-4000-8000-0000000002a1";
const ALTAN = "c0000000-0000-4000-8000-0000000002a2";
const ANNANS = "c0000000-0000-4000-8000-0000000002a3";
const FARG = "d0000000-0000-4000-8000-0000000002a1";
const PENSLAR = "d0000000-0000-4000-8000-0000000002a2";
const TRALL = "d0000000-0000-4000-8000-0000000002a3";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function kvitto(id: string, bostad: string, leverantor: string, belopp: number, projekt: string) {
  h.db.lagg("kostnad", {
    id, bostad_id: bostad, leverantor, totalbelopp: belopp,
    dokumentdatum: datum("2025-05-01"), betaldatum: datum("2025-05-01"), skapad_av: ANNA,
  });
  const rad = h.db.lagg("kostnadsrad", { kostnad_id: id, artikel: leverantor, belopp });
  h.db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: projekt, andel: 1 });
}

function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  for (const id of [X, Y]) {
    db.lagg("bostad", { id, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"), nybyggd_vid_forvarv: false });
  }
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", { id: FASAD, bostad_id: X, namn: "Måla fasaden", ar: 2025, atgardstyp: "utbytt", battre_kvalitet: false, skick_forvarv: 1 });
  db.lagg("projekt", { id: ALTAN, bostad_id: X, namn: "Altan", ar: 2025, atgardstyp: "nytt_tillagg" });
  // Ett tomt arbete i en annan bostad: det ska aldrig roras harifran.
  db.lagg("projekt", { id: ANNANS, bostad_id: Y, namn: "Annans", ar: 2025, atgardstyp: "nybyggnad" });
  kvitto(FARG, X, "Färghörnan", 360_000, FASAD);
  kvitto(PENSLAR, X, "Byggvaror", 50_000, FASAD);
  kvitto(TRALL, X, "Trävaruhuset", 900_000, ALTAN);
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

const finns = (id: string) => h.db.tabell("projekt").some((p) => p.id === id);
const fd = (v: Record<string, string>) => {
  const f = new FormData();
  for (const [k, x] of Object.entries(v)) f.set(k, x);
  return f;
};
async function omdirigering(anrop: () => Promise<unknown>): Promise<string | null> {
  try {
    await anrop();
    return null;
  } catch (e) {
    if (e instanceof h.Omdirigering) return e.url;
    throw e;
  }
}

beforeEach(() => seeda());

describe("lyfta ut", () => {
  it("ett av två kvitton: arbetet står kvar", async () => {
    expect(await lyftUtKvitto({}, fd({ projekt_id: FASAD, kostnad_id: FARG }))).toEqual({});
    expect(finns(FASAD)).toBe(true);
  });

  it("det sista: arbetet tas bort, och sidan leder till Sortera kvittona", async () => {
    await lyftUtKvitto({}, fd({ projekt_id: FASAD, kostnad_id: FARG }));
    expect(await omdirigering(() => lyftUtKvitto({}, fd({ projekt_id: FASAD, kostnad_id: PENSLAR })))).toBe("/hogar");
    expect(finns(FASAD)).toBe(false);
    expect(finns(ALTAN), "ett annat arbete rörs inte").toBe(true);
    expect(finns(ANNANS), "en annan bostads tomma arbete rörs inte").toBe(true);
    // Kvittona ligger kvar, osorterade.
    expect(h.db.tabell("kostnad").filter((k) => [FARG, PENSLAR].includes(k.id as string))).toHaveLength(2);
  });
});

describe("Hör inte till bostaden", () => {
  it("det sista kvittot: arbetet tas bort", async () => {
    expect(await sattHorInteTillBostaden(TRALL, true)).toEqual({});
    expect(finns(ALTAN)).toBe(false);
    expect(finns(FASAD)).toBe(true);
  });

  it("ett av två: arbetet står kvar", async () => {
    expect(await sattHorInteTillBostaden(FARG, true)).toEqual({});
    expect(finns(FASAD)).toBe(true);
  });
});

describe("flytta till ett annat arbete", () => {
  it("i kvittots ändringsläge: det tomma arbetet tas bort, det nya står kvar", async () => {
    const f = fd({
      kostnad_id: TRALL, leverantor: "Trävaruhuset", totalbelopp: "9 000", dokumentdatum: "2025-05-01",
      anteckning: "", projekt_id: FASAD,
    });
    expect(await redigeraKostnad({}, f)).toEqual({});
    expect(finns(ALTAN)).toBe(false);
    expect(finns(FASAD)).toBe(true);
  });

  it("genom en uppdelning: det tomma arbetet tas bort", async () => {
    const f = fd({ kostnad_id: TRALL });
    for (const [artikel, belopp, mal] of [["Trall", "6 000", FASAD], ["Skruv", "3 000", FASAD]]) {
      f.append("artikel", artikel);
      f.append("belopp", belopp);
      f.append("mal", mal);
      f.append("andel", "");
    }
    expect(await omdirigering(() => delaUppKostnad({}, f))).toBe(`/kostnad/${TRALL}`);
    expect(finns(ALTAN)).toBe(false);
    expect(finns(FASAD)).toBe(true);
  });
});

describe("radera kvittot", () => {
  it("det sista kvittot: arbetet tas bort med det", async () => {
    await omdirigering(() => taBortKostnad({}, fd({ kostnad_id: TRALL })));
    expect(h.db.tabell("kostnad").some((k) => k.id === TRALL), "förutsättningen: kvittot är raderat").toBe(false);
    expect(finns(ALTAN)).toBe(false);
    expect(finns(FASAD)).toBe(true);
  });
});
