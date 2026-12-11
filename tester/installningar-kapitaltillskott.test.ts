import { BOSTADSRAD } from "./_hjalp";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Kapitaltillskotten och den inre fonden vid kopet i installningarna. Appen
// fragar inte efter foreningens tal sedan 2026-12-11 (CLAUDE.md,
// "Bostadsrättens föreningstal"): kolumnerna star kvar men skrivs inte, inte
// heller om ett gammalt formular skickar falten.

const BOSTAD = "11111111-1111-1111-1111-111111111111";
const ANVANDARE = "22222222-2222-2222-2222-222222222222";

const h = vi.hoisted(() => ({
  bostadFindUniqueOrThrow: vi.fn(),
  bostadUpdate: vi.fn(),
  medlemskapUpdateMany: vi.fn(),
  medlemskapFindMany: vi.fn(),
  inbjudanFindMany: vi.fn(),
}));

vi.mock("@/lib/prisma", () => {
  const klient = {
    bostad: { findUnique: async () => null, findUniqueOrThrow: async (a: unknown) => ({ ...BOSTADSRAD, ...((await h.bostadFindUniqueOrThrow(a)) as object) }), update: h.bostadUpdate },
    // Beskedet om underlaget (src/lib/underlagsbesked-server.ts) laser
    // bostadens kvitton och projekt. Den har filen provar vilka falt som
    // skrivs, inte beskedet: utan kvitton finns inget underlag att flytta,
    // och sparandet gar igenom som forut (tester/underlagsbesked.test.ts
    // provar beskedet).
    projekt: { findMany: async () => [] },
    kostnad: { findMany: async () => [] },
    regelparameter: { findMany: async () => [] },
    medlemskap: { updateMany: h.medlemskapUpdateMany, findMany: h.medlemskapFindMany },
    inbjudan: { findMany: h.inbjudanFindMany },
    // Beskedet raknar med lasarens agarperioder och skicket vid delforsaljningen
    // (src/lib/underlagets-indata.ts). Inga har: samma andel hela tiden.
    agarperiod: { findMany: async () => [], findFirst: async () => null, count: async () => 0 },
    skick_delforsaljning: { findMany: async () => [] },
  };
  return { prisma: { ...klient, $transaction: (fn: (k: typeof klient) => unknown) => fn(klient) } };
});

vi.mock("@/lib/session", () => ({
  kravBostad: vi.fn(async () => ({
    anvandareId: ANVANDARE,
    bostadId: BOSTAD,
    agarandel: 100,
  })),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

/** Standard: en ensam agare pa 100 %, inga utestaende inbjudningar. */
function ensamAgare() {
  h.medlemskapFindMany.mockResolvedValue([
    { agarandel: 100, anvandare: { id: ANVANDARE, epost: "anna@exempel.se" } },
  ]);
  h.inbjudanFindMany.mockResolvedValue([]);
}

import { sparaBostaden, sparaForvarvet } from "@/app/installningar/actions";

function formulardata(over: Record<string, string> = {}): FormData {
  const data = new FormData();
  const varden: Record<string, string> = {
    upplatelseform: "bostadsratt",
    adress: "Ulriksborgsgatan 7",
    storlek: "",
    kapitaltillskott: "",
    ...over,
  };
  for (const [nyckel, varde] of Object.entries(varden)) data.set(nyckel, varde);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.bostadUpdate.mockResolvedValue({});
  h.bostadFindUniqueOrThrow.mockResolvedValue({ upplatelseform: "bostadsratt", forsaljningsdatum: null });
  ensamAgare();
});

describe("kapitaltillskotten skrivs inte i kortet Bostaden", () => {
  for (const upplatelseform of ["bostadsratt", "fastighet"]) {
    it(`${upplatelseform}: ett skickat belopp sparas inte, och resten av kortet sparas`, async () => {
      h.bostadFindUniqueOrThrow.mockResolvedValue({ upplatelseform, forsaljningsdatum: null });
      const resultat = await sparaBostaden({}, formulardata({ upplatelseform, kapitaltillskott: "60 000" }));
      expect(resultat.fel).toBeUndefined();
      expect(h.bostadUpdate).toHaveBeenCalledOnce();
      expect(h.bostadUpdate.mock.calls[0][0].data).not.toHaveProperty("kapitaltillskott");
    });
  }
});

function forvarvsdata(over: Record<string, string>): FormData {
  const data = new FormData();
  for (const [nyckel, varde] of Object.entries({
    tilltradesdatum: "", kopeskilling: "", kopkostnader: "", agarandel: "", forsta_agare: "", ombildning: "", ...over,
  })) data.set(nyckel, varde);
  return data;
}

describe("fonden vid köpet skrivs inte i kortet Förvärvet", () => {
  for (const upplatelseform of ["bostadsratt", "fastighet"]) {
    it(`${upplatelseform}: ett skickat belopp sparas inte, och resten av kortet sparas`, async () => {
      h.bostadFindUniqueOrThrow.mockResolvedValue({
        upplatelseform, forsaljningsdatum: null, kopeskilling: 270_000_000n,
      });
      const r = await sparaForvarvet({}, forvarvsdata({ inre_fond_kop: "12 000", kopkostnader: "45 000" }));
      expect(r.fel).toBeUndefined();
      expect(h.bostadUpdate).toHaveBeenCalledOnce();
      const data = h.bostadUpdate.mock.calls[0][0].data;
      expect(data).not.toHaveProperty("inre_fond_kop");
      expect(data.kopkostnader).toBe(4_500_000n);
    });
  }
});
