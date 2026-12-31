import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { lasDesign, lydelseITabellrad } from "./_designtabell";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Köpkostnaderna i slutförsäljningens deklaration, renderade (CLAUDE.md,
// "Köpkostnaderna", beslutat av Kristoffer 2026-12-04):
//
// 1. Obesvarade är en fråga i checklistan, besvarad på raden, med en
//    hjälptext som säger vad som räknas för upplåtelseformen och vems de är.
// 2. När deklarationen är klar ingår de i inköpspriset på kortet Det här
//    förs till.
//
// Domänens tal – Sara och Ali, delförsäljningen – prövas i
// agarperioder.test.ts, delforsaljning.test.ts och inbjudan.test.ts.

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
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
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
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import SvaraSida from "@/app/export/svara/[deklaration]/page";

const ANNA = "a0000000-0000-4000-8000-0000000000c1";
const DORIS = "a0000000-0000-4000-8000-0000000000c2";
const X = "b0000000-0000-4000-8000-0000000000c1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const INBJUDAN = "c0000000-0000-4000-8000-0000000000c1";

/**
 * `delad`: Anna och Doris köpte samma dag. `koptIn`: Anna köpte ensam, och
 * Doris köpte hälften av henne 2024 – samma läge som Sara och Ali.
 */
function seeda({ form = "fastighet", delad = false, koptIn = false, kopkostnader = null as bigint | null } = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X,
    adress: "Storgatan 1",
    upplatelseform: form,
    inkopsdatum: datum("2019-06-01"),
    forsaljningsdatum: datum("2026-06-01"),
    forsaljningspris: 300_000_000n,
    kopeskilling: 200_000_000n,
    kopkostnader,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: delad || koptIn ? 50 : 100 });
  if (delad || koptIn) {
    db.lagg("anvandare", { id: DORIS, epost: "doris@exempel.se" });
    db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 50 });
  }
  if (koptIn) {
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
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

/** Slutförsäljningens sida som text, med | där element gränsar mot varandra. */
async function sidan(): Promise<{ html: string; text: string }> {
  const html = renderToStaticMarkup((await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as ReactElement);
  const text = html.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\|+/g, "|");
  return { html, text };
}

/** En fraga i taget (docs/design.md, "Checklistan", 2026-12-16), dar fragan
 *  besvaras sedan 2026-12-16. */
async function svaraSidan(): Promise<{ html: string; text: string }> {
  const html = renderToStaticMarkup(
    (await SvaraSida({ params: Promise.resolve({ deklaration: "forsaljning" }), searchParams: Promise.resolve({}) })) as ReactElement,
  );
  const text = html.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\|+/g, "|");
  return { html, text };
}

/** Lydelsen i design.md:s tabellrad, utan citattecknen kring den. */
function lydelse(rad: string): string {
  const cell = lydelseITabellrad(lasDesign(), rad);
  const m = cell.match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat: ${cell}`);
  return m[1].replace(/[\u00a0\u202f]/g, " ");
}

describe("obesvarade köpkostnader är en fråga i checklistan", () => {
  it.each([
    ["fastighet", false, "Köpkostnaderna, vad, småhus", "Köpkostnaderna, vems, ensam ägare"],
    ["bostadsratt", false, "Köpkostnaderna, vad, bostadsrätt", "Köpkostnaderna, vems, ensam ägare"],
    ["fastighet", true, "Köpkostnaderna, vad, småhus", "Köpkostnaderna, vems, köpte samma dag eller en egen andel under 100 % utan att ha köpt in sig"],
  ] as const)("%s, delad %s: frågan på raden med design.md:s hjälptext", async (form, delad, vad, vems) => {
    seeda({ form, delad });
    await gorDeklarationenKlar(h.db, X);
    // gorDeklarationenKlar svarar 0 kr; frågan ska vara obesvarad här.
    h.db.tabell("bostad")[0].kopkostnader = null;
    await provaChecklistan(vad, vems);
  });

  // Uppmätt i produktionen 2026-12-04: Sara, som köpte ensam och sålde
  // hälften till Ali, fick "Hela bostadens, som ni betalade när ni köpte" –
  // fast hon var ensam om köpet. Att bostaden har två medlemmar säger inte
  // att de köpte tillsammans.
  it("köpte ensam, och den andra köpte in sig senare: hennes köp, inte ert", async () => {
    seeda({ koptIn: true });
    await gorDeklarationenKlar(h.db, X);
    h.db.tabell("bostad")[0].kopkostnader = null;
    await provaChecklistan("Köpkostnaderna, vad, småhus", "Köpkostnaderna, vems, ensam ägare");
  });

  it("den som köpte in sig: sitt eget köp", async () => {
    seeda({ koptIn: true });
    await gorDeklarationenKlar(h.db, X);
    for (const p of h.db.tabell("agarperiod")) if (p.forvarvssatt === "kop") p.kopkostnader = null;
    h.inloggad = { id: DORIS, email: "doris@exempel.se" };
    await provaChecklistan("Köpkostnaderna, vad, småhus", "Köpkostnaderna, vems, köpte in sig");
  });

  async function provaChecklistan(vad: string, vems: string) {
    const { html, text } = await sidan();
    expect(html).toMatch(/<li[^>]*data-fraga="kopkostnader"(?![^>]*data-besvarad)[^>]*>/);
    expect(text).toContain(`|${lydelse("Frågan om köpkostnaderna")}|`);
    expect(text, "inga belopp").not.toContain("Inköpspris");
    const fragan = await svaraSidan();
    expect(fragan.html).toContain('data-en-fraga="kopkostnader"');
    expect(fragan.text).toContain(`|${lydelse("Frågan om köpkostnaderna")}|`);
    expect(fragan.text).toContain(`|${lydelse(vad)} ${lydelse(vems)}|`);
    expect(fragan.html).toContain('data-svar="kopkostnader"');
  }
});

describe("besvarade köpkostnader ingår i inköpspriset", () => {
  /** Talet på raden Inköpspris, i hela kronor. */
  const inkopspriset = (text: string) => {
    const m = text.match(/\|Inköpspris\|([\d ]+) kr\|/);
    if (!m) throw new Error("sidan saknar raden Inköpspris");
    return Number(m[1].replace(/ /g, ""));
  };

  it("ensam ägare: 2 000 000 + 45 000 = 2 045 000 kr", async () => {
    seeda({ kopkostnader: 4_500_000n });
    await gorDeklarationenKlar(h.db, X);
    expect(inkopspriset((await sidan()).text)).toBe(2_045_000);
  });

  it("utan köpkostnader står köpeskillingen ensam – förutsättningen för att talet ovan säger något", async () => {
    seeda({ kopkostnader: 0n });
    await gorDeklarationenKlar(h.db, X);
    expect(inkopspriset((await sidan()).text)).toBe(2_000_000);
  });

  it("köpte samma dag, gemensamma belopp förvalt: hela bostadens, köpkostnaderna med", async () => {
    seeda({ delad: true, kopkostnader: 4_000_000n });
    await gorDeklarationenKlar(h.db, X);
    const { html, text } = await sidan();
    expect(html).toContain('data-redovisningssatt="gemensamt"');
    expect(inkopspriset(text)).toBe(2_040_000);
  });
});
