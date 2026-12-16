// Sokningslankarna till Hemnet, Booli och Boneo (src/lib/bostadstips).
//
// De fullstandiga adresserna nedan ar MATNINGAR, inte resultat av var egen
// kod: var och en oppnades for hand 2026-12-16 och hamnade ratt (sidans titel
// och antal filter lasta). De star darfor som konstanter (CLAUDE.md, "det
// vantade talet raknas fram ur samma kalla som koden" – undantaget for
// avlasta varden). Byggs en lank om sa att den skiljer sig fran en uppmatt
// adress ar den inte langre provad mot sajten.

import { describe, expect, it } from "vitest";
import { KOMMUNER, kommunForKod } from "@/lib/bostadstips/kommuner";
import { booliLank, boneoLank, hemnetLank, type Sokning } from "@/lib/bostadstips/lankar";

const SOLNA = "0184";
const DANDERYD = "0162";
const STOCKHOLM = "0180";

const TRE_KOMMUNER: Sokning = {
  kommunkoder: [SOLNA, DANDERYD, STOCKHOLM],
  typer: [],
  rumMin: null,
  rumMax: null,
  prisFran: null,
  prisTill: null,
};

const FILTER_UTAN_TYP: Sokning = { ...TRE_KOMMUNER, rumMin: 2, prisFran: 5_000_000, prisTill: 8_000_000 };

describe("uppmatta adresser", () => {
  it("Hemnet, tre kommuner utan filter: 'Bostäder till salu (8 836) – Solna kommun m.fl.'", () => {
    expect(hemnetLank(TRE_KOMMUNER)).toBe(
      "https://www.hemnet.se/bostader?location_ids[]=18028&location_ids[]=17892&location_ids[]=18031",
    );
  });

  it("Hemnet, tre kommuner, minst 2 rum, 5–8 Mkr: 'Bostäder till salu (297) – Solna kommun m.fl.'", () => {
    expect(hemnetLank(FILTER_UTAN_TYP)).toBe(
      "https://www.hemnet.se/bostader?location_ids[]=18028&location_ids[]=17892&location_ids[]=18031&rooms_min=2&price_min=5000000&price_max=8000000",
    );
  });

  it("Booli, tre kommuner utan filter: 'Bostäder till salu i Solna kommun m.fl.'", () => {
    expect(booliLank(TRE_KOMMUNER)).toBe("https://www.booli.se/sok/till-salu?areaIds=35,18,1");
  });

  it("Booli, tre kommuner, minst 2 rum, 5–8 Mkr: tre sokfilter", () => {
    expect(booliLank(FILTER_UTAN_TYP)).toBe(
      "https://www.booli.se/sok/till-salu?areaIds=35,18,1&minRooms=2&minListPrice=5000000&maxListPrice=8000000",
    );
  });

  it("Boneo, tre kommuner, bostadsratt, minst 2 rum, 5–8 Mkr: 'Solna +2', fyra sokfilter, 1 210 lagenheter", () => {
    expect(boneoLank({ ...FILTER_UTAN_TYP, typer: ["bostadsratt"] })).toBe(
      "https://www.boneo.se/bostad?sort=field_property_publish_date&order=desc" +
        "&f[]=field_property_type:Bostadsr%C3%A4tt" +
        "&f[]=field_property_rum_filter:[2%20TO%20*]" +
        "&f[]=field_property_price:[5000000%20TO%208000000]" +
        "&locs_field_name=%5B%7B%22locs_field_name%22%3A%22Solna%22%2C%22locs_field_combination%22%3A%22field_property_province%22%7D%2C%7B%22locs_field_name%22%3A%22Danderyd%22%2C%22locs_field_combination%22%3A%22field_property_province%22%7D%2C%7B%22locs_field_name%22%3A%22Stockholm%22%2C%22locs_field_combination%22%3A%22field_property_province%22%7D%5D",
    );
  });

  it("Boneo, Luleå, villa: '9 villor i Luleå'", () => {
    expect(boneoLank({ ...TRE_KOMMUNER, kommunkoder: ["2580"], typer: ["villa"] })).toBe(
      "https://www.boneo.se/bostad?sort=field_property_publish_date&order=desc" +
        "&f[]=field_property_type:Villa" +
        "&locs_field_name=%5B%7B%22locs_field_name%22%3A%22Lule%C3%A5%22%2C%22locs_field_combination%22%3A%22field_property_province%22%7D%5D",
    );
  });

  it("Boneo, Stockholm, radhus: '48 par/kedje/radhus i Stockholm'", () => {
    expect(boneoLank({ ...TRE_KOMMUNER, kommunkoder: [STOCKHOLM], typer: ["radhus"] })).toBe(
      "https://www.boneo.se/bostad?sort=field_property_publish_date&order=desc" +
        "&f[]=field_property_type:Radhus" +
        "&locs_field_name=%5B%7B%22locs_field_name%22%3A%22Stockholm%22%2C%22locs_field_combination%22%3A%22field_property_province%22%7D%5D",
    );
  });
});

