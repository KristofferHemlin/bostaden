// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

// Raden "… räknas med" i kvittolistan och pa startskarmens sex senaste
// (docs/design.md, Listrader). En egen dampad rad, sist bland beloppen, efter
// bada avdragen – pa samma rad som ett avdrag lases den som det avdragets
// resultat: "varav ROT 11 999 kr, avgår · 1 kr räknas med" far lasaren att
// rakna 18 000 − 11 999. Visas nar berakningens tal skiljer sig fran kvittots
// belopp, aldrig nar hela beloppet raknas med.
//
// Bada listorna visar hela kvittot med samma komponent och samma avdrag
// (avgarForKvitto) – inga undantag per skarm. Projektsidan visar projektets
// del av kvittot och har inte raden: samma lydelse med ett annat tal vore
// varre an ingen rad.
//
// Talet ar berakningens (inlagtForKostnad), framraknat ur samma kalla i
// testet. Paståendena provar elementets hela text: "6 001 kr räknas med"
// innehaller "1 kr räknas med" (CLAUDE.md, "Tester").

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return {
    db: skapaFalskDatabas(),
    inloggad: null as { id: string; email: string } | null,
  };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test" }),
  // Oversikten laser valkomstkakan (src/lib/valkomst.ts); ingen kaka har.
  cookies: async () => ({ get: () => undefined, getAll: () => [] }),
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
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import KvittolistaSida from "@/app/kostnad/page";
import Oversikt from "@/app/page";
import { inlagtForKostnad } from "@/doman/berakningar";
import { tillDomanKostnad } from "@/lib/doman-fran-db";
import { formateraKronor } from "@/lib/format";
import { DATERAT_EFTER_FORSALJNINGEN, RAKNAS_INTE_EFTER_FORSALJNINGEN, RAKNAS_INTE_FORE_TILLTRADET } from "@/lib/raknas-inte-i-underlaget";
import { REGELPARAMETRAR } from "./_hjalp";

const ANNA = "a0000000-0000-4000-8000-000000000001";
const X = "b0000000-0000-4000-8000-00000000000a";
const P = "c0000000-0000-4000-8000-000000000001";
const BADA = "d0000000-0000-4000-8000-000000000001"; // 18 000, 6 000 privat, 11 999 ROT
const PRIVAT = "d0000000-0000-4000-8000-000000000002"; // 18 000, 6 000 privat
const ROT = "d0000000-0000-4000-8000-000000000003"; // 40 000, 9 000 ROT
const HELT = "d0000000-0000-4000-8000-000000000004"; // 5 000, inget avdrag
const FORE = "d0000000-0000-4000-8000-000000000005"; // 40 000, 9 000 ROT, före tillträdet
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function kvitto(id: string, total: number, privat: number, rot: number | null, dag = "2025-05-02") {
  h.db.lagg("kostnad", {
    id,
    bostad_id: X,
    leverantor: "Hantverkarna AB",
    totalbelopp: total,
    rot_utnyttjat: rot,
    dokumentdatum: datum(dag),
    betaldatum: datum(dag),
    skapad_av: ANNA,
  });
  const bostaden = h.db.lagg("kostnadsrad", { kostnad_id: id, artikel: "Arbete", belopp: total - privat });
  h.db.lagg("radfordelning", { kostnadsrad_id: bostaden.id, projekt_id: P, andel: 1 });
  if (privat > 0) {
    const egen = h.db.lagg("kostnadsrad", { kostnad_id: id, artikel: "Privat", belopp: privat });
    h.db.lagg("radfordelning", { kostnadsrad_id: egen.id, projekt_id: null, privat: true, andel: 1 });
  }
  // Ett kvitto utan bilaga far raden "Inget kvitto bifogat" – den ska sta
  // efter beloppen, inte mellan avdragen och resultatet.
}

