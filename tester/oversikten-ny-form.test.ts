// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Översikten i ny form (docs/design.md, "Översikten, ny form", beslutat
// 2026-12-13). Sidan renderas mot den falska databasen som den renderas för
// henne, och lydelserna läses ur design.md inne i proven, aldrig på
// modulnivå (CLAUDE.md, "Tester").
//
//   1. Bostadskortet: de tre talen, hela kortet leder till /kostnad, och efter
//      en försäljning är det grönt med "Såld {datum} · Utgifter totalt".
//   2. Högst två kort ovanför bostadskortet, i ordningen deklarationer –
//      inbjudan till mig – nästa steg – mina väntande inbjudningar. Fler fälls
//      ihop i en samlad rad som fäller ut dem och blir "Visa färre".
//   3. Fler än ett kort ovanför: alla kompakta.
//   4. Den äldsta deklarationen först.
//   5. Klar deklaration: talen är desamma som underlagets, "Öppna
//      underlaget" är det orange elementet och Lägg till kvitto blir sand.
//   6. Bostadsväljaren: arket heter "Dina bostäder".

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas(), inloggad: null as { id: string; email: string } | null };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test", "x-forwarded-proto": "https" }),
  cookies: async () => ({ getAll: () => [], get: () => undefined, set: vi.fn() }),
}));
vi.mock("@/app/bostadsval/actions", () => ({ bytBostad: vi.fn(async () => ({})), hamtaBostadsval: vi.fn(async () => null) }));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }), signOut: async () => ({ error: null }) },
  }),
}));

import { act, createElement, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import OversiktSida from "@/app/page";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import { attSorteraText, deklarationerMedFragorKvar } from "@/app/startsidans-deklarationer";
import { BostadsvalProvider, ToppradAdress } from "@/components/bostadsvaxlare";
import { PRIMARKNAPP_KLASS } from "@/components/skarm";
import type { Deklaration } from "@/doman/deklarationer";
import { sparadDag } from "@/lib/format";

const design = () => readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
function ur(monster: RegExp): string {
  const m = design().match(monster);
  if (!m) throw new Error(`design.md saknar ${monster}`);
  return m[1];
}

const ANNA = "a0000000-0000-4000-8000-0000000000c1";
const BERTIL = "a0000000-0000-4000-8000-0000000000c2";
const X = "b0000000-0000-4000-8000-0000000000c1";
const Z = "b0000000-0000-4000-8000-0000000000c2";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const ren = (t: string | null | undefined) => (t ?? "").replace(/[  ]/g, " ").replace(/\s+/g, " ").trim();
/** Elementets text nod för nod, med mellanrum mellan noderna – textContent
 *  fogar ihop intilliggande element utan ordgräns (CLAUDE.md, "Ett mått på
 *  text måste bevara ordgränsen"). */
function ord(e: Element): string {
  const delar: string[] = [];
  const g = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
  for (let n = g.nextNode(); n; n = g.nextNode()) delar.push(n.textContent ?? "");
  return ren(delar.join(" "));
}

function seeda({ kopeskilling = 350_000_000n as bigint | null, agarandel = 100 as number | null } = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false, kopeskilling,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

/** Ett kvitto utan projekt, 1 200 kr, med egen tidsstämpel så att ordningen
 *  bland de sex senaste är bestämd (CLAUDE.md, "Lika tidsstämplar är ingen
 *  ordning"). */
let n = 0;
function kvittoUtanProjekt(dag = "2025-05-02") {
  n += 1;
  const k = h.db.lagg("kostnad", {
    bostad_id: X, leverantor: "Beijer Bygg", totalbelopp: 120_000,
    dokumentdatum: datum(dag), betaldatum: datum(dag), skapad_at: new Date(Date.UTC(2025, 0, 1, 0, 0, n)),
  });
  h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp: 120_000 });
}

/** Ett kvitto utan projekt med svaret Räkna inte med det: sidan har ett
 *  kvitto, och deklarationen ingen fråga om det. */
