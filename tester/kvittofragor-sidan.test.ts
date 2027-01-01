import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Kvittona efter försäljningen, renderade (CLAUDE.md, "Kvittona efter
// försäljningen", beslutat av Kristoffer 2026-12-16): Villagatans fall – ett
// kvitto utan projekt – är en fråga i deklarationen, inga belopp visas förrän
// den har ett svar, och svaret ändrar inga tal. Lydelserna prövas mot
// design.md i kvittofragor-lydelser.test.ts.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas({ forslagForAlla: true }), inloggad: null as { id: string; email: string } | null };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/export/forsaljning",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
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
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({
    storage: { from: () => ({ createSignedUrl: async () => ({ data: null }), createSignedUrls: async () => ({ data: [] }) }) },
  }),
}));

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { kopplaKvittotTillProjektet, sparaRaknasInteMed } from "@/app/export/deklaration-actions";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import SvaraSida from "@/app/export/svara/[deklaration]/page";
import KostnadSida from "@/app/kostnad/[id]/page";
import KvittolistaSida from "@/app/kostnad/page";
import OversiktSida from "@/app/page";
import SvaraForHogSida from "@/app/hogar/svara/page";
import RedigeraSida from "@/app/projekt/[id]/redigera/page";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { slutforsaljningensTal } from "@/lib/slutforsaljningens-tal";
import {
  HOR_INTE_TILL_NAGOT_PROJEKT,
  RAD_INKOPSPRIS,
  RAKNA_INTE_MED,
  RAKNA_MED_DET_IGEN,
  RAKNAS_INTE_MED,
  VAD_GALLDE_KVITTOT,
} from "@/lib/deklaration-text";

const ANNA = "a0000000-0000-4000-8000-0000000000e1";
const X = "b0000000-0000-4000-8000-0000000000e1";
const FONSTREN = "c0000000-0000-4000-8000-0000000000e1";
const SNICKERI = "d0000000-0000-4000-8000-0000000000e1";
const FONSTERKVITTO = "d0000000-0000-4000-8000-0000000000e2";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** Villagatans fall: ett projekt med ett kvitto, och Snickeri Nord utan
 *  projekt – 50 287,50 kr med 6 480 kr ROT. Deklarationen är annars klar. */
async function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X,
    adress: "Villagatan 1",
    upplatelseform: "fastighet",
    inkopsdatum: datum("2019-06-01"),
    forsaljningsdatum: datum("2026-09-01"),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", { id: FONSTREN, bostad_id: X, namn: "Fönstren", ar: 2025, erhallet_bidrag: 0, atgardstyp: "nybyggnad", skapad_at: datum("2025-01-01") });
  db.lagg("kostnad", {
    id: FONSTERKVITTO, bostad_id: X, leverantor: "Fönsterfabriken", totalbelopp: 2_000_000,
    dokumentdatum: datum("2025-04-01"), betaldatum: datum("2025-04-01"), skapad_at: datum("2025-04-01"),
  });
  const r1 = db.lagg("kostnadsrad", { kostnad_id: FONSTERKVITTO, artikel: "Fönster", belopp: 2_000_000 });
  db.lagg("radfordelning", { kostnadsrad_id: r1.id, projekt_id: FONSTREN, andel: 1 });
  db.lagg("kostnad", {
    id: SNICKERI, bostad_id: X, leverantor: "SNICKERI NORD AB", totalbelopp: 5_028_750, rot_utnyttjat: 648_000,
    dokumentdatum: datum("2026-03-02"), betaldatum: datum("2026-03-14"), skapad_at: datum("2026-03-14"),
  });
  db.lagg("kostnadsrad", { kostnad_id: SNICKERI, artikel: "Snickeri", belopp: 5_028_750 });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
  await gorDeklarationenKlar(db, X, { kvitton: false });
}

const ren = (html: string) =>
  html.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/[  ]/g, " ").replace(/\|+/g, "|");

