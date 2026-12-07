import { describe, expect, it } from "vitest";
import { summeraInlagt } from "@/doman/berakningar";
import type { Kostnad } from "@/doman/typer";
import { betaltPerAr } from "@/lib/deklarationer";

// "Betalt" per år före försäljningen (docs/design.md, "Före försäljningen"):
// efter ROT och försäkringsersättning, utan privat del – samma tal som
// kvittolistan och översikten visar för samma kvitto. Beslutat 2026-12-07.

function kvitto(id: string, betaldatum: string, rader: Kostnad["rader"], rot = 0): Kostnad {
  return {
    id,
    totalbelopp: rader.reduce((s, r) => s + r.belopp, 0),
    betaldatum,
    dokumentdatum: betaldatum,
    rot_utnyttjat: rot,
    forsakringsersattning: 0,
    arkiverad: false,
    arbete_fore_forsaljning: null,
    rader,
  };
}

// Annas fönsterbyte: 100 000 kr, varav 10 000 kr privat, och 18 000 kr ROT.
const FONSTER = kvitto(
  "fonster",
  "2024-05-10",
  [
    { artikel: "Fönster", belopp: 9_000_000, fordelningar: [] },
    { artikel: "Privat", belopp: 1_000_000, fordelningar: [{ projekt_id: null, privat: true, andel: 1 } as never] },
  ],
  1_800_000,
);

describe("Betalt per år", () => {
  it("räknas efter ROT och utan privat del: 72 000 kr, inte 90 000", () => {
    expect(betaltPerAr([FONSTER])).toEqual([{ ar: 2024, belopp: 7_200_000 }]);
  });

  it("är samma tal som kvittolistan räknar för samma kvitton, per år", () => {
    const annat = kvitto("annat", "2023-03-01", [{ artikel: "Färg", belopp: 333_333, fordelningar: [] }], 111_111);
    const per = betaltPerAr([FONSTER, annat]);
    expect(per).toEqual([
      { ar: 2024, belopp: summeraInlagt([FONSTER]) },
      { ar: 2023, belopp: summeraInlagt([annat]) },
    ]);
  });
});