function kvittoSomInteRaknas() {
  kvittoUtanProjekt();
  h.db.tabell("kostnad").at(-1)!.raknas_inte_med = true;
}

/** En inbjudan till Anna från Bertils bostad. */
function inbjudanTillMig() {
  h.db.lagg("anvandare", { id: BERTIL, epost: "bertil@exempel.se" });
  h.db.lagg("bostad", { id: Z, adress: "Lillgatan 2", upplatelseform: "bostadsratt", inkopsdatum: datum("2021-03-15"), nybyggd_vid_forvarv: false });
  h.db.lagg("medlemskap", { anvandare_id: BERTIL, bostad_id: Z, agarandel: 50 });
  h.db.lagg("inbjudan", { bostad_id: Z, epost: "anna@exempel.se", inbjuden_av: BERTIL, agarandel: 50, status: "utestaende" });
}

/** Min väntande inbjudan, till Doris. */
function minVantandeInbjudan() {
  h.db.lagg("inbjudan", { bostad_id: X, epost: "doris@exempel.se", inbjuden_av: ANNA, agarandel: 50, status: "utestaende" });
}

/** Sålt men med frågor kvar: försäljningsutgifterna och köpkostnaderna saknas. */
function saltMedFragorKvar() {
  const b = h.db.tabell("bostad").find((x) => x.id === X)!;
  b.forsaljningsdatum = datum("2026-12-01");
  b.forsaljningspris = 400_000_000n;
}

async function sidan(): Promise<HTMLElement> {
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup((await OversiktSida({ searchParams: Promise.resolve({}) })) as ReactElement);
  return div;
}