async function deklarationen(): Promise<{ html: string; text: string }> {
  const html = renderToStaticMarkup((await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as ReactElement);
  return { html, text: ren(html) };
}
async function fragan(): Promise<{ html: string; text: string }> {
  const html = renderToStaticMarkup(
    (await SvaraSida({ params: Promise.resolve({ deklaration: "forsaljning" }), searchParams: Promise.resolve({}) })) as ReactElement,
  );
  return { html, text: ren(html) };
}
async function oversikten(): Promise<{ html: string; text: string }> {
  const html = renderToStaticMarkup((await OversiktSida({ searchParams: Promise.resolve({}) })) as ReactElement);
  return { html, text: ren(html) };
}
async function kvittot(id = SNICKERI): Promise<{ html: string; text: string }> {
  const html = renderToStaticMarkup(
    (await KostnadSida({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) })) as ReactElement,
  );
  return { html, text: ren(html) };
}
const fd = (v: Record<string, string>) => {
  const f = new FormData();
  for (const [k, x] of Object.entries(v)) f.set(k, x);
  return f;
};
const snickeri = () => h.db.tabell("kostnad").find((k) => k.id === SNICKERI)!;
async function talen() {
  const vy = await hamtaDeklarationerna(X, ANNA, 100);
  const t = slutforsaljningensTal(vy);
  return { ruta4: t.ruta4, ruta5: t.ruta5 };
}

describe("Villagatan: ett kvitto utan projekt efter försäljningen", () => {
  it("är en fråga i deklarationen, och inga belopp visas förrän den har ett svar", async () => {
    await seeda();
    const { html, text } = await deklarationen();
    expect(html).toMatch(/<li[^>]*data-fraga="kvitto"(?![^>]*data-besvarad)[^>]*>/);
    expect(text).toContain("|SNICKERI NORD AB, 50 287,50 kr: vilket arbete hör kvittot till?|");
    expect(text, "inga belopp").not.toContain(RAD_INKOPSPRIS);

    // Fragan i taget: bostaden har Fönstren, sa fragan visar arbetet och
    // "+ Ett nytt arbete" i stallet for att leda rakt till sorteringen (fynd
    // 2, testrundan 2026-12-27, forslag A; till dess till hogarna).
    const f = await fragan();
    expect(f.html).toMatch(/<form[^>]*data-kvitto-projekt=""[^>]*>[\s\S]*>Fönstren<[\s\S]*<\/form>/);
    expect(f.html).toContain(`href="/hogar/svara?k=${SNICKERI}&amp;tillbaka=`);
  });

  it("Räkna inte med det: deklarationen är klar, och talen är desamma som när kvittot bara saknade projekt", async () => {
    await seeda();
    snickeri().raknas_inte_med = true;
    const forvantat = await talen();
    snickeri().raknas_inte_med = null;
    // Samma tal räknat utan svaret: beräkningen läser inte svaret.
    expect(await talen()).toEqual(forvantat);
    expect(forvantat.ruta4.minAndel.belopp).toBe(2_000_000);

    expect(await sparaRaknasInteMed({}, fd({ kostnad: SNICKERI, raknas_inte_med: "ja" }))).toEqual({ sparat: true });
    expect(snickeri().raknas_inte_med).toBe(true);
    const { html, text } = await deklarationen();
    expect(html).not.toMatch(/data-fraga="kvitto"(?![^>]*data-besvarad)/);
    expect(text).toContain(RAD_INKOPSPRIS);
    expect(await talen()).toEqual(forvantat);
  });

  it("svaret går att ångra, och frågan kommer tillbaka", async () => {
    await seeda();
    snickeri().raknas_inte_med = true;
    expect(await sparaRaknasInteMed({}, fd({ kostnad: SNICKERI, raknas_inte_med: "angra" }))).toEqual({ sparat: true });
    expect(snickeri().raknas_inte_med).toBeNull();
    const { html } = await deklarationen();
    expect(html).toMatch(/<li[^>]*data-fraga="kvitto"(?![^>]*data-besvarad)[^>]*>/);
  });

  it("i ett projekt räknas kvittot, svaret töms, och frågan försvinner", async () => {
    await seeda();
    snickeri().raknas_inte_med = true;
    const fore = await talen();
    expect(await kopplaKvittotTillProjektet({}, fd({ kostnad: SNICKERI, projekt: FONSTREN }))).toEqual({ sparat: true });
    expect(snickeri().raknas_inte_med).toBeNull();
    // Mätningen kan se en skillnad: i projektet räknas kvittot efter ROT,
    // 50 287,50 − 6 480 = 43 807,50 kr till, och det syns i ruta 4.
    expect(fore.ruta4.minAndel.belopp).toBe(2_000_000);
    // 63 807,50 kr, avrundat uppåt till hela kronor (CLAUDE.md, "Förs till").
    expect((await talen()).ruta4.minAndel.belopp).toBe(6_380_800);
    const { html, text } = await deklarationen();
    expect(html).not.toMatch(/data-fraga="kvitto"/);
    expect(text).toContain(RAD_INKOPSPRIS);
  });

  it("ett svar som inte är ja eller ångra avvisas, och ingenting sparas", async () => {
    await seeda();
    expect(await sparaRaknasInteMed({}, fd({ kostnad: SNICKERI, raknas_inte_med: "kanske" }))).toEqual({ fel: "Välj ett svar." });
    expect(snickeri().raknas_inte_med ?? null).toBeNull();
  });
});

