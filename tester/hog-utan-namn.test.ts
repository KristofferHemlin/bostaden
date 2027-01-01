import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// En hog far sitt namn forst nar fragetradets forsta fraga besvaras. Mellan
// att den lades ihop i fas 1 och att fragan besvaras ar namnet tomt – och det
// fonstret ar normalfallet: genomgangen sager sjalv "Du kan avbryta när som
// helst – det du lagt ihop ligger kvar" (CLAUDE.md, "Arbetssätt").
//
// Uppmatt i koden 2026-10-20: fyra natbara platser skrev det tomma namnet rakt
// av. Projektlistan (en prick och inget namn), kvittots sida ("Hör till " och
// sedan ingenting), valen Koppla till projekt och Dela upp (" (2025)") och
// Återstår i underlaget (en rad utan namn). Dar ska hogen heta som i fas 1:
// hogVisningsnamn, "2 kvitton · BAUHAUS, Byggmax".
//
// Och tva namnlosa hogar fran samma ar fick samma nyckel i Återstår,
// "hog--2025" – React aterstaller da fel rad.
//
// Allt provat pa det som renderas: de riktiga sidorna kors mot en falsk
// databas, och platsen renderas ur sidans eget trad (CLAUDE.md, "Tester").

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return {
    db: skapaFalskDatabas({ forslagForAlla: true }),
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
  usePathname: () => "/projekt",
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
  bilagelager: () => ({
    createSignedUrl: vi.fn(),
    createSignedUrls: vi.fn(async () => ({ data: [], error: null })),
    remove: vi.fn(),
    list: vi.fn(),
  }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));
vi.mock("@/lib/dokumentavlasning/analysera", () => ({ analyseraDokumentbuffert: vi.fn() }));

import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import HogarSida from "@/app/hogar/page";
import ProjektSida from "@/app/projekt/[id]/page";
import KostnadSida from "@/app/kostnad/[id]/page";
import DelaUppSida from "@/app/kostnad/[id]/dela/page";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import Oversikt from "@/app/page";
import { RedigeraVy } from "@/app/kostnad/[id]/kvitto-kort";

// Efter forsaljningen ar en hog som vantar pa sina fragor en fraga i
// deklarationen (CLAUDE.md, "Kvittona efter försäljningen", 2026-12-16), och
// deklarationen blir inte klar forran den ar besvarad. Till dess stod hogen
// under Återstår i underlaget bakom en klar deklaration; provet av namnet och
// nyckeln galler nu fragans rad i rutan Att svara på.
async function attSvaraPa(): Promise<string[]> {
  await gorDeklarationenKlar(h.db);
  const html = renderToStaticMarkup(
    (await SlutforsaljningSida({ searchParams: Promise.resolve({}) })) as Parameters<typeof renderToStaticMarkup>[0],
  );
  const ruta = html.match(/<section[^>]*data-att-svara-pa[^>]*>([\s\S]*?)<\/section>/);
  if (!ruta) throw new Error("rutan Att svara på renderas inte");
  return [...ruta[1].matchAll(/<li[^>]*data-fraga="kvitto"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => m[1]);
}


const ANNA = "a0000000-0000-4000-8000-000000000001";
const X = "b0000000-0000-4000-8000-00000000000a";
const HOG_A = "c0000000-0000-4000-8000-00000000000a";
const HOG_B = "c0000000-0000-4000-8000-00000000000b";
const KLAR = "c0000000-0000-4000-8000-00000000000c";
const K_BAUHAUS = "d0000000-0000-4000-8000-000000000001";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const NAMN_A = "2 kvitton · BAUHAUS, Byggmax";
const NAMN_B = "1 kvitto · Jysk";

function kvitto(id: string | undefined, leverantor: string, dag: string, projekt: string) {
  const k = h.db.lagg("kostnad", {
    ...(id ? { id } : {}),
    bostad_id: X,
    leverantor,
    totalbelopp: 300_000,
    dokumentdatum: datum(dag),
    betaldatum: datum(dag),
    skapad_av: ANNA,
  });
  const rad = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp: 300_000 });
  h.db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: projekt, andel: 1 });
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
    nybyggd_vid_forvarv: false, forsaljningsdatum: datum("2026-12-30"),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  // Tva hogar lagda ihop 2025, fragorna obesvarade – namnen ar tomma.
  db.lagg("projekt", { id: HOG_A, bostad_id: X, namn: "", ar: 2025, atgardstyp: null });
  db.lagg("projekt", { id: HOG_B, bostad_id: X, namn: "", ar: 2025, atgardstyp: null });
  // Och ett klassificerat projekt, som behaller sitt namn.
  db.lagg("projekt", { id: KLAR, bostad_id: X, namn: "Altanen", ar: 2025, atgardstyp: "nybyggnad" });
  // Byggmax ar inlagt forst men betalt senare – ordningen ar fas 1:s, efter datum.
  kvitto(undefined, "Byggmax", "2025-05-20", HOG_A);
  kvitto(K_BAUHAUS, "BAUHAUS", "2025-05-02", HOG_A);
  kvitto(undefined, "Jysk", "2025-06-01", HOG_B);
  kvitto(undefined, "Beijer Bygg", "2025-04-01", KLAR);
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

