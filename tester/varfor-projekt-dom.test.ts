// @vitest-environment jsdom
// Varför projekt, och knuffen från deklarationen (docs/design.md, avsnittet
// med samma namn, beslutat av Kristoffer 2026-12-18). Ett kvitto utan projekt
// räknas inte med (CLAUDE.md, "Kvittona efter försäljningen"), och texterna
// säger det: kortet om kvitton utan projekt, projektlistans tomläge, och på
// deklarationssidan före försäljningen en mening i stället för den streckade
// rutan, och en knuff till projekt.
//
// Den väntade texten läses ur design.md, inne i provet. Provet renderar
// sidorna och läser elementens hela text (CLAUDE.md, "Tester").

import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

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
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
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
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }), signOut: async () => ({ error: null }) },
  }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({
    createSignedUrl: vi.fn(async () => ({ data: { signedUrl: "https://x/y" }, error: null })),
    createSignedUrls: vi.fn(async () => ({ data: [], error: null })),
  }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import OversiktSida from "@/app/page";
import KvittolistaSida from "@/app/kostnad/page";
import ProjektlistaSida from "@/app/projekt/page";
import DeklarationSida from "@/app/export/page";
import { RUTA_SAMMA_DAG } from "@/lib/deklaration-text";

const AVSNITT = "### Varför projekt, och knuffen från deklarationen";

/** En lydelse ur avsnittets tabell. Faller med namn om något saknas. */
function lydelse(var_: string): string {
  const design = lasDesign();
  const start = design.indexOf(AVSNITT);
  if (start < 0) throw new Error(`design.md saknar avsnittet ${AVSNITT}`);
  const slut = design.indexOf("\n### ", start + AVSNITT.length);
  const cell = lydelseITabellrad(design.slice(start, slut < 0 ? undefined : slut), var_);
  const m = cell.match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`raden "${var_}" i ${AVSNITT} har ingen citerad text`);
  return m[1];
}

const ren = (t: string | null | undefined) => (t ?? "").replace(/[  ]/g, " ").replace(/\s+/g, " ").trim();

const ANNA = "a0000000-0000-4000-8000-0000000000f1";
const DORIS = "a0000000-0000-4000-8000-0000000000f2";
const X = "b0000000-0000-4000-8000-0000000000f1";
const P = "c0000000-0000-4000-8000-0000000000f1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

let n = 0;
const stampel = () => new Date(Date.UTC(2025, 0, 1, 0, 0, ++n));

function seeda({ delad = false, sald = false, projekt = false } = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Exempelgatan 1", upplatelseform: "fastighet", tilltradesdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false, forsta_agare: false, kopeskilling: 270_000_000n,
    ...(sald ? { forsaljningsdatum: datum("2026-09-15") } : {}),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: delad ? 50 : 100 });
  if (delad) {
    db.lagg("anvandare", { id: DORIS, epost: "doris@exempel.se" });
    db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 50 });
  }
  if (projekt) db.lagg("projekt", { id: P, bostad_id: X, namn: "Nytt badrum", ar: 2025, atgardstyp: "nybyggnad" });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

/** Ett ifyllt kvitto. `projekt` kopplar dess rad till badrummet. */
function kvitto({ projekt = false, arkiverad = false, raknasInte = false } = {}) {
  const k = h.db.lagg("kostnad", {
    bostad_id: X, leverantor: "Beijer Bygg", totalbelopp: 120_000, arkiverad,
    ...(raknasInte ? { raknas_inte_med: true } : {}),
    dokumentdatum: datum("2025-05-02"), betaldatum: datum("2025-05-02"), skapad_at: stampel(),
  });
  const rad = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp: 120_000 });
  if (projekt) h.db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: P, andel: 1 });
}
/** Ett tomt utkast: varken bilaga eller fält – finns inte för henne. */
function tomtUtkast() {
  h.db.lagg("kostnad", { bostad_id: X, totalbelopp: null, skapad_at: stampel() });
}

async function sida(vy: unknown): Promise<HTMLElement> {
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup((await vy) as ReactElement);
  return div;
}
const deklarationen = () => sida(DeklarationSida());

/** Kortets mening: det enda stycket under rubriken i kortet. */
function kortetsRad(s: HTMLElement, data: string): string {
  const kort = s.querySelector(`[${data}]`);
  if (!kort) throw new Error(`sidan saknar [${data}]`);
  const rader = kort.querySelectorAll("p");
  if (rader.length !== 1) throw new Error(`[${data}] har ${rader.length} stycken, väntade ett`);
  return ren(rader[0].textContent);
}

