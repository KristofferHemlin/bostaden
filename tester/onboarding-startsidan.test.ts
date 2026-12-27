import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Registreringen samlar in allt som beskriver bostaden; kortet pa startsidan
// fragar om agarandelen, och om kopeskillingen nar den hoppades over
// (docs/design.md, "Registreringsflödet", "Ägarandelen frågas från
// startsidan" och "Ägarandelen har inget förval"). Provat pa det som renderas
// och det som sparas – sidan, actions och den falska databasen – inte pa
// hjalpfunktionerna for sig:
//
//   1. Kortet blockerar aldrig vagen till "Lägg till kvitto".
//   2. Bostadssteget har fem falt och sparar adress, ort och kopeskilling.
//   3. Kortet fragar aldrig efter adressen – bara kopeskilling och andel.
//   4. Varje svar sparas nar det ges.
//   5. Kortet forsvinner nar kopeskilling och andel ar besvarade, och en
//      overhoppad inbjudan far det inte att komma tillbaka.
//   6. Hjalptexterna, tilltradesfaltets etikett, exportvyns rad och
//      installningarnas "Inte angiven" ar de som star i design.md.
//
// De vantade texterna lases ur docs/design.md, inte ur koden.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  class Omdirigering extends Error {
    constructor(public url: string) {
      super(`NEXT_REDIRECT ${url}`);
    }
  }
  return {
    db: skapaFalskDatabas(),
    Omdirigering,
    inloggad: null as { id: string; email: string } | null,
    /** Kakorna begaran bar – valkomstkakan satts av registreringen. */
    kakor: {} as Record<string, string>,
  };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new h.Omdirigering(url);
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
  cookies: async () => ({
    getAll: () => Object.entries(h.kakor).map(([name, value]) => ({ name, value })),
    get: (namn: string) => (namn in h.kakor ? { name: namn, value: h.kakor[namn] } : undefined),
    set: vi.fn(),
  }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }), signOut: async () => ({ error: null }) },
  }),
}));

import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import OversiktSida from "@/app/page";
import { VALKOMST_KAKA } from "@/lib/valkomst";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import SvaraSida from "@/app/export/svara/[deklaration]/page";
import { sparaAndelen, sparaKopeskillingen } from "@/app/bostaden/actions";
import { sparaFragorOmBostaden } from "@/app/bostaden/fragor/actions";
import FragorOmBostadenSida from "@/app/bostaden/fragor/page";
import KopeskillingSida from "@/app/bostaden/kopeskilling/page";
import AndelSida from "@/app/bostaden/andel/page";
import BjudInSida from "@/app/bostaden/bjud-in/page";
import { slutforRegistrering } from "@/app/registrera/actions";
import { RegistreraFlode } from "@/app/registrera/flode";
import { BostadenKort, ForvarvetKort, type BostadenData, type ForvarvetData } from "@/app/installningar/kort";
import { UPPGIFTENS_SOKVAG } from "@/lib/bostadsuppgifter";


// design.md lases inne i testet, aldrig nar filen laddas: ett uppslag som
// kastar pa modulniva tar hela filen med sig, och 30 tester forsvann sa
// 2026-11-04 (CLAUDE.md, Tester).
const design = () => readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");

/** En rad ur tabellen under "Steget Bjud in en delägare" i design.md. */
function stegetsLydelse(var_: string): string {
  const d = design();
  const rubrik = "#### Steget Bjud in en delägare";
  const start = d.indexOf(rubrik);
  if (start < 0) throw new Error(`design.md saknar avsnittet ${rubrik}`);
  const slut = d.indexOf("\n#", start + rubrik.length);
  const rad = d.slice(start, slut < 0 ? undefined : slut).split("\n").find((r) => r.startsWith(`| ${var_} |`));
  const m = rad?.match(/\| \*"([^"]+)"\* \|$/);
  if (!m) throw new Error(`design.md saknar raden "${var_}" under ${rubrik}`);
  return m[1];
}

/** Ett citat ur design.md efter en fast inledning – kastar om det inte finns. */
function ur(monster: RegExp): string {
  const m = design().match(monster);
  if (!m) throw new Error(`design.md saknar ${monster}`);
  return m[1];
}

const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const ANNA = "a0000000-0000-4000-8000-0000000000c1";
const BOSTAD = "b0000000-0000-4000-8000-0000000000c1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function regelparametrar() {
  for (const r of REGELPARAMETRAR) {
    h.db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
}

function seeda(bostad: {
  adress?: string | null;
  kopeskilling?: bigint | null;
  agarandel?: number | null;
  /** null = bostadsfragorna obesvarade. Utelamnad: besvarade (nej). */
  nybyggd?: boolean | null;
}) {
  h.db.nollstall();
  regelparametrar();
  h.db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  h.db.lagg("bostad", {
    id: BOSTAD,
    adress: bostad.adress === undefined ? "Storgatan 1" : bostad.adress,
    kopeskilling: bostad.kopeskilling ?? null,
    upplatelseform: "fastighet",
    inkopsdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: bostad.nybyggd === undefined ? false : bostad.nybyggd,
  });
  h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: BOSTAD, agarandel: bostad.agarandel ?? null });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

function fd(varden: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(varden)) f.set(k, v);
  return f;
}

/** Kor en action som ska omdirigera, och returnerar vart. */
async function omdirigering(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (fel) {
    if (fel instanceof h.Omdirigering) return fel.url;
    throw fel;
  }
  throw new Error("ingen omdirigering");
}

/** Ett kvitto i bostaden. Andelsfrågan rör talen och visas först när det
 *  finns ett (docs/design.md, "Ett kort som frågar efter något som rör talen
 *  visas inte innan det finns tal"); underlaget likaså. */
function ettKvitto() {
  const k = h.db.lagg("kostnad", { bostad_id: BOSTAD, leverantor: "Beijer Bygg", totalbelopp: 120000, dokumentdatum: datum("2025-05-02"), betaldatum: datum("2025-05-02") });
  h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp: 120000 });
}