function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X,
    adress: "Storgatan 1",
    upplatelseform: "fastighet",
    inkopsdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", { id: P, bostad_id: X, namn: "Badrummet", ar: 2025, atgardstyp: "nybyggnad" });
  kvitto(BADA, 1_800_000, 600_000, 1_199_900);
  kvitto(PRIVAT, 1_800_000, 600_000, null);
  kvitto(ROT, 4_000_000, 0, 900_000);
  kvitto(HELT, 500_000, 0, null);
  // Tillträdet är 2019-06-01.
  kvitto(FORE, 4_000_000, 0, 900_000, "2019-03-14");
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

/**
 * Varje kvittos rad, nycklad pa kvittot den lankar till. Hela sidan renderas
 * som den skulle renderas for henne, och raden ar lanken till kvittot – det
 * hon trycker pa. Testet vet inte vilka komponenter sidan ar byggd av: fram
 * till 2026-11-11 gick det igenom sidans orenderade elementtrad efter
 * komponenten Listrad, och raderna fick da inte ligga i en egen komponent
 * (CLAUDE.md, "Koden formas inte efter ett tests begränsning").
 */
function raderPerKvitto(vy: unknown): Map<string, string[]> {
  const dok = new DOMParser().parseFromString(renderToStaticMarkup(vy as ReactElement), "text/html");
  const rader = new Map<string, string[]>();
  for (const a of dok.querySelectorAll<HTMLAnchorElement>("a[href^='/kostnad/']")) {
    // Oversiktens rader bar ?fran=/ sedan 2026-12-13, sa att kvittots
    // tillbakalank leder dit (docs/design.md, "Kvittosidorna, ny form").
    const id = a.getAttribute("href")!.match(/^\/kostnad\/([0-9a-f-]{36})(?:\?fran=[^&]*)?$/)?.[1];
    // Radens textrader uppifran, var och en med sin hela text – ett
    // pastaende om ett tal provar hela raden, aldrig en delstrang. I
    // kvittolistan star "räknas med" sedan 2026-12-13 sist pa den sista
    // avdragsraden, efter " · ", i ett eget element: den delen raknas som en
    // egen textrad, sa att talet fortfarande provas helt.
    if (id) {
      rader.set(
        id,
        [...a.querySelectorAll("p")].flatMap((p) => {
          const raknas = p.querySelector("[data-raknas-med]");
          if (!raknas) return [p.textContent ?? ""];
          const fore = (p.textContent ?? "").slice(0, -(raknas.textContent ?? "").length).replace(/ · $/, "");
          return [fore, raknas.textContent ?? ""];
        }),
      );
    }
  }
  return rader;
}

/** Berakningens tal for kvittot – samma kalla som listan. */
async function berakningensTal(id: string): Promise<string> {
  const rad = await h.db.klient.kostnad.findFirst({
    where: { id },
    include: { rader: { include: { fordelningar: true } } },
  });
  const kostnad = tillDomanKostnad(rad as unknown as Parameters<typeof tillDomanKostnad>[0]);
  return `${formateraKronor(inlagtForKostnad(kostnad))} räknas med`;
}

const listor: [string, () => Promise<unknown>][] = [
  ["kvittolistan", () => KvittolistaSida({ searchParams: Promise.resolve({}) })],
  ["startskarmens sex senaste", () => Oversikt({ searchParams: Promise.resolve({}) })],
];

beforeEach(seeda);

