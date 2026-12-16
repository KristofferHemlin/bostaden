// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

// Statistiken over bostadstipsen (beslutat av Kristoffer 2026-12-16): stegen
// sparas en gang per anvandare, bostad och dag, och sidan visar bara summor
// over alla anvandare – bara for den som star i STATISTIK_ANVANDARE.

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
    kakor: new Map<string, { varde: string; alternativ: Record<string, unknown> }>(),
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
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test" }),
  cookies: async () => ({
    get: (namn: string) => (h.kakor.has(namn) ? { name: namn, value: h.kakor.get(namn)!.varde } : undefined),
    set: (namn: string, varde: string, alternativ: Record<string, unknown>) => h.kakor.set(namn, { varde, alternativ }),
  }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }) },
  }),
}));

import { renderToStaticMarkup } from "react-dom/server";
import * as Sentry from "@sentry/nextjs";
import BostadstipsSida from "@/app/bostadstips/page";
import ForslagSida from "@/app/bostadstips/forslag/page";
import StatistikSida from "@/app/statistik/page";
import { raderaMinaBostadstips } from "@/app/bostadstips/actions";
import { harBostadstips, sparaSteget } from "@/lib/bostadstips/lagring";
import { FEL_LOSENORD, kakanStammer, nyckelForLosenord } from "@/lib/bostadstips/statistikatkomst";
import { loggaInTillStatistiken } from "@/app/statistik/actions";
import { readFileSync } from "node:fs";
import { sammanstall, veckansMandag, type Statistikrader } from "@/lib/bostadstips/statistik";

const ANNA = "a0000000-0000-4000-8000-0000000000e1";
const BERIT = "a0000000-0000-4000-8000-0000000000e2";
const X = "b0000000-0000-4000-8000-0000000000e1";
const Y = "b0000000-0000-4000-8000-0000000000e2";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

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

const steg = () => h.db.ogonblick().bostadstips_steg as { anvandare_id: string; bostad_id: string; steg: string; dag: Date }[];

beforeEach(() => {
  vi.clearAllMocks();
  h.kakor.clear();
  seeda();
  loggaIn(ANNA);
});

describe("stegen sparas", () => {
  it("en gång per användare, bostad, steg och dag i svensk kalender", async () => {
    // 23:30 UTC den 16 december är redan den 17 i Stockholm.
    await sparaSteget(ANNA, X, "rad_visad", new Date("2026-12-16T23:30:00Z"));
    await sparaSteget(ANNA, X, "rad_visad", new Date("2026-12-17T10:00:00Z"));
    await sparaSteget(ANNA, X, "rad_visad", new Date("2026-12-18T10:00:00Z"));
    await sparaSteget(ANNA, X, "fragor_oppnade", new Date("2026-12-18T10:00:00Z"));
    expect(steg().map((s) => [s.steg, s.dag.toISOString().slice(0, 10)])).toEqual([
      ["rad_visad", "2026-12-17"],
      ["rad_visad", "2026-12-18"],
      ["fragor_oppnade", "2026-12-18"],
    ]);
  });

  it("frågorna och förslagen sparar sitt steg för den inloggade och hennes bostad", async () => {
    await BostadstipsSida({ searchParams: Promise.resolve({}) });
    await ForslagSida({ searchParams: Promise.resolve({ k: "0184" }) });
    expect(steg().map((s) => [s.anvandare_id, s.bostad_id, s.steg])).toEqual([
      [ANNA, X, "fragor_oppnade"],
      [ANNA, X, "forslag_visade"],
    ]);
  });

  it("förslagssidan utan sökning leder till frågorna och sparar inget steg", async () => {
    await expect(ForslagSida({ searchParams: Promise.resolve({}) })).rejects.toThrow("NEXT_REDIRECT /bostadstips");
    expect(steg()).toEqual([]);
  });

  it("ett fel i sparandet stoppar inte sidan, och rapporteras", async () => {
    const original = h.db.klient.bostadstips_steg.findFirst;
    h.db.klient.bostadstips_steg.findFirst = async () => {
      throw new Error("databasen svarar inte");
    };
    try {
      await expect(sparaSteget(ANNA, X, "rad_visad")).resolves.toBeUndefined();
      expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    } finally {
      h.db.klient.bostadstips_steg.findFirst = original;
    }
  });

  it("raderingen tar hennes steg, och ingen annans", async () => {
    await sparaSteget(ANNA, X, "rad_visad");
    await sparaSteget(BERIT, Y, "rad_visad");
    expect(await harBostadstips(ANNA)).toBe(true);
    expect(await raderaMinaBostadstips()).toEqual({ ok: true });
    expect(await harBostadstips(ANNA)).toBe(false);
    expect(steg().map((s) => s.anvandare_id)).toEqual([BERIT]);
  });
});

