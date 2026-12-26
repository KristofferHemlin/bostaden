import { describe, expect, it } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";
import { BOSTADSDEL_FRAGA, BOSTADSDEL_STEG_HJALP } from "@/doman/bostadsdel";

// Steget "Vad rörde arbetet?" i sorteringen (förslag A, valt av Kristoffer
// 2026-12-26). Lydelserna läses ur tabellen i docs/design.md, avsnittet
// "Sortera kvittona", aldrig ur koden (CLAUDE.md, "Ett test som vaktar en
// lydelse läser den väntade texten ur docs/design.md").

const lydelse = (forsta: string) => lydelseITabellrad(lasDesign(), forsta).replace(/^\*"|"\*$/g, "");

describe("steget om vad arbetet rörde står som i design.md", () => {
  it.each([
    ["Steget efter skicket, frågan", BOSTADSDEL_FRAGA],
    ["Steget efter skicket, hjälptexten", BOSTADSDEL_STEG_HJALP],
  ])("%s", (forsta, kod) => {
    expect(kod).toBe(lydelse(forsta));
  });
});
