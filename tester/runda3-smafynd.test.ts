import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Runda 3 av de mindre fynden fran testrundan 2026-12-27, i samma bostad som
// tester/saljaren-fore-koparen.test.ts. Har nedan fran den filen: den som salt en andel, innan kopet har lost in sin inbjudan (fynd 1,
// testrundan 2026-12-27). Sara och Lydia fick vaxeln med gemensamma belopp
// forvalt – Sara vinst 90 000 kr i stallet for 45 000, Lydia 460 000 i stallet
// for 230 000 – och rutan om de tva deklarationerna saknades. Med kopet som
// medlem var allt ratt. Bostaden har da en medlem men saljarens egen
// agarperiod sager att hon salde en del, och det ar perioden som avgor
// (CLAUDE.md, "Fick delägarna sina andelar vid olika tillfällen visas bara ett
// sätt: egna belopp").
//
// De vantade talen ar rakneexemplen i CLAUDE.md och facit for rundan, inte
// resultat av koden, och star darfor som konstanter.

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
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import ExportSida from "@/app/export/page";
import { rutaSaljaren } from "@/lib/deklaration-text";

const SALJARE = "a0000000-0000-4000-8000-0000000000c1";
const KOPARE = "a0000000-0000-4000-8000-0000000000c2";
const X = "b0000000-0000-4000-8000-0000000000c1";
const INBJUDAN = "e0000000-0000-4000-8000-0000000000c1";
const KOPARENS_EPOST = "kopare@exempel.se";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const kr = (k: number) => BigInt(k * 100);

interface Arbete {
  namn: string;
  dag: string;
  kronor: number;
  atgardstyp: "nybyggnad" | "utbytt";
  skick?: [number, number];
  tidigare?: boolean;
}

interface Fall {
  inkopsdatum: string;
  kopeskilling: number;
  kopkostnader: number;
  delDatum: string;
  delPris: number;
  forsaljningsdatum: string;
  forsaljningspris: number;
  forsaljningsutgifter: number;
  arbeten: Arbete[];
  /** Har kopet lost in sin inbjudan? */
  medlem: boolean;
}

function seeda(f: Fall) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: SALJARE, epost: "saljare@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Provvägen 3", upplatelseform: "fastighet", inkopsdatum: datum(f.inkopsdatum),
    kopeskilling: kr(f.kopeskilling), kopkostnader: kr(f.kopkostnader),
    nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: false,
    forsaljningsdatum: datum(f.forsaljningsdatum), forsaljningspris: kr(f.forsaljningspris),
    forsaljningsutgifter: kr(f.forsaljningsutgifter),
  });
  db.lagg("medlemskap", { anvandare_id: SALJARE, bostad_id: X, agarandel: 50, bekraftad_andel: 50 });
  db.lagg("inbjudan", {
    id: INBJUDAN, bostad_id: X, epost: KOPARENS_EPOST, inbjuden_av: SALJARE, agarandel: 50,
    status: f.medlem ? "accepterad" : "utestaende",
  });
  if (f.medlem) {
    db.lagg("anvandare", { id: KOPARE, epost: KOPARENS_EPOST });
    db.lagg("medlemskap", { anvandare_id: KOPARE, bostad_id: X, agarandel: 50, bekraftad_andel: 50 });
  }
  // Perioderna som skrivPerioderForInbjudan skriver: kopets period saknar
  // anvandare tills inbjudan lost in (src/lib/agarperioder.ts).
  db.lagg("agarperiod", {
    bostad_id: X, anvandare_id: SALJARE, inbjudan_id: INBJUDAN, fran: datum(f.inkopsdatum), andel: 100,
    forvarvssatt: "samma_dag",
  });
  db.lagg("agarperiod", {
    bostad_id: X, anvandare_id: SALJARE, inbjudan_id: INBJUDAN, fran: datum(f.delDatum), andel: 50,
    forvarvssatt: "salde_del", forsaljningsutgifter: 0n, redan_deklarerad: false,
  });
  db.lagg("agarperiod", {
    bostad_id: X, anvandare_id: f.medlem ? KOPARE : null, inbjudan_id: INBJUDAN, fran: datum(f.delDatum), andel: 50,
    forvarvssatt: "kop", inkopspris: kr(f.delPris), kopkostnader: 0n,
  });
  for (const a of f.arbeten) {
    const p = db.lagg("projekt", {
      bostad_id: X, namn: a.namn, ar: Number(a.dag.slice(0, 4)), erhallet_bidrag: 0, atgardstyp: a.atgardstyp,
      battre_kvalitet: a.atgardstyp === "utbytt" ? false : null,
      skick_forvarv: a.skick?.[0] ?? null, skick_forsaljning: a.skick?.[1] ?? null,
      tidigare_gang_samma_del: a.tidigare ?? null,
    });
    const k = db.lagg("kostnad", {
      bostad_id: X, leverantor: a.namn, totalbelopp: a.kronor * 100, dokumentdatum: datum(a.dag), betaldatum: datum(a.dag),
      skapad_at: datum(a.dag),
    });
    const rad = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: a.namn, belopp: a.kronor * 100 });
    db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: p.id, andel: 1 });
    // Saljarens skick den dag hon salde andelen: nytt, som i rundan.
    if (a.atgardstyp === "utbytt" && a.dag < f.delDatum) {
      db.lagg("skick_delforsaljning", { projekt_id: p.id, anvandare_id: SALJARE, datum: datum(f.delDatum), skick: 5 });
    }
  }
  h.inloggad = { id: SALJARE, email: "saljare@exempel.se" };
}