/** Korten ovanför bostadskortet, i dokumentordning: vad varje kort är. */
function kortenOverst(sida: HTMLElement): string[] {
  const kortet = sida.querySelector("[data-bostadskort]");
  if (!kortet) throw new Error("bostadskortet renderas inte");
  const slag: [string, string][] = [
    ["[data-startsidans-deklaration]", "deklaration"],
    ["[data-inbjudan-till-mig]", "inbjudan till mig"],
    ["[data-nasta-steg]", "nästa steg"],
    ["[data-vantande-inbjudan]", "min väntande inbjudan"],
    ["[data-samlad-rad]", "samlad rad"],
  ];
  const alla = slag.flatMap(([sel, namn]) => [...sida.querySelectorAll(sel)].map((e) => ({ e, namn })));
  return alla
    .filter(({ e }) => e.compareDocumentPosition(kortet) & Node.DOCUMENT_POSITION_FOLLOWING)
    .sort((a, b) => (a.e.compareDocumentPosition(b.e) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    .map(({ namn }) => namn);
}

describe("bostadskortet", () => {
  it("de tre talen, Visa alla, och hela kortet leder till /kostnad", async () => {
    seeda();
    kvittoUtanProjekt();
    const k = (await sidan()).querySelector<HTMLAnchorElement>("a[data-bostadskort]");
    if (!k) throw new Error("bostadskortet är ingen länk");
    expect(k.getAttribute("href")).toBe("/kostnad");
    expect(k.getAttribute("data-bostadskort")).toBe("");
    const text = ord(k);
    expect(text.startsWith(`${ur(/"(Utgifter totalt)" som etikett/)} 1 200 kr`)).toBe(true);
    expect(text).toContain(`Utgifter ${new Date().getFullYear()}`);
    expect(text).toContain("Antal kvitton 1");
    expect(text.endsWith(ur(/och "(Visa alla →)" nere till höger/))).toBe(true);
    expect(k.className).toContain("bg-text-primar");
  });

  it("efter en försäljning: grönt, och etiketten säger Såld {datum} med datumet fetstilt", async () => {
    seeda();
    kvittoUtanProjekt();
    saltMedFragorKvar();
    const k = (await sidan()).querySelector<HTMLElement>("[data-bostadskort]")!;
    expect(k.getAttribute("data-bostadskort")).toBe("sald");
    expect(k.className).toContain("bg-text-klart");
    expect(k.className).not.toContain("bg-text-primar");
    const mall = ur(/etiketten blir "(Såld \{datum\} · Utgifter totalt)"/);
    const dag = sparadDag(datum("2026-12-01"));
    const etikett = k.querySelector("b")!.parentElement!;
    expect(ren(etikett.textContent)).toBe(ren(mall.replace("{datum}", dag)));
    expect(ren(k.querySelector("b")!.textContent)).toBe(ren(dag));
  });

  // Testrundan 2026-12-21: en bostad såld 2025 visade "Utgifter 2026: 0 kr"
  // (Kristoffer 2026-12-23). Meningen i design.md säger vad som står kvar.
  it("efter en försäljning: bara Antal kvitton under linjen, inte årets utgifter", async () => {
    seeda();
    kvittoUtanProjekt();
    saltMedFragorKvar();
    expect(ur(/Under linjen står då bara "(Antal kvitton)", inte "Utgifter \{år\}"/)).toBe("Antal kvitton");
    const k = (await sidan()).querySelector<HTMLElement>("[data-bostadskort]")!;
    expect(ord(k)).not.toMatch(/Utgifter \d{4}/);
    expect(ord(k)).toContain("Antal kvitton 1");
  });

  it("osåld: inget Såld någonstans", async () => {
    seeda();
    kvittoUtanProjekt();
    const k = (await sidan()).querySelector<HTMLElement>("[data-bostadskort]")!;
    expect(ren(k.textContent)).not.toContain("Såld");
    expect(k.querySelector("b")).toBeNull();
  });
});

describe("korten ovanför bostadskortet", () => {
  it("ett ensamt kort är fullt: nästa steg med etiketten och frågan", async () => {
    seeda({ kopeskilling: null });
    kvittoUtanProjekt();
    const sida = await sidan();
    expect(kortenOverst(sida)).toEqual(["nästa steg"]);
    const steg = sida.querySelector("[data-nasta-steg]")!;
    // Etiketten är "NÄSTA STEG" i design.md, satt i versaler av stilen.
    const etikett = steg.firstElementChild!;
    expect(ren(etikett.textContent).toUpperCase()).toBe(ur(/får etiketten "([^"]+)"/));
    expect(steg.querySelector("[data-fragekort] h2")?.textContent).toBe("Lägg till köpeskillingen");
    expect(sida.querySelector("[data-samlad-rad]")).toBeNull();
  });

  it("fyra kort: de två första i ordningen, sedan den samlade raden med de andra två", async () => {
    // Nästa steg är köpeskillingen: efter försäljningen står kvitton utan
    // projekt i deklarationens kort, inte i nästa steg (2026-12-21).
    seeda({ kopeskilling: null });
    kvittoSomInteRaknas();
    saltMedFragorKvar();
    inbjudanTillMig();
    minVantandeInbjudan();
    const sida = await sidan();
    expect(kortenOverst(sida)).toEqual(["deklaration", "inbjudan till mig", "samlad rad"]);
    const rad = sida.querySelector<HTMLButtonElement>("[data-samlad-rad]")!;
    expect(rad.getAttribute("aria-expanded")).toBe("false");
    // Brickan, "2 saker till" och vad de är, åtskilda med " · ".
    expect(ord(rad)).toBe("2 2 saker till Köpeskillingen saknas · Doris har inte svarat");
  });

  it("fler än ett kort: alla kompakta, ingen framstegsrad och ingen anslutknapp", async () => {
    seeda();
    kvittoSomInteRaknas();
    saltMedFragorKvar();
    inbjudanTillMig();
    const sida = await sidan();
    expect(kortenOverst(sida)).toEqual(["deklaration", "inbjudan till mig"]);
    const dekl = sida.querySelector<HTMLAnchorElement>("a[data-startsidans-deklaration]");
    if (!dekl) throw new Error("deklarationen är inte ett kompakt kort");
    expect(dekl.getAttribute("href")).toBe("/export/forsaljning");
    // "Försäljningen 2026" / "{n} frågor kvar · {b} av {m} besvarade".
    expect(ren(dekl.querySelector("h2")?.textContent)).toBe("Försäljningen 2026");
    expect(ren(dekl.querySelector("h2 + p, h2 ~ p")?.textContent)).toMatch(/^(\d+) frågor kvar · (\d+) av (\d+) besvarade$/);
    expect(sida.querySelector("[data-startsidans-fraga]")).toBeNull();
    const inb = sida.querySelector<HTMLAnchorElement>("a[data-inbjudan-till-mig]");
    if (!inb) throw new Error("inbjudan är inte ett kompakt kort");
    expect(inb.getAttribute("href")).toMatch(/^\/inbjudan\/[0-9a-f-]{36}$/);
    expect(ren(inb.querySelector("h2")?.textContent)).toBe("Inbjudan från Bertil");
    expect(ren(inb.querySelector("[data-avatar]")?.textContent)).toBe("B");
  });

  it("den samlade raden fäller ut korten på plats och blir Visa färre", async () => {
    // Nästa steg är köpeskillingen: efter försäljningen står kvitton utan
    // projekt i deklarationens kort, inte i nästa steg (2026-12-21).
    seeda({ kopeskilling: null });
    kvittoSomInteRaknas();
    saltMedFragorKvar();
    inbjudanTillMig();
    minVantandeInbjudan();
    const vy = (await OversiktSida({ searchParams: Promise.resolve({}) })) as ReactElement;
    const behallare = document.createElement("div");
    document.body.appendChild(behallare);
    const rot = createRoot(behallare);
    await act(async () => rot.render(vy));
    try {
      const rad = () => behallare.querySelector<HTMLButtonElement>("[data-samlad-rad]")!;
      expect(behallare.querySelector("[data-nasta-steg]")).toBeNull();
      await act(async () => rad().click());
      expect(rad().getAttribute("aria-expanded")).toBe("true");
      expect(ren(rad().textContent)).toBe(ur(/raden blir "([^"]+)"/));
      // Ingenting försvann: alla fyra står ovanför bostadskortet, i ordning,
      // och raden sist.
      expect(kortenOverst(behallare)).toEqual([
        "deklaration", "inbjudan till mig", "nästa steg", "min väntande inbjudan", "samlad rad",
      ]);
      await act(async () => rad().click());
      expect(rad().getAttribute("aria-expanded")).toBe("false");
      expect(behallare.querySelector("[data-nasta-steg]")).toBeNull();
    } finally {
      act(() => rot.unmount());
      behallare.remove();
    }
  });

  it("efter försäljningen: kvitton utan projekt är en rad i deklarationens kort och inget nästa steg", async () => {
    seeda();
    kvittoUtanProjekt();
    kvittoUtanProjekt();
    kvittoUtanProjekt();
    const fore = await sidan();
    // Före försäljningen står de i nästa steg, som förut.
    expect(kortenOverst(fore)).toEqual(["nästa steg"]);
    saltMedFragorKvar();
    const sida = await sidan();
    expect(kortenOverst(sida)).toEqual(["deklaration"]);
    const rader = [...sida.querySelectorAll("[data-startsidans-fraga]")];
    expect(rader.filter((r) => r.getAttribute("data-startsidans-fraga") === "kvitto")).toEqual([]);
    const hograd = sida.querySelector('[data-startsidans-fraga="hogar"] a');
    if (!hograd) throw new Error("raden om högarna saknas");
    expect(hograd.getAttribute("href")).toBe("/hogar");
    // Lydelserna ur design.md, "Startsidans kort för deklarationer".
    expect(ren(hograd.firstElementChild?.textContent)).toBe(ur(/\| Startsidans rad för kvitton att sortera \| \*"([^"]+)"/));
    const knapp = sida.querySelector("[data-fortsatt-med-kvittona]");
    expect(knapp?.getAttribute("href")).toBe("/hogar");
    expect(ren(knapp?.textContent)).toBe(ur(/\| Knappen när kvitton är kvar att sortera \| \*"([^"]+)"/));
    expect(sida.querySelector("[data-svara-pa-fragorna]")).toBeNull();
  });

  it("raden for ett kvitto utan hog har design.md:s lydelse i singular", () => {
    expect(attSorteraText(1)).toBe(ur(/\| Startsidans rad för kvitton att sortera \| [^|]*vid ett \*"([^"]+)"/));
  });

  it("bekräftelsen efter anslutning räknas inte bland korten", async () => {
    seeda();
    kvittoUtanProjekt();
    saltMedFragorKvar();
    const div = document.createElement("div");
    div.innerHTML = renderToStaticMarkup(
      (await OversiktSida({ searchParams: Promise.resolve({ ansluten: "1" }) })) as ReactElement,
    );
    // Ett ensamt deklarationskort: fullt, med frågorna.
    expect(kortenOverst(div)).toEqual(["deklaration"]);
    expect(div.querySelector("[data-startsidans-fraga]")).not.toBeNull();
  });
});

describe("deklarationerna med frågor kvar", () => {
  const d = (id: string, datum_: string, lage: Deklaration["lage"] = "fragor_kvar"): Deklaration => ({
    slag: id === "slut" ? "slut" : "del", id, datum: datum_, ar: Number(datum_.slice(0, 4)),
    blankett: "K5", lage, fragor: [], kvar: 1,
  });
  it("den äldsta försäljningen först, en per deklaration, och bara de med frågor kvar", () => {
    const ut = deklarationerMedFragorKvar([
      d("slut", "2026-12-01"), d("p2", "2025-03-01"), d("p1", "2024-01-01"), d("p0", "2023-01-01", "klar"),
    ]);
    expect(ut.map((x) => x.id)).toEqual(["p1", "p2", "slut"]);
  });
});

describe("när deklarationen är klar", () => {
  async function klar() {
    seeda({ kopeskilling: 270_000_000n });
    const p = h.db.lagg("projekt", { bostad_id: X, namn: "Altan", ar: 2022, atgardstyp: "nybyggnad" });
    const k = h.db.lagg("kostnad", {
      bostad_id: X, leverantor: "Bygg AB", totalbelopp: 5_800_000, dokumentdatum: datum("2022-05-01"), betaldatum: datum("2022-05-01"),
    });
    const r = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Altan", belopp: 5_800_000 });
    h.db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: p.id, andel: 1 });
    const b = h.db.tabell("bostad")[0];
    b.forsaljningsdatum = datum("2026-06-01");
    b.forsaljningspris = 320_000_000n;
    b.forsaljningsutgifter = 6_000_000n;
    await gorDeklarationenKlar(h.db, X);
  }

  /** Talen i underlagets kort Det här förs till, på det förvalda sättet. */
  async function underlaget(): Promise<Map<string, string>> {
    const div = document.createElement("div");
    div.innerHTML = renderToStaticMarkup(await SlutforsaljningSida({ searchParams: Promise.resolve({}) }));
    const kort = div.querySelector("[data-redovisningssatt]");
    if (!kort) throw new Error("underlaget är inte klart");
    const ut = new Map<string, string>();
    for (const r of kort.querySelectorAll("[data-blankettruta]")) {
      ut.set(ren(r.textContent), ren(r.nextElementSibling?.textContent));
    }
    const res = kort.querySelector("[data-resultat]")!;
    ut.set(ren(res.firstElementChild?.textContent), ren(res.lastElementChild?.textContent));
    return ut;
  }

  it("deklarationskortet visar samma tal som underlaget, och Öppna underlaget leder dit", async () => {
    await klar();
    const sida = await sidan();
    const kort = sida.querySelector("[data-klar-deklaration]");
    if (!kort) throw new Error("det klara deklarationskortet renderas inte");
    const rader = new Map(
      [...kort.querySelectorAll(".divide-y > div")].map((r) => [ren(r.firstElementChild?.textContent), ren(r.lastElementChild?.textContent)]),
    );
    const facit = await underlaget();
    // Förutsättningen: underlaget har talen, och de är inte noll.
    expect(facit.get("Ruta 4 · grundförbättringar")).toBe("58 000 kr");
    expect(facit.get("Vinst")).toBe("382 000 kr");
    expect(rader).toEqual(facit);
    const knapp = [...kort.querySelectorAll("a")].find((a) => ren(a.textContent) === ur(/och knappen "([^"]+)" som skärmens orange element/));
    expect(knapp?.getAttribute("href")).toBe("/export/forsaljning");
    expect(knapp?.className).toContain(PRIMARKNAPP_KLASS);
  });

  // Till 2026-12-16 blev knappen en sandknapp här; sedan dess har en såld
  // bostad ingen Lägg till kvitto på översikten (docs/design.md, "En såld
  // bostad"). Den finns på fliken Kvitton, se tester/sald-utan-kvitton.test.ts.
  it("Lägg till kvitto står inte på översikten, och Öppna underlaget är det enda orange", async () => {
    await klar();
    const sida = await sidan();
    const lagg = [...sida.querySelectorAll("a")].filter((a) => ren(a.textContent) === "Lägg till kvitto");
    expect(lagg).toHaveLength(0);
    expect([...sida.querySelectorAll("a, button")].filter((e) => e.className.includes(PRIMARKNAPP_KLASS)).map((e) => ren(e.textContent))).toEqual([
      "Öppna underlaget",
    ]);
  });

  it("utan klar deklaration är Lägg till kvitto orange, och kortet finns inte", async () => {
    seeda();
    kvittoUtanProjekt();
    const sida = await sidan();
    expect(sida.querySelector("[data-klar-deklaration]")).toBeNull();
    const lagg = [...sida.querySelectorAll("a")].find((a) => ren(a.textContent) === "Lägg till kvitto")!;
    expect(lagg.className).toContain(PRIMARKNAPP_KLASS);
  });
});

