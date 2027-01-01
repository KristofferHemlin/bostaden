// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { gorDeklarationenKlar } from "./_klar-deklaration";
import { REGELPARAMETRAR } from "./_hjalp";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Rättelserna efter testrundan, beslutade av Kristoffer 2026-12-27 ("Ja du kan
// rätta alla"): det som renderas, mot en falsk databas med den riktiga
// beräkningen under. Lydelserna läses ur docs/design.md, inne i provet.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  class Omdirigering extends Error {
    constructor(public url: string) {
      super(`NEXT_REDIRECT ${url}`);
    }
  }
  return {
    db: skapaFalskDatabas({ forslagForAlla: true }),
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
  useRouter: () => ({ push: () => {}, refresh: () => {}, prefetch: () => {} }),
  usePathname: () => "/export",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "bostad.test" }) }));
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

import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import FragorOmBostadenSida from "@/app/bostaden/fragor/page";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import SvaraForHogSida from "@/app/hogar/svara/page";
import KostnadSida from "@/app/kostnad/[id]/page";
import SkickSida from "@/app/forsaljning/skick/page";
import { RaderaKvittoFraga } from "@/app/kostnad/[id]/kvitto-kort";
import { samlatForeDelforsaljningen, type Underlaget } from "@/lib/deklarationer";
import { inlosenFeltext } from "@/lib/inbjudan";
import { OMBILDNING_RAD } from "@/lib/deklaration-text";

const ANNA = "a0000000-0000-4000-8000-000000000001";
const X = "b0000000-0000-4000-8000-00000000000a";
const FASAD = "c0000000-0000-4000-8000-000000000001";
const KOK = "c0000000-0000-4000-8000-000000000002";
const DEL = "e0000000-0000-4000-8000-000000000001";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const n = (t: string | null | undefined) => (t ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim();

function dom(html: string): HTMLElement {
  const d = document.createElement("div");
  d.innerHTML = html;
  return d;
}

/** Ett citat i design.md som börjar med `borjan`, utan citattecken. */
function citat(borjan: string): string {
  const design = lasDesign();
  const i = design.indexOf(`*"${borjan}`);
  if (i < 0) throw new Error(`design.md saknar citatet som börjar ${borjan}`);
  const slut = design.indexOf(`"*`, i);
  return design.slice(i + 2, slut);
}

function tabellcitat(rad: string): string {
  const m = lydelseITabellrad(lasDesign(), rad).match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`raden "${rad}" har inget citat`);
  return m[1];
}

function seeda({ upplatelseform = "fastighet" }: { upplatelseform?: "fastighet" | "bostadsratt" } = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X,
    adress: "Storgatan 1",
    upplatelseform,
    inkopsdatum: datum("2015-06-01"),
    nybyggd_vid_forvarv: upplatelseform === "bostadsratt",
    ombildning_fran_hyresratt: upplatelseform === "bostadsratt" ? true : null,
    forsta_agare: false,
    forsaljningsdatum: datum("2026-09-15"),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100, bekraftad_andel: 100 });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

function projekt(id: string, namn: string) {
  h.db.lagg("projekt", {
    id,
    bostad_id: X,
    namn,
    ar: 2025,
    erhallet_bidrag: 0, atgardstyp: "utbytt",
    battre_kvalitet: false,
    skick_forvarv: 1,
    skick_forsaljning: 4,
  });
}

function kvitto(dag: string, belopp: number, projektId: string | null, leverantor = "Målerifirman"): string {
  const k = h.db.lagg("kostnad", {
    bostad_id: X,
    leverantor,
    totalbelopp: belopp,
    dokumentdatum: datum(dag),
    betaldatum: datum(dag),
  });
  const rad = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Arbete", belopp });
  if (projektId) h.db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: projektId, andel: 1 });
  return k.id as string;
}

