// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { normalisera } from "./_merkostnadslydelser";

// Försäkringssvaret som det sparas och frågas igen (CLAUDE.md,
// "Försäkringsersättningen hör till projektet", 2026-12-09). De riktiga
// actionerna och sidorna körs mot en falsk databas.
//
// Kvittona: 72 000 kr med 12 000 kr ROT (betalt 60 000) och 48 000 kr utan.
// Hon betalade alltså 108 000 kr för båda.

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
  usePathname: () => "/projekt",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test" }),
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => {} }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }) },
  }),
}));

import { renderToStaticMarkup } from "react-dom/server";
import { redigeraProjekt, skapaProjekt } from "@/app/projekt/actions";
import ProjektSida from "@/app/projekt/[id]/page";
import RedigeraSida from "@/app/projekt/[id]/redigera/page";
import KvittolistaSida from "@/app/kostnad/page";
import KvittoSida from "@/app/kostnad/[id]/page";
import { FORSAKRING_ANDRAD, FORSAKRING_MASTE_ANGES, forsakringOverBetaltFel } from "@/lib/forsakring-formdata";

const ANNA = "a0000000-0000-4000-8000-0000000000f2";
const X = "b0000000-0000-4000-8000-0000000000f2";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const ids: Record<string, string> = {};

function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: false,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  for (const [namn, belopp, rot, skapad] of [
    ["ror", 7_200_000, 1_200_000, "2026-03-01"],
    ["kakel", 4_800_000, 0, "2026-03-02"],
  ] as const) {
    const k = db.lagg("kostnad", {
      bostad_id: X, leverantor: "Rörfirman", anteckning: `Kvitto för ${namn}`, totalbelopp: belopp,
      rot_utnyttjat: rot, dokumentdatum: datum("2026-03-01"), betaldatum: datum("2026-03-01"),
      skapad_at: datum(skapad), skapad_av: ANNA,
    });
    ids[namn] = k.id as string;
    db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: namn, belopp });
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

function formular(svar: Record<string, string>, kvitton = ["ror", "kakel"]): FormData {
  const f = new FormData();
  f.set("namn", "Badrummet efter vattenskadan");
  f.set("byggde_nytt", "ja");
  for (const k of kvitton) f.append("kostnad_ider", ids[k]);
  for (const [k, v] of Object.entries(svar)) f.set(k, v);
  return f;
}

const projektet = () => h.db.tabell("projekt")[0]!;

async function skapa(svar: Record<string, string>, kvitton?: string[]) {
  return skapaProjekt({}, formular(svar, kvitton));
}

beforeEach(seeda);

describe("skapaProjekt sparar svaret", () => {
  it("Ja med 50 000 kr: ersättningen och det hon betalade, 108 000 kr", async () => {
    const r = await skapa({ forsakringsarende: "ja", forsakringsersattning: "50 000" });
    expect(r.fel).toBeUndefined();
    expect(projektet().forsakringsersattning).toBe(5_000_000);
    expect(projektet().forsakringsersattning_bas).toBe(10_800_000);
  });

  it("Nej sparas som 0 kr utan bas, obesvarat som null", async () => {
    await skapa({ forsakringsarende: "nej" });
    expect(projektet().forsakringsersattning).toBe(0);
    expect(projektet().forsakringsersattning_bas).toBeNull();
    seeda();
    await skapa({ forsakringsarende: "" });
    expect(projektet().forsakringsersattning ?? null).toBeNull();
  });

  it("servern avvisar 0 och mer än det betalda, med fältet", async () => {
    expect(await skapa({ forsakringsarende: "ja", forsakringsersattning: "0" })).toEqual({
      fel: FORSAKRING_MASTE_ANGES,
      falt: "forsakringsersattning",
    });
    expect(await skapa({ forsakringsarende: "ja", forsakringsersattning: "108 000,01" })).toEqual({
      fel: forsakringOverBetaltFel(10_800_000),
      falt: "forsakringsersattning",
    });
    expect(h.db.tabell("projekt")).toHaveLength(0);
  });

  it("utan valda kvitton läses inget svar", async () => {
    await skapa({ forsakringsarende: "ja", forsakringsersattning: "50 000" }, []);
    expect(projektet().forsakringsersattning ?? null).toBeNull();
  });
});

