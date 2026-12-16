// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

// Bostadstipsen sparas (docs/design.md, "Bostadstips efter försäljningen",
// beslutat av Kristoffer 2026-12-16): hennes svar, ett per anvandare och
// bostad, och varje klick pa en sajtknapp. Provas mot en falsk databas som
// tolkar where pa riktigt, sa att ett tappat anvandar- eller bostadsvillkor
// faller har. Lydelserna lases ur design.md.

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
  usePathname: () => "/",
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "bostad.test" }) }));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }) },
  }),
}));

import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { raderaMinaBostadstips, sparaSokning } from "@/app/bostadstips/actions";
import ForslagSida from "@/app/bostadstips/forslag/page";
import BostadstipsSida from "@/app/bostadstips/page";
import { GET as klickGET } from "@/app/bostadstips/till/[sajt]/route";
import { LetarRad } from "@/components/oversikt/ny-bostad";
import { harBostadstips, lasSparadSokning } from "@/lib/bostadstips/lagring";
import { booliLank, boneoLank, hemnetLank, type Sokning } from "@/lib/bostadstips/lankar";
import { formateraBeloppInmatning } from "@/lib/format";
import { lasDesign } from "./_designtabell";

const ANNA = "a0000000-0000-4000-8000-0000000000d1";
const BERIT = "a0000000-0000-4000-8000-0000000000d2";
const X = "b0000000-0000-4000-8000-0000000000d1";
const Y = "b0000000-0000-4000-8000-0000000000d2";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const SOLNA_MM: Sokning = {
  kommunkoder: ["0184", "0162", "0180"],
  typer: ["bostadsratt", "villa"],
  rumMin: 2,
  rumMax: 3,
  prisFran: 5_000_000,
  prisTill: 8_000_000,
};
const PARAMETRAR = "k=0184&k=0162&k=0180&typ=bostadsratt&typ=villa&rum=2&rummax=3&fran=5000000&till=8000000";

function seeda() {
  const { db } = h;
  db.nollstall();
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se", aktiv_bostad_id: X });
  db.lagg("anvandare", { id: BERIT, epost: "berit@exempel.se", aktiv_bostad_id: Y });
  for (const id of [X, Y]) {
    db.lagg("bostad", {
      id, adress: id === X ? "Storgatan 1" : "Lillgatan 2", upplatelseform: "bostadsratt",
      tilltradesdatum: datum("2019-06-01"), forsaljningsdatum: datum("2026-09-15"), forsaljningspris: BigInt(450_000_000),
    });
  }
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("medlemskap", { anvandare_id: BERIT, bostad_id: Y, agarandel: 100 });
}

function loggaIn(id: string) {
  h.inloggad = { id, email: id === ANNA ? "anna@exempel.se" : "berit@exempel.se" };
}

function klick(sajt: string, parametrar: string) {
  return klickGET(new NextRequest(`http://localhost/bostadstips/till/${sajt}?${parametrar}`), {
    params: Promise.resolve({ sajt }),
  });
}

/** Lydelsen i design.md-avsnittets tabell, rad for rad. */
function lydelse(rad: string): string {
  const design = lasDesign();
  const start = design.indexOf("### Bostadstips efter försäljningen");
  if (start < 0) throw new Error("design.md saknar avsnittet Bostadstips efter försäljningen");
  const slut = design.indexOf("\n### ", start + 1);
  const avsnitt = design.slice(start, slut < 0 ? undefined : slut);
  const m = avsnitt.split("\n").find((r) => r.startsWith(`| ${rad} |`));
  if (!m) throw new Error(`design.md saknar raden "${rad}" i Bostadstips-avsnittets tabell`);
  const citat = m.match(/\*"([^"]+)"\*/);
  if (!citat) throw new Error(`raden "${rad}" har ingen citerad text`);
  return citat[1];
}

beforeEach(() => {
  vi.clearAllMocks();
  seeda();
  loggaIn(ANNA);
});