async function checklistan(): Promise<HTMLElement> {
  return dom(
    renderToStaticMarkup(
      (await SlutforsaljningSida({ searchParams: Promise.resolve({ fragor: "1" }) })) as ReactElement,
    ),
  );
}

describe("1. sorteringen från frågorna leder tillbaka dit hon kom från", () => {
  beforeEach(() => seeda());

  it("vägen tillbaka i adressen blir sorteringens mål, för Räkna inte med det och för ett sparat svar", async () => {
    const k = kvitto("2025-05-01", 500_000, null, "BAUHAUS");
    const tillbaka = "/export/svara/forsaljning?av=2";
    const s = dom(
      renderToStaticMarkup(
        (await SvaraForHogSida({ searchParams: Promise.resolve({ k, tillbaka }) })) as ReactElement,
      ),
    );
    const mal = [...s.querySelectorAll('input[name="hogarna"]')].map((i) => i.getAttribute("value"));
    expect(mal.length, "sorteringens formulär").toBeGreaterThan(0);
    expect(new Set(mal)).toEqual(new Set([tillbaka]));
  });

  it("i en delförsäljning vinner vägen tillbaka över delförsäljningens högar", async () => {
    h.db.lagg("agarperiod", { id: DEL, bostad_id: X, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "salde_del" });
    const k = kvitto("2023-05-01", 500_000, null, "BAUHAUS");
    const tillbaka = `/export/svara/${DEL}?av=1`;
    const s = dom(
      renderToStaticMarkup(
        (await SvaraForHogSida({ searchParams: Promise.resolve({ k, d: DEL, tillbaka }) })) as ReactElement,
      ),
    );
    const mal = [...s.querySelectorAll('input[name="hogarna"]')].map((i) => i.getAttribute("value"));
    expect(mal.length).toBeGreaterThan(0);
    expect(new Set(mal)).toEqual(new Set([tillbaka]));
  });

  it("utan vägen tillbaka är målet högarna, som förut", async () => {
    const k = kvitto("2025-05-01", 500_000, null, "BAUHAUS");
    const s = dom(renderToStaticMarkup((await SvaraForHogSida({ searchParams: Promise.resolve({ k }) })) as ReactElement));
    const mal = [...s.querySelectorAll('input[name="hogarna"]')].map((i) => i.getAttribute("value"));
    expect(mal.length).toBeGreaterThan(0);
    expect(mal.every((m) => m === "/hogar")).toBe(true);
  });
});

describe("2. en fråga som öppnas direkt har sin tillbakalänk till deklarationen, inte till frågorna", () => {
  beforeEach(() => seeda());

  it("skicket från frågorna i taget: ← Deklaration till slutförsäljningen", async () => {
    projekt(FASAD, "Fasaden");
    h.db.tabell("projekt")[0].skick_forsaljning = null;
    kvitto("2025-05-01", 1_000_000, FASAD);
    await gorDeklarationenKlar(h.db, X, { forsaljningsdatum: "2026-09-15" });
    h.db.tabell("projekt")[0].skick_forsaljning = null;
    const s = dom(
      renderToStaticMarkup(
        (await SkickSida({ searchParams: Promise.resolve({ tillbaka: "/export/svara/forsaljning?av=1" }) })) as ReactElement,
      ),
    );
    const a = [...s.querySelectorAll("a")].find((x) => n(x.textContent).startsWith("←"));
    expect(a?.getAttribute("href")).toBe("/export/forsaljning");
    // Förutsättningen: frågan om skicket står på sidan, med vägen tillbaka till frågorna.
    expect(s.querySelector('input[name="tillbaka"]')?.getAttribute("value")).toBe("/export/svara/forsaljning?av=1");
  });
});

