// @vitest-environment jsdom
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Ett kvitto med svaret "Räkna inte med det" är besvarat, och ingen skärm ber
// om något mer för det. Samma fel hittades fem gånger på fem skärmar mellan
// 2026-12-16 och 2026-12-31, en skärm i taget, eftersom varje prov gällde den
// skärm där felet syntes. Det här provet går åt andra hållet: varje sorts
// ofärdigt kvitto på varje skärm som läser kvitton.
//
// Två förutsättningar prövas före slutsatsen, så att provet kan falla:
//   * utan svaret ber minst en skärm om något för varje sort
//   * utan kvittona ber ingen skärm om något
// Skärmarna räknas upp ur koden: en ny sida som läser kvitton måste provas
// här eller undantas med ett skäl.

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
import HogarSida from "@/app/hogar/page";
import ValjKvittonSida from "@/app/hogar/valj/page";
import DeklarationSida from "@/app/export/page";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import UnderlagetSida from "@/app/export/forsaljning/kvitton/page";
import UnderlagsSida from "@/app/export/underlag/[forsaljning]/page";
import ForslagsSida from "@/app/export/forslag/[forsaljning]/page";
import SvaraSida from "@/app/export/svara/[deklaration]/page";

const ANNA = "a0000000-0000-4000-8000-0000000000a7";
const X = "b0000000-0000-4000-8000-0000000000a7";
const P = "c0000000-0000-4000-8000-0000000000a7";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const tomSok = () => ({ searchParams: Promise.resolve({}) });

/** Varje skärm som visar bostadens kvitton, efter sin fil under src/app. */
const PROVADE: Record<string, () => Promise<unknown>> = {
  "page.tsx": () => OversiktSida(tomSok()),
  "kostnad/page.tsx": () => KvittolistaSida(tomSok()),
  "hogar/page.tsx": () => HogarSida(),
  "hogar/valj/page.tsx": () => ValjKvittonSida(),
  "export/page.tsx": () => DeklarationSida(tomSok()),
  "export/forsaljning/page.tsx": () => SlutforsaljningSida(tomSok()),
  "export/forsaljning/kvitton/page.tsx": () => UnderlagetSida(),
  "export/underlag/[forsaljning]/page.tsx": () => UnderlagsSida({ params: Promise.resolve({ forsaljning: "forsaljning" }), searchParams: Promise.resolve({}) }),
  "export/forslag/[forsaljning]/page.tsx": () => ForslagsSida({ params: Promise.resolve({ forsaljning: "forsaljning" }) }),
  "export/svara/[deklaration]/page.tsx": () =>
    SvaraSida({ params: Promise.resolve({ deklaration: "forsaljning" }), searchParams: Promise.resolve({}) }),
};

/** Sidor som läser kvitton men inte kan be om något för ett bortvalt. */
const UNDANTAG: Record<string, string> = {
  "kostnad/[id]/page.tsx": "kvittots egen sida, som visar svaret och låter henne ändra det (vad-gallde-kvittot)",
  "kostnad/[id]/dela/page.tsx": "en uppdelning hon själv öppnat",
  "kostnad/nytt/page.tsx": "formuläret för ett kvitto hon själv öppnat",
  "projekt/[id]/page.tsx": "bara kvitton i projektet, och svaret töms när kvittot läggs i ett projekt",
  "projekt/[id]/kvitton/page.tsx": "ett val hon själv öppnat: ett bortvalt kvitto går att hämta till projektet",
  "projekt/[id]/kvitton/andra/page.tsx": "bara kvitton i projektet",
  "projekt/[id]/redigera/page.tsx": "projektets egna frågor",
  "projekt/[id]/samma-del/page.tsx": "projektets egna frågor",
  "projekt/[id]/vad-och-var/page.tsx": "projektets egna frågor",
  "forsaljning/skick/page.tsx": "skicket för projekt, inte kvitton",
  "hogar/svara/page.tsx": "frågorna om de kvitton hon just kryssat i",
  "hogar/[deklaration]/page.tsx": "samma vy som hogar/page.tsx, med en delförsäljnings urval ur samma kvittofrågor",
  "hogar/[deklaration]/valj/page.tsx": "samma vy som hogar/valj/page.tsx",
  "export/delforsaljning/[id]/page.tsx": "samma checklista som export/forsaljning/page.tsx, ur samma kvittofrågor",
  "installningar/page.tsx": "räknar kvitton inför en radering",
};

