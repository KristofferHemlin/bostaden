import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Skickfrågan vid slutförsäljningen ställs bara för projekt som räknas
// (CLAUDE.md, "Deklarationerna", beslutat av Kristoffer 2026-12-07), på de
// tre ställen som frågar: skickflödet, försäljningsflödets ordning och
// deklarationens checklista. Fyndet från resa 2 i produktionen: Hammartallen
// frågade om skicket för en reparation utanför femårsfönstret.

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
  usePathname: () => "/forsaljning/skick",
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

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { markeraSald } from "@/app/forsaljning/actions";
import SkickSida from "@/app/forsaljning/skick/page";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import { RAD_INKOPSPRIS } from "@/lib/deklaration-text";

const ANNA = "a0000000-0000-4000-8000-0000000000e1";
const X = "b0000000-0000-4000-8000-0000000000e1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** Ett utbyte, liknande kvalitet, med ett kvitto på 20 000 kr. */
function utbyte(namn: string, dag: string) {
  const { db } = h;
  const p = db.lagg("projekt", {
    bostad_id: X, namn, ar: Number(dag.slice(0, 4)), atgardstyp: "utbytt", battre_kvalitet: false, skick_forvarv: 1,
  });
  const k = db.lagg("kostnad", {
    bostad_id: X, leverantor: namn, totalbelopp: 2_000_000, dokumentdatum: datum(dag), betaldatum: datum(dag),
  });
  const rad = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: namn, belopp: 2_000_000 });
  db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: p.id, andel: 1 });
  return p;
}

/** Tillträde 2018, försäljning 2026-09-15: femårsfönstret är 2021–2026. */
function seeda({ inom = true, sald = true }: { inom?: boolean; sald?: boolean } = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", tilltradesdatum: datum("2018-06-01"),
    nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: false,
    ...(sald ? { forsaljningsdatum: datum("2026-09-15") } : {}),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100, bekraftad_andel: 100 });
  if (inom) utbyte("Nya fönster", "2024-05-01");
  utbyte("Gamla fasaden", "2019-05-01");
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

async function omdirigeringFran(anrop: () => Promise<unknown>): Promise<string | null> {
  try {
    await anrop();
    return null;
  } catch (e) {
    if (e instanceof h.Omdirigering) return e.url;
    throw e;
  }
}

const text = (html: string) => html.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/\|+/g, "|");

describe("skickflödet frågar bara om det som räknas", () => {
  it("visar reparationen inom fönstret, inte den utanför", async () => {
    seeda();
    const t = text(renderToStaticMarkup((await SkickSida({ searchParams: Promise.resolve({}) })) as ReactElement));
    expect(t).toContain("|Nya fönster|");
    expect(t).not.toContain("Gamla fasaden");
    expect(t, "räknaren räknar bara det som frågas").toContain("|1 av 1|");
  });

  it("med bara en reparation utanför fönstret finns inget att bedöma", async () => {
    seeda({ inom: false });
    // Nästa steg är underlaget, så sidan stannar på sitt slut i stället för
    // att gå vidare (src/app/forsaljning/skick/page.tsx).
    const t = text(renderToStaticMarkup((await SkickSida({ searchParams: Promise.resolve({}) })) as ReactElement));
    expect(t).not.toContain("Gamla fasaden");
    expect(t).not.toContain("av 1|");
  });

  it("markera som såld hoppar över skicket när inget räknas", async () => {
    seeda({ inom: false, sald: false });
    const f = new FormData();
    f.set("forsaljningsdatum", "2026-09-15");
    f.set("forsaljningspris", "");
    expect(await omdirigeringFran(() => markeraSald({}, f))).toBe("/export");
  });

  it("markera som såld går till skicket när något räknas", async () => {
    seeda({ sald: false });
    const f = new FormData();
    f.set("forsaljningsdatum", "2026-09-15");
    f.set("forsaljningspris", "");
    expect(await omdirigeringFran(() => markeraSald({}, f))).toBe("/forsaljning/skick");
  });
});