const SARA: Omit<Fall, "medlem"> = {
  inkopsdatum: "2023-01-01",
  kopeskilling: 1_000_000,
  kopkostnader: 20_000,
  delDatum: "2024-01-01",
  delPris: 500_000,
  forsaljningsdatum: "2026-01-01",
  forsaljningspris: 1_400_000,
  forsaljningsutgifter: 40_000,
  arbeten: [
    { namn: "Badrum", dag: "2023-05-10", kronor: 100_000, atgardstyp: "nybyggnad" },
    { namn: "Altan", dag: "2024-06-15", kronor: 90_000, atgardstyp: "nybyggnad" },
    { namn: "Fasad", dag: "2025-08-20", kronor: 60_000, atgardstyp: "utbytt", skick: [0, 5] },
  ],
};

const LYDIA: Omit<Fall, "medlem"> = {
  inkopsdatum: "2022-01-01",
  kopeskilling: 3_000_000,
  kopkostnader: 0,
  delDatum: "2024-01-01",
  delPris: 1_500_000,
  forsaljningsdatum: "2026-03-01",
  forsaljningspris: 3_500_000,
  forsaljningsutgifter: 0,
  arbeten: [
    { namn: "Köksfirman", dag: "2022-06-01", kronor: 100_000, atgardstyp: "utbytt", skick: [1, 5], tidigare: true },
    { namn: "Kökshuset", dag: "2025-05-01", kronor: 100_000, atgardstyp: "utbytt", skick: [3, 5] },
  ],
};

/** Sidans text med ett lodstreck mellan varje element, mellanrummen i
 *  beloppen som vanliga mellanslag. */
const text = (html: string) =>
  html
    .replace(/<[^>]+>/g, "|")
    .replace(/&nbsp;|[\u00a0\u202f]/g, " ")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\|+/g, "|");