type Sort = "utan belopp" | "bara en anteckning" | "inte sorterat" | "utan datum" | "till hälften ifyllt";
const SORTER: Sort[] = ["utan belopp", "bara en anteckning", "inte sorterat", "utan datum", "till hälften ifyllt"];

let n = 0;
const stampel = () => new Date(Date.UTC(2025, 0, 1, 0, 0, ++n));

function kvitto(sort: Sort, raknasInte: boolean) {
  const { db } = h;
  const svar = { raknas_inte_med: raknasInte ? true : null, skapad_at: stampel(), bostad_id: X };
  if (sort === "utan belopp") {
    const k = db.lagg("kostnad", { ...svar, leverantor: "Snickeri Nord AB", totalbelopp: null });
    db.lagg("bilaga", { kostnad_id: k.id, sokvag: `x/${k.id}.jpg`, filtyp: "image/jpeg" });
  } else if (sort === "bara en anteckning") {
    db.lagg("kostnad", { ...svar, anteckning: "Färg till hallen", totalbelopp: null });
  } else if (sort === "till hälften ifyllt") {
    db.lagg("kostnad", {
      ...svar, leverantor: "Beijer Bygg", totalbelopp: null, utkast_belopp: 50_000, dokumentdatum: datum("2025-03-03"),
    });
  } else {
    const dag = sort === "utan datum" ? null : datum("2025-05-02");
    const k = db.lagg("kostnad", { ...svar, leverantor: "Beijer Bygg", totalbelopp: 120_000, dokumentdatum: dag, betaldatum: dag });
    db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp: 120_000 });
  }
}

/** En bostad där allt annat är klart: ett arbete med ett kvitto, och varje
 *  fråga om bostaden besvarad. Två kvitton av varje sort, så att ett kort
 *  som visas från två också syns. */
