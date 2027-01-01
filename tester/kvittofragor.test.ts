import { describe, expect, it } from "vitest";
import { arPreliminart, aterstaendeForLasaren, paminnelser } from "@/lib/aterstar";
import { kvittofragor, type KvittotsFakta } from "@/doman/kvittofragor";
import { slutforsaljningen, delforsaljningen, type Deklarationsfakta, type Kvittofraga } from "@/doman/deklarationer";

// Kvittona efter forsaljningen (CLAUDE.md, "Kvittona efter försäljningen",
// beslutat av Kristoffer 2026-12-16): varje kvitto som under Återstår kan
// andra talen ar en fraga, och deklarationen ar klar forst nar den har ett
// svar. Inga tal andras – det provas i deklarationsvyns och underlagets prov.

const KR = 100;

const SNICKERI: KvittotsFakta = { namn: "SNICKERI NORD AB", belopp: 5_028_750, datum: "2026-03-02", raknasInte: false };

const ex = (
  kvitton: { kostnad_id: string; orsak: string; ar?: number | null }[],
  hogar: { projekt_id: string; ar: number; belopp_brutto: number }[] = [],
) => ({
  aterstaende_kvitton: kvitton.map((k) => ({
    kostnad_id: k.kostnad_id,
    ar: k.ar ?? 2026,
    belopp_brutto: 1,
    orsak: k.orsak as "utan_hog",
  })),
  oklassificerade_hogar: hogar.map((h) => ({ ...h, namn: "" })),
});

function fakta(kvittofragor: Kvittofraga[]): Deklarationsfakta {
  return {
    blankett: "K5",
    forsaljningsdatum: "2026-06-01",
    forsaljningspris: 3_000_000 * KR,
    forsaljningsutgifter: 0,
    kopeskilling: 1_000_000 * KR,
    kopkostnader: 0,
    kopkostnaderGaller: "bostaden",
    kopteTillsammans: false,
    bostadsfragorBesvarade: true,
    bostadsfragorKanAndra: true,
    reparationsgrenenSlackt: false,
    delad: false,
    andelAngiven: true,
    andelarnaGarIhop: true,
    andelBekraftad: false,
    sammaDel: null,
    skickSlut: [], bidragSlut: [],
    antalKvitton: 1,
    delforsaljningar: [],
    efterForsaljningen: [],
    kvittofragor,
  };
}

describe("urvalet ur Återstår", () => {
  it("utan projekt, utan betaldatum och utan belopp blir frågor; före tillträdet och efter försäljningen inte", () => {
    const f = kvittofragor(
      ex([
        { kostnad_id: "a", orsak: "utan_hog" },
        { kostnad_id: "b", orsak: "utan_datum" },
        { kostnad_id: "c", orsak: "utan_belopp" },
        { kostnad_id: "d", orsak: "fore_tilltradet" },
        { kostnad_id: "e", orsak: "efter_forsaljningen" },
        { kostnad_id: "f", orsak: "efter_forsaljningen_obesvarad" },
      ]),
      () => SNICKERI,
      () => "",
    );
    expect(f.map((k) => [k.id, k.skal])).toEqual([
      ["a", "utan_hog"],
      ["b", "utan_datum"],
      ["c", "utan_belopp"],
    ]);
  });

  it("ett kvitto med flera rader under Återstår är en fråga, med det skäl som går först", () => {
    const f = kvittofragor(
      ex([
        { kostnad_id: "a", orsak: "utan_hog" },
        { kostnad_id: "a", orsak: "utan_datum" },
      ]),
      () => SNICKERI,
      () => "",
    );
    expect(f.map((k) => [k.id, k.skal])).toEqual([["a", "utan_datum"]]);
  });

  it("ett projekt som väntar på sina frågor är en fråga, med beloppet för alla år", () => {
    const f = kvittofragor(
      ex([], [
        { projekt_id: "p", ar: 2025, belopp_brutto: 300_000 },
        { projekt_id: "p", ar: 2026, belopp_brutto: 200_000 },
      ]),
      () => undefined,
      () => "Nytt golv i hallen",
    );
    expect(f).toEqual([
      { id: "p", skal: "vantar_pa_fragor", namn: "Nytt golv i hallen", belopp: 500_000, datum: null, raknasInte: false },
    ]);
  });

  it("en delförsäljning frågar om kvittona till och med sin dag, och om kvitton utan datum", () => {
    const datum: Record<string, string | null> = { fore: "2024-01-01", efter: "2024-01-02", utan: null };
    const f = kvittofragor(
      ex(Object.keys(datum).map((id) => ({ kostnad_id: id, orsak: "utan_hog" }))),
      (id) => ({ ...SNICKERI, datum: datum[id] }),
      () => "",
      { till: "2024-01-01" },
    );
    expect(f.map((k) => k.id)).toEqual(["fore", "utan"]);
  });

  it("den som köpt in sig får ingen fråga om ett kvitto från före sin andel", () => {
    const datum: Record<string, string> = { fore: "2023-12-31", efter: "2024-01-01" };
    const f = kvittofragor(
      ex(Object.keys(datum).map((id) => ({ kostnad_id: id, orsak: "utan_hog" }))),
      (id) => ({ ...SNICKERI, datum: datum[id] }),
      () => "",
      { fran: "2024-01-01" },
    );
    expect(f.map((k) => k.id)).toEqual(["efter"]);
  });
});

