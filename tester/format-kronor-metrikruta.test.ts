import { describe, expect, it } from "vitest";
import { formateraKronor } from "@/lib/format";

// docs/design.md, Typografi: belopp och enhet halls ihop av harda mellanslag.
// Metrikrutornas undantag – raden fick brytas fore "kr" – ar borta sedan
// 2026-12-13, nar bostadskortet ersatte rutorna (docs/design.md, "Översikten,
// ny form"): dar bryts beloppet aldrig, och formateraKronorMetrikruta ar
// borttagen.

const HART = "\u00a0";

describe("formateraKronor", () => {
  it("haller ihop belopp och enhet", () => {
    expect(formateraKronor(123_456_789)).not.toContain(" ");
    expect(formateraKronor(123_456_789).endsWith(`${HART}kr`)).toBe(true);
  });
});
