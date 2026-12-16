// Bostadstipsens svar och lydelser (docs/design.md, "Bostadstips efter
// försäljningen", beslutat 2026-12-16). Lydelserna lases ur design.md, aldrig
// ur koden (CLAUDE.md), och filen lases inne i varje prov.

import { describe, expect, it } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";
import { formateraAntal, formateraKronor } from "@/lib/format";
import * as T from "@/lib/bostadstips/sokning";
import { parametrarUr, sammanfattning, sokKommuner, tillParametrar, tolkaKronor, tolkaParametrar } from "@/lib/bostadstips/sokning";
import type { Sokning } from "@/lib/bostadstips/lankar";

const RUBRIK = "### Bostadstips efter försäljningen";

/** Avsnittet, sa att tabellrader med samma namn i andra avsnitt inte traffas. */
function avsnitt(): string {
  const design = lasDesign();
  const start = design.indexOf(RUBRIK);
  if (start < 0) throw new Error(`design.md saknar rubriken "${RUBRIK}"`);
  const slut = design.indexOf("\n### ", start + RUBRIK.length);
  if (slut < 0) throw new Error(`hittar inte slutet pa avsnittet "${RUBRIK}"`);
  return design.slice(start, slut);
}

/** Cellens citat: *"a"* ger ["a"], *"a"*, *"b"* ger ["a", "b"]. */
function citat(rad: string): string[] {
  const cell = lydelseITabellrad(avsnitt(), rad);
  const traffar = [...cell.matchAll(/\*"([^"]+)"\*/g)].map((m) => m[1]);
  if (traffar.length === 0) throw new Error(`raden "${rad}" har inget citat: ${cell}`);
  return traffar;
}

