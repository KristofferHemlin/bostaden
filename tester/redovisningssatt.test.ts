// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

// Kortet "Det här förs till K6" överst i exportvyn (docs/design.md, "Två sätt
// att redovisa"): när det visas, talen på båda sätten, och lydelserna.
// Växeln prövas med riktiga klick i tester/redovisningssatt-webblasare.test.ts.
//
// Sidan renderas hel ur den falska databasen, och varje tal läses som hela
// elementets text. De väntade talen står som konstanter: de är beställningens
// exempel (45 333,33 kr för hela bostaden och 50 %), inte resultat av koden.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas({ forslagForAlla: true }), inloggad: null as { id: string; email: string } | null, sok: new URLSearchParams() };
});
vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/export",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => h.sok,
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test" }),
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => {} }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({}),
}));

const { renderToStaticMarkup } = await import("react-dom/server");
const { createElement } = await import("react");
const { default: KvittoSida } = await import("@/app/export/forsaljning/kvitton/page");
const { gorDeklarationenKlar } = await import("./_klar-deklaration");

// Underlaget visas bara bakom en klar deklaration (CLAUDE.md, "Deklarationerna",
// 2026-12-03): provet besvarar bostadens ovriga fragor innan sidan renderas.
async function ExportSida() {
  await gorDeklarationenKlar(h.db, X, { andelar: false });
  return KvittoSida();
}
const { Redovisningssatt, RedovisningssattVal, VisaKvittonaLank } = await import("@/app/export/redovisningssatt");
const { default: SlutforsaljningSida } = await import("@/app/export/forsaljning/page");
const { VISA_KVITTONA } = await import("@/lib/deklaration-text");
const { createRoot } = await import("react-dom/client");
const { act } = await import("react");
const { andelForTvaSatt, rutaPaTvaSatt } = await import("@/doman/blankett");

const ANNA = "a0000000-0000-4000-8000-0000000000f1";
const DORIS = "a0000000-0000-4000-8000-0000000000f2";
const X = "b0000000-0000-4000-8000-0000000000f1";
const UTERUM = "c0000000-0000-4000-8000-0000000000f1";
const FONSTER = "c0000000-0000-4000-8000-0000000000f2";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

interface Fall {
  anna?: number | null;
  doris?: number | null;
  medDoris?: boolean;
  upplatelseform?: "bostadsratt" | "fastighet";
  sald?: boolean;
  nybyggd?: boolean | null;
  lost?: boolean;
}

/** Ett uterum på 45 333,33 kr och ett fönsterbyte på 74 666,66 kr med skick
 *  1 → 4 (0,6): 44 799,996 kr, som avrundas uppåt till 44 800 kr. */
