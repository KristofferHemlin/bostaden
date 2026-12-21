import { beforeEach, describe, expect, it, vi } from "vitest";

// Beslutat av Kristoffer 2026-12-08: svaret pa "Gjordes arbetet innan du
// sålde?" (kostnad.arbete_fore_forsaljning) toms nar kvittots eget datum
// andras. Svaret gallde kvittot som det var daterat; ligger det fortfarande
// efter forsaljningen kommer fragan igen (CLAUDE.md, "Försäljningsgränsen").
// Ett andrat forsaljningsdatum ror inte svaren – det ar en annan regel.
//
// Bada grenarna i redigeraKostnad provas: det enkla kvittot (ett projekt,
// privat del) och kvittot uppdelat pa flera projekt, som sparas i var sin gren.

const BOSTAD = "11111111-1111-1111-1111-111111111111";
const KOSTNAD = "22222222-2222-2222-2222-222222222222";
const P1 = "33333333-3333-3333-3333-333333333333";
const P2 = "44444444-4444-4444-4444-444444444444";

const h = vi.hoisted(() => ({
  kostnadFindFirst: vi.fn(),
  kostnadUpdate: vi.fn(),
  kostnadsradDeleteMany: vi.fn(),
  kostnadsradCreate: vi.fn(),
  projektFindFirst: vi.fn(),
  transaction: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    kostnad: { findFirst: h.kostnadFindFirst, update: h.kostnadUpdate },
    kostnadsrad: { deleteMany: h.kostnadsradDeleteMany, create: h.kostnadsradCreate },
    // Ett arbete som blir tomt tas bort efter sparandet (src/lib/tomma-arbeten.ts);
    // har blir inget tomt.
    projekt: { findFirst: h.projektFindFirst, findMany: async () => [], deleteMany: async () => ({ count: 0 }) },
    $transaction: h.transaction,
  },
}));
vi.mock("@/lib/session", () => ({ kravBostad: vi.fn(async () => ({ bostadId: BOSTAD })) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { redigeraKostnad } from "@/app/kostnad/[id]/actions";

const SPARAT_DATUM = "2026-09-10";

function kvitto(flerprojekt: boolean) {
  return {
    id: KOSTNAD,
    bostad_id: BOSTAD,
    leverantor: "Bauhaus",
    totalbelopp: 1_000_000,
    betaldatum: new Date(`${SPARAT_DATUM}T00:00:00.000Z`),
    dokumentdatum: new Date(`${SPARAT_DATUM}T00:00:00.000Z`),
    anteckning: null,
    rot_utnyttjat: null,
    forsakringsersattning: 0,
    arkiverad: false,
    arbete_fore_forsaljning: true,
    rader: flerprojekt
      ? [
          { id: "r1", artikel: "A", belopp: 600_000, fordelningar: [{ projekt_id: P1, privat: false, andel: 1 }] },
          { id: "r2", artikel: "B", belopp: 400_000, fordelningar: [{ projekt_id: P2, privat: false, andel: 1 }] },
        ]
      : [{ id: "r1", artikel: "Bauhaus", belopp: 1_000_000, fordelningar: [{ projekt_id: P1, privat: false, andel: 1 }] }],
  };
}

function formulardata(dokumentdatum: string, flerprojekt: boolean): FormData {
  const d = new FormData();
  const v: Record<string, string> = {
    kostnad_id: KOSTNAD,
    leverantor: "Bauhaus",
    dokumentdatum,
    betaldatum: SPARAT_DATUM,
    anteckning: "",
    rot_utnyttjat: "",
    ...(flerprojekt ? {} : { totalbelopp: "10 000,00", projekt_id: P1, privatbelopp: "" }),
  };
  for (const [k, x] of Object.entries(v)) d.set(k, x);
  return d;
}

/** Datan i kvittots egen uppdatering. Kastar om den inte gjordes. */
function sparadData(): Record<string, unknown> {
  const anrop = h.kostnadUpdate.mock.calls.find(([a]) => a.where?.id === KOSTNAD);
  if (!anrop) throw new Error("kvittot uppdaterades aldrig");
  return anrop[0].data;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.kostnadUpdate.mockResolvedValue({});
  h.kostnadsradDeleteMany.mockResolvedValue({});
  h.kostnadsradCreate.mockImplementation(async (x) => x);
  h.projektFindFirst.mockResolvedValue({ id: P1 });
  h.transaction.mockImplementation(async (ops: unknown[]) => ops);
});

for (const flerprojekt of [false, true]) {
  describe(flerprojekt ? "kvitto uppdelat på flera projekt" : "kvitto med ett projekt", () => {
    it("ett nytt datum tömmer svaret", async () => {
      h.kostnadFindFirst.mockResolvedValue(kvitto(flerprojekt));
      const r = await redigeraKostnad({}, formulardata("2026-09-12", flerprojekt));
      expect(r.fel).toBeUndefined();
      expect(sparadData()).toHaveProperty("arbete_fore_forsaljning", null);
    });

    it("samma datum rör inte svaret", async () => {
      h.kostnadFindFirst.mockResolvedValue(kvitto(flerprojekt));
      const r = await redigeraKostnad({}, formulardata(SPARAT_DATUM, flerprojekt));
      expect(r.fel).toBeUndefined();
      expect(sparadData()).not.toHaveProperty("arbete_fore_forsaljning");
    });
  });
}
