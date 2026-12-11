// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Kortet "Det här förs till K6" för en bostadsrätt (CLAUDE.md, "Bostadsrättens
// föreningstal", beslutat av Kristoffer 2026-12-11; docs/design.md,
// "Föreningens tal"). Appen frågar inte efter föreningens tal: resultatet
// räknas som för en fastighet, raden heter "Vinst före föreningens tal" och
// meningen under kortet säger att Skatteverket räknar med resten.
// Förklaringskortet visas inte för en bostadsrätt. Lydelserna läses ur
// design.md, inne i provet.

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

const AVSNITT = "#### Föreningens tal";
function lydelse(var_: string): string {
  const design = lasDesign();
  const start = design.indexOf(AVSNITT);
  if (start < 0) throw new Error(`design.md saknar avsnittet ${AVSNITT}`);
  const slut = design.indexOf("\n#### ", start + AVSNITT.length);
  const cell = lydelseITabellrad(design.slice(start, slut < 0 ? undefined : slut), var_);
  const m = cell.match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`raden "${var_}" i ${AVSNITT} har ingen citerad text`);
  return m[1];
}

const SARA = "a0000000-0000-4000-8000-0000000000e1";
const X = "b0000000-0000-4000-8000-0000000000e1";
const P = "c0000000-0000-4000-8000-0000000000e1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** En såld bostadsrätt, ensam ägare: 3 200 000 − 60 000 − 2 700 000 − 58 000
 *  = vinst 382 000 kr. Fonderna och tillskotten står kvar i kolumnerna från
 *  den tid appen frågade efter dem, och får inte räknas. */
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
    inre_fond_forsaljning: BigInt(3_000_000), inre_fond_kop: BigInt(1_000_000), kapitaltillskott_komplett_till: null,
  });
  db.lagg("medlemskap", { anvandare_id: SARA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", { id: P, bostad_id: X, namn: "Inglasad balkong", ar: 2022, atgardstyp: "nybyggnad" });
  const k = db.lagg("kostnad", {
    bostad_id: X, leverantor: "Bygg AB", totalbelopp: 5_800_000, dokumentdatum: datum("2022-05-01"), betaldatum: datum("2022-05-01"),
  });
  const r = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Balkong", belopp: 5_800_000 });
  db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: P, andel: 1 });
  h.inloggad = { id: SARA, email: "sara@exempel.se" };
}

const normal = (t: string | null | undefined) => (t ?? "").replace(/[  ]/g, " ").replace(/\s+/g, " ").trim();

async function sidan(): Promise<HTMLElement> {
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup(await SlutforsaljningSida({ searchParams: Promise.resolve({}) }));
  return div;
}

async function kortet(): Promise<HTMLElement> {
  const k = (await sidan()).querySelector<HTMLElement>("[data-redovisningssatt]");
  if (!k) throw new Error("kortet Det här förs till hittades inte – deklarationen är inte klar");
  return k;
}

function resultatrad(k: HTMLElement): { etikett: string; belopp: string } {
  const r = k.querySelector("[data-resultat]");
  if (!r) throw new Error("resultatraden hittades inte");
  return { etikett: normal(r.firstElementChild?.textContent), belopp: normal(r.lastElementChild?.textContent) };
}

beforeEach(() => seeda());