describe("3. tillbakalänken på Frågor om bostaden säger vart den leder", () => {
  beforeEach(() => seeda());

  async function bakLank(sok: { fran?: string; tillbaka?: string }): Promise<{ href: string | null; text: string }> {
    const s = dom(renderToStaticMarkup((await FragorOmBostadenSida({ searchParams: Promise.resolve(sok) })) as ReactElement));
    const a = [...s.querySelectorAll("a")].find((x) => n(x.textContent).startsWith("←"));
    if (!a) throw new Error("sidan saknar tillbakalänk");
    return { href: a.getAttribute("href"), text: n(a.textContent) };
  }

  it("från slutförsäljningens förslag: ← Deklarationsförslag", async () => {
    expect(await bakLank({ fran: "export", tillbaka: "/export/forsaljning" })).toEqual({
      href: "/export/forsaljning",
      text: "← Deklarationsförslag",
    });
  });

  it("från en delförsäljnings förslag: ← Deklarationsförslag, till samma försäljning", async () => {
    h.db.lagg("agarperiod", { id: DEL, bostad_id: X, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "salde_del" });
    expect(await bakLank({ fran: "export", tillbaka: `/export/delforsaljning/${DEL}` })).toEqual({
      href: `/export/delforsaljning/${DEL}`,
      text: "← Deklarationsförslag",
    });
  });

  it("utan ett förslag att gå till: ← Underlag", async () => {
    expect((await bakLank({ fran: "export" })).text).toBe("← Underlag");
  });
});

describe("4. ombildningen har en egen rad i checklistan", () => {
  it("en bostadsrätt där frågan ställs: raden med svaret", async () => {
    seeda({ upplatelseform: "bostadsratt" });
    projekt(FASAD, "Fasaden");
    kvitto("2025-05-01", 1_000_000, FASAD);
    await gorDeklarationenKlar(h.db, X, { forsaljningsdatum: "2026-09-15" });
    const rad = (await checklistan()).querySelector('[data-fraga="ombildning"]');
    expect(rad, "raden om ombildningen").not.toBeNull();
    expect(n(rad!.textContent)).toContain(n(tabellcitat("Raden om ombildningen, under första ägaren")));
    expect(n(rad!.textContent)).toContain("Ja");
    expect(OMBILDNING_RAD).toBe(tabellcitat("Raden om ombildningen, under första ägaren"));
  });

  it("en fastighet: ingen sådan rad", async () => {
    seeda();
    projekt(FASAD, "Fasaden");
    kvitto("2025-05-01", 1_000_000, FASAD);
    await gorDeklarationenKlar(h.db, X, { forsaljningsdatum: "2026-09-15" });
    const s = await checklistan();
    expect(s.querySelector('[data-fraga="forsta_agaren"]'), "förutsättningen: frågan om första ägaren står där").not.toBeNull();
    expect(s.querySelector('[data-fraga="ombildning"]')).toBeNull();
  });
});

