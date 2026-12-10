import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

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
  usePathname: () => "/installningar",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test" }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }) },
  }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({}),
  lagringsklient: () => ({}),
}));
vi.mock("@/lib/dokumentavlasning/analysera", () => ({ analyseraDokumentbuffert: vi.fn() }));

import { renderToStaticMarkup } from "react-dom/server";
import { createElement, createRef } from "react";
import { sparaKopeskillingen } from "@/app/bostaden/actions";
import { sparaForvarvet } from "@/app/installningar/actions";
import { ForvarvetKort } from "@/app/installningar/kort";
import InstallningarSida from "@/app/installningar/page";
import { formateraKronor } from "@/lib/format";

const kr = (oren: number) => formateraKronor(oren).replace(/[\u00a0\u202f]/g, " ");
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Den som köpt in sig ser sitt eget köp först i kortet Förvärvet
// (docs/design.md, "Den som köpt in sig ser sitt eget köp först", beslutat
// av Kristoffer 2026-12-05). Uppmätt i produktionen: Ali såg Saras tillträde,
// köpeskilling och köpkostnader som om de vore hans. Här är Anna Sara och
// Doris Ali: Anna köpte 2019 och sålde hälften till Doris 2024.

const ANNA = "a0000000-0000-4000-8000-0000000000f1";
const DORIS = "a0000000-0000-4000-8000-0000000000f2";
const X = "b0000000-0000-4000-8000-0000000000f1";
const INBJUDAN = "c0000000-0000-4000-8000-0000000000f1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function lydelse(rad: string): string {
  const m = lydelseITabellrad(lasDesign(), rad).match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat`);
  return m[1];
}

beforeEach(() => {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("anvandare", { id: DORIS, epost: "doris@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Kvarnvägen 3", upplatelseform: "fastighet", tilltradesdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false, kopeskilling: 300_000_000n, kopkostnader: 2_000_000n,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 50 });
  db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 50 });
  db.lagg("inbjudan", { id: INBJUDAN, bostad_id: X, epost: "doris@exempel.se", inbjuden_av: ANNA, agarandel: 50, status: "accepterad" });
  db.lagg("agarperiod", { bostad_id: X, anvandare_id: ANNA, fran: datum("2019-06-01"), andel: 100, forvarvssatt: "samma_dag" });
  db.lagg("agarperiod", { bostad_id: X, anvandare_id: ANNA, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "salde_del" });
  db.lagg("agarperiod", {
    bostad_id: X, anvandare_id: DORIS, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "kop",
    inkopspris: 150_000_000n, kopkostnader: 750_000n,
  });
});

const som = (id: string, epost: string) => (h.inloggad = { id, email: epost });

/** Kortets rader som [etikett, värde], och sidans text. */
async function sidan(): Promise<{ rader: [string, string][]; html: string }> {
  const html = renderToStaticMarkup((await InstallningarSida({ searchParams: Promise.resolve({}) })) as Parameters<typeof renderToStaticMarkup>[0]);
  const rader = [...html.matchAll(/<span class="text-text-sekundar">([^<]*)<\/span><span[^>]*>([^<]*)<\/span>/g)].map(
    (m) => [m[1], m[2].replace(/[\u00a0\u202f]/g, " ")] as [string, string],
  );
  return { rader, html: html.replace(/[\u00a0\u202f]/g, " ") };
}

/** `antal` rader med början på raden `etikett` – kortet Bostaden står före. */
function franRaden(rader: [string, string][], etikett: string, antal: number): [string, string][] {
  const i = rader.findIndex((r) => r[0] === etikett);
  if (i < 0) throw new Error(`sidan saknar raden ${etikett}: ${rader.map((r) => r[0]).join(", ")}`);
  return rader.slice(i, i + antal);
}

function formular(falt: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries({ tilltradesdatum: "", kopeskilling: "", kopkostnader: "", agarandel: "", ...falt })) fd.append(k, v);
  return fd;
}

describe("den som köpt in sig ser sitt köp i Förvärvet", () => {
  it("hennes köp först, sedan bostadens tillträde och köpeskilling märkta som bostadens", async () => {
    som(DORIS, "doris@exempel.se");
    const { rader, html } = await sidan();
    const forvarvet = franRaden(rader, lydelse("Raden om hennes köp"), 5);
    expect(forvarvet).toEqual([
      [lydelse("Raden om hennes köp"), "2024-03-01"],
      [lydelse("Raden om hennes pris"), kr(150_000_000)],
      [lydelse("Raden om hennes köpkostnader"), kr(750_000)],
      [lydelse("Raden om bostadens tillträde, den som köpt in sig"), "2019-06-01"],
      [lydelse("Raden om bostadens köpeskilling, den som köpt in sig"), kr(300_000_000)],
    ]);
    expect(html).toContain(lydelse("Kortets ingress, den som köpt in sig"));
    // Bostadens köpkostnader är Annas.
    expect(rader.map((r) => r[1])).not.toContain(kr(2_000_000));
  });

  it("förutsättningen: Anna, som köpte först, ser kortet som förut", async () => {
    som(ANNA, "anna@exempel.se");
    const { rader, html } = await sidan();
    expect(franRaden(rader, "Tillträdesdatum", 3)).toEqual([
      ["Tillträdesdatum", "2019-06-01"],
      ["Köpeskilling", kr(300_000_000)],
      ["Köpkostnader", kr(2_000_000)],
    ]);
    expect(html).not.toContain(lydelse("Kortets ingress, den som köpt in sig"));
  });

  it("hennes köpkostnader sparas på hennes köp, inte på bostaden", async () => {
    som(DORIS, "doris@exempel.se");
    const svar = await sparaForvarvet({}, formular({ kopkostnader: "9 000" }));
    expect(svar.fel).toBeUndefined();
    const kop = h.db.tabell("agarperiod").find((p) => p.forvarvssatt === "kop")!;
    expect(BigInt(kop.kopkostnader as bigint)).toBe(900_000n);
    expect(BigInt(h.db.tabell("bostad")[0].kopkostnader as bigint)).toBe(2_000_000n);
  });

  it("Annas köpkostnader sparas på bostaden, som förut", async () => {
    som(ANNA, "anna@exempel.se");
    const svar = await sparaForvarvet({}, formular({ kopkostnader: "25 000" }));
    expect(svar.fel).toBeUndefined();
    expect(BigInt(h.db.tabell("bostad")[0].kopkostnader as bigint)).toBe(2_500_000n);
  });
});

// Låset (docs/design.md, "Datumet och priset för hennes köp ändras bara av den
// som sålde andelen" och "Bostadens tillträde och köpeskilling ändras bara av
// den som fick sin andel vid tillträdet", beslutat av Kristoffer 2026-12-05).
describe("den som köpt in sig ändrar inte köpet eller bostadens köp", () => {
  const formularet = (kop: boolean) =>
    renderToStaticMarkup(
      createElement(ForvarvetKort, {
        data: {
          tilltradesdatum: "2019-06-01",
          kopeskillingOren: 300_000_000n,
          kopkostnaderOren: 2_000_000n,
          arBostadsratt: false,
          agarandelProcent: 50,
          inreFondKop: null,
          bostadsfragor: { upplatelseform: "fastighet", forstaAgare: false, ombildning: null },
          kop: kop ? { datum: "2024-03-01", prisOren: 150_000_000, kopkostnaderOren: 750_000, saljare: "anna@exempel.se" } : null,
        },
        oppen: true,
        formRef: createRef<HTMLFormElement>(),
        onAndra: () => {},
        onAvbryt: () => {},
        onDirty: () => {},
        onKlar: () => {},
      }),
    ).replace(/[  ]/g, " ");
  const saljarens = () => lydelse("Meningen under hennes köp").replace("sara@exempel.se", "anna@exempel.se");

  it("ändrat kort: inga fält för bostadens tillträde och köpeskilling, och båda meningarna", () => {
    const html = formularet(true);
    expect(html).not.toContain('name="tilltradesdatum"');
    expect(html).not.toContain('name="kopeskilling"');
    expect(html).toContain('name="kopkostnader"');
    expect(html).toContain(saljarens());
    expect(html).toContain(
      lydelse("Meningen under bostadens tillträde och köpeskilling när kortet ändras, den som köpt in sig"),
    );
  });

  it("förutsättningen: Annas kort har fälten och inga meningar", () => {
    const html = formularet(false);
    expect(html).toContain('name="tilltradesdatum"');
    expect(html).toContain('name="kopeskilling"');
    expect(html).not.toContain(saljarens());
  });

  it("läsvyn säger vem som kan ändra hennes köp – säljarens adress hämtas av sidan", async () => {
    som(DORIS, "doris@exempel.se");
    expect((await sidan()).html).toContain(saljarens());
    som(ANNA, "anna@exempel.se");
    expect((await sidan()).html).not.toContain(saljarens());
  });

  it.each([
    [{ tilltradesdatum: "2019-07-01" }],
    [{ kopeskilling: "3 100 000" }],
  ])("servern avvisar %o från henne, och ingenting sparas", async (falt) => {
    som(DORIS, "doris@exempel.se");
    const svar = await sparaForvarvet({}, formular({ ...falt, kopkostnader: "9 000" }));
    expect(svar.fel).toBe(lydelse("Meningen under bostadens tillträde och köpeskilling när kortet ändras, den som köpt in sig"));
    const bostad = h.db.tabell("bostad")[0];
    expect((bostad.tilltradesdatum as Date).toISOString().slice(0, 10)).toBe("2019-06-01");
    expect(BigInt(bostad.kopeskilling as bigint)).toBe(300_000_000n);
    expect(BigInt(h.db.tabell("agarperiod").find((p) => p.forvarvssatt === "kop")!.kopkostnader as bigint)).toBe(750_000n);
  });

  it("förutsättningen: samma ändring från Anna sparas", async () => {
    som(ANNA, "anna@exempel.se");
    const svar = await sparaForvarvet({}, formular({ kopeskilling: "3 100 000" }));
    expect(svar.fel).toBeUndefined();
    expect(BigInt(h.db.tabell("bostad")[0].kopeskilling as bigint)).toBe(310_000_000n);
  });

  it("köpeskillingens egen sida avvisar henne också", async () => {
    som(DORIS, "doris@exempel.se");
    const fd = new FormData();
    fd.append("kopeskilling", "3 100 000");
    const svar = await sparaKopeskillingen({}, fd);
    expect(svar.fel).toBe(lydelse("Meningen under bostadens tillträde och köpeskilling när kortet ändras, den som köpt in sig"));
    expect(BigInt(h.db.tabell("bostad")[0].kopeskilling as bigint)).toBe(300_000_000n);
  });
});
