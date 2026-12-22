// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Fragetradet, FragetradetFalt, TOMMA_SVAR } from "@/app/projekt/fragetradet";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Fråga 6:s hjälptext (docs/design.md, "Har bostaden fler än en medlem säger
// hjälptexten att svaret gäller alla", beslutat av Kristoffer 2026-12-05).
// Uppmätt i produktionen: Ali fick "den dag du tillträdde" om ett arbete där
// svaret gäller både honom och Sara.

function lydelse(rad: string): string {
  const cell = lydelseITabellrad(lasDesign(), rad);
  const m = cell.match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat: ${cell}`);
  return m[1];
}

/** Texterna i fråga 6, element för element – hela texten, aldrig en delsträng. */
function fraga6(flerAgare: boolean): string[] {
  const html = renderToStaticMarkup(
    createElement(Fragetradet, {
      varden: { ...TOMMA_SVAR, byggdeNytt: "nej", andradePlanlosning: "nej", nyttEllerBytt: "bytt", battreEllerLiknande: "liknande" },
      onChange: () => {},
      helaBeloppet: 1_000_000,
      flerAgare,
    }),
  );
  const dok = new DOMParser().parseFromString(html, "text/html");
  const fieldset = [...dok.querySelectorAll("fieldset")].find(
    (f) => (f.querySelector("legend")?.textContent ?? "").trim() === "Hur var skicket vid förvärvet?",
  );
  if (!fieldset) throw new Error("fråga 6 renderas inte");
  return [...fieldset.querySelectorAll("*")].map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim());
}

describe("hjälptexten till skicket vid förvärvet", () => {
  it("flera ägare: svaret gäller alla som ägde bostaden då", () => {
    const texter = fraga6(true);
    expect(texter).toContain(lydelse("Hjälptexten till skicket vid förvärvet, flera ägare"));
    expect(texter).not.toContain(lydelse("Hjälptexten till skicket vid förvärvet, ensam ägare"));
  });

  it("ensam ägare: när du köpte bostaden (Kristoffer 2026-12-22), inte tillträdet", () => {
    const texter = fraga6(false);
    expect(texter).toContain(lydelse("Hjälptexten till skicket vid förvärvet, ensam ägare"));
    expect(texter.some((t) => t.includes("tillträdde"))).toBe(false);
    expect(texter).not.toContain(lydelse("Hjälptexten till skicket vid förvärvet, flera ägare"));
  });
});

// Fråga 7 i projektets ändringsläge, för en såld bostad (docs/design.md,
// "Detsamma gäller hjälptexten till skicket vid försäljningen", 2026-12-07).
function fraga7(flerAgare: boolean): string[] {
  const html = renderToStaticMarkup(
    createElement(FragetradetFalt, {
      initial: {
        namn: "Fasaden",
        ...TOMMA_SVAR,
        byggdeNytt: "nej",
        andradePlanlosning: "nej",
        nyttEllerBytt: "bytt",
        battreEllerLiknande: "liknande",
        skickForvarv: "0",
      },
      skickForsaljning: "",
      helaBeloppet: 1_000_000,
      flerAgare,
    }),
  );
  const dok = new DOMParser().parseFromString(html, "text/html");
  const fieldset = [...dok.querySelectorAll("fieldset")].find(
    (f) => (f.querySelector("legend")?.textContent ?? "").trim() ===
      "Hur var skicket på det du bytt ut eller renoverat när du sålde bostaden?",
  );
  if (!fieldset) throw new Error("fråga 7 renderas inte");
  return [...fieldset.querySelectorAll("*")].map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim());
}

describe("hjälptexten till skicket vid försäljningen, i projektets ändringsläge", () => {
  const ENSAM = "Hjälptexten till skicket vid försäljningen, ensam ägare";
  const FLERA = "Hjälptexten till skicket vid försäljningen, flera ägare";

  it("flera ägare: före arbetet, och svaret gäller alla", () => {
    const texter = fraga7(true);
    expect(texter).toContain(lydelse(FLERA));
    expect(texter).not.toContain(lydelse(ENSAM));
  });

  it("ensam ägare: när du köpte bostaden, som förut", () => {
    const texter = fraga7(false);
    expect(texter).toContain(lydelse(ENSAM));
    expect(texter).not.toContain(lydelse(FLERA));
  });
});