describe("vem som får se statistiken", () => {
  const LOSENORD = "Imr2026!?";
  const formular = (losenord: string) => {
    const f = new FormData();
    f.set("losenord", losenord);
    return f;
  };

  it("rätt lösenord ger en nyckel, fel lösenord ingen", () => {
    expect(nyckelForLosenord(LOSENORD)).toMatch(/^[0-9a-f]{64}$/);
    expect(nyckelForLosenord("Imr2026!")).toBeNull();
    expect(nyckelForLosenord("")).toBeNull();
  });

  it("kakan gäller bara med nyckeln ur rätt lösenord", () => {
    expect(kakanStammer(nyckelForLosenord(LOSENORD)!)).toBe(true);
    expect(kakanStammer(undefined)).toBe(false);
    expect(kakanStammer("0".repeat(64))).toBe(false);
    expect(kakanStammer("inte hex")).toBe(false);
  });

  it("lösenordet står inte i klartext i koden", () => {
    const kod = readFileSync("src/lib/bostadstips/statistikatkomst.ts", "utf8");
    expect(kod.includes(LOSENORD)).toBe(false);
  });

  it("fel lösenord ger ett fel och ingen kaka", async () => {
    await expect(loggaInTillStatistiken({}, formular("fel"))).resolves.toEqual({ fel: FEL_LOSENORD });
    expect(h.kakor.size).toBe(0);
  });

  it("rätt lösenord sätter en kaka för /statistik och leder dit", async () => {
    await expect(loggaInTillStatistiken({}, formular(LOSENORD))).rejects.toThrow("NEXT_REDIRECT /statistik");
    const kaka = h.kakor.get("kvittobo_statistik");
    expect(kaka?.alternativ).toMatchObject({ path: "/statistik", httpOnly: true, sameSite: "strict" });
    expect(kakanStammer(kaka?.varde)).toBe(true);
  });

  it("utan kaka visar sidan bara lösenordsfältet och ingen statistik", async () => {
    await sparaSteget(BERIT, Y, "rad_visad");
    const html = renderToStaticMarkup(await StatistikSida());
    expect(html).toContain('name="losenord"');
    expect(html).not.toContain("data-steg");
  });

  it("med kakan visar sidan summorna, och ingen enskild användare eller bostad", async () => {
    h.kakor.set("kvittobo_statistik", { varde: nyckelForLosenord(LOSENORD)!, alternativ: {} });
    await sparaSteget(ANNA, X, "rad_visad");
    await sparaSteget(BERIT, Y, "rad_visad");
    await sparaSteget(BERIT, Y, "fragor_oppnade");
    const html = renderToStaticMarkup(await StatistikSida());
    const doc = new DOMParser().parseFromString(html, "text/html");
    const rad = (nyckel: string) =>
      [...doc.querySelectorAll(`[data-steg="${nyckel}"] td`)].map((td) => td.textContent);
    expect(rad("rad_visad")).toEqual(["Såg raden på översikten", "2", "2"]);
    expect(rad("fragor_oppnade")).toEqual(["Öppnade frågorna", "1", "1"]);
    expect(rad("klickat")).toEqual(["Klickade vidare till en sajt", "0", "0"]);
    expect(html).not.toContain(BERIT);
    expect(html).not.toContain("Lillgatan");
    expect(html).not.toContain('name="losenord"');
  });
});