describe("ändras projektet ställs frågan igen", () => {
  async function medSvar() {
    await skapa({ forsakringsarende: "ja", forsakringsersattning: "50 000" });
    return projektet().id as string;
  }
  const text = async (vy: Promise<React.ReactElement>) => normalisera(renderToStaticMarkup(await vy).replace(/<[^>]+>/g, " "));

  it("projektsidan visar svaret och ingen upplysning när ingenting ändrats", async () => {
    const id = await medSvar();
    const sida = await text(ProjektSida({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) } as never));
    expect(sida).toContain(normalisera("Försäkringen Betalade 50 000 kr"));
    expect(sida).not.toContain(normalisera(FORSAKRING_ANDRAD));
  });

  it("ett belopp som ändras ger upplysningen på sidan och i Frågorna, och att spara bekräftar", async () => {
    const id = await medSvar();
    const kakel = h.db.tabell("kostnad").find((k) => k.id === ids.kakel)!;
    kakel.totalbelopp = 3_800_000;
    h.db.tabell("kostnadsrad").find((r) => r.kostnad_id === ids.kakel)!.belopp = 3_800_000;

    const sida = await text(ProjektSida({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) } as never));
    expect(sida).toContain(normalisera(`${FORSAKRING_ANDRAD} Svara på frågan`));
    const fragorna = await text(RedigeraSida({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) } as never));
    expect(fragorna).toContain(normalisera(FORSAKRING_ANDRAD));

    const f = new FormData();
    f.set("projekt_id", id);
    f.set("byggde_nytt", "ja");
    f.set("forsakringsarende", "ja");
    f.set("forsakringsersattning", "50 000");
    await expect(redigeraProjekt({}, f)).rejects.toThrow(/NEXT_REDIRECT/);
    expect(projektet().forsakringsersattning_bas).toBe(9_800_000);
    const efter = await text(ProjektSida({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) } as never));
    expect(efter).not.toContain(normalisera(FORSAKRING_ANDRAD));
  });

  it("ett formulär utan frågan lämnar svaret orört", async () => {
    const id = await medSvar();
    const f = new FormData();
    f.set("projekt_id", id);
    f.set("byggde_nytt", "ja");
    await expect(redigeraProjekt({}, f)).rejects.toThrow(/NEXT_REDIRECT/);
    expect(projektet().forsakringsersattning).toBe(5_000_000);
  });
});

describe("under kvittoraden avgår ersättningen som ROT", () => {
  // 50 000 kr fördelat efter det betalda, 60 000 och 48 000 kr: 27 777,77…
  // och 22 222,22…, öret som blir över på den största.
  const RADER = ["varav försäkringen 27 777,78 kr, avgår", "varav försäkringen 22 222,22 kr, avgår"];
  const avgarRader = (html: string) =>
    // I kvittolistan star "räknas med" sist pa den sista avdragsraden sedan
    // 2026-12-13, efter " · " och i ett eget element (docs/design.md,
    // "Kvittosidorna, ny form").
    [...html.matchAll(/<p[^>]*>(.*?)<\/p>/g)]
      .flatMap((m) => m[1].replace(/<[^>]+>/g, "").split(" · "))
      .map(normalisera)
      .filter((t) => t.startsWith("varav försäkringen"));

  async function medSvar() {
    await skapa({ forsakringsarende: "ja", forsakringsersattning: "50 000" });
    return projektet().id as string;
  }

  it("i arbetets lista och kvittolistan är den avdragen ur talet, och på kvittots sida står den", async () => {
    const id = await medSvar();
    // 72 000 − 12 000 i ROT − 27 777,78 och 48 000 − 22 222,22 (listorna
    // visar bara talet sedan 2027-01-01).
    const vantat = ["32 222,22 kr räknas med", "25 777,78 kr räknas med"].map(normalisera).sort();
    const raknas = (html: string) =>
      [...html.matchAll(/data-raknas-med="">(.*?)<\/p>/g)].map((m) => normalisera(m[1].replace(/<[^>]+>/g, ""))).filter((t) => t.endsWith("räknas med"));
    const arbetet = renderToStaticMarkup(await ProjektSida({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) } as never));
    expect(raknas(arbetet).sort()).toEqual(vantat);
    const lista = renderToStaticMarkup(await KvittolistaSida({ searchParams: Promise.resolve({}) }));
    expect(raknas(lista)).toEqual(expect.arrayContaining(vantat));
    const kvitto = renderToStaticMarkup(await KvittoSida({ params: Promise.resolve({ id: ids.kakel }), searchParams: Promise.resolve({}) }));
    expect(avgarRader(kvitto)).toEqual([normalisera(RADER[1])]);
  });
});