async function slutsidan(): Promise<{ html: string; t: string }> {
  await gorDeklarationenKlar(h.db, X);
  const html = renderToStaticMarkup((await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as ReactElement);
  return { html, t: text(html) };
}

/** Beloppet efter en rubrik pa kortet, som hela elementets text. Rutornas
 *  rubrik ar tva element: "Ruta 4" och " · grundförbättringar". */
function beloppEfter(t: string, rubrik: string): string {
  const sok = `|${rubrik.replace(" · ", "| · ")}|`;
  const i = t.indexOf(sok);
  if (i < 0) throw new Error(`Hittade inte raden "${rubrik}" på kortet`);
  return t.slice(i + sok.length).split("|")[0];
}

import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { svarsvagFor } from "@/app/export/svarsvag";
import type { Deklarationsfraga } from "@/doman/deklarationer";
import {
  checklistansIngress,
  KOPKOSTNADER_VEMS,
  samlatAntal,
  UTGIFTER_HJALP,
  UTGIFTER_HJALP_DELAD,
} from "@/lib/deklaration-text";

async function fragesidan(): Promise<string> {
  return text(renderToStaticMarkup((await SlutforsaljningSida({ searchParams: Promise.resolve({ fragor: "1" }) })) as ReactElement));
}

function hjalpFor(vy: Awaited<ReturnType<typeof hamtaDeklarationerna>>, nyckel: "utgifter" | "kopkostnader"): string {
  const slut = vy.deklarationer.find((d) => d.slag === "slut");
  if (!slut) throw new Error("Ingen slutförsäljning i vyn");
  const svar = svarsvagFor(slut, vy)({ nyckel, grupp: "forsaljningen", besvarad: true } as Deklarationsfraga);
  if (!("hjalp" in svar)) throw new Error(`Frågan ${nyckel} har ingen hjälptext`);
  return svar.hjalp as string;
}

describe("fynd 13: hjälptexten säger att utgifterna och köpkostnaderna gäller hela bostaden", () => {
  it("Sara innan köparen gått med: försäljningsutgifterna gäller hela bostaden, köpkostnaderna är hennes egna", async () => {
    seeda({ ...SARA, medlem: false });
    const vy = await hamtaDeklarationerna(X, SALJARE, 50);
    expect(hjalpFor(vy, "utgifter")).toBe(UTGIFTER_HJALP_DELAD);
    expect(hjalpFor(vy, "kopkostnader")).toBe(`Lagfart (stämpelskatt), pantbrev och provision. ${KOPKOSTNADER_VEMS.ensam}`);
  });

  it("delägare som köpte samma dag, innan den andra gått med: hela bostadens köpkostnader", async () => {
    seeda({ ...SARA, medlem: false });
    // Samma bostad utan agarperioder: tva som kopte samma dag, den andra
    // har inte lost in sin inbjudan an.
    h.db.tabell("agarperiod").splice(0);
    const vy = await hamtaDeklarationerna(X, SALJARE, 50);
    expect(hjalpFor(vy, "kopkostnader")).toBe(`Lagfart (stämpelskatt), pantbrev och provision. ${KOPKOSTNADER_VEMS.samma_dag}`);
    expect(hjalpFor(vy, "utgifter")).toBe(UTGIFTER_HJALP_DELAD);
  });

  it("ensam ägare med 100 %: texterna för en ensam ägare", async () => {
    seeda({ ...SARA, medlem: false });
    h.db.tabell("agarperiod").splice(0);
    for (const m of h.db.tabell("medlemskap")) m.agarandel = 100;
    const vy = await hamtaDeklarationerna(X, SALJARE, 100);
    expect(hjalpFor(vy, "kopkostnader")).toBe(`Lagfart (stämpelskatt), pantbrev och provision. ${KOPKOSTNADER_VEMS.ensam}`);
    expect(hjalpFor(vy, "utgifter")).toBe(UTGIFTER_HJALP);
  });
});

describe("fynd 19: Kvitton och arbeten räknar bara det läsaren svarar för", () => {
  it("köparen räknar inte badrummet från före sin andel; säljaren räknar alla tre", async () => {
    seeda({ ...SARA, medlem: true });
    await gorDeklarationenKlar(h.db, X);
    expect(await fragesidan()).toContain(`|${samlatAntal(3, 3)}|`);
    h.inloggad = { id: KOPARE, email: KOPARENS_EPOST };
    await gorDeklarationenKlar(h.db, X);
    const t = await fragesidan();
    expect(t).toContain(`|${samlatAntal(2, 2)}|`);
    expect(t).not.toContain(samlatAntal(3, 3));
  });
});

describe("fynd 16: ingressen ber om svar bara när något är obesvarat", () => {
  it("klar deklaration med frågorna visade: ingen ingress", async () => {
    seeda({ ...SARA, medlem: true });
    await gorDeklarationenKlar(h.db, X);
    const t = await fragesidan();
    expect(t).toMatch(/\|\d+ av \d+ besvarade\|/);
    expect(t).not.toContain(checklistansIngress("K5"));
  });

  it("med en obesvarad fråga: ingressen står kvar", async () => {
    seeda({ ...SARA, medlem: true });
    h.db.tabell("bostad")[0].forsaljningsutgifter = null;
    const t = await fragesidan();
    expect(t).toContain(`|${checklistansIngress("K5")}|`);
  });
});

describe("fynd 22: checklistans skickfrågor står i skickflödets ordning", () => {
  it("efter kvittonas år, inte projektens ordning", async () => {
    seeda({
      ...SARA,
      medlem: true,
      arbeten: [
        { namn: "Fasad", dag: "2025-08-20", kronor: 60_000, atgardstyp: "utbytt", skick: [0, 5] },
        { namn: "Tak", dag: "2024-09-01", kronor: 60_000, atgardstyp: "utbytt", skick: [0, 5] },
      ],
    });
    const vy = await hamtaDeklarationerna(X, SALJARE, 50);
    expect(vy.fakta.skickSlut.map((s) => s.namn)).toEqual(["Tak", "Fasad"]);
  });
});

import KostnadSida from "@/app/kostnad/[id]/page";
import { lasDesign } from "./_designtabell";

/** Notisens lydelse ur docs/design.md, med exemplets datum utbytt. */
function notisIDesign(fall: string, forsaljningsdatum: string): string {
  const rad = lasDesign().split("\n").find((r) => r.startsWith(`> ${fall}: **`));
  if (!rad) throw new Error(`Raden "${fall}" finns inte i docs/design.md`);
  const m = rad.match(/\*\*(.+)\*\*$/);
  if (!m) throw new Error(`Raden "${fall}" har ingen fetstilt lydelse: ${rad}`);
  return m[1].replace("2026-09-01", forsaljningsdatum);
}

describe("fynd 17: kvittots sida säger vad hon svarade om arbetet före försäljningen", () => {
  for (const [svar, fall] of [
    [true, "Efter försäljningen, besvarat ja"],
    [false, "Efter försäljningen, besvarat nej"],
    [null, "Efter försäljningen"],
  ] as const) {
    it(`svar ${svar}: ${fall}`, async () => {
      seeda({ ...SARA, medlem: true });
      const k = h.db.lagg("kostnad", {
        bostad_id: X, leverantor: "Elfirman", totalbelopp: 800_000,
        dokumentdatum: datum("2026-02-01"), arbete_fore_forsaljning: svar,
      });
      const t = text(renderToStaticMarkup((await KostnadSida({ params: Promise.resolve({ id: k.id as string }), searchParams: Promise.resolve({}) })) as ReactElement));
      expect(t).toContain(`|${notisIDesign(fall, SARA.forsaljningsdatum)}|`);
    });
  }
});