describe.each(listor)("%s", (namn, sida) => {
  // Översikten visar inga avdragsrader sedan 2026-12-13 (docs/design.md,
  // "Översikten, ny form"): "räknas med" står ensam under beloppet där.
  const oversikten = namn === "startskarmens sex senaste";
  it("visar berakningens tal nar nagot dragits av", async () => {
    const rader = raderPerKvitto(await sida());
    for (const id of [BADA, PRIVAT, ROT]) {
      expect(rader.get(id), `ingen rad for ${id}`).toBeTruthy();
      expect(rader.get(id)).toContain(await berakningensTal(id));
    }
    // De uppmatta talen, ordagrant.
    expect(rader.get(BADA)).toContain("1 kr räknas med");
    expect(rader.get(PRIVAT)).toContain("12 000 kr räknas med");
    expect(rader.get(ROT)).toContain("31 000 kr räknas med");
  });

  it("raden star sist bland beloppen, efter bada avdragen", async (ctx) => {
    if (oversikten) ctx.skip();
    const rad = raderPerKvitto(await sida()).get(BADA)!;
    const plats = (slutar: RegExp) => rad.findIndex((t) => slutar.test(t));
    const rot = plats(/^varav ROT .*, avgår$/);
    const privat = plats(/^varav .* hörde inte till bostaden, avgår$/);
    const raknas = plats(/^.* räknas med$/);
    expect(rot).toBeGreaterThan(-1);
    expect(privat).toBeGreaterThan(-1);
    expect(raknas).toBeGreaterThan(rot);
    expect(raknas).toBeGreaterThan(privat);
    // Som egen rad: pa kvittolistan ar lydelsen sedan 2026-11-11 ett markes
    // etikett pa den kursiva raden (docs/design.md, Kvittolistan), inte en
    // textrad.
    const bifogat = rad.indexOf("Inget kvitto bifogat");
    if (bifogat > -1) expect(bifogat).toBeGreaterThan(raknas);
  });

  it("ingen rad nar hela beloppet raknas med", async () => {
    const rad = raderPerKvitto(await sida()).get(HELT);
    expect(rad).toBeTruthy();
    expect(rad!.some((t) => t.endsWith("räknas med"))).toBe(false);
  });

  // Uppmätt i produktionen 2026-11-26: ett kvitto daterat före tillträdet
  // stod med "… räknas med" under sig, på båda listorna (docs/design.md,
  // "Ett kvitto före tillträdet räknas inte med någonstans").
  it("ett kvitto före tillträdet säger att det inte räknas, aldrig räknas med", async () => {
    const rad = raderPerKvitto(await sida()).get(FORE);
    expect(rad, "ingen rad för kvittot före tillträdet").toBeTruthy();
    expect(rad!.some((t) => t.endsWith("räknas med"))).toBe(false);
    expect(rad).toContain(RAKNAS_INTE_FORE_TILLTRADET);
    // ROT-raden står kvar i kvittolistan: beloppet ingår i årsrubrikens
    // summa. På översikten visas inga avdragsrader.
    if (oversikten) expect(rad!.some((t) => t.startsWith("varav"))).toBe(false);
    else expect(rad).toContain("varav ROT 9\u00a0000\u00a0kr, avgår");
  });
});

// Översiktens kvittorader sedan 2026-12-13 (docs/design.md, "Översikten, ny
// form"): inga "varav …"-rader, och "{x} räknas med" står under beloppet –
// i samma högerspalt, inte bland textraderna i mitten.
describe("startskärmens sex senaste, ny form", () => {
  function raden(dok: Document, id: string): Element {
    const a = dok.querySelector(`a[href="/kostnad/${id}?fran=/"]`);
    if (!a) throw new Error(`ingen rad för ${id} på översikten`);
    return a;
  }

  it("inga avdragsrader, och räknas med under beloppet", async () => {
    const dok = new DOMParser().parseFromString(
      renderToStaticMarkup((await Oversikt({ searchParams: Promise.resolve({}) })) as ReactElement),
      "text/html",
    );
    for (const id of [BADA, PRIVAT, ROT]) {
      const a = raden(dok, id);
      expect([...a.querySelectorAll("p")].some((p) => (p.textContent ?? "").startsWith("varav"))).toBe(false);
      const raknas = a.querySelector("[data-raknas-med]");
      expect(raknas?.textContent).toBe(await berakningensTal(id));
      // Beloppet står närmast ovanför, i samma spalt.
      const belopp = raknas!.previousElementSibling;
      expect(belopp?.textContent).toMatch(/^[\d\u00a0]+\u00a0kr$/);
    }
  });
});

