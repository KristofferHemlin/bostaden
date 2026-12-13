// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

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
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }), signOut: async () => ({ error: null }) },
  }),
}));

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import OversiktSida from "@/app/page";
import { deklarationensRubrik } from "@/lib/deklaration-text";

const design = () => readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
function ur(monster: RegExp): string {
  const m = design().match(monster);
  if (!m) throw new Error(`design.md saknar ${monster}`);
  return m[1];
}
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const ANNA = "a0000000-0000-4000-8000-0000000000d1";
const BOSTAD = "b0000000-0000-4000-8000-0000000000d1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda(bostad: { kopeskilling: bigint; agarandel: number }) {
  h.db.nollstall();
  for (const r of REGELPARAMETRAR) h.db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  h.db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  h.db.lagg("bostad", {
    id: BOSTAD, adress: "Storgatan 1", kopeskilling: bostad.kopeskilling, upplatelseform: "fastighet",
    tilltradesdatum: datum("2019-06-01"), nybyggd_vid_forvarv: false,
  });
  h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: BOSTAD, agarandel: bostad.agarandel });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

function ettKvitto() {
  const k = h.db.lagg("kostnad", { bostad_id: BOSTAD, leverantor: "Beijer Bygg", totalbelopp: 120000, dokumentdatum: datum("2025-05-02"), betaldatum: datum("2025-05-02") });
  h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp: 120000 });
}

async function startsidan(): Promise<string> {
  return renderToStaticMarkup((await OversiktSida({ searchParams: Promise.resolve({}) })) as ReactElement);
}

// ---------------------------------------------------------------------------
// Startsidans kort för en deklaration med frågor kvar (docs/design.md,
// "Startsidans kort för deklarationer", 2026-12-10, och "Översikten, ny
// form", 2026-12-13). Lydelserna läses ur design.md.
// ---------------------------------------------------------------------------

