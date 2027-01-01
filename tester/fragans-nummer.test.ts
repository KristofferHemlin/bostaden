import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { antaletEfterSvar, fragansNummer, nummerUrTillbaka } from "@/lib/fragans-nummer";
import { svaraAdress, tolkaTillbaka } from "@/lib/tillbaka";

// docs/design.md, "En räknare på alla frågor" (Kristoffer 2027-01-01).

describe("numret", () => {
  it.each([
    [10, 10, 1],
    [10, 4, 7],
    [10, 1, 10],
    // Ett markligt tal ur adressen ger aldrig noll eller mer an antalet.
    [3, 9, 1],
  ])("av %i med %i kvar: fråga %i", (av, kvar, nr) => expect(fragansNummer(av, kvar)).toEqual({ nr, av }));

  it("ett svar som ger en ny fråga flyttar ändå numret framåt", () => {
    // Fraga 5 av 10 (6 kvar). Kvittot sorteras och ger fragan om skicket: 6 kvar.
    const av = antaletEfterSvar(10, 6, 6);
    expect(fragansNummer(av, 6)).toEqual({ nr: 6, av: 11 });
    // Ett svar utan nya fragor ror inte antalet.
    expect(antaletEfterSvar(10, 6, 5)).toBe(10);
    expect(antaletEfterSvar(10, 6, 2)).toBe(10);
  });

  it("en egen sida läser numret ur vägen tillbaka, och bara ur den", () => {
    const d = { slag: "slut" } as const;
    const adress = svaraAdress(d, 10, 4);
    expect(tolkaTillbaka(adress)).toBe(adress);
    expect(nummerUrTillbaka(adress)).toEqual({ nr: 7, av: 10 });
    expect(nummerUrTillbaka(svaraAdress(d, 10))).toEqual({ nr: 1, av: 10 });
    for (const utan of [null, "/export/forsaljning", "/export/forsaljning?fragor=1", svaraAdress(d)]) {
      expect(nummerUrTillbaka(utan), String(utan)).toBeNull();
    }
  });
});

// Varje sida som en fraga i taget kan oppna, uppraknad ur koden: de ar de
// som har deklarationsforslagets bakatlank.
describe("varje sida i förslaget har räknaren", () => {
  const app = join(process.cwd(), "src/app");
  const sidor = readdirSync(app, { recursive: true, encoding: "utf-8" })
    .filter((f) => f.endsWith("page.tsx"))
    .map((f) => [f, readFileSync(join(app, f), "utf-8")] as const)
    .filter(([, kod]) => /forslagetsBakatlank\(|bakatFranFragan\(/.test(kod));
  /** Nas aldrig fran en fraga i taget, bara fran Andra eller sin egen knapp. */
  const UTAN: Record<string, string> = {
    "forsaljning/page.tsx": "datumet är besvarat när frågan ställs; priset frågas på raden",
    "export/delforsaljning/[id]/datum-pris/page.tsx": "datum och pris för en delförsäljning är alltid besvarade när frågan ställs",
  };
  it("uppräkningen hittar sidorna", () => expect(sidor.length).toBeGreaterThanOrEqual(5));
  it.each(sidor)("%s", (fil, kod) => {
    if (fil in UTAN) return;
    expect(kod).toContain("nummerUrTillbaka(");
  });
});