describe("lydelserna star i design.md", () => {
  const enkla: [string, string][] = [
    ["Raden på översikten", T.LETAR_FRAGA],
    ["Raden på översikten, underrad", T.LETAR_FRAGA_RAD],
    ["Frågornas sidtitel", T.FRAGOR_SIDTITEL],
    ["Frågornas rubrik", T.FRAGOR_RUBRIK],
    ["Raden under rubriken", T.FRAGOR_UNDERRAD],
    ["Första frågan", T.FRAGA_KOMMUN],
    ["Sökfältets etikett", T.KOMMUN_SOKFALT],
    ["Hjälptexten under kommunerna", T.KOMMUN_HJALP],
    ["När ingen kommun är vald", T.KOMMUN_SAKNAS],
    ["Andra frågan", T.FRAGA_TYP],
    ["Tredje frågan", T.FRAGA_RUM],
    ["Hjälptexten under rummen", T.RUM_HJALP],
    ["Hjälptexten under typerna", T.TYP_HJALP],
    ["Rumsvalens tomma alternativ", T.RUM_VALFRITT],
    ["Fjärde frågan", T.FRAGA_PRIS],
    ["Primärknappen", T.VISA_SOKNINGEN],
    ["Förslagssidans rubrik", T.FORSLAG_RUBRIK],
    ["Raden under knapparna", T.KNAPPARNAS_RAD],
    ["Länken tillbaka", T.ANDRA_SVAREN],
    ["Sökningens rad utan typ, rum och pris", T.ALLA_TILL_SALU],
    ["När svaren inte gick att spara", T.SPARFEL],
    ["Raden på översikten när svaren finns", T.SPARADE_FRAGA],
    ["Raden på översikten när svaren finns, underrad", T.SPARADE_FRAGA_RAD],
    ["Raden i Ditt konto", T.RADERA_TITEL],
    ["Raden i Ditt konto, underrad", T.RADERA_UNDERRAD],
    ["Frågan i raden", T.RADERA_FRAGA],
    ["När det är raderat", T.RADERAT],
    ["När raderingen inte gick", T.RADERAFEL],
  ];
  for (const [rad, kod] of enkla) {
    it(rad, () => expect(citat(rad)).toEqual([kod]));
  }

  it("Rutorna", () => expect(citat("Rutorna")).toEqual(T.TYPER.map((t) => t.text)));
  it("Prisfältens etiketter", () => expect(citat("Prisfältens etiketter")).toEqual([T.PRIS_FRAN, T.PRIS_TILL]));
  it("Knapparna i raden", () => expect(citat("Knapparna i raden")).toEqual([T.RADERA_JA, T.RADERA_AVBRYT]));
  it("Knapparna", () =>
    expect(citat("Knapparna")).toEqual([T.KNAPP_HEMNET, T.KNAPP_BOOLI, T.KNAPP_BONEO]));

  it("Hjälptexten under priset", () => {
    const [mall] = citat("Hjälptexten under priset");
    expect(T.prisHjalp("Storgatan 4 B", 415_000_000)).toBe(
      mall.replace("{adress}", "Storgatan 4 B").replace("{pris}", formateraKronor(415_000_000)),
    );
  });

  it("Rumsvalens etiketter", () => expect(citat("Rumsvalens etiketter")).toEqual([T.RUM_MINST, T.RUM_HOGST]));

  it("Sökningens rad, rum", () => {
    const [minst] = citat("Sökningens rad, rum");
    const [hogst] = citat("Sökningens rad, bara högst antal rum");
    const [bada] = citat("Sökningens rad, båda rumsgränserna");
    const [samma] = citat("Sökningens rad, samma antal rum i båda");
    expect(T.rumText(3, null)).toBe(minst.replace("{n}", "3"));
    expect(T.rumText(null, 3)).toBe(hogst.replace("{n}", "3"));
    expect(T.rumText(2, 3)).toBe(bada.replace("{minst}", "2").replace("{högst}", "3"));
    expect(T.rumText(3, 3)).toBe(samma.replace("{n}", "3"));
    expect(T.rumText(null, null)).toBeNull();
  });

  it("Sökningens rad, flera typer", () => {
    const [mall] = citat("Sökningens rad, flera typer");
    expect(T.typerText(["bostadsratt", "villa", "radhus"])).toBe(
      mall.replace("{typ}", "Bostadsrätt").replace("{typ}", "villa").replace("{typ}", "radhus"),
    );
    expect(T.typerText(["villa", "radhus"])).toBe("Villa eller radhus");
    expect(T.typerText(["villa"])).toBe("Villa");
    expect(T.typerText([])).toBeNull();
  });

  it("Sökningens rad, pris", () => {
    const [bada] = citat("Sökningens rad, pris med båda gränserna");
    const [fran] = citat("Sökningens rad, bara pris från");
    const [till] = citat("Sökningens rad, bara pris till");
    expect(T.prisText(5_000_000, 8_000_000)).toBe(
      bada.replace("{från}", formateraAntal(5_000_000)).replace("{till}", formateraKronor(800_000_000)),
    );
    expect(T.prisText(5_000_000, null)).toBe(fran.replace("{från}", formateraKronor(500_000_000)));
    expect(T.prisText(null, 8_000_000)).toBe(till.replace("{till}", formateraKronor(800_000_000)));
    expect(T.prisText(null, null)).toBeNull();
  });
});

