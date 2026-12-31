import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { lasDesign, lydelseITabellrad } from "./_designtabell";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Delförsäljningens datum och pris, ändrade av den som sålde (docs/design.md,
// "Delförsäljningens datum och pris"; CLAUDE.md, "Datum och pris för en
// delförsäljning är ett tal i två deklarationer", beslutat av Kristoffer
// 2026-12-05). Anna är Sara och Doris är Ali: Anna köpte 2019 och sålde
// hälften till Doris 2024-03-01 för 1 500 000 kr.
//
// Prövas:
// 1. Raden i Annas checklista leder till sidan, med vägen tillbaka.
// 2. Sidan visar det sparade, och design.md:s texter.
// 3. Doris når aldrig sidan, och servern avvisar hennes svar.
// 4. En ändring bekräftas först; bekräftad flyttar den båda perioderna,
//    köparens inköpspris och Annas skicksvar.
// 5. Servern prövar datumet och priset.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  class Omdirigering extends Error {
    constructor(public url: string) {
      super(`NEXT_REDIRECT ${url}`);
    }
  }
  return { db: skapaFalskDatabas({ forslagForAlla: true }), Omdirigering, inloggad: null as { id: string; email: string } | null };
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

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import DelforsaljningSida from "@/app/export/delforsaljning/[id]/page";
import DatumPrisSida from "@/app/export/delforsaljning/[id]/datum-pris/page";
import { sparaDelforsaljningensDatumOchPris } from "@/app/export/delforsaljning-actions";
import { BEKRAFTAD_ANDRING } from "@/lib/underlagsbesked";

const ANNA = "a0000000-0000-4000-8000-0000000000d1";
const DORIS = "a0000000-0000-4000-8000-0000000000d2";
const X = "b0000000-0000-4000-8000-0000000000d1";
const INBJUDAN = "c0000000-0000-4000-8000-0000000000d1";
const SALDE = "d0000000-0000-4000-8000-0000000000d1";
const KOP = "d0000000-0000-4000-8000-0000000000d2";
const PROJ = "e0000000-0000-4000-8000-0000000000d1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const iso = (d: unknown) => (d as Date).toISOString().slice(0, 10);
const DEKLARATIONEN = `/export/delforsaljning/${SALDE}`;

