import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

// Svaren om bostadsrättens föreningstal mot en falsk databas (CLAUDE.md,
// "Bostadsrättens föreningstal"; docs/design.md, "Föreningens tal"): Nej
// sparar 0, Ja ett belopp, Jag vet inte än ingenting, fonden vid köpet hamnar
// på hennes eget köp om hon köpt in sig, och flödet går fråga för fråga.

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
  usePathname: () => "/forsaljning/foreningen",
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

import { renderToStaticMarkup } from "react-dom/server";
import {
  laggTillTillskott,
  sparaFond,
  sparaTillskottSvar,
  taBortTillskott,
} from "@/app/forsaljning/foreningen/actions";
import ForeningenSida from "@/app/forsaljning/foreningen/page";
import {
  FOND_FORSALJNING_FOR_STOR,
  FOND_KOP_FOR_STOR,
  FRAGA_FOND_FORSALJNING,
  FRAGA_FOND_KOP,
  FRAGA_TILLSKOTT,
  JA_UTAN_TILLSKOTT,
  TILLSKOTT_UTAN_BETALDAG,
} from "@/lib/foreningstal-text";

const SARA = "a0000000-0000-4000-8000-0000000000f1";
const ALI = "a0000000-0000-4000-8000-0000000000f2";
const X = "b0000000-0000-4000-8000-0000000000f1";
const KOP = "f0000000-0000-4000-8000-0000000000f2";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: SARA, epost: "sara@exempel.se", aktiv_bostad_id: X });
  db.lagg("anvandare", { id: ALI, epost: "ali@exempel.se", aktiv_bostad_id: X });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "bostadsratt", tilltradesdatum: datum("2023-01-01"),
    nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: false, kopeskilling: BigInt(100_000_000),
    forsaljningsdatum: datum("2026-01-01"), forsaljningspris: BigInt(140_000_000),
  });
  db.lagg("medlemskap", { anvandare_id: SARA, bostad_id: X, agarandel: 50, bekraftad_andel: 50 });
  db.lagg("medlemskap", { anvandare_id: ALI, bostad_id: X, agarandel: 50, bekraftad_andel: 50 });
  db.lagg("agarperiod", { bostad_id: X, anvandare_id: SARA, fran: datum("2023-01-01"), andel: 100, forvarvssatt: "samma_dag" });
  db.lagg("agarperiod", { bostad_id: X, anvandare_id: SARA, fran: datum("2024-01-01"), andel: 50, forvarvssatt: "salde_del", inbjudan_id: "i1" });
  db.lagg("agarperiod", { id: KOP, bostad_id: X, anvandare_id: ALI, fran: datum("2024-01-01"), andel: 50, forvarvssatt: "kop", inkopspris: BigInt(50_000_000), inbjudan_id: "i1" });
  h.inloggad = { id: SARA, email: "sara@exempel.se" };
}

const fd = (f: Record<string, string>) => {
  const d = new FormData();
  for (const [k, v] of Object.entries(f)) d.set(k, v);
  return d;
};

async function utfall(anrop: () => Promise<unknown>): Promise<{ till: string } | { svar: unknown }> {
  try {
    return { svar: await anrop() };
  } catch (e) {
    if (e instanceof h.Omdirigering) return { till: e.url };
    throw e;
  }
}

const bostad = () => h.db.tabell("bostad")[0];

beforeEach(() => seeda());

describe("fonden", () => {
  it("Nej sparar 0 kr, också med ett belopp kvar i formuläret", async () => {
    await utfall(() => sparaFond({}, fd({ vilken: "forsaljning", val: "nej", belopp: "45 000" })));
    expect(bostad().inre_fond_forsaljning).toBe(0n);
  });

  it("Ja sparar beloppet, och 0 kr eller ett belopp lika stort som priset avvisas", async () => {
    expect(await utfall(() => sparaFond({}, fd({ vilken: "forsaljning", val: "ja", belopp: "0", pa_raden: "1" })))).toEqual({
      svar: { fel: "Ange beloppet. Fanns ingen fond, välj Nej." },
    });
    expect(
      await utfall(() => sparaFond({}, fd({ vilken: "forsaljning", val: "ja", belopp: "1 400 000", pa_raden: "1" }))),
    ).toEqual({ svar: { fel: FOND_FORSALJNING_FOR_STOR } });
    expect(bostad().inre_fond_forsaljning ?? null).toBeNull();
    await utfall(() => sparaFond({}, fd({ vilken: "forsaljning", val: "ja", belopp: "30 000", pa_raden: "1" })));
    expect(bostad().inre_fond_forsaljning).toBe(3_000_000n);
  });

  it("Jag vet inte än sparar ingenting och går vidare i flödet", async () => {
    const fore = h.db.ogonblick();
    expect(await utfall(() => sparaFond({}, fd({ vilken: "forsaljning", val: "vet_inte" })))).toEqual({
      till: "/forsaljning/foreningen?hoppade=fond_forsaljning",
    });
    expect(h.db.ogonblick()).toEqual(fore);
  });

  it("fonden vid köpet: bostadens för den som varit med från tillträdet, och taket är köpeskillingen", async () => {
    expect(await utfall(() => sparaFond({}, fd({ vilken: "kop", val: "ja", belopp: "1 000 000", pa_raden: "1" })))).toEqual({
      svar: { fel: FOND_KOP_FOR_STOR },
    });
    await utfall(() => sparaFond({}, fd({ vilken: "kop", val: "ja", belopp: "20 000", pa_raden: "1" })));
    expect(bostad().inre_fond_kop).toBe(2_000_000n);
    expect(h.db.tabell("agarperiod").find((p) => p.id === KOP)!.inre_fond_kop ?? null).toBeNull();
  });

  it("fonden vid köpet för den som köpt in sig hamnar på hennes köp, och taket är hennes pris", async () => {
    h.inloggad = { id: ALI, email: "ali@exempel.se" };
    expect(await utfall(() => sparaFond({}, fd({ vilken: "kop", val: "ja", belopp: "500 000", pa_raden: "1" })))).toEqual({
      svar: { fel: FOND_KOP_FOR_STOR },
    });
    await utfall(() => sparaFond({}, fd({ vilken: "kop", val: "ja", belopp: "10 000", pa_raden: "1" })));
    expect(h.db.tabell("agarperiod").find((p) => p.id === KOP)!.inre_fond_kop).toBe(1_000_000n);
    expect(bostad().inre_fond_kop ?? null).toBeNull();
  });
});