describe("bostadstypen", () => {
  // Hemnets och Boolis typvarden ar uppmatta tidigare (soklankar-hemnet-booli.md):
  // Hagersten bostadsratt, Älvsjö villa och radhus, Söderhamn villa, Booli
  // Kedjehus-Parhus-Radhus ur deras egen sitemap.
  const fall = [
    ["bostadsratt", "&item_types[]=bostadsratt", "&objectType=L%C3%A4genhet"],
    ["villa", "&item_types[]=villa", "&objectType=Villa"],
    ["radhus", "&item_types[]=radhus", "&objectType=Kedjehus-Parhus-Radhus"],
  ] as const;

  for (const [typ, hemnet, booli] of fall) {
    it(`${typ} ger exakt en typ per sajt`, () => {
      const sokning: Sokning = { ...TRE_KOMMUNER, kommunkoder: [STOCKHOLM], typer: [typ] };
      expect(hemnetLank(sokning)).toBe(`https://www.hemnet.se/bostader?location_ids[]=18031${hemnet}`);
      expect(booliLank(sokning)).toBe(`https://www.booli.se/sok/till-salu?areaIds=1${booli}`);
    });
  }
});

// Uppmatt 2026-12-16 i Stockholms kommun, for hand: flera typer betyder nagon
// av dem hos alla tre (summan av typerna var for sig), och rummen ar ett
// intervall som tar med gransen. Talen ar sidornas egna, lasta da.
describe("flera typer och ett intervall av rum, uppmatta", () => {
  const VILLA_RADHUS: Sokning = { ...TRE_KOMMUNER, kommunkoder: [STOCKHOLM], typer: ["villa", "radhus"] };
  const MED_RUM: Sokning = { ...VILLA_RADHUS, rumMin: 2, rumMax: 3 };
  const BONEO_STOCKHOLM =
    "&locs_field_name=%5B%7B%22locs_field_name%22%3A%22Stockholm%22%2C%22locs_field_combination%22%3A%22field_property_province%22%7D%5D";

  it("Hemnet: villor 134 + radhus 170 = 'Hus till salu (304)'", () => {
    expect(hemnetLank(VILLA_RADHUS)).toBe(
      "https://www.hemnet.se/bostader?location_ids[]=18031&item_types[]=villa&item_types[]=radhus",
    );
  });

  it("Hemnet, 2–3 rum: 'Minst 2 rum', 'Max 3 rum', 23 hus", () => {
    expect(hemnetLank(MED_RUM)).toBe(
      "https://www.hemnet.se/bostader?location_ids[]=18031&item_types[]=villa&item_types[]=radhus&rooms_min=2&rooms_max=3",
    );
  });

  it("Booli: 126 + 178 = 304 bostäder, 'Hus till salu i Stockholms kommun'", () => {
    expect(booliLank(VILLA_RADHUS)).toBe(
      "https://www.booli.se/sok/till-salu?areaIds=1&objectType=Villa,Kedjehus-Parhus-Radhus",
    );
  });

  it("Booli, 2–3 rum: villor 5 + radhus 16 = 21 bostäder", () => {
    expect(booliLank(MED_RUM)).toBe(
      "https://www.booli.se/sok/till-salu?areaIds=1&objectType=Villa,Kedjehus-Parhus-Radhus&minRooms=2&maxRooms=3",
    );
  });

  it("Boneo: villor 45 + radhus 48 = 93 bostäder", () => {
    expect(boneoLank(VILLA_RADHUS)).toBe(
      "https://www.boneo.se/bostad?sort=field_property_publish_date&order=desc" +
        "&f[]=field_property_type:Villa&f[]=field_property_type:Radhus" +
        BONEO_STOCKHOLM,
    );
  });

  it("Boneo, 2–3 rum: [2 TO 3] gav 2, och 2 och uppåt 85 mot 4 och uppåt 83", () => {
    expect(boneoLank(MED_RUM)).toBe(
      "https://www.boneo.se/bostad?sort=field_property_publish_date&order=desc" +
        "&f[]=field_property_type:Villa&f[]=field_property_type:Radhus" +
        "&f[]=field_property_rum_filter:[2%20TO%203]" +
        BONEO_STOCKHOLM,
    );
  });

  it("härledd, inte uppmätt: alla tre typerna står i frågans ordning", () => {
    const alla: Sokning = { ...TRE_KOMMUNER, kommunkoder: [STOCKHOLM], typer: ["bostadsratt", "villa", "radhus"] };
    expect(hemnetLank(alla)).toBe(
      "https://www.hemnet.se/bostader?location_ids[]=18031&item_types[]=bostadsratt&item_types[]=villa&item_types[]=radhus",
    );
    expect(booliLank(alla)).toBe(
      "https://www.booli.se/sok/till-salu?areaIds=1&objectType=L%C3%A4genhet,Villa,Kedjehus-Parhus-Radhus",
    );
  });

  it("härledd, inte uppmätt: bara högst ger rooms_max, maxRooms och [1 TO högst]", () => {
    const sokning: Sokning = { ...TRE_KOMMUNER, kommunkoder: [STOCKHOLM], rumMax: 3 };
    expect(hemnetLank(sokning)).toBe("https://www.hemnet.se/bostader?location_ids[]=18031&rooms_max=3");
    expect(booliLank(sokning)).toBe("https://www.booli.se/sok/till-salu?areaIds=1&maxRooms=3");
    expect(boneoLank(sokning)).toContain("&f[]=field_property_rum_filter:[1%20TO%203]&");
  });
});

