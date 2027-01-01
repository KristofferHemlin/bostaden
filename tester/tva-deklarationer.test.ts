// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Två sålda bostäder på samma konto, samma år, påverkar inte varandra
// (Kristoffer 2026-12-15: "testa två olika deklarationer med olika data för
// att se så de inte påverkar den andra").
//
//   A: en bostadsrätt utan kvitton, K6.
//   B: en villa med två projekt – en grundförbättring med ROT och en
//      reparation med skick – K5.
//
// Varje bostads sidor – översikten, deklarationslistan, slutförsäljningens
// deklaration och kvittona bakom beloppen – renderas en gång när kontot har
// båda bostäderna och en gång när bostaden är ensam på kontot, och <main> ska
// vara tecken för tecken densamma. Toppraden jämförs inte: den visar med
// flit båda bostäderna. Id:n som databasen slumpar byts mot UUID före
// jämförelsen; en läcka syns ändå, som en leverantör, ett belopp eller en
// fråga som inte hör till bostaden.
//
// Prövar också att ett svar i den ena bostadens deklaration inte ändrar den
// andras, och att bytet av aktiv bostad (den riktiga bytBostad) bara byter
// vilken bostad som visas.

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
vi.mock("@/app/bostadsval/actions", async (orig) => ({
  ...(await orig<typeof import("@/app/bostadsval/actions")>()),
  hamtaBostadsval: vi.fn(async () => null),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }), signOut: async () => ({ error: null }) },
  }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));

import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import OversiktSida from "@/app/page";
import DeklarationSida from "@/app/export/page";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import KvittonSida from "@/app/export/forsaljning/kvitton/page";
import { bytBostad } from "@/app/bostadsval/actions";
import { sparaKopkostnader } from "@/app/export/deklaration-actions";

const ANNA = "a0000000-0000-4000-8000-0000000000d1";
const A = "b0000000-0000-4000-8000-0000000000d1";
const B = "b0000000-0000-4000-8000-0000000000d2";
const dag = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
let n = 0;
const stampel = () => new Date(Date.UTC(2025, 0, 1, 0, 0, ++n));

/** Bostadsrätten utan kvitton. Köpkostnaderna obesvarade om `fragorKvar`. */
function laggA({ fragorKvar = false } = {}) {
  h.db.lagg("bostad", {
    id: A, adress: "Ringvägen 8", upplatelseform: "bostadsratt", inkopsdatum: dag("2021-09-01"),
    kopeskilling: 310_000_000n, kopkostnader: fragorKvar ? null : 0n,
    forsaljningsdatum: dag("2026-11-20"), forsaljningspris: 345_000_000n, forsaljningsutgifter: 6_500_000n,
    nybyggd_vid_forvarv: false,
  });
  h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: A, agarandel: 100, skapad_at: new Date(Date.UTC(2024, 0, 1)) });
}
/** Villan med kvitton, projekt och ROT. */
function laggB({ fragorKvar = false } = {}) {
  h.db.lagg("bostad", {
    id: B, adress: "Villagatan 3", upplatelseform: "fastighet", inkopsdatum: dag("2018-04-01"),
    kopeskilling: 420_000_000n, kopkostnader: 6_200_000n,
    forsaljningsdatum: dag("2026-10-01"), forsaljningspris: 515_000_000n,
    forsaljningsutgifter: fragorKvar ? null : 9_000_000n, nybyggd_vid_forvarv: false,
  });
  h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: B, agarandel: 100, skapad_at: new Date(Date.UTC(2024, 0, 2)) });
  const altan = h.db.lagg("projekt", { bostad_id: B, namn: "Altan", ar: 2023, erhallet_bidrag: 0, atgardstyp: "nybyggnad" });
  const k1 = h.db.lagg("kostnad", {
    bostad_id: B, leverantor: "Snickeri Nord AB", totalbelopp: 8_400_000, rot_utnyttjat: 1_200_000,
    dokumentdatum: dag("2023-06-12"), betaldatum: dag("2023-06-20"), skapad_at: stampel(),
  });
  const r1 = h.db.lagg("kostnadsrad", { kostnad_id: k1.id, artikel: "Altan, material och arbete", belopp: 8_400_000 });
  h.db.lagg("radfordelning", { kostnadsrad_id: r1.id, projekt_id: altan.id, andel: 1 });
  const fasad = h.db.lagg("projekt", {
    bostad_id: B, namn: "Fasadmålning", ar: 2024, erhallet_bidrag: 0, atgardstyp: "utbytt", battre_kvalitet: false,
    skick_forvarv: 1, skick_forsaljning: fragorKvar ? null : 4,
  });
  const k2 = h.db.lagg("kostnad", {
    bostad_id: B, leverantor: "Colorama", totalbelopp: 2_350_000,
    dokumentdatum: dag("2024-05-03"), betaldatum: dag("2024-05-03"), skapad_at: stampel(),
  });
  const r2 = h.db.lagg("kostnadsrad", { kostnad_id: k2.id, artikel: "Fasadfärg", belopp: 2_350_000 });
  h.db.lagg("radfordelning", { kostnadsrad_id: r2.id, projekt_id: fasad.id, andel: 1 });
}