describe("klar först när varje kvitto har ett svar", () => {
  const fraga = (over: Partial<Kvittofraga> = {}): Kvittofraga => ({
    id: "snickeri",
    skal: "utan_hog",
    namn: "SNICKERI NORD AB",
    belopp: 5_028_750,
    datum: "2026-03-02",
    raknasInte: false,
    ...over,
  });

  it("Villagatan: ett kvitto utan projekt och utan svar ger en fråga kvar och ingen klar deklaration", () => {
    const d = slutforsaljningen(fakta([fraga()]))!;
    expect(d.lage).toBe("fragor_kvar");
    expect(d.kvar).toBe(1);
    const f = d.fragor.find((x) => x.nyckel === "kvitto")!;
    expect([f.grupp, f.besvarad]).toEqual(["kvittona", false]);
  });

  it("Räkna inte med det är ett svar, och deklarationen blir klar", () => {
    const d = slutforsaljningen(fakta([fraga({ raknasInte: true })]))!;
    expect([d.lage, d.kvar]).toEqual(["klar", 0]);
  });

  it("ett projekt som väntar på sina frågor kan inte besvaras med Räkna inte med det", () => {
    const d = slutforsaljningen(fakta([fraga({ skal: "vantar_pa_fragor", raknasInte: true })]))!;
    expect([d.lage, d.kvar]).toEqual(["fragor_kvar", 1]);
  });

  it("utan kvitton är deklarationen klar, som förut", () => {
    const d = slutforsaljningen(fakta([]))!;
    expect([d.lage, d.kvar]).toEqual(["klar", 0]);
  });

  it("kvittona står efter försäljningen och före skicket", () => {
    const f = fakta([fraga()]);
    f.skickSlut = [{ projekt_id: "p", namn: "Fasaden", skick: null }];
    f.efterForsaljningen = [{ kostnad_id: "e", namn: "Målarfirman", belopp: 100, datum: "2026-07-01", svar: null }];
    const d = slutforsaljningen(f)!;
    expect(d.fragor.map((x) => x.grupp).filter((g, i, a) => a.indexOf(g) === i)).toEqual([
      "bostaden",
      "forsaljningen",
      "kvittona",
      "skicket",
    ]);
    expect(d.fragor.filter((x) => x.grupp === "kvittona").map((x) => x.nyckel)).toEqual([
      "arbete_fore_forsaljning",
      "kvitto",
    ]);
  });

  it("en delförsäljning har sina egna kvittofrågor", () => {
    const f = fakta([]);
    const del = {
      id: "p-sara-2024",
      datum: "2024-01-01",
      forsaljningspris: 500_000 * KR,
      forsaljningsutgifter: 0,
      redan_deklarerad: false,
      bostadsfragorKanAndra: true,
      skick: [], bidrag: [],
      kvittofragor: [fraga({ datum: "2023-05-01" })],
    };
    f.delforsaljningar = [del];
    const d = delforsaljningen(f, del);
    expect([d.lage, d.kvar]).toEqual(["fragor_kvar", 1]);
    expect(delforsaljningen(f, { ...del, kvittofragor: [fraga({ raknasInte: true })] }).lage).toBe("klar");
  });
});

