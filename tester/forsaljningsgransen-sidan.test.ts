import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Frågan om arbetet gjordes före försäljningen, renderad i slutförsäljningens
// checklista (CLAUDE.md, "Försäljningsgränsen"; docs/design.md, "Kvittodatum
// utanför innehavet", beslutat 2026-12-07). Lydelserna prövas mot design.md i
// forsaljningsgransen.test.ts; här prövas att sidan visar frågan, att inga
// belopp visas förrän den är besvarad, och att svaret räknar.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas({ forslagForAlla: true }), inloggad: null as { id: string; email: string } | null };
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
import { sparaArbeteForeForsaljningen } from "@/app/export/deklaration-actions";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import SvaraSida from "@/app/export/svara/[deklaration]/page";
import { ARBETE_FORE_FORSALJNINGEN_HJALP, RAD_INKOPSPRIS } from "@/lib/deklaration-text";

const ANNA = "a0000000-0000-4000-8000-0000000000d1";
const X = "b0000000-0000-4000-8000-0000000000d1";
const P = "c0000000-0000-4000-8000-0000000000d1";
const FASADEN = "d0000000-0000-4000-8000-0000000000d1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

async function seeda(svar: boolean | null) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X,
    adress: "Storgatan 1",
    upplatelseform: "fastighet",
    inkopsdatum: datum("2019-06-01"),
    forsaljningsdatum: datum("2026-09-01"),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", { id: P, bostad_id: X, namn: "Fasaden", ar: 2026, erhallet_bidrag: 0, atgardstyp: "nybyggnad" });
  db.lagg("kostnad", {
    id: FASADEN,
    bostad_id: X,
    leverantor: "Målarfirman",
    anteckning: "Målade om hela fasaden mot gatan och gaveln mot grannen",
    totalbelopp: 1_000_000,
    dokumentdatum: datum("2026-09-10"),
    betaldatum: datum("2026-09-10"),
  });
  const rad = db.lagg("kostnadsrad", { kostnad_id: FASADEN, artikel: "Fasadmålning", belopp: 1_000_000 });
  db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: P, andel: 1 });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
  await gorDeklarationenKlar(db, X);
  // gorDeklarationenKlar svarar ja; provet sätter sitt eget svar.
  db.tabell("kostnad")[0].arbete_fore_forsaljning = svar;
}

async function sidan(): Promise<{ html: string; text: string }> {
  const html = renderToStaticMarkup((await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as ReactElement);
  const text = html.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/[  ]/g, " ").replace(/\|+/g, "|");
  return { html, text };
}

/** En fraga i taget (docs/design.md, "Checklistan", 2026-12-16): fragan
 *  besvaras dar sedan 2026-12-16, inte pa checklistans rad. */
async function svaraSidan(): Promise<{ html: string; text: string }> {
  const html = renderToStaticMarkup(
    (await SvaraSida({ params: Promise.resolve({ deklaration: "forsaljning" }), searchParams: Promise.resolve({}) })) as ReactElement,
  );
  const text = html.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/[  ]/g, " ").replace(/\|+/g, "|");
  return { html, text };
}

const fd = (v: Record<string, string>) => {
  const f = new FormData();
  for (const [k, x] of Object.entries(v)) f.set(k, x);
  return f;
};

describe("kvittot efter försäljningen i checklistan", () => {
  it("obesvarat: frågan i checklistan och i en fråga i taget, med meningen och Ja och Nej, och inga belopp", async () => {
    await seeda(null);
    const { html, text } = await sidan();
    expect(html).toMatch(/<li[^>]*data-fraga="arbete_fore_forsaljning"(?![^>]*data-besvarad)[^>]*>/);
    // Leverantör, belopp och datum – aldrig anteckningen (design.md, "Frågan på raden i checklistan").
    expect(text).toContain("|Målarfirman, 10 000 kr, 2026-09-10: gjordes arbetet innan du sålde?|");
    expect(text).not.toContain("Målade om hela fasaden");
    expect(text, "inga belopp").not.toContain(RAD_INKOPSPRIS);
    const fragan = await svaraSidan();
    expect(fragan.html).toContain('data-en-fraga="efter-');
    expect(fragan.text).toContain("|Målarfirman, 10 000 kr, 2026-09-10: gjordes arbetet innan du sålde?|");
    // Anteckningen star pa en egen rad under fragan, aldrig i den (2027-01-01).
    expect(fragan.html).toMatch(/<\/h1><form[^>]*>(<input[^>]*>)*<p data-kvittots-anteckning=""[^>]*>Målade om hela fasaden mot gatan och gaveln mot grannen<\/p>/);
    expect(fragan.text).toContain(`|${ARBETE_FORE_FORSALJNINGEN_HJALP}|`);
    expect(fragan.html).toContain('data-svar="arbete_fore_forsaljning"');
    expect(fragan.text).toContain("|Ja|");
    expect(fragan.text).toContain("|Nej|");
  });

  it("utan leverantör är anteckningen namnet i frågan, och står inte en gång till", async () => {
    await seeda(null);
    h.db.tabell("kostnad")[0].leverantor = null;
    const { html, text } = await svaraSidan();
    expect(text).toContain("|Målade om hela fasaden mot gatan och gaveln mot grannen, 10 000 kr, 2026-09-10: gjordes arbetet innan du sålde?|");
    expect(html).not.toContain("data-kvittots-anteckning");
  });

  it("svaret ja sparas, frågan är besvarad och fasaden räknas: 10 000 kr på sida 1", async () => {
    await seeda(null);
    expect(await sparaArbeteForeForsaljningen({}, fd({ kostnad: FASADEN, arbete_fore_forsaljning: "ja" }))).toEqual({
      sparat: true,
    });
    expect(h.db.tabell("kostnad")[0].arbete_fore_forsaljning).toBe(true);
    const { text } = await sidan();
    expect(text).toContain(RAD_INKOPSPRIS);
    expect(text).toContain("|10 000 kr|");
  });

  it("svaret nej: frågan är besvarad, och fasaden räknas inte", async () => {
    await seeda(false);
    const { html, text } = await sidan();
    expect(html).not.toMatch(/data-fraga="arbete_fore_forsaljning"(?![^>]*data-besvarad)/);
    expect(text).toContain(RAD_INKOPSPRIS);
    expect(text).not.toContain("|10 000 kr|");
  });

  it("ett svar som inte är ja eller nej avvisas", async () => {
    await seeda(null);
    expect(await sparaArbeteForeForsaljningen({}, fd({ kostnad: FASADEN, arbete_fore_forsaljning: "kanske" }))).toEqual({
      fel: "Välj Ja eller Nej.",
    });
    expect(h.db.tabell("kostnad")[0].arbete_fore_forsaljning).toBeNull();
  });
});