describe("svaren ur adressen", () => {
  it("tre kommuner och alla filter", () => {
    expect(
      tolkaParametrar({ k: ["0184", "0162", "0180"], typ: "bostadsratt", rum: "2", fran: "5000000", till: "8000000" }),
    ).toEqual({
      kommunkoder: ["0184", "0162", "0180"],
      typer: ["bostadsratt"],
      rumMin: 2,
      rumMax: null,
      prisFran: 5_000_000,
      prisTill: 8_000_000,
    });
  });

  it("en kommun som strang, inga filter", () => {
    expect(tolkaParametrar({ k: "2580" })).toEqual({
      kommunkoder: ["2580"],
      typer: [],
      rumMin: null,
      rumMax: null,
      prisFran: null,
      prisTill: null,
    });
  });

  it("ingen kommun ar ingen sokning", () => {
    expect(tolkaParametrar({ typ: "villa" })).toBeNull();
  });

  it("fyra kommuner ar ingen sokning", () => {
    expect(tolkaParametrar({ k: ["0184", "0162", "0180", "2580"] })).toBeNull();
  });

  it("okanda koder och dubbletter raknas inte", () => {
    expect(tolkaParametrar({ k: ["9999", "0184", "0184"] })?.kommunkoder).toEqual(["0184"]);
  });

  it("ogiltiga valfria svar hoppas over", () => {
    expect(tolkaParametrar({ k: "0184", typ: "slott", rum: "9", rummax: "0", fran: "abc" })).toEqual({
      kommunkoder: ["0184"],
      typer: [],
      rumMin: null,
      rumMax: null,
      prisFran: null,
      prisTill: null,
    });
  });

  it("flera typer i fragans ordning, utan dubbletter och okanda", () => {
    expect(tolkaParametrar({ k: "0184", typ: ["radhus", "slott", "villa", "radhus"] })?.typer).toEqual(["villa", "radhus"]);
  });

  it("minst och hogst antal rum, och omkastade vands", () => {
    const s = tolkaParametrar({ k: "0184", rum: "2", rummax: "3" });
    expect([s?.rumMin, s?.rumMax]).toEqual([2, 3]);
    const v = tolkaParametrar({ k: "0184", rum: "4", rummax: "2" });
    expect([v?.rumMin, v?.rumMax]).toEqual([2, 4]);
  });

  it("omkastade prisgranser vands", () => {
    const s = tolkaParametrar({ k: "0184", fran: "8000000", till: "5000000" });
    expect([s?.prisFran, s?.prisTill]).toEqual([5_000_000, 8_000_000]);
  });

  it("tillParametrar och tolkaParametrar ar varandras motsats", () => {
    const sokning: Sokning = {
      kommunkoder: ["0184", "0180"],
      typer: ["villa", "radhus"],
      rumMin: 2,
      rumMax: 4,
      prisFran: 3_000_000,
      prisTill: null,
    };
    const q = new URLSearchParams(tillParametrar(sokning));
    expect(tolkaParametrar(parametrarUr(q))).toEqual(sokning);
  });
});

describe("prisfaltet", () => {
  it("formaterat med mellanslag och hart mellanslag", () => {
    expect(tolkaKronor("5 000 000")).toBe(5_000_000);
    expect(tolkaKronor("5 000 000")).toBe(5_000_000);
  });
  it("oren efter komma kapas", () => expect(tolkaKronor("4 150 000,50")).toBe(4_150_000));
  it("tomt ar null, inte 0", () => {
    expect(tolkaKronor("")).toBeNull();
    expect(tolkaKronor(undefined)).toBeNull();
  });
  it("0 ar ett svar", () => expect(tolkaKronor("0")).toBe(0));
});

describe("sammanfattningen", () => {
  it("tre kommuner med alla filter", () => {
    expect(
      sammanfattning({
        kommunkoder: ["0184", "0162", "0180"],
        typer: ["bostadsratt"],
        rumMin: 2,
        rumMax: null,
        prisFran: 5_000_000,
        prisTill: 8_000_000,
      }),
    ).toEqual({
      kommuner: "Solna, Danderyd och Stockholm",
      rad: `Bostadsrätt · minst 2 rum · ${formateraAntal(5_000_000)}–${formateraKronor(800_000_000)}`,
    });
  });

  it("flera typer och ett intervall av rum", () => {
    expect(
      sammanfattning({ kommunkoder: ["0180"], typer: ["villa", "radhus"], rumMin: 2, rumMax: 3, prisFran: null, prisTill: null })
        .rad,
    ).toBe("Villa eller radhus · 2–3 rum");
  });

  it("tva kommuner utan filter", () => {
    expect(
      sammanfattning({ kommunkoder: ["0184", "0180"], typer: [], rumMin: null, rumMax: null, prisFran: null, prisTill: null }),
    ).toEqual({ kommuner: "Solna och Stockholm", rad: "Alla bostäder till salu" });
  });
});

describe("sokfaltet for kommuner", () => {
  it("Lulea hittar Luleå", () => {
    expect(sokKommuner("lulea", []).map((k) => k.namn)).toEqual(["Luleå"]);
  });

  it("de som borjar med texten kommer fore de som innehaller den", () => {
    expect(sokKommuner("sala", []).map((k) => k.namn)).toEqual(["Sala", "Uppsala"]);
  });

  it("redan valda visas inte", () => {
    expect(sokKommuner("solna", ["0184"])).toEqual([]);
  });

  it("hogst atta traffar", () => {
    expect(sokKommuner("a", [])).toHaveLength(8);
  });

  it("en tom text ger inga traffar", () => {
    expect(sokKommuner("  ", [])).toEqual([]);
  });
});