describe("kvittots sida", () => {
  it("utan projekt: märket i stället för räknas med, och kortet Vad gällde kvittot?", async () => {
    await seeda();
    const { html, text } = await kvittot();
    expect(html).toContain("data-utan-projekt");
    expect(text).toContain(`|${HOR_INTE_TILL_NAGOT_PROJEKT}|`);
    expect(html).not.toContain("data-raknas-med");
    expect(text).toContain(`|${VAD_GALLDE_KVITTOT}|`);
    expect(text).toContain(`|${RAKNA_INTE_MED}|`);
  });

  it("räknas inte med: märket säger det, och svaret går att ångra därifrån", async () => {
    await seeda();
    snickeri().raknas_inte_med = true;
    const { text } = await kvittot();
    expect(text).toContain(`|${RAKNAS_INTE_MED}|`);
    expect(text).toContain(`|${RAKNA_MED_DET_IGEN}|`);
  });

  it("i ett projekt: räknas med som förut, och inget kort", async () => {
    await seeda();
    const { html, text } = await kvittot(FONSTERKVITTO);
    expect(html).not.toContain("data-utan-projekt");
    expect(text).not.toContain(VAD_GALLDE_KVITTOT);
  });
});

// "Räkna inte med det" släcker Preliminärt (docs/design.md, "Kvittona efter
// försäljningen", beslutat av Kristoffer 2026-12-16). Efter försäljningen är
// ett obesvarat kvitto en fråga, och en deklaration med en obesvarad fråga
// visar inga tal. Ordet kan därför bara stå vid en klar deklaration när
// kvittot inte är läsarens fråga: Doris köpte in sig 2024, och ett kvitto
// utan projekt från 2022 frågas hon inte om (CLAUDE.md, "Kvittona efter
// försäljningen"). Det räknas med 0 % för henne och gör inte talen
// preliminära (rättat 2026-12-31). Ett från samma år som köpet gör det när
// året ligger under tröskeln, eftersom det kan lyfta året.
describe("Preliminärt vid en klar deklaration", () => {
  const DORIS = "a0000000-0000-4000-8000-0000000000e2";
  const INBJUDAN = "e0000000-0000-4000-8000-0000000000e1";
  const GAMMALT = "d0000000-0000-4000-8000-0000000000e3";

  /** `koparet`: det gamla kvittot är från köpåret, och Doris har ett eget
   *  arbete för 1 000 kr samma år, alltså under tröskeln. */
  async function seedaKoptIn({ koparet = false } = {}) {
    await seeda();
    const { db } = h;
    if (koparet) {
      const eget = db.lagg("kostnad", {
        bostad_id: X, leverantor: "Lilla Bygg", totalbelopp: 100_000,
        dokumentdatum: datum("2024-06-01"), betaldatum: datum("2024-06-01"), skapad_at: datum("2024-06-01"),
      });
      const rad = db.lagg("kostnadsrad", { kostnad_id: eget.id, artikel: "List", belopp: 100_000 });
      db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: FONSTREN, andel: 1 });
    }
    const gammaltDatum = datum(koparet ? "2024-01-15" : "2022-05-01");
    // Snickeri Nord ligger i Doris tid och läggs i altanen, så att hennes
    // enda obesvarade kvitto är det gamla.
    const sn = db.tabell("kostnadsrad").find((r) => r.kostnad_id === SNICKERI)!;
    db.lagg("radfordelning", { kostnadsrad_id: sn.id, projekt_id: FONSTREN, andel: 1 });
    db.lagg("kostnad", {
      id: GAMMALT, bostad_id: X, leverantor: "Gamla Färghandeln", totalbelopp: 120_000,
      dokumentdatum: gammaltDatum, betaldatum: gammaltDatum, skapad_at: gammaltDatum,
    });
    db.lagg("kostnadsrad", { kostnad_id: GAMMALT, artikel: "Färg", belopp: 120_000 });
    db.tabell("medlemskap")[0].agarandel = 50;
    db.lagg("anvandare", { id: DORIS, epost: "doris@exempel.se" });
    db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 50 });
    db.lagg("inbjudan", {
      id: INBJUDAN, bostad_id: X, epost: "doris@exempel.se", inbjuden_av: ANNA, agarandel: 50, status: "accepterad",
    });
    db.lagg("agarperiod", { bostad_id: X, anvandare_id: ANNA, fran: datum("2019-06-01"), andel: 100, forvarvssatt: "samma_dag" });
    db.lagg("agarperiod", {
      bostad_id: X, anvandare_id: ANNA, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "salde_del",
    });
    db.lagg("agarperiod", {
      bostad_id: X, anvandare_id: DORIS, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "kop",
      inkopspris: 150_000_000n,
    });
    h.inloggad = { id: DORIS, email: "doris@exempel.se" };
    await gorDeklarationenKlar(db, X, { kvitton: false });
  }

  it("säljarens osorterade kvitto från före köpet: inget ord, varken i deklarationen eller på översikten", async () => {
    await seedaKoptIn();
    const { text } = await deklarationen();
    expect(text, "förutsättningen: klar").toContain(RAD_INKOPSPRIS);
    expect(text).not.toContain("Preliminärt");
    const oversikt = await oversikten();
    expect(oversikt.html, "förutsättningen: kortet renderas").toContain("data-klar-deklaration");
    expect(oversikt.html).not.toContain("data-paminnelser");
  });

  it("från köpåret, som ligger under tröskeln: Doris deklaration är klar, och talen är preliminära", async () => {
    await seedaKoptIn({ koparet: true });
    const { html, text } = await deklarationen();
    expect(html, "förutsättningen: ingen obesvarad fråga").not.toMatch(/data-fraga="[^"]*"(?![^>]*data-besvarad)/);
    expect(text, "förutsättningen: klar").toContain(RAD_INKOPSPRIS);
    expect(text).toContain("Preliminärt");
    // Översiktens deklarationskort säger varför (docs/design.md, "På
    // översikten säger kortet också varför").
    const oversikt = await oversikten();
    expect(oversikt.html).toContain("data-paminnelser");
    expect(oversikt.text).toContain("|1 kvitto är inte sorterat och räknas inte|");
  });

  it("Räkna inte med det: ordet släcks, och talen är desamma", async () => {
    await seedaKoptIn({ koparet: true });
    const vyFore = slutforsaljningensTal(await hamtaDeklarationerna(X, DORIS, 50));
    h.db.tabell("kostnad").find((k) => k.id === GAMMALT)!.raknas_inte_med = true;
    const { text } = await deklarationen();
    expect(text, "förutsättningen: klar").toContain(RAD_INKOPSPRIS);
    expect(text).not.toContain("Preliminärt");
    const oversikt = await oversikten();
    expect(oversikt.html, "förutsättningen: kortet renderas").toContain("data-klar-deklaration");
    expect(oversikt.html).not.toContain("data-paminnelser");
    const vyEfter = slutforsaljningensTal(await hamtaDeklarationerna(X, DORIS, 50));
    expect(vyEfter.ruta4).toEqual(vyFore.ruta4);
    expect(vyEfter.ruta5).toEqual(vyFore.ruta5);
  });
});