describe("startsidans kort för en deklaration med frågor kvar", () => {
  const lydelse = (var_: string) => ur(new RegExp(`\\| ${esc(var_)} \\| \\*"([^"]+)"\\* \\|`));

  /** Kortets sektion, eller null. */
  function deklkort(html: string): HTMLElement | null {
    const div = document.createElement("div");
    div.innerHTML = html;
    return div.querySelector<HTMLElement>('[data-startsidans-deklaration="slut"]');
  }
  const ren = (t: string | null | undefined) => (t ?? "").replace(/[  ]/g, " ").trim();

  async function saldBostadsratt(fyllIn: boolean) {
    seeda({ kopeskilling: 200_000_000n, agarandel: 100 });
    ettKvitto();
    const b = h.db.tabell("bostad")[0];
    b.upplatelseform = "bostadsratt";
    b.ombildning_fran_hyresratt = false;
    if (fyllIn) await gorDeklarationenKlar(h.db, BOSTAD);
    else {
      b.forsaljningsdatum = datum("2026-12-01");
      b.forsaljningspris = 300_000_000n;
    }
  }

  it("ett osålt hem har inget sådant kort", async () => {
    seeda({ kopeskilling: 200_000_000n, agarandel: 100 });
    ettKvitto();
    expect(deklkort(await startsidan())).toBeNull();
  });

  it("rubrik, läge, raden under, högst tre frågor med Svara och sedan Alla frågor", async () => {
    await saldBostadsratt(false);
    // Fler än tre frågor kvar: utgifterna, köpkostnaderna och två kvitton
    // daterade efter försäljningen. Fonderna och tillskotten var två av dem
    // fram till 2026-12-11.
    const p = h.db.lagg("projekt", { bostad_id: BOSTAD, namn: "Altan", ar: 2026, atgardstyp: "nybyggnad" });
    for (const dag of ["2026-12-05", "2026-12-06"]) {
      const efter = h.db.lagg("kostnad", { bostad_id: BOSTAD, leverantor: "Bygg AB", totalbelopp: 50000, dokumentdatum: datum(dag), betaldatum: datum(dag), arbete_fore_forsaljning: null });
      const rad = h.db.lagg("kostnadsrad", { kostnad_id: efter.id, artikel: "Virke", belopp: 50000 });
      h.db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: p.id, andel: 1 });
    }
    const k = deklkort(await startsidan());
    if (!k) throw new Error("kortet saknas");
    // Samma rubrik som listan över deklarationer.
    expect(ren(k.querySelector("h2")?.textContent)).toBe(deklarationensRubrik({ slag: "slut", ar: 2026 }));
    expect(ren(k.querySelector("h2 + span")?.textContent)).toMatch(/^\d+ frågor kvar$/);
    // Framstegsraden (docs/design.md, "Översikten, ny form", 2026-12-13):
    // "{n} av {m} besvarade." före raden under rubriken.
    const kvar = Number(ren(k.querySelector("h2 + span")?.textContent).match(/^(\d+)/)![1]);
    const mall = ur(/visar det framstegslinjen, "([^"]+)"/);
    expect(mall.endsWith(lydelse("Startsidans rad under rubriken"))).toBe(true);
    const framsteg = ren(k.querySelector("p")?.textContent).match(
      new RegExp(`^${esc(mall).replace("\\{n\\}", "(\\d+)").replace("\\{m\\}", "(\\d+)")}$`),
    );
    if (!framsteg) throw new Error(`framstegsraden följer inte mallen: ${ren(k.querySelector("p")?.textContent)}`);
    expect(Number(framsteg[2]) - Number(framsteg[1])).toBe(kvar);
    const rader = [...k.querySelectorAll("[data-startsidans-fraga]")];
    expect(rader.length).toBe(3);
    const svara = ur(/högst tre frågor med "([^"]+)"/);
    for (const r of rader) expect(ren(r.querySelector("a > span:last-child")?.textContent)).toBe(svara);
    const alla = k.querySelector<HTMLAnchorElement>("[data-startsidans-alla] a");
    expect(ren(alla?.textContent)).toBe(lydelse("Startsidans sista rad vid fler än tre"));
    expect(alla?.getAttribute("href")).toBe("/export/forsaljning");
    expect(k.textContent).not.toMatch(/\d kr/);
  });

  // Ordningen sedan 2026-12-13 (docs/design.md, "Översikten, ny form"):
  // deklarationer med frågor kvar först, sedan nästa steg, sist mina
  // väntande inbjudningar. Tre kort: de två första syns, kompakta, och den
  // tredje står i den samlade raden. Till 2026-12-13 stod deklarationen efter
  // kortet om ägarandelen.
  it("står först, före nästa steg och före den väntande inbjudan", async () => {
    await saldBostadsratt(false);
    h.db.tabell("medlemskap")[0].agarandel = null;
    h.db.lagg("inbjudan", {
      bostad_id: BOSTAD, epost: "doris@exempel.se", status: "utestaende", andel: 50, inbjuden_av: ANNA,
      skapad_at: new Date("2026-12-01T10:00:00Z"), token: "t",
    });
    const html = await startsidan();
    const dekl = html.indexOf("data-startsidans-deklaration");
    const fragekort = html.indexOf("data-fragekort");
    const inbjudan = html.indexOf("Doris har inte svarat");
    for (const [namn, plats] of [["deklarationskortet", dekl], ["frågekortet", fragekort], ["den samlade raden om inbjudan", inbjudan]] as const) {
      if (plats < 0) throw new Error(`${namn} hittades inte på startsidan`);
    }
    expect(dekl).toBeLessThan(fragekort);
    expect(fragekort).toBeLessThan(inbjudan);
  });

  it("försvinner när deklarationen är klar", async () => {
    await saldBostadsratt(true);
    expect(deklkort(await startsidan())).toBeNull();
  });
});