describe("deklarationens checklista", () => {
  it("en reparation utanför fönstret utan skick hindrar inte beloppen", async () => {
    seeda();
    await gorDeklarationenKlar(h.db, X);
    // Skicket för fasaden är obesvarat, som i produktionen.
    for (const p of h.db.tabell("projekt")) if (p.namn === "Gamla fasaden") p.skick_forsaljning = null;
    const html = renderToStaticMarkup(
      (await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as ReactElement,
    );
    expect(html).not.toMatch(/data-fraga="skick"(?![^>]*data-besvarad)/);
    expect(text(html)).toContain(RAD_INKOPSPRIS);
  });

  it("en reparation inom fönstret utan skick är en obesvarad fråga", async () => {
    seeda();
    await gorDeklarationenKlar(h.db, X);
    for (const p of h.db.tabell("projekt")) if (p.namn === "Nya fönster") p.skick_forsaljning = null;
    const html = renderToStaticMarkup(
      (await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as ReactElement,
    );
    expect(html).toMatch(/data-fraga="skick"(?![^>]*data-besvarad)/);
    expect(text(html)).not.toContain(RAD_INKOPSPRIS);
  });
});

// Hjälptexten till skicket vid försäljningen (docs/design.md, beslutat av
// Kristoffer 2026-12-07): med fler än en medlem är svaret ovan inte hennes,
// och hon köpte kanske ett annat år än den som svarade.
describe("hjälptexten i skickflödet", () => {
  function lydelse(rad: string): string {
    const cell = lydelseITabellrad(lasDesign(), rad);
    const m = cell.match(/^\*"(.+)"\*$/);
    if (!m) throw new Error(`tabellraden "${rad}" är inget citat: ${cell}`);
    return m[1];
  }
  const ENSAM = "Hjälptexten till skicket vid försäljningen, ensam ägare";
  const FLERA = "Hjälptexten till skicket vid försäljningen, flera ägare";

  it("ensam ägare: när du köpte bostaden, som förut", async () => {
    seeda();
    const t = text(renderToStaticMarkup((await SkickSida({ searchParams: Promise.resolve({}) })) as ReactElement));
    expect(t).toContain(`|${lydelse(ENSAM)}|`);
    expect(t).not.toContain(lydelse(FLERA));
  });

  it("flera ägare: före arbetet, och svaret gäller alla", async () => {
    seeda();
    h.db.lagg("anvandare", { id: "a0000000-0000-4000-8000-0000000000e2", epost: "ali@exempel.se" });
    for (const m of h.db.tabell("medlemskap")) m.agarandel = 50;
    h.db.lagg("medlemskap", {
      anvandare_id: "a0000000-0000-4000-8000-0000000000e2", bostad_id: X, agarandel: 50, bekraftad_andel: 50,
    });
    const t = text(renderToStaticMarkup((await SkickSida({ searchParams: Promise.resolve({}) })) as ReactElement));
    expect(t).toContain(`|${lydelse(FLERA)}|`);
    expect(t).not.toContain(lydelse(ENSAM));
  });
});

// "Ändra svaren" (docs/design.md, "Checklistan", beslutat av Kristoffer
// 2026-12-07): allt är besvarat, så knappen längst ned är en länk tillbaka
// till beloppen. Med frågor kvar står en lugn rad i stället, sedan 2026-12-16
// (design.md, "Ingen avstängd knapp").
describe("knappen längst ned i checklistan", () => {
  function lydelse(rad: string): string {
    const cell = lydelseITabellrad(lasDesign(), rad);
    const m = cell.match(/^\*"(.+)"\*$/);
    if (!m) throw new Error(`tabellraden "${rad}" är inget citat: ${cell}`);
    return m[1];
  }
  const AVSTANGD = "Raden när en fråga återstår";
  const BESVARAT = "Knappen till beloppen, allt besvarat";

  it("i Ändra svaren: en länk till beloppen", async () => {
    seeda();
    await gorDeklarationenKlar(h.db, X);
    const html = renderToStaticMarkup(
      (await SlutforsaljningSida({ searchParams: Promise.resolve({ fragor: "1" }) })) as ReactElement,
    );
    // Länken med exakt den texten, och dess adress.
    const lankar = [...html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].filter((m) => m[2] === lydelse(BESVARAT));
    expect(lankar.map((m) => m[1]), `ingen länk "${lydelse(BESVARAT)}"`).toEqual(["/export/forsaljning"]);
    expect(text(html)).not.toContain(lydelse(AVSTANGD));
  });

  it("med en fråga kvar: raden om när beloppen räknas fram, ingen knapp", async () => {
    seeda();
    await gorDeklarationenKlar(h.db, X);
    for (const p of h.db.tabell("projekt")) if (p.namn === "Nya fönster") p.skick_forsaljning = null;
    const html = renderToStaticMarkup(
      (await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as ReactElement,
    );
    expect(text(html)).toContain(`|${lydelse(AVSTANGD)}|`);
    expect(text(html)).not.toContain(lydelse(BESVARAT));
  });
});