type Lage = { aFragor?: boolean; bFragor?: boolean };
/** Kontot med `vilka` bostäder, och `aktiv` som vald. */
async function seeda(vilka: ("A" | "B")[], aktiv: string, lage: Lage = {}) {
  const { db } = h;
  db.nollstall();
  n = 0;
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: dag(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se", aktiv_bostad_id: aktiv });
  if (vilka.includes("A")) laggA({ fragorKvar: lage.aFragor });
  if (vilka.includes("B")) laggB({ fragorKvar: lage.bFragor });
  // Klar där inga frågor ska stå kvar; gorDeklarationenKlar fyller bara i
  // det som är null, så de svar som lämnats obesvarade fylls i efteråt igen.
  for (const [namn, id, fragor] of [["A", A, lage.aFragor], ["B", B, lage.bFragor]] as const) {
    if (!vilka.includes(namn) || fragor) continue;
    await gorDeklarationenKlar(db, id);
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
async function main(e: unknown): Promise<string> {
  let el: unknown;
  try {
    el = await e;
  } catch (fel) {
    // En omdirigering är också ett utfall, och ska vara densamma.
    return `KASTADE ${(fel as Error).message.replace(UUID, "UUID")}`;
  }
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup(el as ReactElement);
  const m = div.querySelector("main");
  if (!m) throw new Error("sidan har ingen <main>");
  return m.innerHTML.replace(UUID, "UUID");
}
/** Den aktiva bostadens fyra sidor. */
async function sidorna(): Promise<Record<string, string>> {
  return {
    oversikten: await main(OversiktSida({ searchParams: Promise.resolve({}) })),
    deklarationerna: await main(DeklarationSida({ searchParams: Promise.resolve({}) })),
    slutforsaljningen: await main(SlutforsaljningSida({ searchParams: Promise.resolve({}) })),
    kvittona: await main(KvittonSida()),
  };
}
async function ensam(vem: "A" | "B", lage: Lage) {
  await seeda([vem], vem === "A" ? A : B, lage);
  return sidorna();
}
async function tillsammans(vem: "A" | "B", lage: Lage) {
  await seeda(["A", "B"], vem === "A" ? A : B, lage);
  return sidorna();
}
const text = (html: string) => {
  const d = document.createElement("div");
  d.innerHTML = html;
  return (d.textContent ?? "").replace(/\s+/g, " ");
};

describe("varje bostad ser likadan ut som när den är ensam på kontot", () => {
  const LAGEN: [string, Lage][] = [
    ["båda klara", {}],
    ["A klar, B med frågor kvar", { bFragor: true }],
    ["A med frågor kvar, B klar", { aFragor: true }],
  ];
  for (const [namn, lage] of LAGEN) {
    for (const vem of ["A", "B"] as const) {
      it(`${namn}: ${vem}`, async () => {
        const fore = await ensam(vem, lage);
        const med = await tillsammans(vem, lage);
        for (const sida of Object.keys(fore)) expect(med[sida], sida).toBe(fore[sida]);
      });
    }
  }

  it("förutsättningen: A och B ger olika sidor, och var och en sitt läge", async () => {
    const a = await tillsammans("A", { bFragor: true });
    const b = await tillsammans("B", { bFragor: true });
    expect(text(a.oversikten)).toContain("Inga förbättringar registrerade");
    expect(text(a.oversikten)).not.toContain("Snickeri Nord");
    // Underlaget räknar inga frågor; läget står i förslagets kort och på dess sida.
    expect(text(a.deklarationerna)).toContain("Alla frågor är besvarade.");
    expect(text(a.slutforsaljningen)).toContain("Ruta");
    expect(text(b.oversikten)).toContain("Snickeri Nord AB");
    expect(text(b.deklarationerna)).toContain("Dina svar är sparade.");
    expect(text(b.slutforsaljningen)).not.toContain("Ruta");
    // B:s tal när den är klar: altanen 84 000 − 12 000 i ROT, fasaden
    // 23 500 × (4 − 1) / 5. Utan dem vore jämförelsen av två tomma sidor.
    const bKlar = text((await tillsammans("B", {})).slutforsaljningen);
    expect(bKlar).toMatch(/Ruta 4 · grundförbättringar72 000 kr/);
    expect(bKlar).toMatch(/Ruta 5 · förbättrande reparationer14 100 kr/);
  });
});

describe("ett svar och ett byte rör bara sin bostad", () => {
  it("köpkostnaderna besvarade i A ändrar ingenting i B, och gör A klar", async () => {
    await seeda(["A", "B"], B, { aFragor: true });
    const bFore = await sidorna();
    h.db.tabell("anvandare")[0].aktiv_bostad_id = A;
    const aFore = await sidorna();
    expect(text(aFore.deklarationerna)).toContain("Dina svar är sparade.");
    const form = new FormData();
    form.set("deklaration", "slut");
    form.set("kopkostnader", "12 000");
    expect(await sparaKopkostnader({}, form)).toEqual({ sparat: true });
    expect(h.db.tabell("bostad").find((b) => b.id === A)?.kopkostnader).toBe(1_200_000n);
    expect(h.db.tabell("bostad").find((b) => b.id === B)?.kopkostnader, "B:s köpkostnader orörda").toBe(6_200_000n);
    const aEfter = await sidorna();
    expect(text(aEfter.deklarationerna)).toContain("Alla frågor är besvarade.");
    h.db.tabell("anvandare")[0].aktiv_bostad_id = B;
    expect(await sidorna()).toEqual(bFore);
  });

  it("bytBostad byter vilken bostad som visas, och sidorna är desamma som före bytet", async () => {
    await seeda(["A", "B"], A);
    const a = await sidorna();
    const form = new FormData();
    form.set("bostad_id", B);
    await expect(bytBostad({}, form)).rejects.toThrow("NEXT_REDIRECT /");
    const b = await sidorna();
    expect(text(b.oversikten)).toContain("Snickeri Nord AB");
    form.set("bostad_id", A);
    await expect(bytBostad({}, form)).rejects.toThrow("NEXT_REDIRECT /");
    expect(await sidorna()).toEqual(a);
  });
});

