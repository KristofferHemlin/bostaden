import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HOGARNAS_TEXT } from "@/app/hogar/hogar-vy";

// Lydelsen laser ur docs/design.md inne i provet, aldrig pa modulniva.
describe("högarnas text under rubriken", () => {
  it("är den som står i docs/design.md", () => {
    const design = readFileSync("docs/design.md", "utf-8");
    const m = design.match(/\*\*Texten under rubriken \*Kvittona i högar\* är:\*\* \*"([^"]+)"\*/);
    expect(m, "raden om högarnas text hittades inte i docs/design.md").not.toBeNull();
    expect(HOGARNAS_TEXT).toBe(m![1]);
  });
});