describe("ett pris med bara en grans", () => {
  it("bara fran: Hemnet price_min, Booli minListPrice, Boneo [fran TO *]", () => {
    const sokning: Sokning = { ...TRE_KOMMUNER, kommunkoder: [STOCKHOLM], prisFran: 3_000_000 };
    expect(hemnetLank(sokning)).toBe("https://www.hemnet.se/bostader?location_ids[]=18031&price_min=3000000");
    expect(booliLank(sokning)).toBe("https://www.booli.se/sok/till-salu?areaIds=1&minListPrice=3000000");
    expect(boneoLank(sokning)).toContain("&f[]=field_property_price:[3000000%20TO%20*]&");
  });

  it("bara till: Hemnet price_max, Booli maxListPrice, Boneo [0 TO till]", () => {
    const sokning: Sokning = { ...TRE_KOMMUNER, kommunkoder: [STOCKHOLM], prisTill: 4_000_000 };
    expect(hemnetLank(sokning)).toBe("https://www.hemnet.se/bostader?location_ids[]=18031&price_max=4000000");
    expect(booliLank(sokning)).toBe("https://www.booli.se/sok/till-salu?areaIds=1&maxListPrice=4000000");
    expect(boneoLank(sokning)).toContain("&f[]=field_property_price:[0%20TO%204000000]&");
  });
});

