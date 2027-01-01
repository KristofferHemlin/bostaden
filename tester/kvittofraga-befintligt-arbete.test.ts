import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Fallan i deklarationen (fynd 2, testrundan 2026-12-27, Linas resa). En
// elfaktura daterad efter forsaljningen, med svaret att arbetet gjordes fore,
// hade inget projekt. Fragan i taget ledde rakt till sorteringen, som bara kan
// skapa ett nytt arbete, och Stäng ledde tillbaka till fragan i taget – som
// genast oppnade samma sortering igen. Hon kom ut forst genom att skriva in en
// adress sjalv.
//
// Forslag A: har bostaden arbeten visar fragan svarsrutan med de arbeten som
// finns, "+ Ett nytt arbete" och "Räkna inte med det". Utan arbeten leder den
// till sorteringen som forut. Stäng i sorteringen leder till deklarationens
// checklista, aldrig till fragan i taget.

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
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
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
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({
    storage: { from: () => ({ createSignedUrl: async () => ({ data: null }), createSignedUrls: async () => ({ data: [] }) }) },
  }),
}));

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { kopplaKvittotTillProjektet } from "@/app/export/deklaration-actions";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import SvaraSida from "@/app/export/svara/[deklaration]/page";
import SvaraForHogSida from "@/app/hogar/svara/page";
import { ETT_NYTT_PROJEKT, RAD_INKOPSPRIS, RAKNA_INTE_MED } from "@/lib/deklaration-text";

const LINA = "a0000000-0000-4000-8000-0000000000d7";
const X = "b0000000-0000-4000-8000-0000000000d7";
const KOKET = "c0000000-0000-4000-8000-0000000000d7";
const KOKSKVITTO = "d0000000-0000-4000-8000-0000000000d1";
const ELFAKTURA = "d0000000-0000-4000-8000-0000000000d2";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** Linas fall: Köket med ett kvitto, och elfakturan fran efter forsaljningen
 *  utan projekt. Deklarationen ar annars klar. Utan `koket` har bostaden inga
 *  arbeten alls. */
async function seeda({ koket = true }: { koket?: boolean } = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: LINA, epost: "lina@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Sysslomansgatan 4", upplatelseform: "bostadsratt", inkopsdatum: datum("2020-03-01"),
    forsaljningsdatum: datum("2026-09-01"),
  });
  db.lagg("medlemskap", { anvandare_id: LINA, bostad_id: X, agarandel: 100 });
  if (koket) {
    db.lagg("projekt", { id: KOKET, bostad_id: X, namn: "Köket", ar: 2024, erhallet_bidrag: 0, atgardstyp: "nybyggnad", skapad_at: datum("2024-01-01") });
    db.lagg("kostnad", {
      id: KOKSKVITTO, bostad_id: X, leverantor: "Kökshuset", totalbelopp: 4_000_000,
      dokumentdatum: datum("2024-04-01"), betaldatum: datum("2024-04-01"), skapad_at: datum("2024-04-01"),
    });
    const r = db.lagg("kostnadsrad", { kostnad_id: KOKSKVITTO, artikel: "Kök", belopp: 4_000_000 });
    db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: KOKET, andel: 1 });
  }
  db.lagg("kostnad", {
    id: ELFAKTURA, bostad_id: X, leverantor: "ELFIRMAN AB", totalbelopp: 800_000,
    dokumentdatum: datum("2026-10-05"), betaldatum: datum("2026-10-05"), skapad_at: datum("2026-10-06"),
    arbete_fore_forsaljning: true,
  });
  db.lagg("kostnadsrad", { kostnad_id: ELFAKTURA, artikel: "El i köket", belopp: 800_000 });
  h.inloggad = { id: LINA, email: "lina@exempel.se" };
  await gorDeklarationenKlar(db, X, { kvitton: false });
}

const FRAGAN_I_TAGET = "/export/svara/forsaljning?av=1&kvar=1";

