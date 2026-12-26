import { describe, expect, it } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";
import {
  SAMMA_DEL_FRAGA,
  SAMMA_DEL_HJALP,
  SAMMA_DEL_MARKERA,
  SAMMA_DEL_OVRIGA,
  SAMMA_DEL_RAKNAS,
  SAMMA_DEL_RAKNAS_INTE,
  SAMMA_DEL_RUBRIK,
} from "@/doman/samma-del";

// Frågan om samma del, förslag 2 på prov sedan 2026-12-26. Lydelserna läses
// ur docs/design.md, avsnittet "Frågan om samma del vid försäljningen — på
// prov", aldrig ur koden (CLAUDE.md, "Ett test som vaktar en lydelse läser
// den väntade texten ur docs/design.md"). Raden "Rubriken" finns också i en
// annan tabell, så avsnittet avgränsas först – och saknas det faller provet
// med namn.

const AVSNITT = "#### Frågan om samma del vid försäljningen — på prov";

function avsnittet(): string {
  const text = lasDesign();
  const start = text.indexOf(AVSNITT);
  if (start === -1) throw new Error(`design.md saknar avsnittet "${AVSNITT}"`);
  const slut = text.indexOf("\n#### ", start + AVSNITT.length);
  if (slut === -1) throw new Error(`avsnittet "${AVSNITT}" har inget slut`);
  return text.slice(start, slut);
}

const lydelse = (forsta: string) => lydelseITabellrad(avsnittet(), forsta).replace(/^\*"|"\*$/g, "");

describe("lydelserna i frågan om samma del står som i design.md", () => {
  it.each([
    ["Rubriken", SAMMA_DEL_RUBRIK],
    ["Frågan", SAMMA_DEL_FRAGA],
    ["Hjälptexten", SAMMA_DEL_HJALP],
    ["Över listan", SAMMA_DEL_MARKERA],
    ["Under ett arbete utan bock", SAMMA_DEL_RAKNAS],
    ["Under ett arbete med bock", SAMMA_DEL_RAKNAS_INTE],
    ["Rubriken över resten", SAMMA_DEL_OVRIGA],
  ])("%s", (forsta, kod) => {
    expect(kod).toBe(lydelse(forsta));
  });
});
