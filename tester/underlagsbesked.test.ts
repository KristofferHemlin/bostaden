// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Beskedet när ett värde ändrar vilka kvitton som räknas (docs/design.md,
// samma rubrik; CLAUDE.md, "Ett fält som ändrar vilka kvitton som räknas ska
// säga vad det kostar"). Fyra värden: tillträdesdatum, försäljningsdatum
// ändrat efter försäljningen, upplåtelseform före den, och första ägaren –
// i inställningarna och på Frågor om bostaden.
//
// Provet går genom appens egna serverfunktioner mot den falska databasen och
// jämför beskedets tal med det exportvyn visar FÖRE och EFTER sparandet. Det
// är den jämförelsen som avgör: beskedet lovar ett tal, och underlaget ska
// sedan visa det. Talet är det som slutar eller börjar räknas med – före
// skickfaktorn och andelen, aldrig ett avdragsbelopp (Kristoffer 2026-12-04)
// – och aldrig bara de flyttade kvittonas summa: tröskelfallet nedan är byggt
// för att de ska skilja sig, och prövar först att de gör det.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  class Omdirigering extends Error {
    constructor(public url: string) {
      super(`NEXT_REDIRECT ${url}`);
    }
  }
  return { db: skapaFalskDatabas(), Omdirigering, inloggad: null as { id: string; email: string } | null };
});
vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new h.Omdirigering(url);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/export",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "bostad.test" }) }));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));
vi.mock("@/lib/dokumentavlasning/analysera", () => ({ analyseraDokumentbuffert: vi.fn() }));

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ExportSida from "@/app/export/forsaljning/kvitton/page";
import { sparaBostaden, sparaForvarvet } from "@/app/installningar/actions";
import { markeraSald } from "@/app/forsaljning/actions";
import { sparaFragorOmBostaden } from "@/app/bostaden/fragor/actions";
import { UnderlagsfragaRuta } from "@/components/underlagsfraga";
import { BEKRAFTAD_ANDRING, kronradensDelar, orsaksraden, type Underlagsbesked } from "@/lib/underlagsbesked";
import { underlagsbeskedVidAndring } from "@/lib/underlagsbesked-server";

const ANNA = "a0000000-0000-4000-8000-0000000000f3";
const X = "b0000000-0000-4000-8000-0000000000f3";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const kr = (t: string) => t.replace(/ /g, " ");

type Kvitto = [namn: string, atgardstyp: "nybyggnad" | "utbytt", oren: number, dag: string];

function seeda(bostad: Record<string, unknown>, kvitton: Kvitto[]) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", tilltradesdatum: datum("2019-06-01"),
    forsaljningsdatum: datum("2026-09-15"), nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: null, ...bostad,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  for (const [namn, typ, belopp, dag] of kvitton) {
    const p = db.lagg("projekt", {
      bostad_id: X, namn, ar: Number(dag.slice(0, 4)), atgardstyp: typ,
      ...(typ === "utbytt" ? { battre_kvalitet: false, skick_forvarv: 1, skick_forsaljning: 4 } : {}),
    });
    const k = db.lagg("kostnad", {
      bostad_id: X, leverantor: "Byggmax", anteckning: namn, totalbelopp: belopp, dokumentdatum: datum(dag), betaldatum: datum(dag),
    });
    const r = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: namn, belopp });
    db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: p.id, andel: 1 });
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

/** De två summorna exportvyn visar, i ören, eller null när summan saknas.
 *  Underlaget visas bara bakom en klar deklaration (CLAUDE.md,
 *  "Deklarationerna", 2026-12-03), så en såld bostads övriga frågor besvaras
 *  först – med svar som inte ändrar något tal. */
