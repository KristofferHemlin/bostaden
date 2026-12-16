import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Kvittona efter försäljningen, renderade (CLAUDE.md, "Kvittona efter
// försäljningen", beslutat av Kristoffer 2026-12-16): Villagatans fall – ett
// kvitto utan projekt – är en fråga i deklarationen, inga belopp visas förrän
// den har ett svar, och svaret ändrar inga tal. Lydelserna prövas mot
// design.md i kvittofragor-lydelser.test.ts.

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
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "bostad.test" }) }));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  lagringsklient: () => ({
    storage: { from: () => ({ createSignedUrl: async () => ({ data: null }), createSignedUrls: async () => ({ data: [] }) }) },
  }),
}));

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { kopplaKvittotTillProjektet, sparaRaknasInteMed } from "@/app/export/deklaration-actions";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import SvaraSida from "@/app/export/svara/[deklaration]/page";
import KostnadSida from "@/app/kostnad/[id]/page";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { slutforsaljningensTal } from "@/lib/slutforsaljningens-tal";
import {
  HOR_INTE_TILL_NAGOT_PROJEKT,
  RAD_INKOPSPRIS,
  RAKNA_INTE_MED,
  RAKNA_MED_DET_IGEN,
  RAKNAS_INTE_MED,
  VAD_GALLDE_KVITTOT,
} from "@/lib/deklaration-text";

const ANNA = "a0000000-0000-4000-8000-0000000000e1";
const X = "b0000000-0000-4000-8000-0000000000e1";
const FONSTREN = "c0000000-0000-4000-8000-0000000000e1";
const SNICKERI = "d0000000-0000-4000-8000-0000000000e1";
const FONSTERKVITTO = "d0000000-0000-4000-8000-0000000000e2";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** Villagatans fall: ett projekt med ett kvitto, och Snickeri Nord utan
 *  projekt – 50 287,50 kr med 6 480 kr ROT. Deklarationen är annars klar. */
async function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X,
    adress: "Villagatan 1",
    upplatelseform: "fastighet",
    tilltradesdatum: datum("2019-06-01"),
    forsaljningsdatum: datum("2026-09-01"),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", { id: FONSTREN, bostad_id: X, namn: "Fönstren", ar: 2025, atgardstyp: "nybyggnad", skapad_at: datum("2025-01-01") });
  db.lagg("kostnad", {
    id: FONSTERKVITTO, bostad_id: X, leverantor: "Fönsterfabriken", totalbelopp: 2_000_000,
    dokumentdatum: datum("2025-04-01"), betaldatum: datum("2025-04-01"), skapad_at: datum("2025-04-01"),
  });
  const r1 = db.lagg("kostnadsrad", { kostnad_id: FONSTERKVITTO, artikel: "Fönster", belopp: 2_000_000 });
  db.lagg("radfordelning", { kostnadsrad_id: r1.id, projekt_id: FONSTREN, andel: 1 });
  db.lagg("kostnad", {
    id: SNICKERI, bostad_id: X, leverantor: "SNICKERI NORD AB", totalbelopp: 5_028_750, rot_utnyttjat: 648_000,
    dokumentdatum: datum("2026-03-02"), betaldatum: datum("2026-03-14"), skapad_at: datum("2026-03-14"),
  });
  db.lagg("kostnadsrad", { kostnad_id: SNICKERI, artikel: "Snickeri", belopp: 5_028_750 });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
  await gorDeklarationenKlar(db, X, { kvitton: false });
}

const ren = (html: string) =>
  html.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/[  ]/g, " ").replace(/\|+/g, "|");

async function deklarationen(): Promise<{ html: string; text: string }> {
  const html = renderToStaticMarkup((await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as ReactElement);
  return { html, text: ren(html) };
}
async function fragan(): Promise<{ html: string; text: string }> {
  const html = renderToStaticMarkup(
    (await SvaraSida({ params: Promise.resolve({ deklaration: "forsaljning" }), searchParams: Promise.resolve({}) })) as ReactElement,
  );
  return { html, text: ren(html) };
}
async function kvittot(id = SNICKERI): Promise<{ html: string; text: string }> {
  const html = renderToStaticMarkup(
    (await KostnadSida({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) })) as ReactElement,
  );
  return { html, text: ren(html) };
}
const fd = (v: Record<string, string>) => {
  const f = new FormData();
  for (const [k, x] of Object.entries(v)) f.set(k, x);
  return f;
};
const snickeri = () => h.db.tabell("kostnad").find((k) => k.id === SNICKERI)!;
async function talen() {
  const vy = await hamtaDeklarationerna(X, ANNA, 100);
  const t = slutforsaljningensTal(vy);
  return { ruta4: t.ruta4, ruta5: t.ruta5 };
}

