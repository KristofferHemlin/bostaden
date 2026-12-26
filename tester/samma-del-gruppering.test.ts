import { describe, expect, it } from "vitest";
import { grupperaSammaDel, sammaDelStatus } from "@/doman/samma-del";
import type { Bostadsdel } from "@/doman/bostadsdel";

// Frågan om samma del ordnas efter svaret på "Vad rörde arbetet?" (förslag 2,
// på prov sedan 2026-12-26; docs/design.md, "Det svaret får alltså göra en
// sak"). Appen sorterar, hon avgör: grupperingen tar aldrig bort ett arbete,
// och varje arbete står exakt en gång.

const a = (id: string, ...delar: Bostadsdel[]) => ({ id, delar });
const ider = (r: ReturnType<typeof grupperaSammaDel<{ id: string; delar: Bostadsdel[] }>>) => ({
  grupper: r.grupper.map((g) => [g.rubrik, g.kandidater.map((k) => k.id)]),
  ovriga: r.ovriga.map((k) => k.id),
});

describe("grupperaSammaDel", () => {
  it("Lydia: köken 2022 och 2025 under Kök, fasaden och badrummet bland övriga", () => {
    const r = grupperaSammaDel([a("k22", "KOK"), a("f23", "FASAD"), a("b24", "BADRUM"), a("k25", "KOK")]);
    expect(ider(r)).toEqual({ grupper: [["Kök", ["k22", "k25"]]], ovriga: ["f23", "b24"] });
  });

  it("köket 2022 utan svar: ingen grupp, alla bland övriga i given ordning", () => {
    const r = grupperaSammaDel([a("k22"), a("f23", "FASAD"), a("b24", "BADRUM"), a("k25", "KOK")]);
    expect(ider(r)).toEqual({ grupper: [], ovriga: ["k22", "f23", "b24", "k25"] });
  });

  it("två svar Annat grupperas aldrig – Annat säger inget om att de rör samma sak", () => {
    const r = grupperaSammaDel([a("x", "ANNAT"), a("y", "ANNAT")]);
    expect(ider(r)).toEqual({ grupper: [], ovriga: ["x", "y"] });
  });

  it("ett arbete som rörde flera delar står en gång, i den första delen det delar med ett annat", () => {
    const r = grupperaSammaDel([a("kok", "KOK", "VITVAROR"), a("kyl", "VITVAROR"), a("kok2", "KOK")]);
    expect(ider(r)).toEqual({ grupper: [["Kök", ["kok", "kok2"]]], ovriga: ["kyl"] });
  });

  it("varje arbete står exakt en gång, också med överlapp åt alla håll", () => {
    const in_ = [a("1", "KOK", "GOLV"), a("2", "GOLV", "BADRUM"), a("3", "BADRUM"), a("4", "KOK"), a("5")];
    const r = grupperaSammaDel(in_);
    const alla = [...r.grupper.flatMap((g) => g.kandidater), ...r.ovriga].map((k) => k.id).sort();
    expect(alla).toEqual(["1", "2", "3", "4", "5"]);
    expect(ider(r)).toEqual({ grupper: [["Kök", ["1", "4"]], ["Badrum", ["2", "3"]]], ovriga: ["5"] });
  });
});

describe("Jocke får ingen fråga om samma del", () => {
  // Köket 2022 är från före hans andel och räknas med 0 % för honom; bara
  // köket 2025 är hans kandidat. Lydias markering på köket 2022 ställer inte
  // frågan till honom.
  it("en kandidat och en markering på ett arbete han inte ser: steget visas inte", () => {
    expect(sammaDelStatus({ kandidater: ["kok-2025"], markerade: ["kok-2022"], besvaradFor: [] })).toBe("visas_inte");
  });
});
