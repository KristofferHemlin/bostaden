import { describe, expect, it } from "vitest";
import {
  ARSTIDER,
  DAGAR_MELLAN_MEJL,
  EN_GANG,
  kanVisaDeklarationskortet,
  narsAv,
  plusDagar,
  sparrenSlapper,
  UTSKICKSDAGAR,
  valjMejl,
  type Mottagare,
} from "@/lib/paminnelser/regler";

// Reglerna for vem som far vilket paminnelsemejl (beslutat av Kristoffer
// 2026-12-27): en handfull enskilda fall, och till sist flera ar dag for dag
// for att se att sparren haller i alla kombinationer.

const JA: Mottagare = {
  svar: "ja",
  kontoSkapat: "2026-06-01",
  harKvitto: true,
  senasteKvitto: "2026-06-01",
  harOsaldBostad: true,
  forsaljningar: [],
  tidigareMejl: [],
  stoppad: false,
};
const NY: Mottagare = { ...JA, kontoSkapat: "2027-03-01", harKvitto: false, senasteKvitto: null };

describe("hur många mejlet når i dag (statistiken)", () => {
  const nar = (m: Mottagare, idag = "2026-12-27") =>
    (["kom_igang", "april", "juli", "oktober", "januari", "deklarera"] as const).filter((s) => narsAv(m, s, idag));

  it("den som sagt ja nås av alla fyra årstidsmejlen", () => {
    expect(nar(JA)).toEqual(["april", "juli", "oktober", "januari"]);
  });
  it.each([["nej"], [null]] as const)("svaret %s når inget mejl alls", (svar) => {
    expect(nar({ ...JA, svar, harKvitto: false, kontoSkapat: "2026-12-20", forsaljningar: ["2026-06-01"] })).toEqual([]);
  });
  it("en studs eller en såld bostad tar bort henne", () => {
    expect(nar({ ...JA, stoppad: true })).toEqual([]);
    expect(nar({ ...JA, harOsaldBostad: false })).toEqual([]);
  });
  it("Kom igång når nya konton utan kvitto, en gång", () => {
    const ny: Mottagare = { ...NY, kontoSkapat: "2026-12-20", harOsaldBostad: false };
    expect(nar(ny)).toEqual(["kom_igang"]);
    expect(nar({ ...ny, harKvitto: true })).toEqual([]);
    expect(nar({ ...ny, kontoSkapat: "2026-11-27" })).toEqual([]);
    expect(nar({ ...ny, tidigareMejl: [{ sort: "kom_igang", period: "en_gang", dag: "2026-12-27" }] })).toEqual([]);
  });
  it("Dags att deklarera når den som sålt året nästa mejl gäller", () => {
    const sald: Mottagare = { ...JA, harOsaldBostad: false, forsaljningar: ["2026-06-01"] };
    expect(nar(sald, "2026-12-27")).toEqual(["deklarera"]);
    expect(nar(sald, "2027-04-14")).toEqual(["deklarera"]);
    expect(nar(sald, "2027-04-15")).toEqual([]);
  });
});

describe("årstidens mejl", () => {
  it.each([
    ["2027-04-14", null],
    ["2027-04-15", "april"],
    ["2027-04-28", "april"],
    ["2027-04-29", null],
    ["2027-07-01", "juli"],
    ["2027-10-15", "oktober"],
    ["2027-01-15", "januari"],
  ])("%s: %s", (dag, sort) => {
    expect(valjMejl(JA, dag)?.sort ?? null).toBe(sort);
  });

  it.each([["nej"], [null]] as const)("aldrig när svaret är %s", (svar) => {
    expect(valjMejl({ ...JA, svar }, "2027-04-15")).toBeNull();
  });

  it("inte utan en osåld bostad, inte strax efter ett kvitto, och inte efter en studs", () => {
    expect(valjMejl({ ...JA, harOsaldBostad: false }, "2027-04-15")).toBeNull();
    expect(valjMejl({ ...JA, senasteKvitto: "2027-04-01" }, "2027-04-15")).toBeNull();
    expect(valjMejl({ ...JA, senasteKvitto: "2027-03-01" }, "2027-04-15")?.sort).toBe("april");
    expect(valjMejl({ ...JA, stoppad: true }, "2027-04-15")).toBeNull();
  });

  it("samma mejl går en gång per år", () => {
    const fatt = { ...JA, tidigareMejl: [{ sort: "april", period: "2027", dag: "2027-04-15" }] };
    expect(valjMejl(fatt, "2027-04-20")).toBeNull();
    expect(valjMejl(fatt, "2028-04-15")).toEqual({ sort: "april", period: "2028" });
  });
});