function elementFor(nod: unknown, namn: string): ReactElement<Record<string, unknown>>[] {
  if (nod == null || typeof nod !== "object") return [];
  if (Array.isArray(nod)) return nod.flatMap((n) => elementFor(n, namn));
  const el = nod as ReactElement<Record<string, unknown>> & { type?: unknown };
  const egen = typeof el.type === "function" && (el.type as { name: string }).name === namn ? [el] : [];
  return [...egen, ...elementFor(el.props?.children, namn)];
}

const rendera = (element: ReactElement) => renderToStaticMarkup(element);

/** Texten i varje alternativ som ar ett projekt (vardet ar projektets id). */
function projektalternativ(html: string): string[] {
  return [...html.matchAll(/<option value="[0-9a-f-]{36}"[^>]*>([^<]*)<\/option>/g)].map((m) => m[1]);
}

// Aret forst, for varje alternativ (docs/design.md, "Tomma tillstånd"): ett
// stangt <select> kapar fran hoger, sa det som aldrig far tappas star forst.
// Med aret sist forsvann just det som skiljer tva annars lika hogar at.
function aretForst(html: string) {
  const alternativ = projektalternativ(html);
  expect(alternativ.length).toBeGreaterThanOrEqual(3);
  for (const text of alternativ) expect(text).toMatch(/^\d{4} · \S/);
}

beforeEach(seeda);

describe("en hog utan namn heter som i fas 1, overallt", () => {
  it("högarna", async () => {
    // Hela sidan renderad: hogarna ersatte projektlistan 2026-12-21, och
    // provet ska inte veta vilken komponent som ritar raderna.
    const html = rendera(await HogarSida());
    expect(html).toContain(NAMN_A);
    expect(html).toContain(NAMN_B);
    expect(html).toContain("Altanen");
  });

  it("kvittots sida: Hör till", async () => {
    const vy = await KostnadSida({ params: Promise.resolve({ id: K_BAUHAUS }), searchParams: Promise.resolve({}) });
    const [kort] = elementFor(vy, "KvittoKort");
    const html = rendera(kort);
    // Namnet är sedan 2026-12-27 en länk till projektet (beslutat av
    // Kristoffer), så texten läses utan taggarna.
    const rad = html.match(/<p[^>]*>Hör till [\s\S]*?<\/p>/)?.[0];
    expect(rad, "raden Hör till").toBeDefined();
    expect(rad!.replace(/<[^>]+>/g, "")).toBe(`Hör till ${NAMN_A}`);
    expect(rad).toMatch(new RegExp(`<a[^>]*href="/projekt/[0-9a-f-]{36}"[^>]*>${NAMN_A}</a>`));
  });

  it("kvittots andringslage: Koppla till projekt", async () => {
    const vy = await KostnadSida({ params: Promise.resolve({ id: K_BAUHAUS }), searchParams: Promise.resolve({}) });
    const [kort] = elementFor(vy, "KvittoKort");
    const p = kort.props;
    const html = rendera(
      createElement(RedigeraVy, {
        // Som KvittoKort skickar det: kvittot hör till bostaden.
        bilageredigering: null,
      sorteras: true,
        kostnadId: p.kostnadId as string,
        projekt: p.projekt as never,
        varden: p.redigeraVarden as never,
        kopeskilling: null, innehav: p.innehav as never,
        privatDel: p.privatDel as never,
        onAvbryt: () => {},
        onSparat: () => {},
      }),
    );
    expect(projektalternativ(html)).toEqual([
      `2025 · ${NAMN_A}`,
      `2025 · ${NAMN_B}`,
      "2025 · Altanen",
    ]);
    aretForst(html);
  });

  it("Dela upp", async () => {
    const vy = await DelaUppSida({ params: Promise.resolve({ id: K_BAUHAUS }), searchParams: Promise.resolve({}) });
    const [form] = elementFor(vy, "DelaUppForm");
    const html = rendera(form);
    expect(html).toContain(`2025 · ${NAMN_A}`);
    aretForst(html);
  });

  it("frågan i deklarationen efter försäljningen", async () => {
    const html = (await attSvaraPa()).join("\n");
    expect(html).toContain(`${NAMN_A}: arbetet väntar på sina frågor`);
    expect(html).toContain(`${NAMN_B}: arbetet väntar på sina frågor`);
  });
});

