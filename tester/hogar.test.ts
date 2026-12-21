import { describe, expect, it } from "vitest";
import { hogFor, namnForHog } from "@/lib/hogar";

describe("hogen harleds ur svaren", () => {
  it.each([
    [{ atgardstyp: "nybyggnad" as const, battre_kvalitet: null }, "forbattring"],
    [{ atgardstyp: "planlosning" as const, battre_kvalitet: null }, "forbattring"],
    [{ atgardstyp: "nytt_tillagg" as const, battre_kvalitet: null }, "forbattring"],
    [{ atgardstyp: "utbytt" as const, battre_kvalitet: true }, "delvis"],
    [{ atgardstyp: "utbytt" as const, battre_kvalitet: false }, "reparation"],
    [{ atgardstyp: null, battre_kvalitet: null }, "vantar"],
  ])("%o ger %s", (p, hog) => {
    expect(hogFor(p)).toBe(hog);
  });
});

describe("det dolda projektets namn", () => {
  it("kvittonas gemensamma Vad gällde det?", () => {
    expect(
      namnForHog([
        { anteckning: "Badrummet", leverantor: "Bauhaus" },
        { anteckning: " Badrummet ", leverantor: "Rörfirman Exempel AB" },
      ]),
    ).toBe("Badrummet");
  });

  it("olika anteckningar: den forsta", () => {
    expect(
      namnForHog([
        { anteckning: "Kakel till badrummet", leverantor: "Bauhaus" },
        { anteckning: "Badrummet", leverantor: "Rörfirman Exempel AB" },
      ]),
    ).toBe("Kakel till badrummet");
  });

  it("en anteckning saknas: den som finns", () => {
    expect(
      namnForHog([
        { anteckning: null, leverantor: "Bauhaus" },
        { anteckning: "Badrummet", leverantor: "Rörfirman Exempel AB" },
      ]),
    ).toBe("Badrummet");
  });

  it("utan anteckningar: leverantoren", () => {
    expect(namnForHog([{ anteckning: "  ", leverantor: "Elgiganten" }])).toBe("Elgiganten");
  });

  it("utan nagot: Kvitton", () => {
    expect(namnForHog([{ anteckning: null, leverantor: null }])).toBe("Kvitton");
  });

  it("en lang anteckning kortas till 80 tecken", () => {
    const namn = namnForHog([{ anteckning: "a".repeat(200), leverantor: null }]);
    expect(namn).toBe(`${"a".repeat(79)}…`);
  });
});
