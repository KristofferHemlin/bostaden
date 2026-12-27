import { describe, expect, it } from "vitest";
import { kostnad } from "./_hjalp";
import { arssummaSomRaknasInte } from "@/lib/raknas-inte-i-underlaget";

// Punkt 18 i genomgången, beslutat av Kristoffer 2026-12-27 (förslag A):
// "varav … räknas inte" i årsrubriken visar bara det som är avgjort. Ett
// kvitto efter försäljningen med frågan om arbetet obesvarad är en öppen
// fråga, som ett osorterat kvitto, och räknas inte i varav.
const GRANSER = { inkopsdatum: "2020-01-01", forsaljningsdatum: "2026-06-01" };

describe("årsrubrikens varav räknar bara det som är avgjort", () => {
  it("ett kvitto efter försäljningen med obesvarad fråga räknas inte i varav", () => {
    const k = kostnad({ id: "a", totalbelopp: 1_500_000, dokumentdatum: "2026-10-05", arbete_fore_forsaljning: null });
    expect(arssummaSomRaknasInte([k], GRANSER)).toBe(0);
  });

  it("svaret nej räknas i varav, med hela kvittots belopp", () => {
    const k = kostnad({ id: "a", totalbelopp: 1_500_000, dokumentdatum: "2026-10-05", arbete_fore_forsaljning: false });
    expect(arssummaSomRaknasInte([k], GRANSER)).toBe(1_500_000);
  });

  it("svaret ja räknas inte i varav", () => {
    const k = kostnad({ id: "a", totalbelopp: 1_500_000, dokumentdatum: "2026-10-05", arbete_fore_forsaljning: true });
    expect(arssummaSomRaknasInte([k], GRANSER)).toBe(0);
  });

  it("ett kvitto före köpet räknas i varav som förut", () => {
    const k = kostnad({ id: "a", totalbelopp: 400_000, dokumentdatum: "2019-05-01" });
    expect(arssummaSomRaknasInte([k], GRANSER)).toBe(400_000);
  });
});
