// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Svaret om bidrag som det sparas och frågas igen (CLAUDE.md, "Bidraget hör
// till projektet", 2027-01-01). Den riktiga actionen och deklarationen mot en
// falsk databas.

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

import { sparaBidrag } from "@/app/export/deklaration-actions";
import { hamtaDeklarationerna } from "@/lib/deklarationer";

const ANNA = "a0000000-0000-4000-8000-0000000000e1";
const X = "b0000000-0000-4000-8000-0000000000e1";
const Y = "b0000000-0000-4000-8000-0000000000e2";
const ISO = "c0000000-0000-4000-8000-0000000000e1";
const ALTAN = "c0000000-0000-4000-8000-0000000000e2";
const FORE = "c0000000-0000-4000-8000-0000000000e3";
const ANNANS = "c0000000-0000-4000-8000-0000000000e4";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function arbete(id: string, bostad: string, namn: string, dag: string, kr: number) {
  h.db.lagg("projekt", { id, bostad_id: bostad, namn, ar: Number(dag.slice(0, 4)), atgardstyp: "nybyggnad" });
  const k = h.db.lagg("kostnad", { bostad_id: bostad, leverantor: namn, totalbelopp: kr * 100, dokumentdatum: datum(dag) });
  const r = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: namn, belopp: kr * 100 });
  h.db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: id, andel: 1 });
}

beforeEach(async () => {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se", aktiv_bostad_id: X });
  for (const id of [X, Y]) {
    db.lagg("bostad", { id, adress: "Kvarnvägen 3", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"), forsaljningsdatum: datum("2026-06-01") });
  }
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  arbete(ISO, X, "Tilläggsisolering", "2025-03-01", 80_000);
  arbete(ALTAN, X, "Altan", "2024-03-01", 40_000);
  arbete(FORE, X, "Före köpet", "2018-03-01", 30_000);
  arbete(ANNANS, Y, "Annans", "2025-03-01", 50_000);
  await gorDeklarationenKlar(db, X);
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
});

const slut = async () => (await hamtaDeklarationerna(X, ANNA, 100)).deklarationer.find((d) => d.slag === "slut")!;
const proj = (id: string) => h.db.tabell("projekt").find((p) => p.id === id)!;
const svaren = () => [ISO, ALTAN, FORE, ANNANS].map((id) => [proj(id).erhallet_bidrag, proj(id).erhallet_bidrag_bas]);
async function svara(falt: Record<string, string>) {
  const fd = new FormData();
  fd.set("deklaration", (await slut()).id);
  for (const [k, v] of Object.entries(falt)) fd.set(k, v);
  return sparaBidrag({}, fd);
}
const INGET = [[null, null], [null, null], [null, null], [null, null]];

describe("frågan i deklarationen", () => {
  it("är den sista och enda obesvarade, utan arbetet från före köpet, och deklarationen väntar på den", async () => {
    const d = await slut();
    expect(d.lage).not.toBe("klar");
    expect(d.fragor.filter((f) => !f.besvarad).map((f) => f.nyckel)).toEqual(["bidrag"]);
    expect(d.fragor.at(-1)!.nyckel).toBe("bidrag");
    expect(d.fragor.at(-1)!.bidragsprojekt!.map((p) => [p.namn, p.betalt]).sort()).toEqual([["Altan", 4_000_000], ["Tilläggsisolering", 8_000_000]]);
  });
});

describe("sparandet", () => {
  it("nej skriver 0 på de arbeten frågan gäller, inga andra, och deklarationen blir klar", async () => {
    expect((await svara({ svar: "nej" })).fel).toBeUndefined();
    expect(svaren()).toEqual([[0, null], [0, null], [null, null], [null, null]]);
    expect((await slut()).lage).toBe("klar");
  });

  it("ja sparar beloppet och vad hon betalade, och 0 på de andra", async () => {
    expect((await svara({ svar: "ja", [`bidrag-${ISO}`]: "20 000" })).fel).toBeUndefined();
    expect(svaren()).toEqual([[2_000_000, 8_000_000], [0, null], [null, null], [null, null]]);
    expect((await slut()).lage).toBe("klar");
  });

  it("ändras det hon betalade är frågan obesvarad igen; efter ett nej är den inte det", async () => {
    await svara({ svar: "ja", [`bidrag-${ISO}`]: "20 000" });
    const kvittot = h.db.tabell("kostnad").find((k) => k.leverantor === "Tilläggsisolering")!;
    const raden = h.db.tabell("kostnadsrad").find((r) => r.kostnad_id === kvittot.id)!;
    kvittot.totalbelopp = raden.belopp = 9_000_000;
    expect((await slut()).fragor.at(-1)!.besvarad).toBe(false);
    await svara({ svar: "nej" });
    expect(svaren()[0]).toEqual([0, null]);
    kvittot.totalbelopp = raden.belopp = 7_000_000;
    expect((await slut()).fragor.at(-1)!.besvarad).toBe(true);
  });

  it.each([
    ["utan svar", {}],
    ["ja utan arbete", { svar: "ja" }],
    ["noll", { svar: "ja", [`bidrag-${ISO}`]: "0" }],
    ["tomt", { svar: "ja", [`bidrag-${ISO}`]: "" }],
    ["mer än hon betalade", { svar: "ja", [`bidrag-${ISO}`]: "80 001" }],
    ["ett rätt och ett fel", { svar: "ja", [`bidrag-${ISO}`]: "20 000", [`bidrag-${ALTAN}`]: "40 001" }],
    ["bara ett arbete frågan inte gäller", { svar: "ja", [`bidrag-${FORE}`]: "1 000" }],
    ["bara en annans arbete", { svar: "ja", [`bidrag-${ANNANS}`]: "1 000" }],
  ] as [string, Record<string, string>][])("%s avvisas, och inget ändras", async (_namn, falt) => {
    expect((await svara(falt)).fel).toBeTruthy();
    expect(svaren()).toEqual(INGET);
  });

  it("lika med det hon betalade går bra", async () => {
    expect((await svara({ svar: "ja", [`bidrag-${ISO}`]: "80 000" })).fel).toBeUndefined();
    expect(svaren()[0]).toEqual([8_000_000, 8_000_000]);
  });
});