describe("deklarationen ger varje hog en egen fråga", () => {
  it("tva namnlosa hogar fran samma ar blir två frågor", async () => {
    const rader = (await attSvaraPa()).filter((r) => r.includes("arbetet väntar på sina frågor"));
    expect(rader).toHaveLength(2);
    expect(new Set(rader).size).toBe(2);
  });
});

// Samma år för ett projekt överallt (docs/design.md, "Året härleds på varje
// skärm som nämner det"). Uppmätt 2026-11-16: projektlistan visade året ur
// kvittona, rullistan Koppla till projekt projektets etikett – "2026 ·
// Fönstren" på kvittot, 2024 i listan. Sedan 2026-11-19 räknas året ur
// kvittona på ett ställe som text (projektarTextKarta), och ett projekt över
// ett årsskifte heter "2024–2025" på varje skärm: listan, projektsidan,
// startskärmens kort och rullistorna. Fönstren har därför kvitton båda åren.
describe("ett projekt har samma år i listan och i rullistorna", () => {
  const FONSTER = "c0000000-0000-4000-8000-00000000000f";
  const K_FONSTER = "d0000000-0000-4000-8000-00000000000f";
  const K_FONSTER_2 = "d0000000-0000-4000-8000-0000000000f2";

  function seedaFonster() {
    h.db.lagg("projekt", { id: FONSTER, bostad_id: X, namn: "Fönstren", ar: 2026, atgardstyp: "nybyggnad" });
    kvitto(K_FONSTER, "Fönsterbolaget", "2024-09-10", FONSTER);
    kvitto(K_FONSTER_2, "Fönsterbolaget", "2025-02-03", FONSTER);
  }

  /** Högarnas år för projektet (fliken som ersatte projektlistan
   *  2026-12-21): det första elementet efter länken vars hela text börjar
   *  med ett år. Stannar om projektet eller året saknas. */
  async function aretIListan(): Promise<string> {
    const html = renderToStaticMarkup((await HogarSida()) as ReactElement);
    const i = html.indexOf(`href="/projekt/${FONSTER}"`);
    if (i < 0) throw new Error("projektet saknas i listan");
    // Raden bar bara aret sedan kategorin blev kortets rubrik 2026-12-21.
    const ar = html.slice(i).match(/>(\d{4}(?:[–,] ?\d{4})*)</)?.[1];
    if (!ar) throw new Error("listans rad bär inget år");
    return ar;
  }

  it("Koppla till projekt och Dela upp säger listans år, inte etiketten", async () => {
    seedaFonster();
    const ar = await aretIListan();
    // Förutsättningen: kvittonas år och etiketten skiljer sig, och
    // projektet spänner över ett årsskifte.
    expect(ar).toBe("2024–2025");
    expect(h.db.tabell("projekt").find((p) => p.id === FONSTER)!.ar).toBe(2026);

    const vy = await KostnadSida({ params: Promise.resolve({ id: K_BAUHAUS }), searchParams: Promise.resolve({}) });
    const [kort] = elementFor(vy, "KvittoKort");
    const p = kort.props;
    const redigera = rendera(
      createElement(RedigeraVy, {
        bilageredigering: null,
      sorteras: true,
        kostnadId: p.kostnadId as string,
        projekt: p.projekt as never,
        varden: p.redigeraVarden as never,
        kopeskilling: null, innehav: p.innehav as never,
        privatDel: p.privatDel as never,
        onAvbryt: () => {},
        onSparat: () => {},
      }),
    );
    expect(projektalternativ(redigera).filter((t) => t.endsWith("Fönstren"))).toEqual([`${ar} · Fönstren`]);

    const [form] = elementFor(await DelaUppSida({ params: Promise.resolve({ id: K_BAUHAUS }), searchParams: Promise.resolve({}) }), "DelaUppForm");
    // Dela upp har en rullista per del – varje ska säga samma år.
    const delar = projektalternativ(rendera(form)).filter((t) => t.endsWith("Fönstren"));
    expect(delar.length).toBeGreaterThanOrEqual(1);
    expect(new Set(delar)).toEqual(new Set([`${ar} · Fönstren`]));

    // Startskärmens kort togs bort 2026-12-21.

    // Projektsidan: raden År, etikett och värde.
    const sidan = renderToStaticMarkup((await ProjektSida({ params: Promise.resolve({ id: FONSTER }), searchParams: Promise.resolve({}) })) as ReactElement);
    const raden = sidan.match(/>År<\/span><span[^>]*>([^<]+)</);
    expect(raden, "projektsidans rad År").not.toBeNull();
    expect(raden![1].trim()).toBe(ar);
  });
});