// Preliminärt och svaret "Räkna inte med det" (docs/design.md, "Kvittona
// efter försäljningen", beslutat av Kristoffer 2026-12-16). Renderat i
// kvittofragor-sidan.test.ts; här prövas ordningen och skälen var för sig.
describe("arPreliminart och paminnelser med svaret Räkna inte med det", () => {
  const kv = (kostnad_id: string, orsak: string) => ({ kostnad_id, orsak }) as never;
  const ex = (...k: never[]) => ({ oklassificerade_hogar: [], aterstaende_kvitton: k });

  it("ett skäl som inte ändrar talen släcker aldrig ett som gör det, i vilken ordning som helst", () => {
    for (const lista of [
      [kv("a", "fore_tilltradet"), kv("b", "utan_hog")],
      [kv("b", "utan_hog"), kv("a", "fore_tilltradet")],
    ]) {
      expect(arPreliminart(ex(...lista), new Set())).toBe(true);
      expect(arPreliminart(ex(...lista), new Set(["b"]))).toBe(false);
      expect(arPreliminart(ex(...lista), new Set(["a"]))).toBe(true);
    }
  });

  it("svaret besvarar utan projekt, utan betaldatum och utan belopp – inte frågan om arbetet före försäljningen", () => {
    for (const orsak of ["utan_hog", "utan_datum", "utan_belopp"]) {
      expect(arPreliminart(ex(kv("a", orsak)), new Set()), orsak).toBe(true);
      expect(arPreliminart(ex(kv("a", orsak)), new Set(["a"])), orsak).toBe(false);
      expect(paminnelser(ex(kv("a", orsak)), new Set(["a"])), orsak).toEqual([]);
    }
    expect(arPreliminart(ex(kv("a", "efter_forsaljningen_obesvarad")), new Set(["a"]))).toBe(true);
  });

  it("ett kvitto med två skäl och svaret: inget ord; ett annat obesvarat kvitto: ordet och en rad", () => {
    const lista = [kv("a", "utan_hog"), kv("a", "utan_datum"), kv("b", "utan_belopp")];
    expect(arPreliminart(ex(...lista.slice(0, 2)), new Set(["a"]))).toBe(false);
    expect(arPreliminart(ex(...lista), new Set(["a"]))).toBe(true);
    expect(paminnelser(ex(...lista), new Set(["a"]))).toEqual([{ skal: "utan_belopp", antal: 1 }]);
  });

  it("en hög som väntar på frågor besvaras aldrig av svaret", () => {
    expect(arPreliminart({ oklassificerade_hogar: [{ projekt_id: "p" }] as never, aterstaende_kvitton: [] }, new Set(["p"]))).toBe(true);
  });
});

// Hittat på kvittobo.com 2026-12-31: köparens klara deklaration stod som
// preliminär för säljarens osorterade kvitto från före köpet.
describe("Preliminärt hos den som köpt in sig", () => {
  const ex = (under: number[] = [], hogAr: number[] = []) => ({
    aterstaende_kvitton: [{ kostnad_id: "a", orsak: "utan_hog" }] as never,
    oklassificerade_hogar: hogAr.map((ar) => ({ projekt_id: "p", ar })) as never,
    ar_under_troskeln: under.map((ar) => ({ ar, troskelbelopp: 500_000 })),
  });
  const prelim = (datum: string | null, fran: string | undefined, e = ex()) =>
    arPreliminart(aterstaendeForLasaren(e, fran, [{ id: "a", dokumentdatum: datum }]), new Set());

  it("ett osorterat kvitto från före köpet gör inte hennes tal preliminära, men säljarens", () => {
    expect(prelim("2023-05-01", "2024-07-01")).toBe(false);
    expect(prelim("2023-05-01", undefined)).toBe(true);
  });
  it("ett kvitto från köpdagen eller senare, eller utan datum, gör det", () => {
    expect(prelim("2024-07-01", "2024-07-01")).toBe(true);
    expect(prelim(null, "2024-07-01")).toBe(true);
  });
  it("samma år som köpet bara när året ligger under tröskeln, för då kan kvittot lyfta det", () => {
    expect(prelim("2024-03-01", "2024-07-01")).toBe(false);
    expect(prelim("2024-03-01", "2024-07-01", ex([2024]))).toBe(true);
    expect(prelim("2023-03-01", "2024-07-01", ex([2023]))).toBe(false);
  });
  it("ett arbete som väntar på frågor: bara från köpåret och framåt", () => {
    expect(prelim("2023-05-01", "2024-07-01", ex([], [2023]))).toBe(false);
    expect(prelim("2023-05-01", "2024-07-01", ex([], [2023, 2025]))).toBe(true);
  });
});