describe("svaren sparas", () => {
  it("Visa sökningen sparar hennes svar på den aktiva bostaden, priserna i ören", async () => {
    const svar = await sparaSokning(PARAMETRAR);
    expect(svar).toEqual({ ok: true });
    const rader = h.db.ogonblick().bostadstips_svar;
    expect(rader).toHaveLength(1);
    expect(rader[0]).toMatchObject({
      anvandare_id: ANNA,
      bostad_id: X,
      kommunkoder: ["0184", "0162", "0180"],
      typer: ["bostadsratt", "villa"],
      rum_min: 2,
      rum_max: 3,
      pris_fran: BigInt(500_000_000),
      pris_till: BigInt(800_000_000),
    });
  });

  it("ett nytt svar skriver över det förra i stället för att lägga till ett", async () => {
    await sparaSokning(PARAMETRAR);
    await sparaSokning("k=2580");
    const rader = h.db.ogonblick().bostadstips_svar;
    expect(rader).toHaveLength(1);
    expect(rader[0]).toMatchObject({ kommunkoder: ["2580"], typer: [], rum_min: null, rum_max: null, pris_fran: null, pris_till: null });
  });

  it("utan kommun sparas ingenting och svaret är ett fel", async () => {
    const svar = await sparaSokning("typ=villa");
    expect(svar).toEqual({ ok: false });
    expect(h.db.ogonblick().bostadstips_svar).toEqual([]);
  });

  it("ett svar sparat före listan av typer läses som en lista med dess enda typ", async () => {
    h.db.lagg("bostadstips_svar", { anvandare_id: ANNA, bostad_id: X, kommunkoder: ["0180"], typ: "radhus", rum_min: 3 });
    expect(await lasSparadSokning(ANNA, X)).toEqual({
      kommunkoder: ["0180"], typer: ["radhus"], rumMin: 3, rumMax: null, prisFran: null, prisTill: null,
    });
  });

  it("de sparade svaren läses tillbaka i kronor, och bara hennes egna", async () => {
    await sparaSokning(PARAMETRAR);
    expect(await lasSparadSokning(ANNA, X)).toEqual(SOLNA_MM);
    expect(await lasSparadSokning(BERIT, Y)).toBeNull();
    expect(await lasSparadSokning(BERIT, X)).toBeNull();
  });
});

describe("frågorna och förslagen läser de sparade svaren", () => {
  it("frågorna är förifyllda med de sparade svaren när adressen saknar dem", async () => {
    await sparaSokning(PARAMETRAR);
    const html = renderToStaticMarkup(await BostadstipsSida({ searchParams: Promise.resolve({}) }));
    expect(html).toContain("Solna");
    expect(html).toContain("Danderyd");
    expect(html).toContain(`value="${formateraBeloppInmatning("5000000")}"`);
    expect(html).toContain(`value="${formateraBeloppInmatning("8000000")}"`);
    // Bada sparade typerna ar valda, och rumsvalen star pa 2 och 3.
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(2);
    expect(html).toMatch(/data-rum="minst"[^>]*>(?:(?!<\/select>).)*<option value="2" selected=""/s);
    expect(html).toMatch(/data-rum="hogst"[^>]*>(?:(?!<\/select>).)*<option value="3" selected=""/s);
  });

  it("förslagssidan utan adress visar den sparade sökningen, med knappar via klicket", async () => {
    await sparaSokning(PARAMETRAR);
    const html = renderToStaticMarkup(await ForslagSida({ searchParams: Promise.resolve({}) }));
    expect(html).toContain('data-sokningens-kommuner="">Solna, Danderyd och Stockholm<');
    for (const sajt of ["hemnet", "booli", "boneo"]) {
      expect(html).toContain(`href="/bostadstips/till/${sajt}?${PARAMETRAR.replace(/&/g, "&amp;")}"`);
    }
  });

  it("förslagssidan utan adress och utan sparade svar leder till frågorna", async () => {
    await expect(ForslagSida({ searchParams: Promise.resolve({}) })).rejects.toMatchObject({ url: "/bostadstips" });
  });
});

