// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

// Kortet "Det här förs till K6" för en bostadsrätt (docs/design.md,
// "Föreningens tal"; CLAUDE.md, "Bostadsrättens föreningstal"): tre rader
// efter ruta 5 och resultatet med dem. Räkneexemplet för en ensam ägare står
// i CLAUDE.md och prövas med sina tal: vinst 312 000 kr.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas(), inloggad: null as { id: string; email: string } | null };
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
  headers: async () => new Headers({ host: "bostad.test" }),
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => {} }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));

const { renderToStaticMarkup } = await import("react-dom/server");
const { default: SlutforsaljningSida } = await import("@/app/export/forsaljning/page");
const T = await import("@/lib/foreningstal-text");

const SARA = "a0000000-0000-4000-8000-0000000000e1";
const X = "b0000000-0000-4000-8000-0000000000e1";
const P = "c0000000-0000-4000-8000-0000000000e1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: SARA, epost: "sara@exempel.se", aktiv_bostad_id: X });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "bostadsratt", tilltradesdatum: datum("2020-03-01"),
    nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: false,
    kopeskilling: BigInt(270_000_000), kopkostnader: 0n,
    forsaljningsdatum: datum("2026-06-01"), forsaljningspris: BigInt(320_000_000), forsaljningsutgifter: BigInt(6_000_000),
    inre_fond_forsaljning: BigInt(3_000_000), inre_fond_kop: 0n, kapitaltillskott_komplett_till: datum("2026-06-01"),
  });
  db.lagg("medlemskap", { anvandare_id: SARA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", { id: P, bostad_id: X, namn: "Inglasad balkong", ar: 2022, atgardstyp: "nybyggnad" });
  const k = db.lagg("kostnad", {
    bostad_id: X, leverantor: "Bygg AB", totalbelopp: 5_800_000, dokumentdatum: datum("2022-05-01"), betaldatum: datum("2022-05-01"),
  });
  const r = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Balkong", belopp: 5_800_000 });
  db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: P, andel: 1 });
  db.lagg("kapitaltillskott", { bostad_id: X, belopp: 2_500_000, betaldag: datum("2021-05-01") });
  db.lagg("kapitaltillskott", { bostad_id: X, belopp: 1_500_000, betaldag: datum("2022-09-15") });
  // Före tillträdet: står i listan, räknas inte.
  db.lagg("kapitaltillskott", { bostad_id: X, belopp: 900_000, betaldag: datum("2019-01-01") });
  h.inloggad = { id: SARA, email: "sara@exempel.se" };
}

const normal = (t: string | null | undefined) => (t ?? "").replace(/[  ]/g, " ").replace(/\s+/g, " ").trim();

async function kortet(): Promise<HTMLElement> {
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup(await SlutforsaljningSida({ searchParams: Promise.resolve({}) }));
  const k = div.querySelector<HTMLElement>("[data-redovisningssatt]");
  if (!k) throw new Error("kortet Det här förs till hittades inte");
  return k;
}

/** Talet på raden med etiketten, som hela elementets text. */
function rad(k: HTMLElement, etikett: string): string {
  const r = [...k.querySelectorAll("div")].find((d) => normal(d.firstElementChild?.textContent) === etikett);
  if (!r) throw new Error(`raden ${etikett} hittades inte`);
  return normal(r.lastElementChild?.textContent);
}

beforeEach(() => seeda());

describe("kortet för en bostadsrätt", () => {
  it("har tillskotten, fonden vid försäljningen och fonden vid köpet efter ruta 5", async () => {
    const k = await kortet();
    expect(rad(k, T.KORT_TILLSKOTT)).toBe("40 000 kr");
    expect(rad(k, T.KORT_FOND_FORSALJNING)).toBe("30 000 kr");
    expect(rad(k, T.KORT_FOND_KOP)).toBe("0 kr");
    const ordning = [...k.querySelectorAll("[data-blankettruta], [data-foreningsrad] > span:first-child")].map((e) =>
      normal(e.textContent),
    );
    expect(ordning).toEqual([
      "Ruta 4 · grundförbättringar",
      "Ruta 5 · förbättrande reparationer",
      T.KORT_TILLSKOTT,
      T.KORT_FOND_FORSALJNING,
      T.KORT_FOND_KOP,
    ]);
  });

  it("räkneexemplet: vinst 312 000 kr", async () => {
    const k = await kortet();
    expect(rad(k, "Vinst")).toBe("312 000 kr");
  });

  it("meningen om fondernas riktning står under raderna", async () => {
    const k = await kortet();
    expect([...k.querySelectorAll("p")].map((p) => normal(p.textContent))).toContain(T.UNDER_KORTET);
  });

  it("en fastighet har inga sådana rader", async () => {
    h.db.tabell("bostad")[0].upplatelseform = "fastighet";
    const k = await kortet();
    expect(k.querySelectorAll("[data-foreningsrad]").length).toBe(0);
  });
});

describe("delförsäljningens kort", () => {
  it("har raden om tillskotten bara för en bostadsrätt, före resultatet", async () => {
    const { DelforsaljningKort } = await import("@/app/export/delforsaljning");
    const bas = {
      id: null, datum: "2024-01-01", ar: 2024, sald_andel: 50, forsaljningspris: 50_000_000, inkopspris: 50_000_000,
      forsaljningsutgifter: 0, redan_deklarerad: false, grundforbattringar: 5_000_000, reparationer: 0, skickfragor: [],
    };
    const rendera = (d: Parameters<typeof DelforsaljningKort>[0]["delforsaljning"]) => {
      const div = document.createElement("div");
      div.innerHTML = renderToStaticMarkup(DelforsaljningKort({ delforsaljning: d }));
      return [...div.querySelectorAll("dt")].map((e) => normal(e.textContent));
    };
    const br = rendera({ ...bas, kapitaltillskott: 1_000_000, resultat: -6_000_000 });
    expect(br.slice(-2)).toEqual([T.KORT_TILLSKOTT, "Förlust"]);
    expect(rendera({ ...bas, kapitaltillskott: null, resultat: -5_000_000 })).not.toContain(T.KORT_TILLSKOTT);
  });
});

describe("checklistan för en bostadsrätt", () => {
  it("fonderna besvaras på raden, tillskotten leder till listan och tillbaka", async () => {
    const b = h.db.tabell("bostad")[0];
    b.inre_fond_forsaljning = null;
    b.inre_fond_kop = null;
    b.kapitaltillskott_komplett_till = null;
    const div = document.createElement("div");
    div.innerHTML = renderToStaticMarkup(await SlutforsaljningSida({ searchParams: Promise.resolve({}) }));
    expect(div.querySelector('[data-fraga="fond_forsaljning"] [data-svar="fond_forsaljning"]')).not.toBeNull();
    expect(div.querySelector('[data-fraga="fond_kop"] [data-svar="fond_kop"]')).not.toBeNull();
    const lank = div.querySelector<HTMLAnchorElement>('[data-fraga="kapitaltillskott"] a');
    expect(lank?.getAttribute("href")).toBe("/bostaden/kapitaltillskott?tillbaka=%2Fexport%2Fforsaljning");
    expect(div.querySelector("[data-redovisningssatt]")).toBeNull();
  });
});