describe("sammanställningen", () => {
  const NU = new Date("2026-12-16T12:00:00Z"); // en onsdag
  const tomt: Statistikrader = { steg: [], svar: [], klick: [] };
  const svar = (over: Partial<Statistikrader["svar"][number]>): Statistikrader["svar"][number] => ({
    anvandare_id: ANNA, kommunkoder: [], typ: null, typer: [], rum_min: null, pris_till: null,
    andrad_at: new Date("2026-12-16T10:00:00Z"), ...over,
  });

  it("räknar olika användare per steg, de senaste 30 dagarna och totalt", () => {
    const s = sammanstall(
      {
        ...tomt,
        steg: [
          { anvandare_id: ANNA, steg: "rad_visad", dag: datum("2026-12-16") },
          { anvandare_id: ANNA, steg: "rad_visad", dag: datum("2026-12-15") },
          // Den 17 november är dag 30 bakåt, den 16 dag 31.
          { anvandare_id: BERIT, steg: "rad_visad", dag: datum("2026-11-17") },
          { anvandare_id: "c", steg: "rad_visad", dag: datum("2026-11-16") },
        ],
        klick: [
          { anvandare_id: ANNA, sajt: "hemnet", klickad_at: new Date("2026-12-16T10:00:00Z") },
          { anvandare_id: ANNA, sajt: "booli", klickad_at: new Date("2026-12-16T10:05:00Z") },
        ],
        svar: [svar({}), svar({ anvandare_id: BERIT, andrad_at: new Date("2026-10-01T10:00:00Z") })],
      },
      NU,
    );
    expect(s.periodFran).toBe("2026-11-17");
    expect(s.tratt.map((t) => [t.nyckel, t.senastePerioden, t.totalt])).toEqual([
      ["rad_visad", 2, 3],
      ["fragor_oppnade", 0, 0],
      ["sparat", 1, 2],
      ["forslag_visade", 0, 0],
      ["klickat", 1, 1],
    ]);
  });

  it("klicken räknas per sajt och vecka i svensk kalender, åtta veckor", () => {
    const s = sammanstall(
      {
        ...tomt,
        klick: [
          { anvandare_id: ANNA, sajt: "hemnet", klickad_at: new Date("2026-12-14T09:00:00Z") }, // måndag
          // Söndag 23:30 UTC är måndag i Stockholm.
          { anvandare_id: ANNA, sajt: "boneo", klickad_at: new Date("2026-12-13T23:30:00Z") },
          { anvandare_id: ANNA, sajt: "booli", klickad_at: new Date("2026-12-13T12:00:00Z") }, // söndag
          { anvandare_id: ANNA, sajt: "booli", klickad_at: new Date("2026-10-01T12:00:00Z") }, // för gammal
        ],
      },
      NU,
    );
    expect(s.klickPerVecka).toHaveLength(8);
    expect(s.klickPerVecka[0].mandag).toBe("2026-10-26");
    expect(s.klickPerVecka.slice(-2)).toEqual([
      { mandag: "2026-12-07", antal: { hemnet: 0, booli: 1, boneo: 0 } },
      { mandag: "2026-12-14", antal: { hemnet: 1, booli: 0, boneo: 1 } },
    ]);
    expect(veckansMandag("2026-12-20")).toBe("2026-12-14");
  });

  it("vad de söker efter: kommunernas namn, typerna, rummen och pristaket", () => {
    const s = sammanstall(
      {
        ...tomt,
        svar: [
          svar({ kommunkoder: ["0184", "0180"], typer: ["villa", "radhus"], rum_min: 2, pris_till: BigInt(800_000_000) }),
          svar({ anvandare_id: BERIT, kommunkoder: ["0184"], typ: "bostadsratt", rum_min: 5, pris_till: BigInt(800_000_100) }),
          svar({ anvandare_id: "c", kommunkoder: ["0184", "0184"], pris_till: null }),
        ],
      },
      NU,
    );
    expect(s.antalSvar).toBe(3);
    expect(s.kommuner).toEqual([
      { etikett: "Solna", antal: 3 },
      { etikett: "Stockholm", antal: 1 },
    ]);
    expect(s.typer).toEqual([
      { etikett: "Bostadsrätt", antal: 1 },
      { etikett: "Villa", antal: 1 },
      { etikett: "Radhus", antal: 1 },
      { etikett: "Alla typer", antal: 1 },
    ]);
    expect(s.rumMinst).toEqual([
      { etikett: "Minst 2 rum", antal: 1 },
      { etikett: "Minst 5 rum", antal: 1 },
      { etikett: "Valfritt", antal: 1 },
    ]);
    expect(s.prisTak).toEqual([
      { etikett: "6–8 miljoner", antal: 1 },
      { etikett: "8–10 miljoner", antal: 1 },
      { etikett: "Inget högsta pris", antal: 1 },
    ]);
  });
});
