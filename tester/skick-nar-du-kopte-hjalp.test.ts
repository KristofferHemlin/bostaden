// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Fragetradet, FragetradetFalt, TOMMA_SVAR } from "@/app/projekt/fragetradet";
import type { Kopstillfalle } from "@/doman/fragetradet";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Skickfrågan, hjälptexten och hjälpen vid försäljningen följer läsarens köp
// (docs/design.md, "Skickfrågan frågar om läsarens eget köp", beslutat av
// Kristoffer 2026-12-29). Lydelserna läses ur docs/design.md, inne i testet,
// och jämförs med elementens hela text.

function lydelse(rad: string): string {
  const cell = lydelseITabellrad(lasDesign(), rad);
  const m = cell.match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat: ${cell}`);
  return m[1];
}

const NAMN: Record<Kopstillfalle, string> = {
  bostaden: "när bostaden köptes",
  ni: "flera samma dag",
  andelen: "köpte in sig",
};
const FALL: Kopstillfalle[] = ["bostaden", "ni", "andelen"];

function texterIFraga(html: string, rubrik: string): string[] {
  const dok = new DOMParser().parseFromString(html, "text/html");
  const fieldset = [...dok.querySelectorAll("fieldset")].find(
    (f) => (f.querySelector("legend")?.textContent ?? "").trim() === rubrik,
  );
  if (!fieldset) throw new Error(`frågan "${rubrik}" renderas inte`);
  return [...fieldset.querySelectorAll("*")].map((e) => (e.textContent ?? "").replace(/\s+/g, " ").trim());
}

describe.each(FALL)("skickfrågan, %s", (kop) => {
  const andra = FALL.filter((f) => f !== kop);

  it("frågan och hjälptexten i projektflödet", () => {
    const html = renderToStaticMarkup(
      createElement(Fragetradet, {
        varden: { ...TOMMA_SVAR, byggdeNytt: "nej", andradePlanlosning: "nej", nyttEllerBytt: "bytt", battreEllerLiknande: "liknande" },
        onChange: () => {},
        helaBeloppet: 1_000_000,
        kop,
      }),
    );
    const texter = texterIFraga(html, lydelse(`Frågan, ${NAMN[kop]}`));
    expect(texter).toContain(lydelse(`Hjälptexten, ${NAMN[kop]}`));
    for (const f of andra) expect(texter).not.toContain(lydelse(`Hjälptexten, ${NAMN[f]}`));
  });

  it("hjälpen vid försäljningen i projektets ändringsläge", () => {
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
        kop,
      }),
    );
    const texter = texterIFraga(html, "Hur var skicket på det du bytt ut eller renoverat när du sålde bostaden?");
    expect(texter).toContain(lydelse(`Hjälptexten vid försäljningen, ${NAMN[kop]}`));
    for (const f of andra) expect(texter).not.toContain(lydelse(`Hjälptexten vid försäljningen, ${NAMN[f]}`));
  });
});
