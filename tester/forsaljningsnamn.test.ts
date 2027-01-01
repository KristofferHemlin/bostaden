import { beforeEach, describe, expect, it, vi } from "vitest";

// Försäljningens namn på tillbakalänken (docs/design.md, "Försäljningens
// namn", Kristoffer 2027-01-01): bara när hon har flera försäljningar.

vi.mock("server-only", () => ({}));
const findUnique = vi.fn();
const findMany = vi.fn();
vi.mock("@/lib/prisma", () => ({
  prisma: { bostad: { findUnique: (...a: unknown[]) => findUnique(...a) }, agarperiod: { findMany: (...a: unknown[]) => findMany(...a) } },
}));

import { forslagetsBakatlank, tillbakansNamn } from "@/lib/forsaljningsnamn";

const DEL = "11111111-1111-4111-8111-111111111111";
const B = "bostad";
const SARA = "sara";

beforeEach(() => {
  findUnique.mockResolvedValue({ forsaljningsdatum: new Date("2026-09-15") });
  findMany.mockResolvedValue([{ id: DEL, fran: new Date("2024-01-01") }]);
});

describe("tillbakalänkens namn", () => {
  it("två försäljningar: andelen och bostaden med sitt år", async () => {
    expect(await tillbakansNamn(`/export/delforsaljning/${DEL}?fragor=1`, B, SARA)).toBe("Andelen du sålde 2024");
    expect(await tillbakansNamn("/export/forsaljning", B, SARA)).toBe("Bostaden ni sålde 2026");
    expect(findMany.mock.calls[0][0].where).toEqual({ bostad_id: B, anvandare_id: SARA, forvarvssatt: "salde_del" });
  });

  it("från en fråga i taget leder den till förslaget, med namnet", async () => {
    expect(await forslagetsBakatlank(`/export/svara/${DEL}?av=3`, B, SARA)).toEqual({
      href: `/export/delforsaljning/${DEL}`,
      text: "Andelen du sålde 2024",
    });
  });

  it("en enda försäljning: samma ord som förut", async () => {
    findMany.mockResolvedValue([]);
    expect(await tillbakansNamn("/export/forsaljning", B, SARA)).toBe("Deklarationsförslag");
  });

  it("en andel som inte är hennes får inget namn", async () => {
    expect(await tillbakansNamn("/export/delforsaljning/22222222-2222-4222-8222-222222222222", B, SARA)).toBe("Deklarationsförslag");
  });
});