function seeda({
  anna = 50, doris = 50, medDoris = true, upplatelseform = "bostadsratt", sald = true, nybyggd = false, lost = false,
}: Fall = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform, inkopsdatum: datum("2018-06-01"),
    forsaljningsdatum: sald ? datum("2026-06-01") : null,
    nybyggd_vid_forvarv: nybyggd, ombildning_fran_hyresratt: nybyggd === null ? null : false,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: anna });
  if (medDoris) {
    db.lagg("anvandare", { id: DORIS, epost: "doris@exempel.se" });
    db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: doris });
  }
  db.lagg("projekt", { id: UTERUM, bostad_id: X, namn: "Uterum", ar: 2024, erhallet_bidrag: 0, atgardstyp: "nybyggnad" });
  db.lagg("projekt", {
    id: FONSTER, bostad_id: X, namn: "Fönster", ar: 2025, erhallet_bidrag: 0, atgardstyp: "utbytt", battre_kvalitet: false,
    skick_forvarv: 1, skick_forsaljning: sald ? 4 : null,
  });
  for (const [projekt, belopp, dag] of [
    [UTERUM, 4_533_333, "2024-05-01"],
    [FONSTER, 7_466_666, "2025-04-01"],
  ] as const) {
    const k = db.lagg("kostnad", {
      bostad_id: X, leverantor: "Bygg AB", totalbelopp: belopp, dokumentdatum: datum(dag), betaldatum: datum(dag),
    });
    const r = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Arbete", belopp });
    db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: projekt, andel: 1 });
  }
  if (lost) {
    const k = db.lagg("kostnad", {
      bostad_id: X, leverantor: "Färghandeln", totalbelopp: 50_000,
      dokumentdatum: datum("2025-06-01"), betaldatum: datum("2025-06-01"),
    });
    db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Färg", belopp: 50_000 });
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

const normal = (t: string | null | undefined) => (t ?? "").replace(/\u00a0/g, " ");

async function sidan(): Promise<HTMLElement> {
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup((await ExportSida()) as Parameters<typeof renderToStaticMarkup>[0]);
  // Förutsättningen: underlaget, inte ett felbesked eller det tomma tillståndet.
  expect(div.textContent, "förutsättningen: underlaget renderades").toContain("Sida 1");
  return div;
}

/** Kortet, eller null. Finns det ska det finnas en gång. */
function kortet(s: HTMLElement): HTMLElement | null {
  const alla = [...s.querySelectorAll<HTMLElement>("[data-redovisningssatt]")];
  const rubriker = [...s.querySelectorAll("h2")].filter((e) => /förs till/.test(e.textContent ?? ""));
  // Två oberoende mått: elementet och rubriken hon läser.
  expect(rubriker.length, "rubriken och kortet är överens").toBe(alla.length);
  expect(alla.length).toBeLessThanOrEqual(1);
  return alla[0] ?? null;
}

/** Kortets rader: etikett och tal, som hela elements text. */
function rader(kort: HTMLElement): [string, string][] {
  const grupp = kort.querySelector('[role="group"]');
  if (!grupp?.nextElementSibling) throw new Error("kortet saknar växeln eller raderna efter den");
  return [...grupp.nextElementSibling.children].map((rad) => {
    if (rad.children.length !== 2) throw new Error(`raden "${rad.textContent}" har inte etikett och tal`);
    return [normal(rad.children[0].textContent), normal(rad.children[1].textContent)];
  });
}

/** Talet under en sida, med sin etikett, ur avsnittet med underraden. */
function underSidan(s: HTMLElement, underrad: string): [string, string] {
  const p = [...s.querySelectorAll("p")].find((e) => e.textContent === underrad);
  if (!p?.previousElementSibling) throw new Error(`underraden "${underrad}" finns inte`);
  const [etikett, tal] = [...p.previousElementSibling.children];
  return [normal(etikett.textContent), normal(tal.textContent)];
}

const SIDA1 = "Summa sida 1 – grundförbättringar";
const SIDA2 = "Summa sida 2 – den del du får dra av";
const RUTA4 = "Ruta 4 · grundförbättringar";
const RUTA5 = "Ruta 5 · förbättrande reparationer";

function lydelse(var_: string): string {
  const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
  const start = design.indexOf("#### Två sätt att redovisa");
  if (start < 0) throw new Error("design.md saknar avsnittet Två sätt att redovisa");
  const avsnitt = design.slice(start, design.indexOf("\n####", start + 5));
  const m = avsnitt.split("\n").find((r) => r.startsWith(`| ${var_} |`))?.match(/\| \*"([^"]+)"\* \|$/);
  if (!m) throw new Error(`design.md saknar lydelsen "${var_}"`);
  return m[1];
}

beforeEach(() => {
  h.sok = new URLSearchParams();
  seeda();
});