// Vägen tillbaka (CLAUDE.md, "Kvittona efter försäljningen"; beslutat av
// Kristoffer 2026-12-16). Sparandets omdirigering prövas i
// fragor-efter-bytet.test.ts; här prövas länkarna och fälten som bär värdet.
describe("vägen tillbaka, renderad", () => {
  const VANTAR = "c0000000-0000-4000-8000-0000000000e9";
  const avbryt = (html: string) => {
    const m = html.match(/<a[^>]*href="([^"]*)"[^>]*>Avbryt<\/a>/);
    if (!m) throw new Error("Avbryt finns inte");
    return m[1].replace(/&amp;/g, "&");
  };

  // Hogflodet ersatte Nytt projekt 2026-12-21; vagen tillbaka till kvittots
  // sida ar kvar.
  const bakat = (html: string) => {
    // Sorteringen har en tillbakalänk i huvudet sedan 2026-12-31, i stället
    // för Stäng: flikarna syns hela vägen genom förslaget.
    const m = [...html.matchAll(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].find((x) => x[2].replace(/<[^>]+>/g, "").trim().startsWith("←"));
    if (!m) throw new Error("tillbakalänken finns inte");
    return m[1].replace(/&amp;/g, "&");
  };

  // Valet hette "Det hör inte till bostaden" i sorteringen till 2026-12-23
  // (testrundan 2026-12-21, beslutat av Kristoffer 2026-12-23): nu samma ord
  // och hjälptext som på kvittots sida, ur design.md.
  it("sorteringens första fråga har valet Räkna inte med det, med valets hjälptext", async () => {
    await seeda();
    const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const rad = (var_: string) => {
      const m = design.match(new RegExp(`^\\| ${var_} \\| \\*"([^"]+)"\\* \\|$`, "m"));
      if (!m) throw new Error(`design.md saknar raden ${var_}`);
      return m[1];
    };
    const html = renderToStaticMarkup(
      (await SvaraForHogSida({ searchParams: Promise.resolve({ k: SNICKERI }) })) as ReactElement,
    );
    const div = html.match(/<div[^>]*data-rakna-inte-med=""[^>]*>([\s\S]*?)<\/div>/)?.[1];
    if (!div) throw new Error("valet Räkna inte med det finns inte på första frågan");
    const delar = [...div.matchAll(/>([^<>]+)</g)].map((m) => m[1].replace(/&#x27;|&quot;/g, "")).filter((t) => t.trim());
    expect(delar).toEqual([rad("Valet"), rad("Valets hjälptext")]);
    expect(html).not.toContain("Det hör inte till bostaden");
  });

  it("en hög från kvittots sida: tillbakalänken och det dolda fältet leder dit", async () => {
    await seeda();
    const html = renderToStaticMarkup(
      (await SvaraForHogSida({ searchParams: Promise.resolve({ k: SNICKERI, tillbaka: `/kostnad/${SNICKERI}` }) })) as ReactElement,
    );
    expect(bakat(html)).toBe(`/kostnad/${SNICKERI}`);
    expect(html).toContain(`name="hogarna" value="/kostnad/${SNICKERI}"`);
  });

  it("en främmande adress styr ingenting: tillbakalänken och fältet leder till högarna", async () => {
    await seeda();
    for (const tillbaka of ["https://exempel.se", "//exempel.se", `/kostnad/${SNICKERI}/../../projekt`, "/kostnad/inte-ett-id"]) {
      const html = renderToStaticMarkup(
        (await SvaraForHogSida({ searchParams: Promise.resolve({ k: SNICKERI, tillbaka }) })) as ReactElement,
      );
      expect(bakat(html), tillbaka).toBe("/hogar");
      expect(html, tillbaka).toContain('name="hogarna" value="/hogar"');
    }
  });

  it("ett projekt som väntar: frågan leder till redigeringen med vägen tillbaka, och redigeringen bär den", async () => {
    await seeda();
    h.db.lagg("projekt", { id: VANTAR, bostad_id: X, namn: "Golvet", ar: 2026, erhallet_bidrag: 0, atgardstyp: null, skapad_at: datum("2026-01-01") });
    const rad = h.db.tabell("kostnadsrad").find((r) => r.kostnad_id === SNICKERI)!;
    h.db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: VANTAR, andel: 1 });
    const f = await fragan();
    const m = f.html.match(new RegExp(`href="(/projekt/${VANTAR}/redigera[^"]*)"`));
    if (!m) throw new Error("länken till redigeringen finns inte");
    const href = m[1].replace(/&amp;/g, "&");
    const tillbaka = new URL(href, "https://bostad.test").searchParams.get("tillbaka");
    expect(tillbaka).toMatch(/^\/export\/(forsaljning|svara\/forsaljning)/);
    const html = renderToStaticMarkup(
      (await RedigeraSida({ params: Promise.resolve({ id: VANTAR }), searchParams: Promise.resolve({ fran: "aterstar", tillbaka: tillbaka! }) })) as ReactElement,
    );
    expect(avbryt(html)).toBe(tillbaka);
    expect(html).toContain(`name="tillbaka" value="${tillbaka!.replace(/&/g, "&amp;")}"`);
  });

  it("redigeringen utan vägen tillbaka: inget dolt fält, och Avbryt som förut", async () => {
    await seeda();
    const html = renderToStaticMarkup(
      (await RedigeraSida({ params: Promise.resolve({ id: FONSTREN }), searchParams: Promise.resolve({ tillbaka: `/kostnad/${SNICKERI}` }) })) as ReactElement,
    );
    expect(html).not.toContain('name="tillbaka"');
    expect(avbryt(html)).toBe(`/projekt/${FONSTREN}`);
  });
});