describe("Villagatan: ett kvitto utan projekt efter försäljningen", () => {
  it("är en fråga i deklarationen, och inga belopp visas förrän den har ett svar", async () => {
    await seeda();
    const { html, text } = await deklarationen();
    expect(html).toMatch(/<li[^>]*data-fraga="kvitto"(?![^>]*data-besvarad)[^>]*>/);
    expect(text).toContain("|SNICKERI NORD AB, 50 287,50 kr: vad gällde kvittot?|");
    expect(text, "inga belopp").not.toContain(RAD_INKOPSPRIS);

    const f = await fragan();
    expect(f.html).toContain(`data-en-fraga="kvitto-${SNICKERI}"`);
    expect(f.text).toContain("|Fönstren|");
    expect(f.text).toContain(`|${RAKNA_INTE_MED}|`);
    expect(f.html).toContain(`href="/projekt/nytt?kvitto=${SNICKERI}&amp;tillbaka=`);
  });

  it("Räkna inte med det: deklarationen är klar, och talen är desamma som när kvittot bara saknade projekt", async () => {
    await seeda();
    snickeri().raknas_inte_med = true;
    const forvantat = await talen();
    snickeri().raknas_inte_med = null;
    // Samma tal räknat utan svaret: beräkningen läser inte svaret.
    expect(await talen()).toEqual(forvantat);
    expect(forvantat.ruta4.minAndel.belopp).toBe(2_000_000);

    expect(await sparaRaknasInteMed({}, fd({ kostnad: SNICKERI, raknas_inte_med: "ja" }))).toEqual({ sparat: true });
    expect(snickeri().raknas_inte_med).toBe(true);
    const { html, text } = await deklarationen();
    expect(html).not.toMatch(/data-fraga="kvitto"(?![^>]*data-besvarad)/);
    expect(text).toContain(RAD_INKOPSPRIS);
    expect(await talen()).toEqual(forvantat);
  });

  it("svaret går att ångra, och frågan kommer tillbaka", async () => {
    await seeda();
    snickeri().raknas_inte_med = true;
    expect(await sparaRaknasInteMed({}, fd({ kostnad: SNICKERI, raknas_inte_med: "angra" }))).toEqual({ sparat: true });
    expect(snickeri().raknas_inte_med).toBeNull();
    const { html } = await deklarationen();
    expect(html).toMatch(/<li[^>]*data-fraga="kvitto"(?![^>]*data-besvarad)[^>]*>/);
  });

  it("i ett projekt räknas kvittot, svaret töms, och frågan försvinner", async () => {
    await seeda();
    snickeri().raknas_inte_med = true;
    const fore = await talen();
    expect(await kopplaKvittotTillProjektet({}, fd({ kostnad: SNICKERI, projekt: FONSTREN }))).toEqual({ sparat: true });
    expect(snickeri().raknas_inte_med).toBeNull();
    // Mätningen kan se en skillnad: i projektet räknas kvittot efter ROT,
    // 50 287,50 − 6 480 = 43 807,50 kr till, och det syns i ruta 4.
    expect(fore.ruta4.minAndel.belopp).toBe(2_000_000);
    // 63 807,50 kr, avrundat uppåt till hela kronor (CLAUDE.md, "Förs till").
    expect((await talen()).ruta4.minAndel.belopp).toBe(6_380_800);
    const { html, text } = await deklarationen();
    expect(html).not.toMatch(/data-fraga="kvitto"/);
    expect(text).toContain(RAD_INKOPSPRIS);
  });

  it("ett svar som inte är ja eller ångra avvisas, och ingenting sparas", async () => {
    await seeda();
    expect(await sparaRaknasInteMed({}, fd({ kostnad: SNICKERI, raknas_inte_med: "kanske" }))).toEqual({ fel: "Välj ett svar." });
    expect(snickeri().raknas_inte_med ?? null).toBeNull();
  });
});

describe("kvittots sida", () => {
  it("utan projekt: märket i stället för räknas med, och kortet Vad gällde kvittot?", async () => {
    await seeda();
    const { html, text } = await kvittot();
    expect(html).toContain("data-utan-projekt");
    expect(text).toContain(`|${HOR_INTE_TILL_NAGOT_PROJEKT}|`);
    expect(html).not.toContain("data-raknas-med");
    expect(text).toContain(`|${VAD_GALLDE_KVITTOT}|`);
    expect(text).toContain(`|${RAKNA_INTE_MED}|`);
  });

  it("räknas inte med: märket säger det, och svaret går att ångra därifrån", async () => {
    await seeda();
    snickeri().raknas_inte_med = true;
    const { text } = await kvittot();
    expect(text).toContain(`|${RAKNAS_INTE_MED}|`);
    expect(text).toContain(`|${RAKNA_MED_DET_IGEN}|`);
  });

  it("i ett projekt: räknas med som förut, och inget kort", async () => {
    await seeda();
    const { html, text } = await kvittot(FONSTERKVITTO);
    expect(html).not.toContain("data-utan-projekt");
    expect(text).not.toContain(VAD_GALLDE_KVITTOT);
  });
});