describe("tillskotten", () => {
  it("Ja utan poster avvisas; Nej sparar listan som komplett", async () => {
    expect(await utfall(() => sparaTillskottSvar({}, fd({ val: "ja", pa_raden: "1" })))).toEqual({
      svar: { fel: JA_UTAN_TILLSKOTT },
    });
    await utfall(() => sparaTillskottSvar({}, fd({ val: "nej", pa_raden: "1" })));
    expect(bostad().kapitaltillskott_komplett_till).toBeInstanceOf(Date);
  });

  // Funnet i produktionen 2026-12-11: en tom betaldag gick förbi prövningen,
  // eftersom datumIso ger "" för ett ofullständigt datum och "" är lika med
  // "". Databasen avvisade sedan ett ogiltigt datum, och hon fick det
  // allmänna felet i stället för att få veta att dagen saknades.
  it("ett tillskott utan betaldag avvisas med sitt eget fel, och inget sparas", async () => {
    for (const betaldag of [undefined, "", "2023-06"]) {
      const falt: Record<string, string> = { belopp: "20 000" };
      if (betaldag !== undefined) falt.betaldag = betaldag;
      expect(await utfall(() => laggTillTillskott({}, fd(falt))), `betaldag ${JSON.stringify(betaldag)}`).toEqual({
        svar: { fel: TILLSKOTT_UTAN_BETALDAG, falt: "betaldag" },
      });
    }
    expect(h.db.tabell("kapitaltillskott")).toEqual([]);
  });

  it("ett tillskott läggs till med belopp och betaldag, och tas bort", async () => {
    expect(await utfall(() => laggTillTillskott({}, fd({ belopp: "20 000", betaldag: "2023-02-30" })))).toEqual({
      svar: { fel: TILLSKOTT_UTAN_BETALDAG, falt: "betaldag" },
    });
    await utfall(() => laggTillTillskott({}, fd({ belopp: "20 000", betaldag: "2023-06-01" })));
    const [t] = h.db.tabell("kapitaltillskott");
    expect([t.bostad_id, t.belopp, t.betaldag]).toEqual([X, 2_000_000n, datum("2023-06-01")]);
    await taBortTillskott(fd({ id: String(t.id) }));
    expect(h.db.tabell("kapitaltillskott")).toEqual([]);
  });
});

describe("flödet fråga för fråga", () => {
  const sida = async (hoppade?: string) =>
    utfall(async () => renderToStaticMarkup(await ForeningenSida({ searchParams: Promise.resolve(hoppade ? { hoppade } : {}) })));

  it("fonden vid försäljningen först, sedan fonden vid köpet, sedan tillskotten, sedan deklarationen", async () => {
    expect(JSON.stringify(await sida())).toContain(FRAGA_FOND_FORSALJNING);
    expect(JSON.stringify(await sida("fond_forsaljning"))).toContain(FRAGA_FOND_KOP);
    expect(JSON.stringify(await sida("fond_forsaljning,fond_kop"))).toContain(FRAGA_TILLSKOTT);
    expect(await sida("fond_forsaljning,fond_kop,kapitaltillskott")).toEqual({ till: "/export" });
  });

  it("en besvarad fråga hoppas över", async () => {
    bostad().inre_fond_forsaljning = 0n;
    expect(JSON.stringify(await sida())).toContain(FRAGA_FOND_KOP);
  });

  it("en fastighet har inget sådant steg", async () => {
    bostad().upplatelseform = "fastighet";
    expect(await sida()).toEqual({ till: "/export" });
  });
});