// Listornas rad (docs/design.md, "Kvittona efter försäljningen", beslutat av
// Kristoffer 2026-12-17): ett kvitto med svaret "Räkna inte med det" säger
// det i kvittolistan och på översikten, i stället för "… räknas med".
describe("listornas rad för ett kvitto som inte räknas med", () => {
  /** Snickeri Nords rad: länken till kvittot, till sin slutetikett. Stannar
   *  med besked om raden inte finns. */
  function raden(html: string): { html: string; text: string } {
    const m = html.match(new RegExp(`<a[^>]*href="/kostnad/${SNICKERI}[^"]*"[^>]*>[\\s\\S]*?</a>`));
    if (!m) throw new Error("Snickeri Nords rad finns inte i listan");
    return { html: m[0], text: ren(m[0]) };
  }
  async function listan(): Promise<string> {
    return renderToStaticMarkup((await KvittolistaSida({ searchParams: Promise.resolve({}) })) as ReactElement);
  }
  /** Beloppets klass: dämpat när raden bär ett tillstånd. */
  const beloppetDampat = (rad: string) => {
    const m = rad.replace(/&nbsp;|\u00a0|\u202f/g, " ").match(/<p class="([^"]*)">50 287,50 kr<\/p>/);
    if (!m) throw new Error("raden har inget belopp 50 287,50 kr");
    return m[1].split(" ").includes("text-text-sekundar");
  };

  // Kristoffer 2027-01-01: samma rad for varje kvitto som raknas, ocksa innan
  // det ar sorterat. Att det inte ar det sager sorteringen och kvittots sida.
  it("osorterat och obesvarat: samma rad som ett sorterat", async () => {
    await seeda();
    for (const html of [(await oversikten()).html, await listan()]) {
      const r = raden(html);
      expect(r.text).toMatch(/[|\s]43 807,50 kr[|\s]*räknas med\|/);
      expect(r.html).not.toContain("data-tillstand");
      expect(beloppetDampat(r.html)).toBe(false);
    }
  });

  it("sorterat: raden säger räknas med som förut, med beloppet odämpat", async () => {
    await seeda();
    const sn = h.db.tabell("kostnadsrad").find((r) => r.kostnad_id === SNICKERI)!;
    h.db.lagg("radfordelning", { kostnadsrad_id: sn.id, projekt_id: FONSTREN, andel: 1 });
    for (const html of [(await oversikten()).html, await listan()]) {
      const r = raden(html);
      // "{x} räknas med" i två delar som var för sig inte bryts (kvittorad.tsx).
      expect(r.text).toMatch(/[|\s]43 807,50 kr[|\s]*räknas med\|/);
      expect(r.html).toContain("data-raknas-med");
      expect(r.html).not.toContain("data-tillstand");
      expect(beloppetDampat(r.html)).toBe(false);
    }
  });

  it("översikten: Räknas inte med i stället för räknas med, och beloppet dämpat", async () => {
    await seeda();
    snickeri().raknas_inte_med = true;
    const r = raden((await oversikten()).html);
    expect(r.html).toMatch(new RegExp(`<p[^>]*data-tillstand=""[^>]*>${RAKNAS_INTE_MED}</p>`));
    expect(r.html).not.toContain("data-raknas-med");
    expect(r.text).not.toContain("räknas med|");
    expect(beloppetDampat(r.html)).toBe(true);
  });

  it("kvittolistan: Räknas inte med, och ingen räknas med", async () => {
    await seeda();
    snickeri().raknas_inte_med = true;
    const r = raden(await listan());
    expect(r.html).toMatch(new RegExp(`<p[^>]*data-tillstand=""[^>]*>${RAKNAS_INTE_MED}</p>`));
    expect(r.text).not.toContain("avgår");
    expect(r.html).not.toContain("data-raknas-med");
    expect(beloppetDampat(r.html)).toBe(true);
  });

  it("utanför innehavet vinner: ett kvitto efter försäljningen med svaret bär försäljningens rad", async () => {
    await seeda();
    snickeri().raknas_inte_med = true;
    snickeri().dokumentdatum = datum("2026-10-01");
    // Obesvarat om arbetet: hennes svar om kvittot är det som avgör.
    expect(raden(await listan()).text).toContain(`|${RAKNAS_INTE_MED}|`);
    snickeri().arbete_fore_forsaljning = false;
    const r = raden(await listan());
    expect(r.text).toContain("|Daterat efter försäljningen · räknas inte i underlaget|");
    expect(r.text).not.toContain(`|${RAKNAS_INTE_MED}|`);
  });

  it("talen ändras inte av raden", async () => {
    await seeda();
    const fore = await talen();
    snickeri().raknas_inte_med = true;
    await oversikten();
    await listan();
    expect(await talen()).toEqual(fore);
  });
});