// Årsrubriken räknar kvittot före tillträdet, som "Inlagt {år}" gör, och säger
// hur mycket av summan som aldrig räknas (docs/design.md, "Årsrubriken säger
// vad som inte räknas"). Uppmätt i produktionen 2026-11-26: rubriken visade
// summan utan ett ord om det.
describe("kvittolistans årsrubrik", () => {
  function rubriker(vy: unknown): Map<string, string[]> {
    const dok = new DOMParser().parseFromString(renderToStaticMarkup(vy as ReactElement), "text/html");
    const ut = new Map<string, string[]>();
    for (const s of dok.querySelectorAll("summary")) {
      const delar = [...s.querySelectorAll("span")].filter((e) => e.children.length === 0).map((e) => e.textContent ?? "");
      ut.set(delar[0] ?? "", delar);
    }
    return ut;
  }

  it("säger varav … räknas inte för året med kvittot före tillträdet, och bara där", async () => {
    const r = rubriker(await KvittolistaSida({ searchParams: Promise.resolve({}) }));
    // 40 000 kr minus 9 000 kr ROT: årsrubrikens eget mått.
    expect(r.get("2019 · 1 kvitto")).toContain("varav\u00a031\u00a0000\u00a0kr räknas\u00a0inte");
    expect(r.get("2025 · 4 kvitton")?.some((t) => t.startsWith("varav"))).toBe(false);
  });

  it("tillståndet står före ROT-raden, som på projektsidan", async () => {
    const rad = raderPerKvitto(await KvittolistaSida({ searchParams: Promise.resolve({}) })).get(FORE)!;
    expect(rad.indexOf(RAKNAS_INTE_FORE_TILLTRADET)).toBeGreaterThan(-1);
    expect(rad.indexOf(RAKNAS_INTE_FORE_TILLTRADET)).toBeLessThan(rad.findIndex((t) => t.startsWith("varav ROT")));
  });
});

// Ett kvitto daterat efter försäljningen räknas bara med ett ja på frågan om
// arbetet gjordes före försäljningen (CLAUDE.md, "Försäljningsgränsen";
// docs/design.md, "Kvittodatum utanför innehavet", 2026-12-07).
describe.each(listor)("%s, efter försäljningen", (_namn, sida) => {
  const EFTER = "d0000000-0000-4000-8000-000000000006";
  function salj(svar: boolean | null) {
    h.db.tabell("bostad").find((b) => b.id === X)!.forsaljningsdatum = datum("2025-12-01");
    kvitto(EFTER, 1_000_000, 0, null, "2025-12-10");
    h.db.tabell("kostnad").find((k) => k.id === EFTER)!.arbete_fore_forsaljning = svar;
  }

  it("obesvarat: tillståndsraden, aldrig räknas med", async () => {
    salj(null);
    const rad = raderPerKvitto(await sida()).get(EFTER);
    expect(rad, "ingen rad för kvittot efter försäljningen").toBeTruthy();
    expect(rad).toContain(DATERAT_EFTER_FORSALJNINGEN);
    expect(rad!.some((t) => t.endsWith("räknas med"))).toBe(false);
  });

  it("nej: samma rad", async () => {
    salj(false);
    expect(raderPerKvitto(await sida()).get(EFTER)).toContain(RAKNAS_INTE_EFTER_FORSALJNINGEN);
  });

  it("ja: ingen tillståndsrad", async () => {
    salj(true);
    const rad = raderPerKvitto(await sida()).get(EFTER);
    expect(rad, "ingen rad för kvittot efter försäljningen").toBeTruthy();
    expect(rad).not.toContain(RAKNAS_INTE_EFTER_FORSALJNINGEN);
  });
});