describe("bostadsväljaren", () => {
  it("arket heter Dina bostäder, och raderna har adress, upplåtelseform och bocken på den aktiva", async () => {
    const lista = {
      aktivId: X,
      bostader: [
        { id: X, namn: "Storgatan 1", upplatelseform: "fastighet" as const, saldDatum: null },
        { id: Z, namn: "Lillgatan 2", upplatelseform: "bostadsratt" as const, saldDatum: null },
      ],
    };
    const behallare = document.createElement("div");
    document.body.appendChild(behallare);
    const rot = createRoot(behallare);
    await act(async () =>
      rot.render(
        createElement(BostadsvalProvider, {
          varde: lista,
          children: createElement(ToppradAdress, { bostadsnamn: "Storgatan 1" }),
        }),
      ),
    );
    try {
      const knapp = behallare.querySelector<HTMLButtonElement>('button[aria-haspopup="true"]');
      if (!knapp) throw new Error("växlarens knapp renderas inte");
      await act(async () => knapp.click());
      const ark = behallare.querySelector("[data-bostadsvaljare]");
      if (!ark) throw new Error("bostadsväljaren öppnades inte");
      expect(ord(ark)).toContain(ur(/ark nedifrån på telefon med rubriken "([^"]+)"/));
      const rader = [...ark.querySelectorAll("button")].map((b) => ({ text: ord(b), bock: b.querySelector("svg.text-text-klart") !== null }));
      expect(rader).toEqual([
        { text: "Storgatan 1 Villa eller radhus (visas nu)", bock: true },
        { text: "Lillgatan 2 Bostadsrätt", bock: false },
      ]);
    } finally {
      act(() => rot.unmount());
      behallare.remove();
    }
  });
});