async function exportvyn(): Promise<{ sida1: number | null; sida2: number | null }> {
  await gorDeklarationenKlar(h.db, X);
  const d = document.createElement("div");
  d.innerHTML = renderToStaticMarkup(await ExportSida());
  const summa = (underrad: string) => {
    const p = [...d.querySelectorAll("p")].find((e) => e.textContent === underrad);
    const t = p?.closest("section")?.querySelector(".font-rubrik")?.textContent;
    if (!t) return null;
    const m = kr(t).match(/([\d ]+) kr$/);
    if (!m) throw new Error(`summan "${t}" är inget belopp`);
    return Number(m[1].replace(/ /g, "")) * 100;
  };
  return { sida1: summa("Summa sida 1 – grundförbättringar"), sida2: summa("Summa sida 2 – avdragsgill del efter förslitning") };
}

function fd(f: Record<string, string>) {
  const x = new FormData();
  for (const [k, v] of Object.entries(f)) x.append(k, v);
  return x;
}
const forvarvet = (f: Record<string, string>) =>
  fd({ tilltradesdatum: "", kopeskilling: "", kopkostnader: "", agarandel: "", forsta_agare: "nej", ...f });
const bostaden = (upplatelseform: string) =>
  fd({ upplatelseform, adress: "Storgatan 1", ort: "", storlek: "", identifiering: "", kapitaltillskott: "" });
const bekraftad = (data: FormData, b: Underlagsbesked) => {
  data.set(BEKRAFTAD_ANDRING, b.bekraftelse);
  return data;
};
const sparatTilltrade = async () =>
  ((await h.db.klient.bostad.findUniqueOrThrow({ where: { id: X } })).tilltradesdatum as Date).toISOString().slice(0, 10);

// Villan ur mätningen 2026-11-24: 2019 har förråd 2 000 kr och altan
// 4 000 kr, tillsammans över tröskeln; 2024 ett plank på 10 000 kr.
const TRÖSKELFALLET: Kvitto[] = [
  ["Förråd", "nybyggnad", 200_000, "2019-07-01"],
  ["Altan", "nybyggnad", 400_000, "2019-09-01"],
  ["Plank", "nybyggnad", 1_000_000, "2024-05-01"],
];
const FÖRRÅDET = 200_000;

