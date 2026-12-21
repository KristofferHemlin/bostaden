import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  HOGARNAS_TEXT,
  INGA_HOGAR,
  SORTERA,
  UTAN_HOG_RAD,
  utanHogRubrik,
  utanHogRad,
} from "@/app/hogar/hogar-vy";
import { SORTERA_KVITTONA } from "@/app/kostnad/kvitton-utan-projekt";
import { HOGENS_NAMN, SORTERA_KVITTON, SVARA_PA_FRAGORNA } from "@/lib/hogar";

// Lydelserna lases ur docs/design.md, avsnittet "Sortera kvittona", inne i
// provet och aldrig pa modulniva. En rad som inte hittas faller med namn.
function avsnittet(): string {
  const design = readFileSync("docs/design.md", "utf-8");
  const start = design.indexOf("### Sortera kvittona – beslutat av Kristoffer 2026-12-21");
  if (start < 0) throw new Error("avsnittet Sortera kvittona hittades inte i docs/design.md");
  const slut = design.indexOf("\n### ", start + 4);
  return design.slice(start, slut < 0 ? undefined : slut);
}

function rad(namn: string): string {
  const esc = namn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = avsnittet().match(new RegExp(`^\\| ${esc} \\| \\*"([^"]+)"\\* \\|$`, "m"));
  if (!m) throw new Error(`raden "${namn}" hittades inte i tabellen under Sortera kvittona`);
  return m[1]!;
}

describe("sorteringens texter står i docs/design.md", () => {
  it("texten överst på valet av kvitton", () => {
    const m = avsnittet().match(/\*\*Texten överst på valet av kvitton är:\*\* \*"([^"]+)"\*/);
    if (!m) throw new Error("raden om texten överst på valet av kvitton hittades inte");
    expect(HOGARNAS_TEXT).toBe(m[1]);
  });

  it.each([
    ["Sidans rubrik och kvittolistans länk", () => SORTERA_KVITTONA],
    ["Raden överst, ett kvitto", () => utanHogRubrik(1)],
    ["Raden överst, flera, exempel", () => utanHogRubrik(3)],
    ["Raden överst, meningen", () => UTAN_HOG_RAD],
    ["Raden överst, meningen, ett kvitto", () => utanHogRad(1)],
    ["Raden överst, meningen", () => utanHogRad(3)],
    ["Raden överst, knappen", () => SORTERA],
    ["Tom sida", () => INGA_HOGAR],
    ["Flödets titel", () => SORTERA_KVITTON],
    ["Knappen på valet av kvitton", () => SVARA_PA_FRAGORNA],
  ])("%s", (namn, varde) => {
    expect(varde()).toBe(rad(namn));
  });

  it("ett arbetes sida säger kategorin med sorteringens ord", () => {
    expect(HOGENS_NAMN.delvis).toBe(rad("Ett arbetes sida, kategorin överst, exempel"));
  });

  it("kategorierna heter som avsnittet säger", () => {
    const m = avsnittet().match(/Kategorierna heter \*([^*]+)\*, \*([^*]+)\* och \*([^*]+)\*,/);
    if (!m) throw new Error("meningen om kategoriernas namn hittades inte");
    expect([HOGENS_NAMN.forbattring, HOGENS_NAMN.delvis, HOGENS_NAMN.reparation]).toEqual([m[1], m[2], m[3]]);
  });
});