describe("7. knappen säger frågan när bara en är kvar", () => {
  beforeEach(() => {
    seeda();
    projekt(FASAD, "Fasaden");
    kvitto("2025-05-01", 1_000_000, FASAD);
  });

  async function knappen(): Promise<string> {
    const s = dom(renderToStaticMarkup((await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as ReactElement));
    const a = [...s.querySelectorAll("a")].filter((x) => /^Svara på fråg(an|orna)$/.test(n(x.textContent)));
    expect(a, `knappen bland ${[...s.querySelectorAll("a")].map((x) => n(x.textContent)).join(" | ")}`).toHaveLength(1);
    return n(a[0].textContent);
  }

  it("en fråga: Svara på frågan; två: Svara på frågorna", async () => {
    await gorDeklarationenKlar(h.db, X, { forsaljningsdatum: "2026-09-15" });
    h.db.tabell("bostad")[0].forsaljningsutgifter = null;
    expect(await knappen()).toBe(tabellcitat("Knappen med en fråga kvar"));
    h.db.tabell("bostad")[0].kopkostnader = null;
    expect(await knappen()).toBe("Svara på frågorna");
  });
});

describe("15. delförsäljningens checklista räknar kvittona fram till och med den", () => {
  it("ett kvitto efter delförsäljningen räknas inte, ett utan datum gör det, och ett projekt bara med sitt kvitto", () => {
    const k = (id: string, dag: string | null) => ({ id, dokumentdatum: dag === null ? null : datum(dag) });
    const u = {
      kostnadRader: [k("k1", "2023-05-01"), k("k2", "2024-03-01"), k("k3", "2025-01-10"), k("k4", null)],
      projektRader: [{ id: "p1" }, { id: "p2" }, { id: "p3" }],
      indata: {
        kostnader: [
          { id: "k1", rader: [{ fordelningar: [{ projekt_id: "p1" }] }] },
          { id: "k3", rader: [{ fordelningar: [{ projekt_id: "p2" }] }] },
        ],
      },
    } as unknown as Underlaget;
    // p1 har ett kvitto före, p2 bara ett efter, p3 inga kvitton alls.
    expect(samlatForeDelforsaljningen(u, "2024-03-01")).toEqual({ antalKvitton: 3, antalProjekt: 2 });
    // Ett bortvalt kvitto räknas inte (Kristoffer 2027-01-01).
    const k4 = { id: "k4", raknas_inte_med: true, rader: [] } as never;
    u.indata.kostnader.push(k4);
    expect(samlatForeDelforsaljningen(u, "2024-03-01")).toEqual({ antalKvitton: 2, antalProjekt: 2 });
  });
});

describe("17. frågan innan ett kvitto raderas säger om ett arbete försvinner med det", () => {
  beforeEach(() => seeda());

  async function forsvinnerMed(id: string): Promise<unknown> {
    const vy = await KostnadSida({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) });
    const hitta = (nod: unknown): Record<string, unknown> | null => {
      if (nod == null || typeof nod !== "object") return null;
      if (Array.isArray(nod)) {
        for (const x of nod) {
          const r = hitta(x);
          if (r) return r;
        }
        return null;
      }
      const el = nod as { type?: { name?: string }; props?: Record<string, unknown> };
      if (typeof el.type === "function" && el.type.name === "KvittoKort") return el.props ?? null;
      return hitta(el.props?.children);
    };
    const kort = hitta(vy);
    if (!kort) throw new Error("kvittots sida saknar KvittoKort");
    return (kort.lasVarden as { forsvinnerMed?: unknown }).forsvinnerMed;
  }

  it("det sista kvittot i ett arbete: arbetet nämns; ett av två: inget", async () => {
    projekt(FASAD, "Fasaden");
    projekt(KOK, "Köket");
    const ensam = kvitto("2025-05-01", 1_000_000, FASAD);
    const ettAvTva = kvitto("2025-05-02", 200_000, KOK);
    kvitto("2025-05-03", 300_000, KOK);
    expect(await forsvinnerMed(ensam)).toEqual(["Fasaden"]);
    expect(await forsvinnerMed(ettAvTva)).toEqual([]);
  });

  it("lydelsen står i design.md, med och utan arbetet", () => {
    const text = (forsvinner: string[]) =>
      n(dom(renderToStaticMarkup(createElementFor(forsvinner))).querySelector("#bekrafta-kvitto-text")?.textContent);
    expect(text(["Fasaden"])).toBe(citat("Ta bort kvittot och alla dess bilagor? Arbetet"));
    expect(text([])).toBe(citat("Ta bort kvittot och alla dess bilagor? Det går"));
  });
});

function createElementFor(forsvinnerMed: string[]): ReactElement {
  return RaderaKvittoFraga({ kostnadId: "k1", forsvinnerMed, action: () => {}, raderar: false, onAvbryt: () => {} });
}

describe("19. fel adress säger att adressen måste vara exakt", () => {
  it("beskedet är design.md:s", () => {
    expect(inlosenFeltext("fel_adress", "doris@exempel.se")).toBe(citat("Inbjudan gäller doris@exempel.se"));
  });
});
