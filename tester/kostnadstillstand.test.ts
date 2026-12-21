import { describe, expect, it } from "vitest";
import { harledKostnadstillstand } from "@/doman/berakningar";
import { kostnad } from "./_hjalp";

describe("kostnadens tillstand harleds, lagras inte", () => {
  it("utan datum och okopplad ar oberoende av varandra", () => {
    const t = harledKostnadstillstand(
      kostnad({ dokumentdatum: null, projekt_id: null }),
    );
    expect(t).toMatchObject({ utan_datum: true, okopplad: true, kopplad: false });
  });

  it("en daterad men oklassificerad faktura ar okopplad", () => {
    const t = harledKostnadstillstand(kostnad({ projekt_id: null }));
    expect(t).toMatchObject({ utan_datum: false, okopplad: true });
  });

  it("kopplad sa snart en rad ar fordelad till ett projekt", () => {
    const t = harledKostnadstillstand(kostnad({ projekt_id: "p1" }));
    expect(t).toMatchObject({ kopplad: true, okopplad: false });
  });

  it("en rad som bara ar fordelad till privat ar inte en projektkoppling", () => {
    const t = harledKostnadstillstand(
      kostnad({
        rader: [
          {
            artikel: "torkstativ",
            belopp: 100_000,
            fordelningar: [{ projekt_id: null, privat: true, andel: 1 }],
          },
        ],
      }),
    );
    expect(t.okopplad).toBe(true);
  });
});