// Genomtestningen 2027-01-01: förslaget sa Klar medan svaret om merkostnaden
// väntade på att kontrolleras.
describe("ett arbete som blivit billigare sedan merkostnaden besvarades", () => {
  async function medMerkostnad(bas: number) {
    await seeda();
    const p = h.db.tabell("projekt").find((x) => x.id === FONSTREN)!;
    Object.assign(p, {
      atgardstyp: "utbytt", battre_kvalitet: true, merkostnad: 500_000, merkostnad_bas: bas,
      skick_forvarv: 1, skick_forsaljning: 4,
    });
    snickeri().raknas_inte_med = true;
  }
  it("är en fråga, leder till arbetets svar och döljer beloppen", async () => {
    await medMerkostnad(3_000_000);
    const { text } = await deklarationen();
    expect(text).toContain("|Fönstren: stämmer ditt svar fortfarande?|");
    expect(text).not.toContain(RAD_INKOPSPRIS);
    const f = await fragan();
    expect(f.html).toContain(`href="/projekt/${FONSTREN}/redigera?`);
    expect(f.text).toContain("|Kontrollera svaret|");
    expect(f.text).not.toContain(RAKNA_INTE_MED);
  });
  it.each([2_000_000, 1_000_000])("ingen fråga när det var %i öre då och är 2 000 000 nu", async (bas) => {
    await medMerkostnad(bas);
    expect((await deklarationen()).text).not.toContain("stämmer ditt svar fortfarande?");
    expect((await deklarationen()).text).toContain(RAD_INKOPSPRIS);
  });
});