async function fragan(): Promise<string> {
  return renderToStaticMarkup(
    (await SvaraSida({ params: Promise.resolve({ deklaration: "forsaljning" }), searchParams: Promise.resolve({ av: "1" }) })) as ReactElement,
  );
}
async function omdirigering(anrop: () => Promise<unknown>): Promise<string | null> {
  try {
    await anrop();
    return null;
  } catch (e) {
    const m = e instanceof Error ? /^NEXT_REDIRECT (.+)$/.exec(e.message) : null;
    if (m) return m[1];
    throw e;
  }
}
const nyttArbete = (html: string): string => {
  const m = html.match(/<a[^>]*href="([^"]*)"[^>]*data-nytt-projekt=""[^>]*>/) ?? html.match(/<a[^>]*data-nytt-projekt=""[^>]*href="([^"]*)"[^>]*>/);
  if (!m) throw new Error("Länken + Ett nytt arbete finns inte");
  return m[1].replace(/&amp;/g, "&");
};
const bakat = (html: string): string => {
  // Sorteringen har en tillbakalänk i huvudet sedan 2026-12-31, i stället
  // för Stäng: flikarna syns hela vägen genom förslaget.
  const m = [...html.matchAll(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].find((x) => x[2].replace(/<[^>]+>/g, "").trim().startsWith("←"));
  if (!m) throw new Error("tillbakalänken finns inte");
  return m[1].replace(/&amp;/g, "&");
};
const fd = (v: Record<string, string>) => {
  const f = new FormData();
  for (const [k, x] of Object.entries(v)) f.set(k, x);
  return f;
};

describe("Linas elfaktura: frågan om ett osorterat kvitto när bostaden har arbeten", () => {
  it("frågan i taget öppnar inte sorteringen, utan visar Köket, ett nytt arbete och Räkna inte med det", async () => {
    await seeda();
    const html = await fragan();
    const ruta = html.match(/<form[^>]*data-kvitto-projekt=""[^>]*>([\s\S]*?)<\/form>/)?.[1];
    if (!ruta) throw new Error("svarsrutan med arbetena finns inte");
    expect(ruta).toContain(">Köket<");
    expect(ruta).toContain(`+ ${ETT_NYTT_PROJEKT}`);
    expect(html).toContain(RAKNA_INTE_MED);
    // Ett nytt arbete leder till sorteringen av just det kvittot, med fragan i
    // taget som vagen tillbaka efter svaret.
    expect(nyttArbete(html)).toBe(
      `/hogar/svara?k=${ELFAKTURA}&tillbaka=${encodeURIComponent(FRAGAN_I_TAGET)}`,
    );
  });

  it("Köket valt: kvittot räknas där, frågan är borta och deklarationen visar beloppen", async () => {
    await seeda();
    expect(await kopplaKvittotTillProjektet({}, fd({ kostnad: ELFAKTURA, projekt: KOKET }))).toEqual({ sparat: true });
    const html = renderToStaticMarkup((await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as ReactElement);
    expect(html).not.toMatch(/data-fraga="kvitto"/);
    expect(html).toContain(RAD_INKOPSPRIS);
  });

  it("tillbakalänken i sorteringen leder till checklistan, och checklistan öppnar inte sorteringen igen", async () => {
    await seeda();
    const sortering = renderToStaticMarkup(
      (await SvaraForHogSida({ searchParams: Promise.resolve({ k: ELFAKTURA, tillbaka: FRAGAN_I_TAGET }) })) as ReactElement,
    );
    expect(bakat(sortering)).toBe("/export/forsaljning");
    // Ett sparat svar leder fortfarande tillbaka till fragan i taget (docs/design.md, 2026-12-27).
    expect(sortering).toContain(`name="hogarna" value="${FRAGAN_I_TAGET.replace("&", "&amp;")}"`);
    // Checklistan stannar: ingen omdirigering, och fragan star kvar som obesvarad.
    const checklistan = renderToStaticMarkup((await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as ReactElement);
    expect(checklistan).toMatch(/<li[^>]*data-fraga="kvitto"(?![^>]*data-besvarad)[^>]*>/);
  });
});

describe("utan arbeten: som förut", () => {
  it("frågan i taget leder direkt till sorteringen av kvittot", async () => {
    await seeda({ koket: false });
    expect(await omdirigering(fragan)).toBe(`/hogar/svara?k=${ELFAKTURA}&tillbaka=${encodeURIComponent(FRAGAN_I_TAGET)}`);
  });

  it("tillbakalänken i sorteringen leder ändå till checklistan", async () => {
    await seeda({ koket: false });
    const sortering = renderToStaticMarkup(
      (await SvaraForHogSida({ searchParams: Promise.resolve({ k: ELFAKTURA, tillbaka: FRAGAN_I_TAGET }) })) as ReactElement,
    );
    expect(bakat(sortering)).toBe("/export/forsaljning");
  });
});