describe("klicket sparas och skickar vidare", () => {
  it.each([
    ["hemnet", hemnetLank(SOLNA_MM)],
    ["booli", booliLank(SOLNA_MM)],
    ["boneo", boneoLank(SOLNA_MM)],
  ])("%s: en rad med vem, sajten och sökningen, och vidare till sajtens exakta länk", async (sajt, lank) => {
    const svar = await klick(sajt, PARAMETRAR);
    expect(svar.status).toBe(302);
    expect(svar.headers.get("location")).toBe(lank);
    expect(svar.headers.get("referrer-policy")).toBe("no-referrer");
    const rader = h.db.ogonblick().bostadstips_klick;
    expect(rader).toHaveLength(1);
    expect(rader[0]).toMatchObject({
      anvandare_id: ANNA,
      bostad_id: X,
      sajt,
      kommunkoder: ["0184", "0162", "0180"],
      typer: ["bostadsratt", "villa"],
      rum_min: 2,
      rum_max: 3,
      pris_fran: BigInt(500_000_000),
      pris_till: BigInt(800_000_000),
    });
  });

  it("en okänd sajt ger 404 och sparar inget", async () => {
    const svar = await klick("blocket", PARAMETRAR);
    expect(svar.status).toBe(404);
    expect(h.db.ogonblick().bostadstips_klick).toEqual([]);
  });

  it("en sökning utan kommun leder till frågorna och sparar inget", async () => {
    await expect(klick("hemnet", "typ=villa")).rejects.toMatchObject({ url: "/bostadstips" });
    expect(h.db.ogonblick().bostadstips_klick).toEqual([]);
  });
});

describe("raderingen", () => {
  it("tar bort hennes svar och klick, och ingen annans", async () => {
    await sparaSokning(PARAMETRAR);
    await klick("hemnet", PARAMETRAR);
    loggaIn(BERIT);
    await sparaSokning("k=2580");
    await klick("booli", "k=2580");
    loggaIn(ANNA);
    expect(await harBostadstips(ANNA)).toBe(true);

    expect(await raderaMinaBostadstips()).toEqual({ ok: true });

    expect(await harBostadstips(ANNA)).toBe(false);
    expect(h.db.ogonblick().bostadstips_svar.map((r) => r.anvandare_id)).toEqual([BERIT]);
    expect(h.db.ogonblick().bostadstips_klick.map((r) => r.anvandare_id)).toEqual([BERIT]);
  });

  it("harBostadstips är sant också med bara klick", async () => {
    await klick("hemnet", PARAMETRAR);
    expect(h.db.ogonblick().bostadstips_svar).toEqual([]);
    expect(await harBostadstips(ANNA)).toBe(true);
  });
});

describe("raden på översikten", () => {
  it("utan sparade svar frågar den och leder till frågorna", () => {
    const html = renderToStaticMarkup(createElement(LetarRad, { sparad: false }));
    expect(html).toContain('href="/bostadstips"');
    expect(html).toContain(`>${lydelse("Raden på översikten")}<`);
    expect(html).toContain(`>${lydelse("Raden på översikten, underrad")}<`);
  });

  it("med sparade svar heter den Dina sökförslag och leder till förslagen", () => {
    const html = renderToStaticMarkup(createElement(LetarRad, { sparad: true }));
    expect(html).toContain('href="/bostadstips/forslag"');
    expect(html).toContain(`>${lydelse("Raden på översikten när svaren finns")}<`);
    expect(html).toContain(`>${lydelse("Raden på översikten när svaren finns, underrad")}<`);
  });
});

describe("raden i Ditt konto", () => {
  it("syns inte när inget är sparat", async () => {
    const { BostadstipsRad } = await import("@/app/installningar/bostadstips-rad");
    expect(renderToStaticMarkup(createElement(BostadstipsRad, { harData: false }))).toBe("");
  });

  it("syns med sin titel och underrad när något är sparat", async () => {
    const { BostadstipsRad } = await import("@/app/installningar/bostadstips-rad");
    const html = renderToStaticMarkup(createElement(BostadstipsRad, { harData: true }));
    expect(html).toContain(`>${lydelse("Raden i Ditt konto")}<`);
    expect(html).toContain(`>${lydelse("Raden i Ditt konto, underrad")}<`);
  });

  it("inställningssidan visar raden bara för den som har något sparat", async () => {
    const { default: InstallningarSida } = await import("@/app/installningar/page");
    const fore = renderToStaticMarkup(await InstallningarSida({ searchParams: Promise.resolve({}) }));
    expect(fore).not.toContain(lydelse("Raden i Ditt konto"));
    await sparaSokning(PARAMETRAR);
    const efter = renderToStaticMarkup(await InstallningarSida({ searchParams: Promise.resolve({}) }));
    expect(efter).toContain(`>${lydelse("Raden i Ditt konto")}<`);
  });
});