describe("kortet om kvitton utan projekt säger att de inte räknas med", () => {
  it("kvittolistan har den långa meningen", async () => {
    seeda();
    kvitto();
    kvitto();
    const s = await sida(KvittolistaSida({ searchParams: Promise.resolve({}) }));
    expect(kortetsRad(s, "data-kvitton-utan-projekt")).toBe(
      lydelse("Kortet om kvitton utan projekt, kvittolistan och översikten"),
    );
  });

  it("översikten har den långa meningen", async () => {
    seeda();
    kvitto();
    kvitto();
    const s = await sida(OversiktSida({ searchParams: Promise.resolve({}) }));
    expect(kortetsRad(s, "data-kvitton-utan-projekt")).toBe(
      lydelse("Kortet om kvitton utan projekt, kvittolistan och översikten"),
    );
  });

  it("projektlistan har den korta meningen", async () => {
    seeda();
    kvitto();
    kvitto();
    const s = await sida(ProjektlistaSida());
    expect(kortetsRad(s, "data-kvitton-utan-projekt")).toBe(lydelse("Kortet om kvitton utan projekt, projektlistan"));
  });

  it("projektlistans tomläge säger vad frågorna avgör", async () => {
    seeda();
    const s = await sida(ProjektlistaSida());
    const stycken = [...s.querySelectorAll("p")].map((p) => ren(p.textContent));
    expect(stycken).toContain(lydelse("Projektlistans tomläge, meningen om frågorna"));
  });
});

describe("deklarationen före försäljningen", () => {
  function meningen(s: HTMLElement): string | null {
    return ren(s.querySelector("[data-ingen-deklaration]")?.textContent) || null;
  }

  it("ensam ägare: meningen i du-form, utan streckad ruta", async () => {
    seeda({ projekt: true });
    kvitto({ projekt: true });
    const s = await deklarationen();
    expect(meningen(s)).toBe(lydelse("Deklarationen före försäljningen, ensam ägare"));
    expect(s.querySelector("[data-deklarationsruta]")).toBeNull();
  });

  it("delägare som köpte samma dag: meningen i ni-form, och inte rutan om att svara för båda", async () => {
    seeda({ delad: true, projekt: true });
    kvitto({ projekt: true });
    const s = await deklarationen();
    expect(meningen(s)).toBe(lydelse("Deklarationen före försäljningen, delägare"));
    expect(s.querySelector("[data-deklarationsruta]")).toBeNull();
    expect(s.textContent).not.toContain(RUTA_SAMMA_DAG);
  });

  it("efter försäljningen står rutan om att svara för båda kvar, och ingen mening om att inget är sålt", async () => {
    seeda({ delad: true, sald: true, projekt: true });
    kvitto({ projekt: true });
    const s = await deklarationen();
    // Förutsättningen: det finns en deklaration att visa.
    expect(s.querySelector("[data-deklaration]")).not.toBeNull();
    expect(ren(s.querySelector("[data-deklarationsruta]")?.textContent)).toBe(RUTA_SAMMA_DAG);
    expect(meningen(s)).toBeNull();
    expect(s.querySelector("[data-knuff-projekt]")).toBeNull();
  });

  function knuffen(s: HTMLElement) {
    const k = s.querySelector<HTMLAnchorElement>("[data-knuff-projekt]");
    if (!k) return null;
    const rubrik = k.querySelectorAll("h2");
    const rad = k.querySelectorAll("p");
    if (rubrik.length !== 1 || rad.length !== 1) throw new Error("knuffen ska ha en rubrik och ett stycke");
    return { href: k.getAttribute("href"), rubrik: ren(rubrik[0].textContent), rad: ren(rad[0].textContent) };
  }

  it("två kvitton utan projekt ger knuffen i plural, före Det du har samlat, till samma mål som kortet", async () => {
    seeda({ projekt: true });
    kvitto();
    kvitto();
    kvitto({ projekt: true });
    // Räknas inte: arkiverat, svaret "Räkna inte med det", tomt utkast.
    kvitto({ arkiverad: true });
    kvitto({ raknasInte: true });
    tomtUtkast();
    const s = await deklarationen();
    expect(knuffen(s)).toEqual({
      href: "/projekt/nytt",
      rubrik: lydelse("Knuffen på deklarationen, rubrik, flera, exempel"),
      rad: lydelse("Knuffen på deklarationen, flera"),
    });
    const html = s.innerHTML;
    const knuff = html.indexOf("data-knuff-projekt");
    const samlat = html.indexOf("data-samlat");
    if (knuff < 0 || samlat < 0) throw new Error("sidan saknar knuffen eller Det du har samlat");
    expect(knuff).toBeLessThan(samlat);
  });

  it("ett kvitto utan projekt ger knuffen i singular", async () => {
    seeda({ projekt: true });
    kvitto();
    kvitto({ projekt: true });
    const s = await deklarationen();
    expect(knuffen(s)).toEqual({
      href: "/projekt/nytt",
      rubrik: lydelse("Knuffen på deklarationen, rubrik, ett kvitto"),
      rad: lydelse("Knuffen på deklarationen, ett kvitto"),
    });
  });

  it("ingen knuff när varje kvitto hör till ett projekt, eller är arkiverat eller inte räknas med", async () => {
    seeda({ projekt: true });
    kvitto({ projekt: true });
    kvitto({ arkiverad: true });
    kvitto({ raknasInte: true });
    const s = await deklarationen();
    // Förutsättningen: sidan visar det hon samlat.
    expect(s.querySelector("[data-samlat]")).not.toBeNull();
    expect(s.querySelector("[data-knuff-projekt]")).toBeNull();
  });
});