describe("tillträdet flyttas", () => {
  it("framåt: beskedet kommer i stället för sparandet, och ingenting sparas", async () => {
    seeda({}, TRÖSKELFALLET);
    const svar = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-08-01" }));
    expect(svar.fel).toBeUndefined();
    expect(svar.underlag, "beskedet").toBeDefined();
    expect(await sparatTilltrade()).toBe("2019-06-01");
  });

  it("talet är det som slutar räknas med, inte kvittots: 2 000 kr i kvitton, 6 000 kr som faller", async () => {
    seeda({}, TRÖSKELFALLET);
    const fore = await exportvyn();
    const svar = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-08-01" }));
    const { slutarRaknas, borjarRaknas } = svar.underlag!;
    // Förutsättningen: i det här fallet skiljer sig de två talen.
    expect(slutarRaknas, "mer faller än kvittot").not.toBe(FÖRRÅDET);
    expect(slutarRaknas).toBe(600_000);
    expect(borjarRaknas).toBe(0);
    // Och underlaget sjunker med just det när ändringen är sparad – sida 1 är
    // grundförbättringar till 100 %, så där är talen samma storhet.
    await sparaForvarvet({}, bekraftad(forvarvet({ tilltradesdatum: "2019-08-01" }), svar.underlag!));
    expect(fore.sida1! - (await exportvyn()).sida1!).toBe(slutarRaknas);
  });

  it("orsakerna: ett kvitto utanför innehavet och ett år under tröskeln", async () => {
    seeda({}, TRÖSKELFALLET);
    const svar = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-08-01" }));
    expect(svar.underlag).toMatchObject({ kvittonUtanforInnehavet: 1, arUnderTroskeln: { antal: 1, troskelbelopp: 500_000 } });
  });

  it("Spara ändå sparar: samma värden med bekräftelsen går igenom", async () => {
    seeda({}, TRÖSKELFALLET);
    const forst = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-08-01" }));
    const sedan = await sparaForvarvet({}, bekraftad(forvarvet({ tilltradesdatum: "2019-08-01" }), forst.underlag!));
    expect(sedan).toEqual({});
    expect(await sparatTilltrade()).toBe("2019-08-01");
  });

  it("en bekräftelse av andra värden sparar inte: ändrar hon datumet efter Avbryt frågar appen igen", async () => {
    seeda({}, TRÖSKELFALLET);
    const forst = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-08-01" }));
    const igen = await sparaForvarvet({}, bekraftad(forvarvet({ tilltradesdatum: "2019-10-01" }), forst.underlag!));
    expect(igen.underlag, "nytt besked").toBeDefined();
    expect(await sparatTilltrade()).toBe("2019-06-01");
  });

  it("bakåt: underlaget växer, och beskedet kommer ändå – det är den farliga riktningen", async () => {
    seeda({ tilltradesdatum: datum("2019-08-01") }, TRÖSKELFALLET);
    const svar = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-06-01" }));
    expect(svar.underlag).toMatchObject({
      borjarRaknas: 600_000,
      slutarRaknas: 0,
      kvittonInnanforInnehavet: 1,
      kvittonUtanforInnehavet: 0,
      arOverTroskeln: { antal: 1, troskelbelopp: 500_000 },
      arUnderTroskeln: null,
    });
  });

  it("ett oförändrat datum ger inget besked – kortet skickar alltid datumet, och köpeskillingen sparas direkt", async () => {
    seeda({}, TRÖSKELFALLET);
    const svar = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-06-01", kopeskilling: "3 000 000" }));
    expect(svar).toEqual({});
  });

  it("ett flyttat datum som inte flyttar något tal ger inget besked", async () => {
    seeda({}, TRÖSKELFALLET);
    const svar = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-06-20" }));
    expect(svar).toEqual({});
    expect(await sparatTilltrade()).toBe("2019-06-20");
  });

  it("utan ett enda kvitto finns inget underlag att flytta, och inget besked", async () => {
    seeda({}, []);
    expect(await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-08-01" }))).toEqual({});
  });
});

describe("försäljningsdatumet ändras efter försäljningen", () => {
  const FALLET: Kvitto[] = [
    ["Målning", "utbytt", 1_000_000, "2020-05-01"],
    ["Altan", "nybyggnad", 600_000, "2021-06-01"],
  ];

  it("2026 → 2025: målningen från 2020 kommer in i fönstret, sida 2 växer, och beskedet säger det", async () => {
    seeda({ tilltradesdatum: datum("2015-06-01") }, FALLET);
    const fore = await exportvyn();
    expect(fore.sida2, "förutsättningen: målningen räknas inte före ändringen").toBe(0);
    const svar = await markeraSald({}, fd({ forsaljningsdatum: "2025-03-01", forsaljningspris: "" }));
    // Hela reparationsunderlaget, före skickfaktorn: 10 000 kr, inte 6 000.
    expect(svar.underlag).toMatchObject({ borjarRaknas: 1_000_000, slutarRaknas: 0, andradeVarden: ["forsaljningsdatum"] });
    await expect(markeraSald({}, bekraftad(fd({ forsaljningsdatum: "2025-03-01", forsaljningspris: "" }), svar.underlag!))).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect((await exportvyn()).sida2).toBe(600_000);
  });

  it("den första registreringen av försäljningen ger inget besked – den är försäljningen själv", async () => {
    seeda({ tilltradesdatum: datum("2015-06-01"), forsaljningsdatum: null }, FALLET);
    await expect(markeraSald({}, fd({ forsaljningsdatum: "2026-09-15", forsaljningspris: "" }))).rejects.toThrow("NEXT_REDIRECT");
  });
});

describe("upplåtelseformen byts före försäljningen", () => {
  const FALLET: Kvitto[] = [
    ["Tillbyggnad", "nybyggnad", 2_000_000, "1972-05-01"],
    ["Plank", "nybyggnad", 1_000_000, "2024-05-01"],
  ];

  it("fastighet → bostadsrätt: tillbyggnaden från 1972 faller bort, och frågorna om bostaden nollställs", async () => {
    seeda({ tilltradesdatum: datum("1971-01-01"), forsaljningsdatum: null }, FALLET);
    // Före försäljningen visas inget underlag att läsa talet ur (CLAUDE.md,
    // "Deklarationerna", 2026-12-03). Sida 1 är båda nybyggnaderna, var för
    // sig över tröskeln sitt år: 20 000 + 10 000 kr.
    const svar = await sparaBostaden({}, bostaden("bostadsratt"));
    expect(svar.underlag).toMatchObject({
      slutarRaknas: 2_000_000,
      borjarRaknas: 0,
      andradeVarden: ["upplatelseform"],
      bostadsfragorNollstalls: true,
    });
    const b = await h.db.klient.bostad.findUniqueOrThrow({ where: { id: X } });
    expect(b.upplatelseform, "ingenting sparas före bekräftelsen").toBe("fastighet");
  });

  it("och nollställningen sägs också när inget tal ändras", async () => {
    seeda({ forsaljningsdatum: null }, [["Plank", "nybyggnad", 1_000_000, "2024-05-01"]]);
    const svar = await sparaBostaden({}, bostaden("bostadsratt"));
    expect(svar.underlag).toMatchObject({ slutarRaknas: null, borjarRaknas: null, andradeVarden: [], bostadsfragorNollstalls: true });
  });

  it("ett lagrat ja nollställs inte – då sägs ingenting om frågorna", async () => {
    seeda({ forsaljningsdatum: null, nybyggd_vid_forvarv: true }, [["Plank", "nybyggnad", 1_000_000, "2024-05-01"]]);
    expect(await sparaBostaden({}, bostaden("bostadsratt"))).toEqual({});
  });
});

describe("första ägaren ändras", () => {
  // En reparation och en grundförbättring samma år: utan reparationen
  // faller året under tröskeln, och sida 1 sjunker fast svaret bara rör
  // reparationer (mätt 2026-11-24).
  const FALLET: Kvitto[] = [
    ["Målning", "utbytt", 1_000_000, "2025-05-01"],
    ["Altan", "nybyggnad", 300_000, "2025-06-01"],
  ];

  it("i inställningarna, nej → ja: båda sidorna ändras, och året faller under tröskeln", async () => {
    seeda({}, FALLET);
    const svar = await sparaForvarvet({}, forvarvet({ forsta_agare: "ja" }));
    // Målningen 10 000 kr och altanen 3 000 kr, som faller med året.
    expect(svar.underlag).toMatchObject({
      slutarRaknas: 1_300_000,
      borjarRaknas: 0,
      andradeVarden: ["forsta_agaren"],
      kvittonUtanforInnehavet: 0,
      arUnderTroskeln: { antal: 1 },
    });
  });

  it("på Frågor om bostaden: samma besked, och ingenting sparas före bekräftelsen", async () => {
    seeda({}, FALLET);
    const svar = await sparaFragorOmBostaden({}, fd({ forsta_agare: "ja", nasta: "export" }));
    expect(svar.underlag?.slutarRaknas).toBe(1_300_000);
    const b = await h.db.klient.bostad.findUniqueOrThrow({ where: { id: X } });
    expect(b.nybyggd_vid_forvarv).toBe(false);
    await expect(sparaFragorOmBostaden({}, bekraftad(fd({ forsta_agare: "ja", nasta: "export" }), svar.underlag!))).rejects.toThrow(
      "NEXT_REDIRECT /export",
    );
  });

  it("ett första svar på en obesvarad fråga ger inget besked: underlaget väntade och har inget tal att jämföra", async () => {
    seeda({ nybyggd_vid_forvarv: null }, FALLET);
    await expect(sparaFragorOmBostaden({}, fd({ forsta_agare: "nej", nasta: "export" }))).rejects.toThrow("NEXT_REDIRECT /export");
  });
});

// Lydelsen ur design.md, citatet under "Beskedet när ett värde ändrar vilka
// kvitton som räknas" – läst inne i provet. Talen i citatet är tröskelfallets,
// så beskedet för just det fallet ska ge citatets rader ordagrant.
describe("rutan säger det design.md säger", () => {
  function citatet(): string[] {
    const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const start = design.indexOf("#### Beskedet när ett värde ändrar vilka kvitton som räknas");
    if (start < 0) throw new Error('design.md saknar "Beskedet när ett värde ändrar vilka kvitton som räknas"');
    const block = design.slice(start).match(/((?:^>.*\n)+)/m);
    if (!block) throw new Error("design.md saknar citatet under avsnittet");
    return block[1]
      .split("\n")
      .map((r) => r.replace(/^> ?/, "").replace(/\*\*/g, "").trim())
      .filter(Boolean);
  }

  it("rubrik, talet, orsakerna och knapparna, för tröskelfallet", async () => {
    const [rubrik, summa, orsaker, knappar] = citatet();
    seeda({}, TRÖSKELFALLET);
    const svar = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-08-01" }));
    const d = document.createElement("div");
    d.innerHTML = renderToStaticMarkup(createElement(UnderlagsfragaRuta, { besked: svar.underlag!, onSpara: () => {}, onAvbryt: () => {} }));
    expect(d.querySelector("h2")?.textContent).toBe(rubrik);
    expect(kr(d.querySelector('[data-underlagsbesked="summa"]')?.textContent ?? "")).toBe(summa);
    expect(kr(d.querySelector('[data-underlagsbesked="orsaker"]')?.textContent ?? "")).toBe(orsaker);
    const [tung, dampad] = knappar.split("·").map((k) => k.replace(/[[\]]/g, "").trim());
    const knapparna = [...d.querySelectorAll("button")].map((b) => b.textContent);
    expect(knapparna, "Spara ändå är den tunga knappen, först").toEqual([tung, dampad]);
  });

  it("beloppet står i fetstil, som i citatet", async () => {
    seeda({}, TRÖSKELFALLET);
    const svar = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-08-01" }));
    const d = document.createElement("div");
    d.innerHTML = renderToStaticMarkup(createElement(UnderlagsfragaRuta, { besked: svar.underlag!, onSpara: () => {}, onAvbryt: () => {} }));
    expect(kr(d.querySelector('[data-underlagsbesked="summa"] strong')?.textContent ?? "")).toBe("6 000 kr");
  });
});

// Tabellen "Lydelserna i sin helhet" under samma avsnitt i design.md, läst
// inne i provet. Varje rad prövas: de fyra formerna för när underlaget
// sjunker och den för när det växer genom orsaksraden, växandet och
// upplåtelseformen dessutom renderade ur appens egna serverfunktioner.
describe("orsaksraden är tabellens, rad för rad", () => {
  function tabellen(): Map<string, string> {
    const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const start = design.indexOf("**Lydelserna i sin helhet");
    if (start < 0) throw new Error('design.md saknar "Lydelserna i sin helhet" under beskedet');
    const rader = new Map<string, string>();
    for (const rad of design.slice(start).split("\n").slice(1)) {
      if (rad.trim() === "") {
        if (rader.size > 0) break;
        continue;
      }
      const m = rad.match(/^\| (.+?) \| (.+) \|$/);
      if (!m || /^-+$/.test(m[1]) || m[1] === "Läge") continue;
      const kursiv = [...m[2].matchAll(/\*([^*]+)\*/g)].map((k) => k[1]);
      if (kursiv.length === 0) throw new Error(`tabellraden "${m[1]}" har ingen lydelse i kursiv`);
      rader.set(m[1].replace(/\*\*/g, ""), kursiv[kursiv.length - 1]);
    }
    return rader;
  }
  function rad(lage: string): string {
    const t = tabellen().get(lage);
    if (!t) throw new Error(`tabellen i design.md saknar raden "${lage}"`);
    return t;
  }
  const inga = { kvittonUtanforInnehavet: 0, kvittonInnanforInnehavet: 0, arUnderTroskeln: null, arOverTroskeln: null };
  const gransen = { troskelbelopp: 500_000 };

  it.each([
    ["Ett kvitto, ett år", { kvittonUtanforInnehavet: 1, arUnderTroskeln: { antal: 1, ...gransen } }],
    ["Flera", { kvittonUtanforInnehavet: 2, arUnderTroskeln: { antal: 2, ...gransen } }],
    ["Bara kvitton, inget år vänder", { kvittonUtanforInnehavet: 1 }],
    ["Bara tröskeln vänder", { arUnderTroskeln: { antal: 1, ...gransen } }],
    ["Underlaget växer", { kvittonInnanforInnehavet: 1, arOverTroskeln: { antal: 1, ...gransen } }],
  ] as const)("%s", (lage, fall) => {
    expect(kr(orsaksraden({ ...inga, ...fall }) ?? "")).toBe(rad(lage));
  });

  it("antalet med bokstäver till och med tolv, med siffror därefter", () => {
    expect(orsaksraden({ ...inga, kvittonUtanforInnehavet: 12 })).toBe("Tolv kvitton hamnar utanför ditt innehav.");
    expect(orsaksraden({ ...inga, kvittonUtanforInnehavet: 13 })).toBe("13 kvitton hamnar utanför ditt innehav.");
  });

  it("växandet, renderat: tillträdet bakåt i tröskelfallet ger tabellens rad under talet", async () => {
    seeda({ tilltradesdatum: datum("2019-08-01") }, TRÖSKELFALLET);
    const svar = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-06-01" }));
    const d = document.createElement("div");
    d.innerHTML = renderToStaticMarkup(createElement(UnderlagsfragaRuta, { besked: svar.underlag!, onSpara: () => {}, onAvbryt: () => {} }));
    expect(kr(d.querySelector('[data-underlagsbesked="orsaker"]')?.textContent ?? "")).toBe(rad("Underlaget växer"));
  });

  it("upplåtelseformen, renderad: tabellens mening om frågorna står i rutan", async () => {
    seeda({ tilltradesdatum: datum("1971-01-01"), forsaljningsdatum: null }, [
      ["Tillbyggnad", "nybyggnad", 2_000_000, "1972-05-01"],
      ["Plank", "nybyggnad", 1_000_000, "2024-05-01"],
    ]);
    const svar = await sparaBostaden({}, bostaden("bostadsratt"));
    const d = document.createElement("div");
    d.innerHTML = renderToStaticMarkup(createElement(UnderlagsfragaRuta, { besked: svar.underlag!, onSpara: () => {}, onAvbryt: () => {} }));
    expect(d.querySelector('[data-underlagsbesked="bostadsfragor"]')?.textContent).toBe(rad("Upplåtelseformen byts"));
  });
});

// Beslutat av Kristoffer 2026-12-04: beskedet säger vad kvittona är värda,
// aldrig ett avdragsbelopp – och därför samma sak före och efter försäljningen.
describe("beskedet visar inget avdragsbelopp", () => {
  const rutan = (b: Underlagsbesked) => {
    const d = document.createElement("div");
    d.innerHTML = renderToStaticMarkup(createElement(UnderlagsfragaRuta, { besked: b, onSpara: () => {}, onAvbryt: () => {} }));
    return d;
  };
  function tabellrad(lage: string): string {
    const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const m = design.match(new RegExp(`^\\| ${lage} \\| \\*([^*]+)\\* \\|$`, "m"));
    if (!m) throw new Error(`tabellen i design.md saknar raden "${lage}"`);
    return m[1];
  }

  it("före försäljningen: samma tal som efter, och ingen rad om sida 1 eller 2", async () => {
    seeda({ forsaljningsdatum: null }, TRÖSKELFALLET);
    const fore = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-08-01" }));
    seeda({}, TRÖSKELFALLET);
    const efter = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-08-01" }));
    expect(fore.underlag?.slutarRaknas).toBe(600_000);
    expect(efter.underlag?.slutarRaknas).toBe(600_000);
    for (const b of [fore.underlag!, efter.underlag!]) {
      const d = rutan(b);
      const summor = [...d.querySelectorAll('[data-underlagsbesked="summa"]')].map((e) => kr(e.textContent ?? ""));
      expect(summor).toEqual([tabellrad("Talet, när något slutar räknas")]);
      expect(d.textContent, "inget avdragsbelopp").not.toMatch(/Sida \d/);
    }
  });

  it("bakåt: tabellens rad om det som börjar räknas", async () => {
    seeda({ tilltradesdatum: datum("2019-08-01") }, TRÖSKELFALLET);
    const svar = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-06-01" }));
    const summor = [...rutan(svar.underlag!).querySelectorAll('[data-underlagsbesked="summa"]')].map((e) => kr(e.textContent ?? ""));
    expect(summor).toEqual([tabellrad("Talet, när något börjar räknas")]);
  });

  it("båda riktningarna i samma ändring: två rader, sjunkande först", () => {
    const b: Underlagsbesked = {
      slutarRaknas: 250_000,
      borjarRaknas: 120_050,
      kvittonUtanforInnehavet: 0,
      kvittonInnanforInnehavet: 0,
      arUnderTroskeln: null,
      arOverTroskeln: null,
      andradeVarden: [],
      bostadsfragorNollstalls: false,
      bekraftelse: "[]",
    };
    const summor = [...rutan(b).querySelectorAll('[data-underlagsbesked="summa"]')].map((e) => kr(e.textContent ?? ""));
    expect(summor).toEqual(["Kvitton för 2 500 kr slutar räknas med.", "Kvitton för 1 200,50 kr börjar räknas med."]);
  });

  it("noll och okänt ger ingen rad", () => {
    expect(kronradensDelar(0, "slutar")).toBeNull();
    expect(kronradensDelar(null, "borjar")).toBeNull();
  });

  it.each([
    ["forsaljningsdatum", "Försäljningsdatumet flyttas"],
    ["upplatelseform", "Upplåtelseformen byts, gränsen"],
    ["forsta_agaren", "Första ägaren eller ombildningen ändras"],
  ] as const)("meningen om %s är tabellens, först på orsaksraden", (varde, lage) => {
    const inga = { kvittonUtanforInnehavet: 0, kvittonInnanforInnehavet: 0, arUnderTroskeln: null, arOverTroskeln: null };
    expect(orsaksraden({ ...inga, andradeVarden: [varde] })).toBe(tabellrad(lage));
    expect(kr(orsaksraden({ ...inga, andradeVarden: [varde], arUnderTroskeln: { antal: 1, troskelbelopp: 500_000 } }) ?? "")).toBe(
      `${tabellrad(lage)} Ett år faller under 5 000-gränsen.`,
    );
  });

  it("försäljningsdatumet, renderat: meningen om femårsfönstret står i rutan", async () => {
    seeda({ tilltradesdatum: datum("2015-06-01") }, [
      ["Målning", "utbytt", 1_000_000, "2020-05-01"],
      ["Altan", "nybyggnad", 600_000, "2021-06-01"],
    ]);
    const svar = await markeraSald({}, fd({ forsaljningsdatum: "2025-03-01", forsaljningspris: "" }));
    expect(kr(rutan(svar.underlag!).querySelector('[data-underlagsbesked="orsaker"]')?.textContent ?? "")).toBe(
      tabellrad("Försäljningsdatumet flyttas"),
    );
  });

  it("första ägaren, renderad: meningen om reparationerna och året som vänder", async () => {
    seeda({}, [
      ["Målning", "utbytt", 1_000_000, "2025-05-01"],
      ["Altan", "nybyggnad", 300_000, "2025-06-01"],
    ]);
    const svar = await sparaForvarvet({}, forvarvet({ forsta_agare: "ja" }));
    expect(kr(rutan(svar.underlag!).querySelector('[data-underlagsbesked="orsaker"]')?.textContent ?? "")).toBe(
      `${tabellrad("Första ägaren eller ombildningen ändras")} Ett år faller under 5 000-gränsen.`,
    );
  });

  it("ett oförändrat svar om första ägaren får ingen mening, fast kortet skickar det", async () => {
    seeda({}, TRÖSKELFALLET);
    const svar = await sparaForvarvet({}, forvarvet({ tilltradesdatum: "2019-08-01" }));
    expect(svar.underlag?.andradeVarden).toEqual([]);
  });
});

// Bostadsfrågorna obesvarade: talet räknas för båda svaren och visas bara när
// det blir lika (CLAUDE.md, "Ett okänt svar döljer bara det det ändrar").
describe("beskedet medan bostadsfrågorna väntar", () => {
  it("lika för båda svaren: talet står", async () => {
    seeda({ nybyggd_vid_forvarv: null }, TRÖSKELFALLET);
    const b = await underlagsbeskedVidAndring(X, ANNA, 100, { tilltradesdatum: datum("2019-08-01") });
    expect(b).toMatchObject({ slutarRaknas: 600_000, kvittonUtanforInnehavet: 1, arUnderTroskeln: { antal: 1 } });
  });

  it("olika för svaren: inget tal, men beskedet och kvittot utanför innehavet står", async () => {
    // Målningen är en reparation inom femårsfönstret: med svaret nybyggd
    // räknas den aldrig, och 2022 når inte gränsen före ändringen heller. Förutsättningen prövas
    // först – svaret ska spela roll.
    const fallet: Kvitto[] = [
      ["Målning", "utbytt", 200_000, "2022-07-01"],
      ["Altan", "nybyggnad", 400_000, "2022-09-01"],
      ["Plank", "nybyggnad", 1_000_000, "2024-05-01"],
    ];
    seeda({ nybyggd_vid_forvarv: false }, fallet);
    const nej = await underlagsbeskedVidAndring(X, ANNA, 100, { tilltradesdatum: datum("2022-08-01") });
    seeda({ nybyggd_vid_forvarv: true }, fallet);
    const ja = await underlagsbeskedVidAndring(X, ANNA, 100, { tilltradesdatum: datum("2022-08-01") });
    expect(nej?.slutarRaknas).toBe(600_000);
    expect(ja?.slutarRaknas ?? 0).toBe(0);

    seeda({ nybyggd_vid_forvarv: null }, fallet);
    const b = await underlagsbeskedVidAndring(X, ANNA, 100, { tilltradesdatum: datum("2022-08-01") });
    expect(b).toMatchObject({ slutarRaknas: null, kvittonUtanforInnehavet: 1 });
    const d = document.createElement("div");
    d.innerHTML = renderToStaticMarkup(createElement(UnderlagsfragaRuta, { besked: b!, onSpara: () => {}, onAvbryt: () => {} }));
    expect(d.querySelector('[data-underlagsbesked="summa"]')).toBeNull();
    expect(d.querySelector('[data-underlagsbesked="orsaker"]')?.textContent).toMatch(/^Ett kvitto hamnar utanför ditt innehav/);
  });
});
