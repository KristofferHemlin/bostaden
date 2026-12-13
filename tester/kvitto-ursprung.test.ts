import { describe, expect, it } from "vitest";
import { avbrytTill, efterSpara, kvittotsBakatlank, medUrsprung, tolkaUrsprung } from "@/lib/kvitto-ursprung";

// Varifran hon kom (docs/design.md, "Kvittosidorna, ny form"): bara tre
// slags sidor godtas, sa att en adress i en lank aldrig kan skicka henne
// nagon annanstans efter Spara.

const PROJEKT = "/projekt/a0000000-0000-4000-8000-0000000000d2";

describe("tolkaUrsprung", () => {
  it.each([
    ["/", "/"],
    ["/kostnad", "/kostnad"],
    [PROJEKT, PROJEKT],
  ])("godtar %s", (in_, ut) => {
    expect(tolkaUrsprung(in_)).toBe(ut);
  });

  it.each([
    undefined,
    "",
    "https://exempel.se",
    "//exempel.se",
    "/kostnad/nytt",
    "/projekt/inte-ett-id",
    `${PROJEKT}/ny`,
    "/installningar",
    "/?x=1",
  ])("avvisar %s", (in_) => {
    expect(tolkaUrsprung(in_ as string | undefined)).toBeNull();
  });
});

describe("vart sidorna leder", () => {
  it("Spara: ursprunget med kvittots id, annars översikten", () => {
    expect(efterSpara(PROJEKT, "k1")).toBe(`${PROJEKT}?sparat=k1`);
    expect(efterSpara("/kostnad", "k1")).toBe("/kostnad?sparat=k1");
    expect(efterSpara(null, "k1")).toBe("/?sparat=k1");
  });

  it("Avbryt: ursprunget, annars översikten", () => {
    expect(avbrytTill(PROJEKT)).toBe(PROJEKT);
    expect(avbrytTill(null)).toBe("/");
  });

  it("kvittots bakåtlänk säger vart den leder", () => {
    expect(kvittotsBakatlank("/")).toEqual({ href: "/", text: "Översikt" });
    expect(kvittotsBakatlank(PROJEKT)).toEqual({ href: PROJEKT, text: "Projektet" });
    expect(kvittotsBakatlank("/kostnad")).toEqual({ href: "/kostnad", text: "Kvitton" });
    expect(kvittotsBakatlank(null)).toEqual({ href: "/kostnad", text: "Kvitton" });
  });

  it("medUrsprung lägger till fran bara när det finns", () => {
    expect(medUrsprung("/kostnad/k1/dela", PROJEKT)).toBe(`/kostnad/k1/dela?fran=${encodeURIComponent(PROJEKT)}`);
    expect(medUrsprung("/kostnad/k1/dela", null)).toBe("/kostnad/k1/dela");
  });
});