async function seeda({ sald, sorter, raknasInte }: { sald: boolean; sorter: Sort[]; raknasInte: boolean }) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Exempelgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false, kopeskilling: 270_000_000n, kopkostnader: 0n,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", { id: P, bostad_id: X, namn: "Altan", ar: 2024, atgardstyp: "nybyggnad" });
  const k = db.lagg("kostnad", {
    bostad_id: X, leverantor: "Altanbyggarna", totalbelopp: 5_800_000, dokumentdatum: datum("2024-05-02"),
    betaldatum: datum("2024-05-02"), skapad_at: stampel(),
  });
  const rad = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Altan", belopp: 5_800_000 });
  db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: P, andel: 1 });
  if (sald) await gorDeklarationenKlar(db, X, { forsaljningsdatum: "2026-06-01", kvitton: false });
  for (const s of sorter) {
    kvitto(s, raknasInte);
    kvitto(s, raknasInte);
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

/** Orden en skärm ber med. Skrivna brett med flit: hellre en träff för mycket
 *  än en skärm som ber med ett ord provet inte känner. */
const BER = [
  /saknar (?:belopp|datum)/i,
  /komplettera/i,
  /fyll i/i,
  /att sortera/i,
  /(?:är|väntar på att bli) (?:inte )?sorterad?e?/i,
  /inte sorterat/i,
  /utan projekt/i,
  /väntar på/i,
  /preliminärt/i,
  /nästa steg/i,
  /frågor? kvar/i,
];

/** Det skärmen ber om, element för element: texten läses nod för nod, så att
 *  två element intill varandra inte fogas ihop. */
async function berOm(skarm: () => Promise<unknown>): Promise<string[]> {
  const div = document.createElement("div");
  try {
    div.innerHTML = renderToStaticMarkup((await skarm()) as ReactElement);
  } catch (fel) {
    // Sidan finns inte i läget: ingen skärm, ingen fråga.
    if (fel instanceof Error && /^NEXT_(?:REDIRECT |NOT_FOUND$)/.test(fel.message)) return [];
    throw fel;
  }
  const ut: string[] = [];
  const vandring = document.createTreeWalker(div, NodeFilter.SHOW_TEXT);
  while (vandring.nextNode()) {
    const nod = vandring.currentNode;
    if (nod.parentElement?.closest("script, style")) continue;
    const text = (nod.textContent ?? "").replace(/\s+/g, " ").trim();
    if (BER.some((b) => b.test(text))) ut.push(text);
  }
  if (div.querySelector("[data-utkastprick]")) ut.push("den orange pricken på en kvittorad");
  return ut;
}

async function allaSkarmar(): Promise<Record<string, string[]>> {
  const ut: Record<string, string[]> = {};
  for (const [fil, skarm] of Object.entries(PROVADE)) {
    const ber = await berOm(skarm);
    if (ber.length > 0) ut[fil] = ber;
  }
  return ut;
}

describe.each([
  { lage: "före försäljningen", sald: false },
  { lage: "efter försäljningen", sald: true },
])("ett kvitto med svaret Räkna inte med det, $lage", ({ sald }) => {
  it("förutsättning: utan ofärdiga kvitton ber ingen skärm om något", async () => {
    await seeda({ sald, sorter: [], raknasInte: false });
    expect(await allaSkarmar()).toEqual({});
  });

  it.each(SORTER)("%s: utan svaret ber någon skärm om det, med svaret ingen", async (sort) => {
    await seeda({ sald, sorter: [sort], raknasInte: false });
    // Före försäljningen ber appen bara om beloppen: sorteringen och datumen
    // hör till deklarationsförslaget (Kristoffer 2026-12-31).
    const ber = sald || !["inte sorterat", "utan datum"].includes(sort);
    expect(Object.keys(await allaSkarmar()).length > 0, "utan svaret").toBe(ber);
    await seeda({ sald, sorter: [sort], raknasInte: true });
    expect(await allaSkarmar(), "med svaret").toEqual({});
  });
});

describe("skärmarna är uppräknade ur koden", () => {
  const APP = join(process.cwd(), "src", "app");
  const LASER = /prisma\.kostnad\b|hamtaDeklarationerna|hamtaBostadsdata|hamtaUnderlagetsIndata|hamtaValbaraKvitton|slutforsaljningensTal/;

  function sidor(mapp: string): string[] {
    return readdirSync(mapp).flatMap((namn) => {
      const p = join(mapp, namn);
      return statSync(p).isDirectory() ? sidor(p) : namn === "page.tsx" ? [p] : [];
    });
  }
  /** Sidan och de filer under src/app den hämtar in, utom server-actions. */
  function laserKvitton(fil: string, sedda = new Set<string>()): boolean {
    if (sedda.has(fil)) return false;
    sedda.add(fil);
    const kod = readFileSync(fil, "utf-8");
    if (LASER.test(kod)) return true;
    return [...kod.matchAll(/from "(\.[^"]+|@\/app\/[^"]+)"/g)].some(([, vag]) => {
      if (/actions$/.test(vag)) return false;
      const bas = vag.startsWith("@/") ? join(process.cwd(), "src", vag.slice(2)) : join(dirname(fil), vag);
      const traff = [`${bas}.tsx`, `${bas}.ts`].find(existsSync);
      return traff !== undefined && laserKvitton(traff, sedda);
    });
  }

  it("varje sida som läser kvitton provas här eller är undantagen med ett skäl", () => {
    const laser = sidor(APP).filter((f) => laserKvitton(f)).map((f) => relative(APP, f)).sort();
    expect(laser).toEqual([...Object.keys(PROVADE), ...Object.keys(UNDANTAG)].sort());
  });
});
