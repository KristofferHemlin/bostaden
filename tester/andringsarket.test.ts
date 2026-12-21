import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

// Arket "Det här ändras om du sparar" (src/lib/andringsarket.ts). Forst
// raderna for sig, sedan att det arket sager ar det sparandet gor: varje rad
// provas mot redigeraProjekt i en falsk databas.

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
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test" }),
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => {} }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));

import { redigeraProjekt } from "@/app/projekt/actions";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ARKETS_RUBRIK,
  BEHALL_SOM_DET_VAR,
  SPARA_ANDRINGEN,
  andringarVidSparande,
  type Svarslage,
} from "@/lib/andringsarket";

const nbsp = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");
const rader = (a: Parameters<typeof andringarVidSparande>[0]) => andringarVidSparande(a).map(nbsp);

const BATTRE: Svarslage = { atgardstyp: "utbytt", battre_kvalitet: true, merkostnad: 1_500_000, skick_forvarv: 2 };
const LIKNANDE: Svarslage = { atgardstyp: "utbytt", battre_kvalitet: false, merkostnad: null, skick_forvarv: 2 };
const NYBYGGT: Svarslage = { atgardstyp: "nybyggnad", battre_kvalitet: null, merkostnad: null, skick_forvarv: null };

describe("arkets rader", () => {
  it("F7: battre till liknande – hogen byts och merkostnaden tas bort, skicket star kvar", () => {
    expect(rader({ fore: BATTRE, efter: LIKNANDE, belopp: 2_400_000, skickForsaljning: null })).toEqual([
      "Arbetets kvitton, 24 000 kr, flyttar från Förbättring och reparation till Reparation och underhåll.",
      "Merkostnaden: ditt svar 15 000 kr tas bort.",
    ]);
  });

  it("F8: reparation till nybyggt efter forsaljningen – skicket vid kopet tas bort, skicket vid forsaljningen star kvar", () => {
    expect(rader({ fore: LIKNANDE, efter: NYBYGGT, belopp: 11_157_000, skickForsaljning: 4 })).toEqual([
      "Arbetets kvitton, 111 570 kr, flyttar från Reparation och underhåll till Förbättring.",
      "Skicket vid köpet: ditt svar 2 tas bort.",
      "Skicket när du sålde används inte längre. Ditt svar 4 står kvar ifall du ändrar tillbaka.",
    ]);
  });

  it("samma svar, eller bara en ny merkostnad, ger inget ark", () => {
    expect(rader({ fore: BATTRE, efter: BATTRE, belopp: 2_400_000, skickForsaljning: 3 })).toEqual([]);
    expect(rader({ fore: BATTRE, efter: { ...BATTRE, merkostnad: 900_000 }, belopp: 2_400_000, skickForsaljning: null })).toEqual([]);
  });

  it("ett projekt utan svar far sitt forsta svar utan ark", () => {
    const utan: Svarslage = { atgardstyp: null, battre_kvalitet: null, merkostnad: null, skick_forvarv: null };
    expect(rader({ fore: utan, efter: BATTRE, belopp: 2_400_000, skickForsaljning: null })).toEqual([]);
  });

  it("utan belopp nar battre behalls namns inte merkostnaden, eftersom den star kvar", () => {
    expect(rader({ fore: BATTRE, efter: { ...BATTRE, merkostnad: null }, belopp: 0, skickForsaljning: null })).toEqual([]);
  });
});

// ---- Arket sager det sparandet gor ----------------------------------------