async function startsidan(): Promise<string> {
  return renderToStaticMarkup((await OversiktSida({ searchParams: Promise.resolve({}) })) as ReactElement);
}

/** Kortet som det renderas: hela lanken, eller null nar det inte finns. */
function kortet(html: string): string | null {
  return html.match(/<a[^>]*data-fragekort=""[^>]*>.*?<\/a>/)?.[0] ?? null;
}

function text(html: string): string {
  return html.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/\|+/g, "|");
}

/** Kortets fraga – rubrikens hela text, aldrig en delstrang. */
function kortetsFraga(html: string): string | null {
  const k = kortet(html);
  return k ? (k.match(/<h2[^>]*>([^<]*)<\/h2>/)?.[1] ?? null) : null;
}

/** Varje lank vars hela text är "Lägg till kvitto", med sitt href. Sedan
 *  2026-12-13 bär knappen en kameraikon (docs/design.md, "Översikten, ny
 *  form"), så texten läses utan taggar – men den ska fortfarande vara exakt. */
function kvittolankar(html: string): string[] {
  return [...html.matchAll(/<a[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g)]
    .filter((m) => m[2].replace(/<[^>]+>/g, "").trim() === "Lägg till kvitto")
    .map((m) => m[1]);
}

// Kortets fragor, ur design.md: "*Lägg till köpeskillingen*, *Hur stor del
// av bostaden äger du?*."
const kopeskillingsfragan = () => ur(/\*\*Kortet säger vad som är nästa, inte \*Fortsätt\*\.\*\* \*([^*]+)\*, \*/);
const andelsfragan = () => ur(/\*\*Kortet säger vad som är nästa, inte \*Fortsätt\*\.\*\* \*[^*]+\*, \*([^*]+)\*/);

// ---------------------------------------------------------------------------
// 1. Kortet blockerar aldrig "Lägg till kvitto"
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Valkomstrutan visas en gang, direkt efter registreringen (docs/design.md,
// "Välkomstrutan efter registreringen"): oversikten visar den bara nar
// registreringens kaka finns. Att rutan glommer kakan provas i
// tester/vagen-in-ny-design-dom.test.ts.
// ---------------------------------------------------------------------------

describe("välkomstrutan på översikten", () => {
  it("utan kakan: ingen ruta", async () => {
    h.kakor = {};
    seeda({});
    const html = await startsidan();
    expect(html).not.toContain("data-valkomst");
    expect(html).not.toContain('role="dialog"');
  });

  it("med kakan från registreringen: rutan, med samma väg som översiktens knapp", async () => {
    h.kakor = { [VALKOMST_KAKA]: "1" };
    seeda({});
    const html = await startsidan();
    h.kakor = {};
    const ruta = html.match(/<div[^>]*data-valkomst=""[^>]*>.*?<\/a>/)?.[0];
    expect(ruta).toBeDefined();
    expect(ruta).toContain('aria-modal="true"');
    expect(kvittolankar(ruta!)).toEqual(["/kostnad/nytt?fran=/"]);
  });

  it("en kaka med ett annat värde visar ingen ruta", async () => {
    h.kakor = { [VALKOMST_KAKA]: "0" };
    seeda({});
    const html = await startsidan();
    h.kakor = {};
    expect(html).not.toContain("data-valkomst");
  });
});

describe("kortet är inte en spärr", () => {
  it("med kvitton: kortet står överst och Lägg till kvitto finns kvar, utanför kortet", async () => {
    seeda({});
    ettKvitto();
    const html = await startsidan();
    expect(kortetsFraga(html)).toBe(kopeskillingsfragan());
    expect(kvittolankar(html)).toEqual(["/kostnad/nytt?fran=/"]);
    expect(kortet(html)).not.toContain("/kostnad/nytt");
    // Kortet ligger ovanfor, inte i stallet for.
    expect(html.indexOf("data-fragekort")).toBeLessThan(html.indexOf('href="/kostnad/nytt?fran=/"'));
  });

  // Till 2026-12-12 visades frågorna först när bostaden hade ett kvitto
  // (uppmätt 2026-11-16: andelsfrågan mötte henne före allt annat). Beslutat
  // av Kristoffer 2026-12-12: på en tom startskärm är det andelsfrågan hon
  // möter, ovanför välkomstkortet (docs/design.md, "Ett kort i taget överst
  // på startskärmen").
  for (const [namn, bostad, fragan] of [
    ["andelsfrågan", { kopeskilling: 325000000n }, andelsfragan],
    ["köpeskillingsfrågan", {}, kopeskillingsfragan],
  ] as const) {
    it(`utan kvitton visas ${namn} ovanför välkomstkortet`, async () => {
      seeda(bostad);
      const html = await startsidan();
      expect(kortetsFraga(html)).toBe(fragan());
      expect(html).toContain("Spara kvittona nu, dra av dem när du säljer");
      expect(html.indexOf("data-fragekort")).toBeLessThan(html.indexOf("Spara kvittona nu"));
      expect(kvittolankar(html)).toEqual(["/kostnad/nytt?fran=/"]);
    });
  }

  // Ett kort i taget överst (docs/design.md, "Ett kort i taget överst på
  // startskärmen", 2026-12-12): kvitton utan projekt går före frågan om
  // andelen, och kortet följer samma gräns som i kvittolistan – två eller fler.
  describe("kvitton utan projekt på startskärmen", () => {
    const kvittokortet = (html: string) =>
      html.match(/<a[^>]*data-kvitton-utan-projekt=""[^>]*>.*?<\/a>/)?.[0] ?? null;

    it("två kvitton utan projekt: kortet står överst och andelsfrågan väntar", async () => {
      seeda({ kopeskilling: 325000000n });
      ettKvitto();
      ettKvitto();
      const html = await startsidan();
      const k = kvittokortet(html);
      expect(k).not.toBeNull();
      expect(k).toContain('href="/hogar"');
      expect(text(k!)).toContain("2 kvitton att sortera");
      expect(kortetsFraga(html)).toBeNull();
      expect(html.indexOf("data-kvitton-utan-projekt")).toBeLessThan(html.indexOf('href="/kostnad/nytt?fran=/"'));
    });

    it("ett enda kvitto utan projekt: inget kvittokort, andelsfrågan står kvar", async () => {
      seeda({ kopeskilling: 325000000n });
      ettKvitto();
      const html = await startsidan();
      expect(kvittokortet(html)).toBeNull();
      expect(kortetsFraga(html)).toBe(andelsfragan());
    });

    it("utan kvitton: inget kvittokort", async () => {
      seeda({ kopeskilling: 325000000n });
      expect(kvittokortet(await startsidan())).toBeNull();
    });
  });

  // Raderna under knappen, ordagrant ur design.md. Mittenraden byttes
  // 2026-11-16: den gamla gav henne lov att sluta.
  it("Så fungerar det: designens rader, i ordning", async () => {
    seeda({});
    const text = design();
    const start = text.indexOf("> **Så fungerar det**\n");
    expect(start, "design.md saknar blocket Så fungerar det").toBeGreaterThan(-1);
    const vantade: string[] = [];
    for (const rad of text.slice(start).split("\n").slice(1)) {
      if (!rad.startsWith("> ")) break;
      vantade.push(rad.slice(2));
    }
    // Två sedan 2026-11-22, då raden om tjugo år ströks.
    expect(vantade).toHaveLength(2);
    // Sedan 2026-12-13 en numrerad lista med sandfärgade cirklar
    // (docs/design.md, "Översikten, ny form"); texterna är desamma.
    const block = (await startsidan()).match(/<h2[^>]*>Så fungerar det<\/h2><ol[^>]*>(.*?)<\/ol>/)?.[1];
    expect(block, "ingen rubrik Så fungerar det med sina rader").toBeTruthy();
    const poster = [...block!.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((m) => m[1]);
    const nummer = poster.map((p) => p.match(/<span[^>]*>(\d+)<\/span>/)?.[1]);
    expect(nummer).toEqual(vantade.map((_, i) => String(i + 1)));
    const rader = poster.map((p) => (p.match(/<p[^>]*>(.*?)<\/p>/)?.[1] ?? "").replace(/\s+/g, " ").trim());
    expect(rader).toEqual(vantade);
  });

  it("kortet säger frågan, aldrig Fortsätt", async () => {
    seeda({ kopeskilling: 325000000n });
    ettKvitto();
    const html = await startsidan();
    expect(kortetsFraga(html)).toBe(andelsfragan());
    expect(text(kortet(html)!)).not.toContain("Fortsätt");
  });
});

// ---------------------------------------------------------------------------
// 2. Bostadssteget: fem falt, och servern sparar dem
// ---------------------------------------------------------------------------

/** Bostadssteget som det renderas: allt innanfor stegets div. */
function bostadssteget(): string {
  const html = renderToStaticMarkup(createElement(RegistreraFlode, { endastBostad: true }));
  const start = html.indexOf('aria-labelledby="upplatelseform-etikett"');
  const slut = html.indexOf('<div class="flex flex-col gap-2">', start);
  return html.slice(html.lastIndexOf("<div", start - 1), slut);
}

describe("bostadssteget har fem fält", () => {
  it("upplåtelseform, tillträdesdatum, adress, ort och köpeskilling", () => {
    const steg = bostadssteget();
    const synliga = new Set(
      [...steg.matchAll(/<(?:input|select|textarea)(?![^>]*type="hidden")[^>]*name="([^"]+)"/g)].map((m) => m[1]),
    );
    // Orten ar inte ett eget falt pa skarmen sedan 2026-12-13 (docs/design.md,
    // Registreringsflodet): innan adressen ar skriven visas ingenting om den,
    // men vardet foljer med formularet i ett dolt falt. Raden och faltet som
    // visas sedan provas i tester/registrering-ny-design-dom.test.ts.
    expect([...synliga].sort()).toEqual(["adress", "kopeskilling"]);
    expect(steg).toMatch(/<input type="hidden" name="ort"/);
    // Upplatelseformen ar tva knappar och tilltradet tre rutor – deras varden
    // foljer med i dolda falt.
    expect(steg).toContain('name="upplatelseform"');
    expect(steg).toContain('name="inkopsdatum"');
  });

  it("servern sparar adress, ort och köpeskilling – men ingen andel", async () => {
    h.db.nollstall();
    h.db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
    h.inloggad = { id: ANNA, email: "anna@exempel.se" };
    const dit = await omdirigering(
      slutforRegistrering(
        {},
        fd({
          fas: "bostad",
          upplatelseform: "bostadsratt",
          inkopsdatum: "2022-04-01",
          adress: "Storgatan 1",
          ort: "Enköping",
          kopeskilling: "3 250 000",
        }),
      ),
    );
    // Frågan om påminnelser är nästa steg (tester/paminnelser-flodet.test.ts).
    expect(dit).toBe("/registrera/paminnelser");
    const [bostad] = h.db.tabell("bostad");
    expect(bostad.adress).toBe("Storgatan 1");
    expect(bostad.ort).toBe("Enköping");
    expect(bostad.kopeskilling).toBe(325000000n);
    expect(h.db.tabell("medlemskap")[0].agarandel).toBeNull();
  });

  it("utan köpeskilling skapas ingen bostad – fältet är obligatoriskt sedan 2026-11-04", async () => {
    h.db.nollstall();
    regelparametrar();
    h.db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
    h.inloggad = { id: ANNA, email: "anna@exempel.se" };
    const svar = await slutforRegistrering(
      {},
      fd({ fas: "bostad", upplatelseform: "bostadsratt", inkopsdatum: "2022-04-01", adress: "Storgatan 1" }),
    );
    expect(svar).toEqual({ fel: "Fyll i köpeskillingen.", falt: "kopeskilling" });
    expect(h.db.tabell("bostad")).toHaveLength(0);
    expect(h.db.tabell("medlemskap")).toHaveLength(0);
  });

  it("ett konto från före kravet, utan köpeskilling: kortet tar upp den", async () => {
    seeda({ kopeskilling: null });
    ettKvitto();
    expect(kortetsFraga(await startsidan())).toBe(kopeskillingsfragan());
  });
});

// ---------------------------------------------------------------------------
// 3. Kortet fragar aldrig efter adressen
// ---------------------------------------------------------------------------

describe("kortet frågar inte efter adressen", () => {
  it("bara köpeskillingen saknas: kortet frågar efter den", async () => {
    seeda({ adress: "Storgatan 1", kopeskilling: null, agarandel: 100 });
    ettKvitto();
    expect(kortetsFraga(await startsidan())).toBe(kopeskillingsfragan());
  });

  it("bara adressen saknas – ett konto från de två dygnen utan den: inget kort, och toppraden säger Huset", async () => {
    seeda({ adress: null, kopeskilling: 325000000n, agarandel: 100 });
    ettKvitto();
    const html = await startsidan();
    expect(kortet(html)).toBeNull();
    expect(text(html.slice(0, html.indexOf("<main")))).toContain("|Huset|");
  });

  it("adress och köpeskilling saknas: kortet frågar efter köpeskillingen, inte adressen", async () => {
    seeda({ adress: null, kopeskilling: null });
    ettKvitto();
    expect(kortetsFraga(await startsidan())).toBe(kopeskillingsfragan());
  });
});

// ---------------------------------------------------------------------------
// 4. Varje svar sparas nar det ges
// ---------------------------------------------------------------------------

describe("varje svar sparas när det ges", () => {
  it("köpeskillingen sparas direkt, och den som kliver ur ser kortet peka på andelen", async () => {
    seeda({});
    const dit = await omdirigering(sparaKopeskillingen({}, fd({ kopeskilling: "3 250 000" })));
    expect(dit).toBe(UPPGIFTENS_SOKVAG.agarandel);
    expect(h.db.tabell("bostad")[0].kopeskilling).toBe(325000000n);
    ettKvitto();
    expect(kortetsFraga(await startsidan())).toBe(andelsfragan());
  });

  it("köpeskillingen är obligatorisk i kortets fråga: tomt sparar ingenting", async () => {
    seeda({});
    expect(await sparaKopeskillingen({}, fd({ kopeskilling: "" }))).toEqual({
      fel: "Fyll i köpeskillingen.",
      falt: "kopeskilling",
    });
    expect(h.db.tabell("bostad")[0].kopeskilling).toBeNull();
  });

  it("0 avvisas av servern och sparar ingenting – ett lagrat 0 ska avbryta beräkningen", async () => {
    seeda({ kopeskilling: 325000000n });
    // Lydelsen ur design.md, avsnittet om andelsskärmen – inte ur koden.
    const avsnitt = design().slice(design().indexOf("#### Andelsskärmen svarar medan hon skriver"));
    const lydelse = avsnitt.match(/\*\*Lydelsen är:\*\* \*"([^"]+)"\*/)?.[1];
    expect(lydelse, "lydelsen för 0 i design.md").toBeTruthy();
    const svar = await sparaAndelen({}, fd({ agarandel: "0" }));
    expect(svar.falt).toBe("agarandel");
    expect(svar.fel?.replace(/\u00a0/g, " ")).toBe(lydelse);
    expect(h.db.tabell("medlemskap")[0].agarandel).toBeNull();
  });

  it("andelsfrågans tomma fält är ett fel – formulärets enda ärende är svaret", async () => {
    seeda({ kopeskilling: 325000000n });
    const svar = await sparaAndelen({}, fd({ agarandel: "" }));
    expect(svar.falt).toBe("agarandel");
    expect(h.db.tabell("medlemskap")[0].agarandel).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// 5. Kortet forsvinner, och kommer inte tillbaka for en inbjudan
// ---------------------------------------------------------------------------

describe("kortet försvinner när inget är obesvarat", () => {
  it("köpeskilling och andel besvarade – som kontot som redan finns: inget kort", async () => {
    seeda({ kopeskilling: 325000000n, agarandel: 50 });
    ettKvitto();
    const html = await startsidan();
    expect(kortet(html)).toBeNull();
    expect(kvittolankar(html)).toEqual(["/kostnad/nytt?fran=/"]);
  });

  it("andelen 100 %: sista svaret leder hem, och kortet är borta", async () => {
    seeda({ kopeskilling: 325000000n });
    ettKvitto();
    expect(await omdirigering(sparaAndelen({}, fd({ agarandel: "100" })))).toBe("/");
    expect(kortet(await startsidan())).toBeNull();
  });

  // Sedan 2026-12-18 leder Spara ägarandelen under 100 % till
  // inbjudningssteget (Kristoffers beslut, förslag a och c, före design.md).
  it("andelen 50 %: svaret sparas och leder till inbjudningssteget, med ekot överst", async () => {
    seeda({ kopeskilling: 325000000n });
    ettKvitto();
    expect(await omdirigering(sparaAndelen({}, fd({ agarandel: "50" })))).toBe("/bostaden/bjud-in");
    expect(h.db.tabell("medlemskap")[0].agarandel).toBe(50);
    const steget = renderToStaticMarkup(
      (await BjudInSida({ searchParams: Promise.resolve({}) })) as ReactElement,
    );
    // Kortet överst säger den sparade andelen och design.md:s mening
    // (docs/design.md, "Steget Bjud in en delägare").
    const talet = steget.match(/<div[^>]*data-andelstal[^>]*>([^<]*)<\/div>/)?.[1]?.replace(/\u00a0/g, " ");
    expect(talet).toBe("50 %");
    expect(steget).toMatch(helText(stegetsLydelse("Meningen under andelen")));
  });

  it("andelen 50 %, och hoppas inbjudan över kommer kortet inte tillbaka", async () => {
    seeda({ kopeskilling: 325000000n });
    ettKvitto();
    expect(await omdirigering(sparaAndelen({}, fd({ agarandel: "50" })))).toBe("/bostaden/bjud-in");
    const erbjudande = renderToStaticMarkup(
      (await BjudInSida({ searchParams: Promise.resolve({}) })) as ReactElement,
    );
    expect(text(erbjudande)).toContain(`|${stegetsLydelse("Textknappen")}|`);
    // Hon hoppar over. Ingen inbjudan finns.
    expect(h.db.tabell("inbjudan")).toHaveLength(0);
    expect(kortet(await startsidan())).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Andelsfragan fran exportvyn
// ---------------------------------------------------------------------------

describe("Ange ägarandelen i exportvyn öppnar andelsfrågan", () => {
  // Sedan 2026-12-03 ar andelen en fraga i deklarationens checklista
  // (CLAUDE.md, "Deklarationerna"), och raden leder till samma fraga som
  // lanken i underlaget gjorde.
  it("checklistans rad pekar på frågan, frågan renderas, och svaret leder tillbaka till deklarationen", async () => {
    seeda({ kopeskilling: 325000000n });
    ettKvitto();
    await gorDeklarationenKlar(h.db);
    for (const m of h.db.tabell("medlemskap")) m.agarandel = null;
    const exp = renderToStaticMarkup(
      (await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as ReactElement,
    );
    const radHtml = exp.match(/<li[^>]*data-fraga="andelar"[^>]*>[\s\S]*?<\/li>/)?.[0];
    expect(radHtml, "checklistans rad om andelen").toBeDefined();
    expect(radHtml).not.toContain("data-besvarad");
    // Sedan 2026-12-16 besvaras den i en fråga i taget, vars knapp leder till
    // frågan (docs/design.md, "Checklistan").
    const enFraga = renderToStaticMarkup(
      (await SvaraSida({ params: Promise.resolve({ deklaration: "forsaljning" }), searchParams: Promise.resolve({}) })) as ReactElement,
    );
    expect(enFraga).toContain('data-en-fraga="andelar"');
    const href = enFraga.match(/data-en-fraga="andelar"[\s\S]*?<a[^>]*href="([^"]*)"/)?.[1];
    expect(href).toBe(`${UPPGIFTENS_SOKVAG.agarandel}?fran=export`);

    const fraga = renderToStaticMarkup(
      (await AndelSida({ searchParams: Promise.resolve({ fran: "export" }) })) as ReactElement,
    );
    expect(fraga).toMatch(new RegExp(`<h1[^>]*>${esc(andelsfragan())}</h1>`));
    expect(fraga).toContain('name="fran" value="export"');

    expect(await omdirigering(sparaAndelen({}, fd({ agarandel: "100", fran: "export" })))).toBe("/export");
  });

  // Från deklarationen leder svaret tillbaka dit, också under 100 %:
  // beslutet 2026-12-18 gäller skärmen i flödet efter registreringen.
  it("50 % via exportlänken: ingen inbjudan, tillbaka till underlaget – också för en bostad utan adress", async () => {
    seeda({ adress: null, kopeskilling: 325000000n });
    expect(await omdirigering(sparaAndelen({}, fd({ agarandel: "50", fran: "export" })))).toBe("/export");
  });

  it("50 % via exportlänken med Spara ägarandelen: tillbaka till underlaget", async () => {
    seeda({ kopeskilling: 325000000n });
    expect(await omdirigering(sparaAndelen({}, fd({ agarandel: "50", fran: "export" })))).toBe("/export");
  });
});

// ---------------------------------------------------------------------------
// 6. Texterna lases ur design.md
// ---------------------------------------------------------------------------

/** Ett elements hela text – foregas av > och foljs av </. */
const helText = (t: string) => new RegExp(`>${esc(t)}</`);

describe("texterna läses ur design.md", () => {
  it("köpets datum: etiketten utan stjärna, och hjälptexten under", () => {
    // **Fältet heter *Datum på köpekontraktet*** med hjälptexten *"…"* under,
    // sedan 2026-12-21 (CLAUDE.md, "Datumen").
    const etikett = ur(/\*\*Fältet heter \*([^*]+)\*\*\* med hjälptexten \*"[^"]+"\* under, sedan 2026-12-21/);
    const hjalp = ur(/\*\*Fältet heter \*[^*]+\*\*\* med hjälptexten \*"([^"]+)"\* under, sedan 2026-12-21/);
    const steg = bostadssteget();
    expect(steg).toMatch(new RegExp(`<span class="mb-1\\.5[^"]*">${esc(etikett)}</span>`));
    expect(steg).toMatch(helText(hjalp));
    expect(steg).not.toContain("Motsvarar tillträdesdatum");
    expect(steg).not.toContain("flyttade du in");
  });

  // **Köpeskillingens hjälptext säger varför fältet finns:** *"…"* – och
  // tabellen "| Del | Var |" säger vilka delar som står var. Registreringen har
  // sedan 2026-11-22 en egen rad utan text. Läses i testet, inte när describe
  // samlas: en omskriven mening ska fälla ett test, inte hela filen (CLAUDE.md,
  // Tester).
  const kopeskillingensMening = () =>
    ur(/\*\*Köpeskillingens hjälptext säger varför fältet finns:\*\* \*"([^"]+)"\*/);

  /** Tabellen över hjälptextens delar: varje rads text och dess Var-kolumn. */
  function tabellensRader(): { del: string; var: string }[] {
    const rubrik = "| Del | Var |";
    const text = design();
    const start = text.indexOf(rubrik);
    if (start < 0) throw new Error("design.md saknar tabellen över köpeskillingens hjälptext");
    const rader: { del: string; var: string }[] = [];
    for (const rad of text.slice(start).split("\n").slice(2)) {
      if (!rad.startsWith("|")) break;
      const [del, var_] = rad.split("|").slice(1, -1).map((c) => c.trim());
      rader.push({ del: del.replace(/^\*(.+)\*$/, "$1"), var: var_ });
    }
    if (rader.length === 0) throw new Error("tabellen över köpeskillingens hjälptext har inga rader");
    return rader;
  }
  /** Raden som säger att en plats inte har någon hjälptext. */
  const ingenText = (d: { del: string }) => /^\(ingen hjälptext/.test(d.del);
  /** Hjälptextens delar – raderna med en text. */
  const hjalptextensDelar = () => tabellensRader().filter((d) => !ingenText(d));

  /** Hjälptexten för en plats: de delar vars Var-kolumn gäller där, i tabellens ordning. */
  function hjalptextFor(galler: (var_: string) => boolean): string {
    return hjalptextensDelar()
      .filter((d) => galler(d.var))
      .map((d) => d.del)
      .join(" ");
  }
  const iInstallningarna = (v: string) => /\bInställningarna\b/i.test(v);
  const iKortet = (v: string) => /\bkortet\b/i.test(v);
  const iRegistreringen = (v: string) => /\bregistreringen\b/i.test(v);

  it("hjälptexten har två delar sedan 2026-11-04, och ingen sats om att fylla i senare", () => {
    const delar = hjalptextensDelar();
    expect(delar).toHaveLength(2);
    expect(delar.map((d) => d.del).join(" ")).toBe(kopeskillingensMening());
  });

  it("köpeskillingen i registreringen: obligatorisk, och ingen hjälptext alls", () => {
    // Förutsättningen: tabellen säger att registreringen inte har någon text,
    // och ingen av delarna gäller där.
    const registreringensRad = tabellensRader().filter((d) => iRegistreringen(d.var));
    expect(registreringensRad, "tabellens rad för registreringen").toHaveLength(1);
    expect(ingenText(registreringensRad[0]), "registreringens rad är raden utan text").toBe(true);
    expect(hjalptextFor(iRegistreringen)).toBe("");

    const steg = bostadssteget();
    // Fältets etikett som helhet: etiketten, markeringen och fältet – ingen text till.
    const etikett = steg.match(/<label[^>]*>(?:(?!<label).)*?name="kopeskilling"(?:(?!<label).)*?<\/label>/)?.[0];
    expect(etikett, "köpeskillingens etikett i bostadssteget").toBeTruthy();
    // "kr" star fast inne i faltet sedan 2026-12-13 – en enhet, dold for
    // upplasare, inte en hjalptext.
    expect(text(etikett!).split("|").filter((t) => t.trim() !== "")).toEqual(["Köpeskilling", "kr"]);
    expect(etikett).toMatch(/<span aria-hidden="true"[^>]*>kr<\/span>/);
    for (const d of hjalptextensDelar()) expect(steg, d.del).not.toContain(d.del);
    expect(steg).not.toContain("K5 eller K6");
    // Ingen stjärna vid etiketten sedan 2026-12-12 (förbättringslistan, punkt 1).
    expect(steg).toMatch(/<span class="mb-1\.5[^"]*">Köpeskilling<\/span>/);
  });

  it("köpeskillingen i kortets fråga: tabellens delar för kortet", async () => {
    seeda({});
    const sida = renderToStaticMarkup((await KopeskillingSida()) as ReactElement);
    expect(sida).toMatch(helText(hjalptextFor(iKortet)));
    expect(sida).not.toContain("fylla i senare");
    expect(sida).toMatch(new RegExp(`<h1[^>]*>${esc(kopeskillingsfragan())}</h1>`));
  });

  it("köpeskillingen i inställningarna: bara delen som står där", () => {
    const html = renderToStaticMarkup(
      createElement(ForvarvetKort, {
        data: {
          inkopsdatum: "2019-06-01",
          kopeskillingOren: 325000000n,
          kopkostnaderOren: null,
          kop: null,
          arBostadsratt: false,
          agarandelProcent: 50,
          bostadsfragor: { upplatelseform: "fastighet", forstaAgare: false, ombildning: null },
        },
        oppen: true,
        formRef: { current: null },
        onAndra: ingenting,
        onAvbryt: ingenting,
        onDirty: ingenting,
        onKlar: ingenting,
      }),
    );
    // Förutsättningen: inställningarna har en del, inte båda.
    expect(hjalptextFor(iInstallningarna)).not.toBe(hjalptextFor(iKortet));
    expect(html).toMatch(helText(hjalptextFor(iInstallningarna)));
  });

  it("andelsfrågans hjälptext", async () => {
    const hjalp = ur(/Hjälptexten säger var svaret finns och varför det spelar roll: \*"([^"]+)"\*/);
    seeda({ kopeskilling: 325000000n });
    const sida = renderToStaticMarkup(
      (await AndelSida({ searchParams: Promise.resolve({}) })) as ReactElement,
    );
    expect(sida).toMatch(helText(hjalp));
  });

  // "raden under Förs till-talet när andelen inte är angiven" togs bort
  // 2026-12-03: en deklaration visar inga belopp forran andelen ar besvarad
  // (CLAUDE.md, "Deklarationerna"), sa raden gar inte langre att na.
});

// ---------------------------------------------------------------------------
// Kortets underrubrik, och installningarnas tomma rader – ur design.md
// ---------------------------------------------------------------------------

/** Underrubriken under kortets fraga – styckets hela text, aldrig en delstrang. */
function kortetsUnderrubrik(html: string): string | null {
  const k = kortet(html);
  return k ? (k.match(/<p[^>]*>([^<]*)<\/p>/)?.[1] ?? null) : null;
}

describe("kortets underrubrik läses ur design.md", () => {
  it("köpeskillingen: underrubriken säger att talet förs in på blanketten", async () => {
    // **Kortets underrubrik för köpeskillingen är:** *"Du för in den på K5 eller K6 den dag du säljer."*
    const lydelse = ur(/\*\*Kortets underrubrik för köpeskillingen är:\*\* \*"([^"]+)"\*/);
    seeda({});
    ettKvitto();
    const html = await startsidan();
    expect(kortetsFraga(html)).toBe(kopeskillingsfragan());
    expect(kortetsUnderrubrik(html)).toBe(lydelse);
  });
});

// Tabellen under "Inställningssidan": vilka rader som sager "Inte angiven"
// och vilka som behaller "Inte ifyllt".
function tommaRader(): Map<string, { ord: string; varfor: string }> {
  const rubrik = "| Rad | Tomt värde säger | Varför |";
  const text = design();
  const start = text.indexOf(rubrik);
  if (start < 0) throw new Error("design.md saknar tabellen över tomma rader");
  const rader = new Map<string, { ord: string; varfor: string }>();
  for (const rad of text.slice(start).split("\n").slice(2)) {
    if (!rad.startsWith("|")) break;
    const [namn, ord, varfor] = rad.split("|").slice(1, -1).map((c) => c.trim());
    rader.set(namn, { ord: ord.replace(/^\*(.+)\*$/, "$1"), varfor });
  }
  return rader;
}

function tomtOrd(rad: string): string {
  const r = tommaRader().get(rad);
  if (!r) throw new Error(`tabellen i design.md saknar raden ${rad}`);
  return r.ord;
}

// "Köpkostnader, storlek, kapitaltillskott och identifiering efterfrågas
// ingenstans". Lases i testet, inte nar filen laddas: en omskriven mening ska
// falla ett test, inte ta med sig hela filen.
function alltAnnat(): string[] {
  const m = tommaRader().get("Allt annat")?.varfor.match(/^(.+) efterfrågas ingenstans$/);
  if (!m) throw new Error("design.md: raden Allt annat räknar inte upp sina fält");
  return m[1].split(/, | och /).map((f) => f.charAt(0).toUpperCase() + f.slice(1));
}

const ingenting = () => {};

function forvarvet(over: Partial<ForvarvetData> & { bostadsfragor: ForvarvetData["bostadsfragor"] }): string {
  const data: ForvarvetData = {
    inkopsdatum: "2019-06-01",
    kopeskillingOren: 325000000n,
    kopkostnaderOren: null,
    kop: null,
    arBostadsratt: over.bostadsfragor.upplatelseform === "bostadsratt",
    agarandelProcent: 50,
    ...over,
  };
  return text(
    renderToStaticMarkup(
      createElement(ForvarvetKort, {
        data,
        oppen: false,
        formRef: { current: null },
        onAndra: ingenting,
        onAvbryt: ingenting,
        onDirty: ingenting,
        onKlar: ingenting,
      }),
    ),
  );
}

function bostaden(upplatelseform: "bostadsratt" | "fastighet"): string {
  const data: BostadenData = {
    adress: "Storgatan 1",
    ort: "Uppsala",
    platsId: "",
    lat: "",
    lng: "",
    upplatelseform,
    identifiering: "",
    storlek: "",
    sald: false,
  };
  return text(
    renderToStaticMarkup(
      createElement(BostadenKort, {
        data,
        oppen: false,
        formRef: { current: null },
        onAndra: ingenting,
        onAvbryt: ingenting,
        onDirty: ingenting,
        onKlar: ingenting,
      }),
    ),
  );
}

describe("inställningarnas tomma rader följer tabellen i design.md", () => {
  it("tabellen har de rader testerna prövar – en ny rad behöver ett eget fall", () => {
    expect([...tommaRader().keys()]).toEqual([
      "Ägarandel",
      "Köpeskilling",
      "Första ägaren",
      "Ombildning från hyresrätt",
      "Köpkostnader",
      "Allt annat",
    ]);
  });

  it("Ägarandel obesvarad", () => {
    const t = forvarvet({
      agarandelProcent: null,
      bostadsfragor: { upplatelseform: "fastighet", forstaAgare: false, ombildning: null },
    });
    expect(t).toContain(`|Ägarandel|${tomtOrd("Ägarandel")}|`);
  });

  it("Köpeskilling obesvarad – kortet frågar efter den", () => {
    const t = forvarvet({
      kopeskillingOren: null,
      bostadsfragor: { upplatelseform: "fastighet", forstaAgare: false, ombildning: null },
    });
    expect(t).toContain(`|Köpeskilling|${tomtOrd("Köpeskilling")}|`);
  });

  it("Första ägaren obesvarad", () => {
    const t = forvarvet({
      bostadsfragor: { upplatelseform: "bostadsratt", forstaAgare: null, ombildning: null },
    });
    expect(t).toContain(`|Första ägaren|${tomtOrd("Första ägaren")}|`);
  });

  it("Ombildning från hyresrätt obesvarad, i en bostadsrätt där första ägaren är ja", () => {
    const t = forvarvet({
      bostadsfragor: { upplatelseform: "bostadsratt", forstaAgare: true, ombildning: null },
    });
    expect(t).toContain(`|Ombildning från hyresrätt|${tomtOrd("Ombildning från hyresrätt")}|`);
  });

  it("Köpkostnader obesvarade – deklarationen frågar efter dem", () => {
    const t = forvarvet({
      kopkostnaderOren: null,
      kop: null,
      bostadsfragor: { upplatelseform: "fastighet", forstaAgare: false, ombildning: null },
    });
    expect(t).toContain(`|Köpkostnader|${tomtOrd("Köpkostnader")}|`);
  });

  // Appen fragar inte efter foreningens tal sedan 2026-12-11 (CLAUDE.md,
  // "Bostadsrättens föreningstal"): raden och faltet finns inte, inte heller
  // for en bostadsratt. Provet har krav pa en bostadsratt, dar de fanns.
  it("kapitaltillskott och inre reparationsfond står inte i inställningarna", () => {
    const br = forvarvet({
      bostadsfragor: { upplatelseform: "bostadsratt", forstaAgare: false, ombildning: null },
    });
    const allt = bostaden("bostadsratt") + br;
    expect(allt).toContain("|Storlek|");
    expect(allt).not.toMatch(/kapitaltillskott/i);
    expect(allt).not.toMatch(/reparationsfond/i);
  });

  it("där ombildningen inte är aktuell står raden inte alls – och ordet ingenstans", () => {
    const inteAngiven = tomtOrd("Ombildning från hyresrätt");
    for (const bostadsfragor of [
      { upplatelseform: "fastighet", forstaAgare: true, ombildning: null },
      { upplatelseform: "bostadsratt", forstaAgare: false, ombildning: null },
    ] as const) {
      // Köpkostnaderna besvarade, så att ordet bara kan komma från ombildningen.
      const t = forvarvet({ bostadsfragor, kopkostnaderOren: 0n });
      expect(t).not.toContain("|Ombildning från hyresrätt|");
      expect(t).not.toContain(inteAngiven);
    }
  });

  it("allt annat behåller Inte ifyllt: storlek och identifiering – inget efterfrågar dem", () => {
    const ord = tomtOrd("Allt annat");
    const etiketter: Record<string, string[]> = {
      Storlek: ["Storlek"],
      Identifiering: ["Föreningens namn", "Fastighetsbeteckning"],
    };
    const falt = alltAnnat();
    expect([...falt].sort()).toEqual(Object.keys(etiketter).sort());
    const forv = forvarvet({
      bostadsfragor: { upplatelseform: "bostadsratt", forstaAgare: true, ombildning: false },
    });
    const allt = forv + bostaden("bostadsratt") + bostaden("fastighet");
    for (const etikett of falt.flatMap((f) => etiketter[f])) {
      expect(allt).toContain(`|${etikett}|${ord}|`);
    }
  });
});

// ---------------------------------------------------------------------------
// Inbjudningssidans rubrik (docs/design.md, "Appen räknar aldrig de andra
// delägarna"). Lydelsen stod inte i filen fore 2026-11-09 och vaktades inte.
// ---------------------------------------------------------------------------

describe("inbjudningssidans rubrik räknar inte de övriga delägarna", () => {
  it("rubriken är design.md:s lydelse, i sin helhet", async () => {
    const lydelse = stegetsLydelse("Inbjudningssidans rubrik");
    seeda({ kopeskilling: 325000000n, agarandel: 50 });
    const html = renderToStaticMarkup(
      (await BjudInSida({ searchParams: Promise.resolve({}) })) as ReactElement,
    );
    const rubriker = [...html.matchAll(/<h1[^>]*>([^<]*)<\/h1>/g)].map((m) => m[1]);
    if (rubriker.length === 0) throw new Error("inbjudningssidan renderade ingen <h1>");
    expect(rubriker).toEqual([lydelse]);
  });
});

// ---------------------------------------------------------------------------
// Bostadsfrågorna följer på ägarandelen (docs/design.md, "Att de följer på
// ägarandelen är det som gör dem besvarade"; produktspec 4.1, beslutat
// 2026-11-18). Andelen sparas för sig – svaret på den hänger aldrig på att
// hon svarar på de följande.
// ---------------------------------------------------------------------------

describe("bostadsfrågorna följer på ägarandelen", () => {
  it("obesvarade frågor: andelen sparas, och hon fortsätter till Frågor om bostaden", async () => {
    seeda({ kopeskilling: 325000000n, nybyggd: null });
    ettKvitto();
    expect(await omdirigering(sparaAndelen({}, fd({ agarandel: "100" })))).toBe("/bostaden/fragor?fran=andel");
    // Andelen är sparad redan nu – kedjan kan avbrytas här.
    expect(h.db.tabell("medlemskap")[0].agarandel).toBe(100);
    expect(kortet(await startsidan())).toBeNull();
  });

  it("besvarade frågor: ingen omväg, hem som förut", async () => {
    // Förutsättningen för att föregående fall säger något: samma svar, bara
    // bostadsfrågorna besvarade, ger en annan väg.
    seeda({ kopeskilling: 325000000n, nybyggd: false });
    ettKvitto();
    expect(await omdirigering(sparaAndelen({}, fd({ agarandel: "100" })))).toBe("/");
  });

  it("från exportvyn: till frågorna, och därifrån tillbaka till underlaget", async () => {
    seeda({ kopeskilling: 325000000n, nybyggd: null });
    expect(await omdirigering(sparaAndelen({}, fd({ agarandel: "100", fran: "export" })))).toBe(
      "/bostaden/fragor?fran=export",
    );
  });

  // Ordningen är dagens: inbjudan går före, och "Hoppa över" leder dit
  // nastaSidan leder – frågorna om bostaden följer inte efter. Kristoffer
  // valde 2026-12-18 att inte ändra ordningen nu (förslag b).
  it("under 100 % går inbjudningssteget före frågorna om bostaden", async () => {
    seeda({ kopeskilling: 325000000n, nybyggd: null });
    expect(await omdirigering(sparaAndelen({}, fd({ agarandel: "50" })))).toBe("/bostaden/bjud-in");
  });

  it("ett avvisat andelssvar leder ingenstans", async () => {
    seeda({ kopeskilling: 325000000n, nybyggd: null });
    const svar = await sparaAndelen({}, fd({ agarandel: "" }));
    expect(svar.falt).toBe("agarandel");
  });

  it("frågesidan efter andelen leder tillbaka till översikten, och svaret leder dit", async () => {
    seeda({ kopeskilling: 325000000n, agarandel: 100, nybyggd: null });
    const html = renderToStaticMarkup(
      (await FragorOmBostadenSida({ searchParams: Promise.resolve({ fran: "andel" }) })) as ReactElement,
    );
    expect(html).toContain('name="nasta" value="oversikt"');
    expect(html).toMatch(/<a[^>]*href="\/"[^>]*>[^<]*Översikt/);
    expect(
      await omdirigering(sparaFragorOmBostaden({}, fd({ forsta_agare: "nej", nasta: "oversikt" }))),
    ).toBe("/");
    expect(h.db.tabell("bostad")[0].nybyggd_vid_forvarv).toBe(false);
  });
});