function lydelse(rad: string): string {
  const m = lydelseITabellrad(lasDesign(), rad).match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat`);
  return m[1];
}

/** Lydelsen med exemplets adresser utbytta mot provets. */
const med = (text: string) => text.replace("ali@exempel.se", "doris@exempel.se").replace("sara@exempel.se", "anna@exempel.se");

beforeEach(async () => {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("anvandare", { id: DORIS, epost: "doris@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Kvarnvägen 3", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"),
    forsaljningsdatum: datum("2026-06-01"), forsaljningspris: 400_000_000n, kopeskilling: 300_000_000n,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 50 });
  db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 50 });
  db.lagg("inbjudan", { id: INBJUDAN, bostad_id: X, epost: "doris@exempel.se", inbjuden_av: ANNA, agarandel: 50, status: "accepterad" });
  db.lagg("agarperiod", { bostad_id: X, anvandare_id: ANNA, fran: datum("2019-06-01"), andel: 100, forvarvssatt: "samma_dag" });
  db.lagg("agarperiod", { id: SALDE, bostad_id: X, anvandare_id: ANNA, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "salde_del" });
  db.lagg("agarperiod", {
    id: KOP, bostad_id: X, anvandare_id: DORIS, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "kop",
    inkopspris: 150_000_000n,
  });
  db.lagg("projekt", { id: PROJ, bostad_id: X, namn: "Fasad", ar: 2022, atgardstyp: "utbytt", skick_forvarv: 0 });
  db.lagg("skick_delforsaljning", { projekt_id: PROJ, anvandare_id: ANNA, datum: datum("2024-03-01"), skick: 5 });
  await gorDeklarationenKlar(db, X);
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
});

const som = (id: string, epost: string) => (h.inloggad = { id, email: epost });

function formular(falt: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ period: SALDE, datum: "2024-03-01", pris: "1 500 000", tillbaka: DEKLARATIONEN, ...falt })) {
    fd.append(k, v);
  }
  return fd;
}

/** Svaret, eller omdirigeringens adress. */
async function spara(fd: FormData) {
  try {
    return { svar: await sparaDelforsaljningensDatumOchPris({}, fd), dit: null as string | null };
  } catch (e) {
    if (e instanceof h.Omdirigering) return { svar: null, dit: e.url };
    throw e;
  }
}

const perioden = (id: string) => h.db.tabell("agarperiod").find((p) => p.id === id)!;

async function sidan(): Promise<string> {
  const el = (await DatumPrisSida({
    params: Promise.resolve({ id: SALDE }),
    searchParams: Promise.resolve({ tillbaka: DEKLARATIONEN }),
  })) as ReactElement;
  return renderToStaticMarkup(el).replace(/[  ]/g, " ");
}

describe("raden i delförsäljningens checklista leder till sidan", () => {
  it("Datum och försäljningspris har en länk dit, med vägen tillbaka", async () => {
    const html = renderToStaticMarkup(
      (await DelforsaljningSida({ params: Promise.resolve({ id: SALDE }), searchParams: Promise.resolve({ fragor: "1" }) })) as ReactElement,
    );
    const rad = html.match(/<li[^>]*data-fraga="datum_pris"[^>]*>([\s\S]*?)<\/li>/);
    if (!rad) throw new Error("checklistan saknar raden datum_pris");
    expect(rad[1]).toContain(
      // Från frågelistan i en klar deklaration tillbaka till frågelistan
      // (docs/design.md, Kristoffer 2026-12-23).
      `href="/export/delforsaljning/${SALDE}/datum-pris?tillbaka=${encodeURIComponent(`${DEKLARATIONEN}?fragor=1`)}"`,
    );
  });
});

describe("sidan", () => {
  it("visar det sparade och design.md:s texter", async () => {
    const html = await sidan();
    expect(html).toContain(lydelse("Sidans rubrik"));
    expect(html).toContain(med(lydelse("Meningen överst, Sara")));
    expect(html).toContain(lydelse("Fältet datum"));
    expect(html).toContain(lydelse("Fältet pris"));
    expect(html).toMatch(/name="datum"[^>]*value="2024-03-01"|value="2024-03-01"[^>]*name="datum"/);
    expect(html).toMatch(/value="1 500 000"/);
    expect(html).toContain(`href="${DEKLARATIONEN}"`);
  });

  it("Doris når aldrig sidan – perioden är inte hennes", async () => {
    som(DORIS, "doris@exempel.se");
    await expect(sidan()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("en ändring bekräftas först", () => {
  it("nytt pris: rutan med rubrik och meningen om priset, och ingenting sparas", async () => {
    const { svar } = await spara(formular({ pris: "1 600 000" }));
    expect(svar?.bekrafta).toBeDefined();
    expect(svar!.bekrafta!.rubrik).toBe(med(lydelse("Rutans rubrik, Sara")));
    expect(svar!.bekrafta!.meningar).toEqual([lydelse("Rutans mening om priset")]);
    expect(BigInt(perioden(KOP).inkopspris as bigint)).toBe(150_000_000n);
  });

  it("nytt datum: meningen om datumet, och ingenting sparas", async () => {
    const { svar } = await spara(formular({ datum: "2024-05-01" }));
    expect(svar!.bekrafta!.meningar).toEqual([lydelse("Rutans mening om datumet")]);
    expect(iso(perioden(SALDE).fran)).toBe("2024-03-01");
  });

  it("oförändrat: ingen ruta, tillbaka till deklarationen", async () => {
    const { dit } = await spara(formular({}));
    expect(dit).toBe(DEKLARATIONEN);
  });

  it("bekräftat pris: köparens inköpspris ändras, och vägen går tillbaka", async () => {
    const forsta = await spara(formular({ pris: "1 600 000" }));
    const { dit } = await spara(formular({ pris: "1 600 000", [BEKRAFTAD_ANDRING]: forsta.svar!.bekrafta!.bekraftelse }));
    expect(dit).toBe(DEKLARATIONEN);
    expect(BigInt(perioden(KOP).inkopspris as bigint)).toBe(160_000_000n);
  });

  it("bekräftat datum: båda perioderna och Annas skicksvar flyttar", async () => {
    const forsta = await spara(formular({ datum: "2024-05-01" }));
    await spara(formular({ datum: "2024-05-01", [BEKRAFTAD_ANDRING]: forsta.svar!.bekrafta!.bekraftelse }));
    expect(iso(perioden(SALDE).fran)).toBe("2024-05-01");
    expect(iso(perioden(KOP).fran)).toBe("2024-05-01");
    expect(h.db.tabell("skick_delforsaljning").map((r) => iso(r.datum))).toEqual(["2024-05-01"]);
  });

  it("en bekräftelse av andra värden sparar ingenting", async () => {
    const forsta = await spara(formular({ pris: "1 600 000" }));
    const { svar } = await spara(formular({ pris: "1 700 000", [BEKRAFTAD_ANDRING]: forsta.svar!.bekrafta!.bekraftelse }));
    expect(svar?.bekrafta).toBeDefined();
    expect(BigInt(perioden(KOP).inkopspris as bigint)).toBe(150_000_000n);
  });
});

describe("servern avvisar", () => {
  it("Doris, med Annas period", async () => {
    som(DORIS, "doris@exempel.se");
    const { svar } = await spara(formular({ pris: "1 000 000", [BEKRAFTAD_ANDRING]: "x" }));
    expect(svar?.fel).toBe(lydelse("Felet från någon annan än säljaren"));
    expect(BigInt(perioden(KOP).inkopspris as bigint)).toBe(150_000_000n);
  });

  it.each([
    ["", "1 500 000", "Felet utan datum"],
    ["2019-06-01", "1 500 000", "Felet före tillträdet"],
    ["2099-01-01", "1 500 000", "Felet i framtiden"],
    ["2026-07-01", "1 500 000", "Felet efter försäljningen"],
    ["2024-03-01", "0", "Felet utan pris"],
    ["2024-03-01", "", "Felet utan pris"],
  ])("datum %s, pris %s: %s", async (d, p, rad) => {
    const { svar } = await spara(formular({ datum: d, pris: p }));
    expect(svar?.fel).toBe(lydelse(rad));
  });

  it("ett datum förbi ägandets nästa ändring", async () => {
    // Doris sålde vidare en del 2025-01-01: köpet kan inte flyttas förbi den.
    h.db.lagg("agarperiod", { bostad_id: X, anvandare_id: DORIS, fran: datum("2025-01-01"), andel: 25, forvarvssatt: "salde_del" });
    const { svar } = await spara(formular({ datum: "2025-02-01" }));
    expect(svar?.fel).toBe(lydelse("Felet mot ägandets andra ändringar"));
  });
});