const ANNA = "a0000000-0000-4000-8000-0000000000a9";
const X = "b0000000-0000-4000-8000-0000000000a9";
const P = "e0000000-0000-4000-8000-0000000000a9";
const K = "c0000000-0000-4000-8000-0000000000a9";
const dag = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda(projekt: Svarslage & { skick_forsaljning: number | null }) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: dag(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: dag("2019-06-01"),
    nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: false, forsaljningsdatum: dag("2026-10-05"),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", { id: P, bostad_id: X, namn: "Golvet", ar: 2025, ...projekt, merkostnad_bas: projekt.merkostnad === null ? null : 2_400_000 });
  db.lagg("kostnad", {
    id: K, bostad_id: X, leverantor: "Beijer Bygg", anteckning: "Golvet", totalbelopp: 2_400_000, rot_utnyttjat: 0,
    dokumentdatum: dag("2025-04-01"), betaldatum: dag("2025-04-01"), skapad_av: ANNA,
  });
  db.lagg("kostnadsrad", { id: "r1", kostnad_id: K, artikel: "Golv", belopp: 2_400_000 });
  db.lagg("radfordelning", { kostnadsrad_id: "r1", projekt_id: P, privat: false, andel: 1 });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

async function spara(falt: Record<string, string>) {
  const f = new FormData();
  f.set("projekt_id", P);
  f.set("forsakringsarende", "nej");
  for (const [k, v] of Object.entries(falt)) f.set(k, v);
  await expect(redigeraProjekt({}, f)).rejects.toThrow(/NEXT_REDIRECT/);
  return h.db.tabell("projekt").find((p) => p.id === P)!;
}

describe("det arket sager ar det sparandet gor", () => {
  beforeEach(() => vi.clearAllMocks());

  it("F7: merkostnaden tas bort, skicket vid kopet star kvar", async () => {
    seeda({ ...BATTRE, skick_forsaljning: null });
    const efter = await spara({
      byggde_nytt: "nej", andrade_planlosning: "nej", nytt_eller_bytt: "bytt", battre_eller_liknande: "liknande", skick_forvarv: "2",
    });
    expect(efter.merkostnad).toBeNull();
    expect(efter.skick_forvarv).toBe(2);
  });

  it("F8: skicket vid kopet tas bort, skicket vid forsaljningen star kvar", async () => {
    seeda({ ...LIKNANDE, skick_forsaljning: 4 });
    const efter = await spara({ byggde_nytt: "ja" });
    expect(efter.atgardstyp).toBe("nybyggnad");
    expect(efter.skick_forvarv).toBeNull();
    expect(efter.skick_forsaljning).toBe(4);
  });
});

// Lydelserna star i docs/design.md (avsnittet om Frågorna, beslutat
// 2026-12-21) och lases darifran inne i provet, aldrig ur koden. Talen i
// tabellen ar exemplets: 24 000 kr, 15 000 kr, skick 2 och skick 4.
describe("arkets lydelser ar de som star i design.md", () => {
  function designRad(var_: string): string {
    const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const m = design.match(new RegExp(`^\\| ${var_} \\| \\*"(.+)"\\* \\|$`, "m"));
    if (!m) throw new Error(`design.md saknar arkets rad "${var_}"`);
    return nbsp(m[1]);
  }
  function designRubrik(): { rubrik: string; spara: string; behall: string } {
    const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const m = design.match(/Rubriken är \*"(Det här [^"]+)"\*\. .*?\*"(Spara[^"]*)"\* sparar, och \*"([^"]+)"\* går tillbaka/);
    if (!m) throw new Error("design.md saknar arkets rubrik och knappar");
    return { rubrik: m[1], spara: m[2], behall: m[3] };
  }

  it("rubriken och knapparna", () => {
    expect({ rubrik: ARKETS_RUBRIK, spara: SPARA_ANDRINGEN, behall: BEHALL_SOM_DET_VAR }).toEqual(designRubrik());
  });

  it("hogen byts och merkostnaden tas bort", () => {
    const fore: Svarslage = { atgardstyp: "utbytt", battre_kvalitet: true, merkostnad: 1_500_000, skick_forvarv: 2 };
    const efter: Svarslage = { atgardstyp: "utbytt", battre_kvalitet: false, merkostnad: null, skick_forvarv: 2 };
    expect(rader({ fore, efter, belopp: 2_400_000, skickForsaljning: null })).toEqual([
      designRad("Kategorin byts"),
      designRad("Merkostnaden tas bort"),
    ]);
  });

  it("skicket vid kopet tas bort och skicket vid forsaljningen anvands inte langre", () => {
    const fore: Svarslage = { atgardstyp: "utbytt", battre_kvalitet: false, merkostnad: null, skick_forvarv: 2 };
    const efter: Svarslage = { atgardstyp: "nybyggnad", battre_kvalitet: null, merkostnad: null, skick_forvarv: null };
    const ut = rader({ fore, efter, belopp: 2_400_000, skickForsaljning: 4 });
    expect(ut.slice(1)).toEqual([
      designRad("Skicket vid köpet tas bort"),
      designRad("Skicket vid försäljningen används inte längre"),
    ]);
  });
});