describe("ogiltiga sokningar", () => {
  it("en okand kommunkod kastar med koden i beskedet", () => {
    expect(() => hemnetLank({ ...TRE_KOMMUNER, kommunkoder: ["9999"] })).toThrow("9999");
  });

  it("noll kommuner kastar", () => {
    expect(() => booliLank({ ...TRE_KOMMUNER, kommunkoder: [] })).toThrow();
  });

  it("fyra kommuner kastar: hogst tre", () => {
    expect(() => boneoLank({ ...TRE_KOMMUNER, kommunkoder: [SOLNA, DANDERYD, STOCKHOLM, "2580"] })).toThrow();
  });

  it("samma kommun tva ganger kastar", () => {
    expect(() => hemnetLank({ ...TRE_KOMMUNER, kommunkoder: [SOLNA, SOLNA] })).toThrow();
  });

  it("pris fran storre an pris till kastar", () => {
    expect(() => hemnetLank({ ...TRE_KOMMUNER, prisFran: 8_000_000, prisTill: 5_000_000 })).toThrow();
  });

  it("minst fler rum an hogst kastar", () => {
    expect(() => hemnetLank({ ...TRE_KOMMUNER, rumMin: 4, rumMax: 2 })).toThrow();
  });

  it("samma typ tva ganger, eller i fel ordning, kastar", () => {
    expect(() => hemnetLank({ ...TRE_KOMMUNER, typer: ["villa", "villa"] })).toThrow();
    expect(() => hemnetLank({ ...TRE_KOMMUNER, typer: ["radhus", "villa"] })).toThrow();
  });

  it("rum utanfor 1–5 kastar", () => {
    expect(() => hemnetLank({ ...TRE_KOMMUNER, rumMax: 6 })).toThrow();
    expect(() => hemnetLank({ ...TRE_KOMMUNER, rumMin: 0 })).toThrow();
    expect(() => hemnetLank({ ...TRE_KOMMUNER, rumMin: 6 })).toThrow();
  });
});

describe("kommuntabellen", () => {
  it("har 290 kommuner med unika koder och unika id pa varje sajt", () => {
    expect(KOMMUNER).toHaveLength(290);
    expect(new Set(KOMMUNER.map((k) => k.kod)).size).toBe(290);
    expect(new Set(KOMMUNER.map((k) => k.hemnetId)).size).toBe(290);
    expect(new Set(KOMMUNER.map((k) => k.booliId)).size).toBe(290);
    expect(new Set(KOMMUNER.map((k) => k.boneoNamn)).size).toBe(290);
  });

  // Id som slagits upp for hand innan tabellen lastes in – matningar, inte
  // harledda ur tabellen.
  const forHand: [string, string, number, number][] = [
    ["0180", "Stockholm", 18031, 1],
    ["0184", "Solna", 18028, 35],
    ["2182", "Söderhamn", 17773, 627],
    ["2580", "Luleå", 18045, 824],
    ["2283", "Sollefteå", 18026, 1571],
    ["0136", "Haninge", 17928, 86],
  ];
  for (const [kod, namn, hemnet, booli] of forHand) {
    it(`${namn} (${kod}) har Hemnet ${hemnet} och Booli ${booli}`, () => {
      const kommun = kommunForKod(kod);
      expect(kommun).not.toBeNull();
      expect(kommun?.namn).toBe(namn);
      expect(kommun?.hemnetId).toBe(hemnet);
      expect(kommun?.booliId).toBe(booli);
    });
  }

  it("Håbo och Habo ar tva kommuner med olika id", () => {
    expect(kommunForKod("0305")?.namn).toBe("Håbo");
    expect(kommunForKod("0643")?.namn).toBe("Habo");
    expect(kommunForKod("0305")?.booliId).toBe(563);
    expect(kommunForKod("0643")?.booliId).toBe(805);
  });
});