describe("kortet visas bara för en delägare med en andel att lita på", () => {
  it("50 %, och andelarna går ihop: kortet visas, före uppgifterna och sidorna", async () => {
    const s = await sidan();
    const kort = kortet(s);
    expect(kort).not.toBeNull();
    const uppgifter = [...s.querySelectorAll("span")].find((e) => e.textContent === "Försäljningsdatum");
    if (!uppgifter) throw new Error("raden Försäljningsdatum finns inte");
    expect(kort!.compareDocumentPosition(uppgifter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each<[string, Fall, [string, string][]]>([
    ["100 %", { anna: 100, medDoris: false }, [
      ["Förs till K6, ruta 4", "45 334 kr"],
      ["Förs till K6, ruta 5", "44 800 kr"],
    ]],
    // "obesvarad andel" och "andelarna går inte ihop" stod här till
    // 2026-12-03. Sedan dess är båda en obesvarad fråga i deklarationen, och
    // underlaget visas inte (CLAUDE.md, "Deklarationerna").
  ])("%s: inget kort, och talen under sidorna som förut", async (_, fall, vantat) => {
    seeda(fall);
    const s = await sidan();
    expect(kortet(s)).toBeNull();
    expect([underSidan(s, SIDA1), underSidan(s, SIDA2)]).toEqual(vantat);
  });

  it("gränsen: 99,99 % visas, 100 % inte, och null eller andelar som inte går ihop aldrig", () => {
    expect(andelForTvaSatt(99.99, true)).toBe(99.99);
    expect(andelForTvaSatt(100, true)).toBeNull();
    expect(andelForTvaSatt(null, true)).toBeNull();
    expect(andelForTvaSatt(50, false)).toBeNull();
  });
});

describe("talen", () => {
  it("gemensamma belopp är förvalt: hela bostadens tal, uppåt till hela kronor, och andelen", async () => {
    const kort = kortet(await sidan())!;
    expect(kort.dataset.redovisningssatt).toBe("gemensamt");
    expect(rader(kort)).toEqual([
      [RUTA4, "45 334 kr"],
      [RUTA5, "44 800 kr"],
      ["Din andel att fylla i", "50 %"],
    ]);
    expect(normal(kort.textContent)).toContain(lydelse("När avrundningen ändrat något av talen i kortet"));
  });

  it("under sidorna står läsarens del som förut, men heter Din andel – förs till står bara i kortet", async () => {
    const s = await sidan();
    expect(underSidan(s, SIDA1)).toEqual(["Din andel", "22 667 kr"]);
    expect(underSidan(s, SIDA2)).toEqual(["Din andel", "22 400 kr"]);
    const texter = [...s.querySelectorAll("span, p, h2")].filter((e) => /förs till (K|ruta)/i.test(e.textContent ?? ""));
    expect(texter.map((e) => e.tagName)).toEqual(["H2"]);
  });

  it("uppåt och aldrig mot närmaste: 45 333,01 blir 45 334, och ett helt tal är oförändrat", () => {
    const ruta = { etikett: "x", belopp: 2_266_700, avrundat: true };
    expect(rutaPaTvaSatt(ruta, 4_533_301)).toEqual({
      gemensamt: { belopp: 4_533_400, avrundat: true },
      minAndel: { belopp: 2_266_700, avrundat: true },
    });
    expect(rutaPaTvaSatt({ ...ruta, avrundat: false }, 4_533_300).gemensamt).toEqual({ belopp: 4_533_300, avrundat: false });
  });

  it("30 %: samma tal vid gemensamma belopp, andelen 30 %, och 30 procent under sidorna", async () => {
    seeda({ anna: 30, doris: 70 });
    const s = await sidan();
    expect(rader(kortet(s)!)).toEqual([
      [RUTA4, "45 334 kr"],
      [RUTA5, "44 800 kr"],
      ["Din andel att fylla i", "30 %"],
    ]);
    expect(underSidan(s, SIDA1)).toEqual(["Din andel", "13 600 kr"]);
    expect(underSidan(s, SIDA2)).toEqual(["Din andel", "13 440 kr"]);
  });

  it("33,33 %: andelen som den angetts", async () => {
    seeda({ anna: 33.33, doris: 66.67 });
    expect(rader(kortet(await sidan())!)[2]).toEqual(["Din andel att fylla i", "33,33 %"]);
  });

  it("fastighet: K5", async () => {
    seeda({ upplatelseform: "fastighet" });
    expect(kortet(await sidan())!.querySelector("h2")!.textContent).toBe(lydelse("Rubriken").replace("K6", "K5"));
  });
});

describe("kortet följer talens övriga regler", () => {
  // "före försäljningen" och "bostadsfrågorna obesvarade" stod här till
  // 2026-12-03: underlaget visas bara efter försäljningen, med frågorna
  // besvarade (CLAUDE.md, "Deklarationerna").
  // Sedan 2026-12-16 slacker svaret "Räkna inte med det" ordet (docs/design.md,
  // "Kvittona efter försäljningen", beslutat av Kristoffer). En klar
  // deklaration har svaret pa varje sadant kvitto – gorDeklarationenKlar ger
  // det – sa talen ar fardiga. Ordet vid ett kvitto som kan andra talen provas
  // renderat i kvittofragor-sidan.test.ts, dar den som kopt in sig inte fragas
  // om ett kvitto fran fore sin andel.
  it("ett kvitto utan projekt med svaret Räkna inte med det: samma tal, utan ordet och odämpade", async () => {
    seeda({ lost: true });
    const kort = kortet(await sidan())!;
    expect(h.db.tabell("kostnad").some((k) => k.raknas_inte_med === true), "förutsättningen: svaret är givet").toBe(true);
    expect(rader(kort).slice(0, 2)).toEqual([
      [RUTA4, "45 334 kr"],
      [RUTA5, "44 800 kr"],
    ]);
    // Dämpningen läses på klassen, alltså i koden och inte mätt.
    const tal = [...kort.querySelectorAll("[data-blankettruta]")].map((e) => e.nextElementSibling!.className);
    expect(tal.map((k) => /\btext-text-sekundar\b/.test(k))).toEqual([false, false]);
  });
});

describe("lydelserna ur design.md", () => {
  it("rubriken, raden, knapparna, rutorna och tipset", async () => {
    const kort = kortet(await sidan())!;
    expect(kort.querySelector("h2")!.textContent).toBe(lydelse("Rubriken"));
    expect([...kort.querySelectorAll("p")].map((e) => e.textContent)).toContain(lydelse("Raden under rubriken"));
    expect([...kort.querySelectorAll("button")].map((b) => [b.textContent, b.getAttribute("aria-pressed")])).toEqual([
      [lydelse("Växelns första knapp, förvald"), "true"],
      [lydelse("Växelns andra knapp"), "false"],
    ]);
    expect(rader(kort).map((r) => r[0])).toEqual([
      lydelse("Ruta 4"),
      lydelse("Ruta 5"),
      lydelse("Andelsraden, bara vid gemensamma belopp"),
    ]);
    expect([...kort.querySelectorAll("div")].map((e) => e.textContent)).toContain(lydelse("Tipset vid gemensamma belopp"));
  });

  it("meningen om avrundningen står inte när inget tal ändrats", () => {
    const tal = { gemensamt: { belopp: 100_000, avrundat: false }, minAndel: { belopp: 50_000, avrundat: false } };
    const html = renderToStaticMarkup(
      createElement(Redovisningssatt, { blankett: "K6", andel: 50, ruta4: tal, ruta5: tal, preliminart: false }),
    );
    expect(html).not.toContain(lydelse("När avrundningen ändrat något av talen i kortet"));
    expect(html, "förutsättningen: kortet renderades").toContain("Din andel att fylla i");
  });
});

// Förbättring 23, beslutat av Kristoffer 2026-12-09 (docs/design.md, "Två
// sätt att redovisa"): valet i deklarationen följer med till "Visa kvittona
// bakom beloppen", i adressen.
// Och tillbaka: "← Försäljningen 2026" på kvittonas sida bär valet, så att
// deklarationen står på samma sätt när hon går tillbaka (docs/design.md,
// växeln; beslutat av Kristoffer 2026-12-09).
describe("valet följer med tillbaka till deklarationen", () => {
  const tillbaka = (s: HTMLElement) => {
    const a = [...s.querySelectorAll("a")].find((e) => /^← Bostaden (du|ni) sålde \d{4}$/.test(e.textContent ?? ""));
    if (!a) throw new Error("länken tillbaka till deklarationen finns inte");
    return a.getAttribute("href");
  };

  it("utan val: länken tillbaka utan parameter", async () => {
    expect(tillbaka(await sidan())).toBe("/export/forsaljning");
  });

  it("med Bara min andel: länken tillbaka bär valet", async () => {
    h.sok = new URLSearchParams("satt=egen");
    expect(tillbaka(await sidan())).toBe("/export/forsaljning?satt=egen");
  });

  it("ett tryck på växeln på kvittonas sida ändrar länken tillbaka, och tillbaka", async () => {
    // Ett simulerat klick: påståendet gäller vilket tillstånd länken läser.
    const rot = document.createElement("div");
    document.body.append(rot);
    const r = createRoot(rot);
    const trad = (await ExportSida()) as Parameters<typeof renderToStaticMarkup>[0];
    await act(async () => r.render(trad));
    const knapp = (t: string) => {
      const b = [...rot.querySelectorAll("button")].find((e) => e.textContent === t);
      if (!b) throw new Error(`knappen "${t}" finns inte`);
      return b;
    };
    expect(tillbaka(rot)).toBe("/export/forsaljning");
    await act(async () => knapp("Bara min andel").click());
    expect(tillbaka(rot)).toBe("/export/forsaljning?satt=egen");
    await act(async () => knapp("Gemensamma belopp").click());
    expect(tillbaka(rot)).toBe("/export/forsaljning");
    r.unmount();
    rot.remove();
  });
});

describe("valet följer med till kvittona", () => {
  async function deklarationen(): Promise<HTMLElement> {
    await gorDeklarationenKlar(h.db, X, { andelar: false });
    const div = document.createElement("div");
    div.innerHTML = renderToStaticMarkup(
      (await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as Parameters<typeof renderToStaticMarkup>[0],
    );
    return div;
  }
  const lanken = (s: HTMLElement) => {
    const a = [...s.querySelectorAll("a")].find((e) => e.textContent === VISA_KVITTONA);
    if (!a) throw new Error(`länken "${VISA_KVITTONA}" finns inte`);
    return a.getAttribute("href");
  };

  it("utan val: länken utan parameter, och kortet med gemensamma belopp", async () => {
    const s = await deklarationen();
    expect(s.querySelector("[data-redovisningssatt]")?.getAttribute("data-redovisningssatt")).toBe("gemensamt");
    expect(lanken(s)).toBe("/export/forsaljning/kvitton");
  });

  it("med Bara min andel i adressen: kortet och länken följer den", async () => {
    h.sok = new URLSearchParams("satt=egen");
    const s = await deklarationen();
    expect(s.querySelector("[data-redovisningssatt]")?.getAttribute("data-redovisningssatt")).toBe("minAndel");
    expect(lanken(s)).toBe("/export/forsaljning/kvitton?satt=egen");
  });

  it("kvittonas sida öppnas med Bara min andel när adressen säger det", async () => {
    h.sok = new URLSearchParams("satt=egen");
    const kort = kortet(await sidan())!;
    expect(kort.dataset.redovisningssatt).toBe("minAndel");
    expect(rader(kort)).toEqual([
      [RUTA4, "22 667 kr"],
      [RUTA5, "22 400 kr"],
    ]);
  });

  it("ett tryck på Bara min andel ändrar länken, och tillbaka", async () => {
    // Ett simulerat klick: påståendet gäller vilket tillstånd länken läser,
    // inte ordningen mellan ett tryck och dess följd.
    const rot = document.createElement("div");
    document.body.append(rot);
    const r = createRoot(rot);
    await act(async () =>
      r.render(
        createElement(
          RedovisningssattVal,
          null,
          createElement(Redovisningssatt, {
            blankett: "K6",
            andel: 50,
            preliminart: false,
            ruta4: { gemensamt: { belopp: 100_000, avrundat: false }, minAndel: { belopp: 50_000, avrundat: false } },
          }),
          createElement(VisaKvittonaLank, { className: "", children: VISA_KVITTONA }),
        ),
      ),
    );
    const knapp = (t: string) => {
      const b = [...rot.querySelectorAll("button")].find((e) => e.textContent === t);
      if (!b) throw new Error(`knappen "${t}" finns inte`);
      return b;
    };
    expect(lanken(rot)).toBe("/export/forsaljning/kvitton");
    await act(async () => knapp("Bara min andel").click());
    expect(lanken(rot)).toBe("/export/forsaljning/kvitton?satt=egen");
    await act(async () => knapp("Gemensamma belopp").click());
    expect(lanken(rot)).toBe("/export/forsaljning/kvitton");
    r.unmount();
    rot.remove();
  });
});