describe("Kom igång", () => {
  it("går en gång, från dag 7, till den som sagt ja och inte lagt in något kvitto", () => {
    expect(valjMejl(NY, "2027-03-07")).toBeNull();
    expect(valjMejl(NY, "2027-03-08")).toEqual({ sort: "kom_igang", period: EN_GANG });
    expect(valjMejl({ ...NY, harKvitto: true }, "2027-03-08")).toBeNull();
    expect(valjMejl({ ...NY, tidigareMejl: [{ sort: "kom_igang", period: EN_GANG, dag: "2027-03-08" }] }, "2027-03-20")).toBeNull();
  });

  it("går inte till den som sagt nej eller inte svarat, eller vars konto är äldre", () => {
    expect(valjMejl({ ...NY, svar: "nej" }, "2027-03-08")).toBeNull();
    expect(valjMejl({ ...NY, svar: null }, "2027-03-08")).toBeNull();
    expect(valjMejl(NY, "2027-03-31")).toBeNull();
  });

  it("går före nästa årstids mejl: ligger det för nära hoppas det över, inte Kom igång", () => {
    // 8 mars och 15 april ar for tatt.
    const fatt = { ...NY, tidigareMejl: [{ sort: "kom_igang", period: EN_GANG, dag: "2027-03-08" }] };
    expect(valjMejl(fatt, "2027-04-15")).toBeNull();
    expect(valjMejl(fatt, "2027-07-01")?.sort).toBe("juli");
  });
});

describe("Dags att deklarera", () => {
  const SALT: Mottagare = { ...JA, forsaljningar: ["2026-09-10"], harOsaldBostad: false };
  it("går i mars året efter, och bara det året", () => {
    expect(valjMejl(SALT, "2027-03-14")).toBeNull();
    expect(valjMejl(SALT, "2027-03-15")).toEqual({ sort: "deklarera", period: "2027" });
    expect(valjMejl(SALT, "2028-03-15")).toBeNull();
    expect(valjMejl({ ...SALT, svar: null }, "2027-03-15")).toBeNull();
  });

  it("hoppar över januari, så att deklarationen får plats", () => {
    const m = { ...SALT, harOsaldBostad: true };
    expect(valjMejl(m, "2027-01-15")).toBeNull();
    expect(valjMejl({ ...m, forsaljningar: [] }, "2027-01-15")?.sort).toBe("januari");
  });

  it("kortet i appen är för den som inte får mejlet", () => {
    expect(kanVisaDeklarationskortet(null, "2027-03-15")).toBe(true);
    expect(kanVisaDeklarationskortet("nej", "2027-05-04")).toBe(true);
    expect(kanVisaDeklarationskortet("ja", "2027-03-15")).toBe(false);
    expect(kanVisaDeklarationskortet("nej", "2027-05-05")).toBe(false);
    expect(kanVisaDeklarationskortet("nej", "2027-03-14")).toBe(false);
  });
});

describe("spärren, dag för dag i fyra år", () => {
  const DAGAR = Array.from({ length: 4 * 365 }, (_, i) => plusDagar("2026-06-01", i));

  it("aldrig två mejl i samma kvartal eller inom 60 dagar, och Kom igång går till varje nytt konto utan kvitto", () => {
    let mejl = 0;
    for (let start = 0; start < 366; start += 1) {
      for (const forsaljningar of [[], [plusDagar(DAGAR[start], 200)]]) {
        const m: Mottagare = { ...NY, kontoSkapat: DAGAR[start], forsaljningar };
        const tidigare: { sort: string; period: string; dag: string }[] = [];
        for (const dag of DAGAR.slice(start)) {
          const val = valjMejl({ ...m, tidigareMejl: tidigare }, dag);
          if (val) tidigare.push({ ...val, dag });
        }
        mejl += tidigare.length;
        expect(tidigare[0], DAGAR[start]).toEqual({ sort: "kom_igang", period: EN_GANG, dag: plusDagar(DAGAR[start], 7) });
        tidigare.forEach((t, i) => {
          const andra = tidigare.filter((_, j) => j !== i).map((x) => x.dag);
          if (!sparrenSlapper(andra, t.dag)) throw new Error(`för tätt: ${JSON.stringify(tidigare)}`);
        });
      }
    }
    expect(mejl).toBeGreaterThan(5000);
  }, 30_000);

  it("ett utskick som sprids ut får ändå plats före nästa", () => {
    const dagar = ARSTIDER.map((a) => `2027-${a.dag}`).sort();
    dagar.forEach((d, i) => {
      const nasta = dagar[i + 1] ?? "2028-01-15";
      const sista = plusDagar(d, UTSKICKSDAGAR - 1);
      expect(plusDagar(sista, DAGAR_MELLAN_MEJL) <= nasta, `${sista} → ${nasta}`).toBe(true);
    });
  });
});