describe("slutförsäljningens kort för en bostadsrätt", () => {
  it("deklarationen är klar utan svar om fonderna och tillskotten", async () => {
    const div = await sidan();
    expect(div.querySelector("[data-redovisningssatt]")).not.toBeNull();
    for (const nyckel of ["fond_kop", "fond_forsaljning", "kapitaltillskott"]) {
      expect(div.querySelector(`[data-fraga="${nyckel}"]`)).toBeNull();
    }
  });

  it("resultatet heter Vinst före föreningens tal och räknas utan fonderna: 382 000 kr", async () => {
    expect(resultatrad(await kortet())).toEqual({
      etikett: lydelse("Resultatet, vinst, bostadsrätt"),
      belopp: "382 000 kr",
    });
  });

  it("en förlust heter Förlust före föreningens tal", async () => {
    h.db.tabell("bostad")[0].forsaljningspris = BigInt(250_000_000);
    // 2 500 000 − 60 000 − 2 700 000 − 58 000 = −318 000
    expect(resultatrad(await kortet())).toEqual({
      etikett: lydelse("Resultatet, förlust, bostadsrätt"),
      belopp: "318 000 kr",
    });
  });

  it("meningen under kortet står där, och förklaringskortet inte", async () => {
    const div = await sidan();
    expect(normal(div.querySelector("[data-foreningens-tal]")?.textContent)).toBe(lydelse("Under kortet, bostadsrätt"));
    expect(div.querySelector("[data-resultatets-del]")).toBeNull();
  });

  it("en fastighet har Vinst, ingen mening om föreningen, och förklaringskortet", async () => {
    h.db.tabell("bostad")[0].upplatelseform = "fastighet";
    const div = await sidan();
    const k = div.querySelector<HTMLElement>("[data-redovisningssatt]");
    if (!k) throw new Error("kortet saknas");
    expect(resultatrad(k)).toEqual({ etikett: "Vinst", belopp: "382 000 kr" });
    expect(div.querySelector("[data-foreningens-tal]")).toBeNull();
    expect(div.querySelector("[data-resultatets-del]")).not.toBeNull();
  });
});

describe("delförsäljningens kort", () => {
  const bas = {
    id: null, datum: "2024-01-01", ar: 2024, sald_andel: 50, forsaljningspris: 50_000_000, inkopspris: 50_000_000,
    forsaljningsutgifter: 0, redan_deklarerad: false, grundforbattringar: 5_000_000, reparationer: 0, skickfragor: [],
  };
  async function rendera(bostadsratt: boolean, resultat: number) {
    const { DelforsaljningKort } = await import("@/app/export/delforsaljning");
    const div = document.createElement("div");
    div.innerHTML = renderToStaticMarkup(DelforsaljningKort({ delforsaljning: { ...bas, resultat }, bostadsratt }));
    return div;
  }
  const sista = (div: HTMLElement) => normal([...div.querySelectorAll("dt")].at(-1)?.textContent);

  it("en bostadsrätt: etiketten före föreningens tal, meningen, och inget förklaringskort", async () => {
    const forlust = await rendera(true, -5_000_000);
    expect(sista(forlust)).toBe(lydelse("Resultatet, förlust, bostadsrätt"));
    expect(normal(forlust.querySelector("[data-foreningens-tal]")?.textContent)).toBe(lydelse("Under kortet, bostadsrätt"));
    expect(forlust.querySelector("[data-resultatets-del]")).toBeNull();
    expect(sista(await rendera(true, 5_000_000))).toBe(lydelse("Resultatet, vinst, bostadsrätt"));
    expect([...forlust.querySelectorAll("dt")].map((e) => normal(e.textContent))).not.toContain("Kapitaltillskott");
  });

  it("en fastighet: Förlust, ingen mening, och förklaringskortet", async () => {
    const div = await rendera(false, -5_000_000);
    expect(sista(div)).toBe("Förlust");
    expect(div.querySelector("[data-foreningens-tal]")).toBeNull();
    expect(div.querySelector("[data-resultatets-del]")).not.toBeNull();
  });
});

describe("lydelserna i koden är design.md:s", () => {
  it.each([
    ["Resultatet, vinst, bostadsrätt", "RESULTAT_VINST_BOSTADSRATT"],
    ["Resultatet, förlust, bostadsrätt", "RESULTAT_FORLUST_BOSTADSRATT"],
    ["Under kortet, bostadsrätt", "UNDER_KORTET_BOSTADSRATT"],
  ] as const)("%s", async (var_, namn) => {
    const T = await import("@/lib/foreningstal-text");
    expect(T[namn]).toBe(lydelse(var_));
  });
});
