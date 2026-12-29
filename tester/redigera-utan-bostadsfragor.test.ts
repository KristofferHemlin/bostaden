import { beforeEach, describe, expect, it, vi } from "vitest";

// Att redigera ett projekt kraver inte bostadsfragorna (produktspec 4.1):
// de stalls vid forsaljningen och nar underlaget behover dem. Till 2026-11-13
// fanns en spärr har och i genomgangens fas 2, som skickade till
// /genomgang/fragor. Genomgangen ar riven; det som provas har ar att
// redigeringen sparar med och utan svaren.

const BOSTAD = "11111111-1111-1111-1111-111111111111";
const ANVANDARE = "22222222-2222-2222-2222-222222222222";
const PROJEKT = "33333333-3333-3333-3333-333333333333";

const h = vi.hoisted(() => ({
  bostadFindUniqueOrThrow: vi.fn(),
  projektFindFirst: vi.fn(),
  projektUpdate: vi.fn(),
  kostnadFindMany: vi.fn(),
}));

vi.mock("@/lib/prisma", () => {
  const prisma = {
    bostad: { findUniqueOrThrow: h.bostadFindUniqueOrThrow },
    projekt: { findFirst: h.projektFindFirst, update: h.projektUpdate },
    kostnad: { findMany: h.kostnadFindMany },
    // Projektet och bostadsdelen sparas i samma transaktion.
    projekt_bostadsdel: { deleteMany: vi.fn(), createMany: vi.fn() },
    // Ingen agarperiod: hon fick sin andel nar bostaden koptes, och skicket
    // sparas pa projektet (CLAUDE.md, "Skicket när var och en köpte").
    agarperiod: { findMany: vi.fn(async () => []), findFirst: vi.fn(async () => null) },
    skick_vid_kop: { deleteMany: vi.fn(), create: vi.fn() },
    $transaction: async (fn: (tx: unknown) => unknown) => fn(prisma),
  };
  return { prisma };
});

vi.mock("@/lib/session", () => ({
  kravBostad: vi.fn(async () => ({ anvandareId: ANVANDARE, bostadId: BOSTAD })),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

// Den riktiga redirect() kastar – det ar det som stoppar actionen.
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  }),
}));

import { redigeraProjekt } from "@/app/projekt/actions";

// Kolumnerna ar nullbara sedan 2026-10-28: null ar obesvarat, false ett
// besvarat nej. Skillnaden mellan de tva ar hela poangen (CLAUDE.md,
// testlistan: "Obesvarad nybyggd_vid_forvarv blockerar genomgangen; ett
// besvarat nej gor det inte").
const OBESVARAD = {
  upplatelseform: "bostadsratt",
  nybyggd_vid_forvarv: null,
  ombildning_fran_hyresratt: null,
};
const BESVARAD = { ...OBESVARAD, nybyggd_vid_forvarv: false };

function klassificering(): FormData {
  const data = new FormData();
  data.set("projekt_id", PROJEKT);
  data.set("namn", "Altan");
  data.set("byggde_nytt", "ja");
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.projektFindFirst.mockResolvedValue({ id: PROJEKT, atgardstyp: null, ar: 2026 });
  h.projektUpdate.mockResolvedValue({});
  h.kostnadFindMany.mockResolvedValue([]);
});

// redigeraProjekt kravde fragorna till 2026-11-13 och skickade till
// /genomgang/fragor. Att ratta ett projekt under agandet har ingenting med
// bostadens egenskaper att gora – fragorna stalls vid forsaljningen
// (produktspec 4.1) – sa spärren ar borta har, och bara har.
describe("redigeraProjekt", () => {
  it("sparar aven nar fragorna ar obesvarade, och skickar till projektet", async () => {
    h.bostadFindUniqueOrThrow.mockResolvedValue(OBESVARAD);
    await expect(redigeraProjekt({}, klassificering())).rejects.toThrow(
      `NEXT_REDIRECT /projekt/${PROJEKT}`,
    );
    expect(h.projektUpdate).toHaveBeenCalledTimes(1);
  });

  it("sparar nar fragorna ar besvarade", async () => {
    h.bostadFindUniqueOrThrow.mockResolvedValue(BESVARAD);
    await expect(redigeraProjekt({}, klassificering())).rejects.toThrow(
      `NEXT_REDIRECT /projekt/${PROJEKT}`,
    );
    expect(h.projektUpdate).toHaveBeenCalledTimes(1);
  });
});
