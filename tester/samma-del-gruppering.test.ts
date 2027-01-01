import { describe, expect, it } from "vitest";
import { manadOchAr, sammaDelStatus, senastForst } from "@/doman/samma-del";

// Frågan om samma del (docs/design.md, "Frågan om samma del vid
// försäljningen"): en lista, det senaste arbetet först, utan rum och områden.

describe("senastForst", () => {
  it("det senaste först, och ett arbete utan datum sist", () => {
    const r = senastForst([
      { id: "k22", senast: "2022-05-10" },
      { id: "utan", senast: null },
      { id: "k25", senast: "2025-11-02" },
      { id: "f25", senast: "2025-08-30" },
    ]);
    expect(r.map((k) => k.id)).toEqual(["k25", "f25", "k22", "utan"]);
  });

  it("lika datum behåller ordningen", () => {
    expect(senastForst([{ id: "a", senast: "2022-05-10" }, { id: "b", senast: "2022-05-10" }]).map((k) => k.id)).toEqual(["a", "b"]);
  });
});

it("månaden och året ur datumet", () => {
  expect(manadOchAr("2025-01-31")).toBe("januari 2025");
  expect(manadOchAr("2022-12-01")).toBe("december 2022");
  expect(manadOchAr(null)).toBeNull();
});

describe("Jocke får ingen fråga om samma del", () => {
  // Köket 2022 är från före hans andel och räknas med 0 % för honom; bara
  // köket 2025 är hans kandidat. Lydias markering på köket 2022 ställer inte
  // frågan till honom.
  it("en kandidat och en markering på ett arbete han inte ser: steget visas inte", () => {
    expect(sammaDelStatus({ kandidater: ["kok-2025"], markerade: ["kok-2022"], besvaradFor: [] })).toBe("visas_inte");
  });
});
