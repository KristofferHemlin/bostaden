// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// En såld bostad, med och utan kvitton (docs/design.md, "En såld bostad" och
// "Utan kvitton säger den klara deklarationen att 0 kr är rätt", beslutade av
// Kristoffer 2026-12-15). Fallet bakom: hon köpte, gjorde ingenting och sålde.
//
//   A. En såld bostad visar aldrig förstaskärmen. Utan kvitton, och med
//      frågor kvar, står i stället kortet "Inga kvitton på {adress}" utan
//      knapp; när deklarationen är klar visas det inte (2026-12-16).
//   B. Översikten har ingen Lägg till kvitto när bostaden är såld (2026-12-16);
//      fliken Kvitton behåller sin. Skärmens enda orange
//      element är deklarationens: "Svara på frågorna" i slutförsäljningens
//      kort när frågor återstår, "Öppna underlaget" när den är klar.
//   C. Utan kvitton säger den klara deklarationen att 0 kr är rätt, på
//      översikten och på deklarationens sida.
//   D. Utan kvitton visas inte "Visa kvittona bakom beloppen".
//
// Sidorna renderas mot den falska databasen, och lydelserna läses ur
// design.md inne i proven, aldrig på modulnivå (CLAUDE.md, "Tester").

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
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));

import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import OversiktSida from "@/app/page";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import KvittolistaSida from "@/app/kostnad/page";

const design = () => readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
const ren = (t: string | null | undefined) => (t ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim();

/** Kortets rubrik och rad, ur tabellen "Del | Text". */
function kortetsText(adress: string): { rubrik: string; rad: string } {
  const rader = design().split("\n");
  const i = rader.indexOf("| Del | Text |");
  if (i < 0) throw new Error("design.md saknar tabellen | Del | Text |");
  const celler = rader.slice(i + 2, i + 4).map((r) => r.split("|").slice(1, -1).map((c) => c.trim()));
  const rubrik = celler.find((c) => c[0] === "Rubrik")?.[1];
  const rad = celler.find((c) => c[0] === "Rad")?.[1];
  if (!rubrik || !rad) throw new Error("tabellen | Del | Text | saknar Rubrik eller Rad");
  return { rubrik: rubrik.replace("{adress}", adress), rad };
}
/** Primärknappens text i slutförsäljningens kort. */
function svaraPaFragorna(): string {
  const m = design().match(/har det sist en primärknapp, \*\*"([^"]+)"\*\*/);
  if (!m) throw new Error("design.md saknar primärknappen i slutförsäljningens kort");
  return m[1];
}
/** Raden om att 0 kr är rätt: citatet efter stycket om den. */
function ingaForbattringar(): string {
  const s = design();
  const i = s.indexOf("**Utan kvitton säger den klara deklarationen att 0 kr är rätt");
  if (i < 0) throw new Error("design.md saknar stycket Utan kvitton säger den klara deklarationen att 0 kr är rätt");
  const m = s.slice(i).match(/\n> (.+)\n/);
  if (!m) throw new Error("stycket om 0 kr saknar sitt citat");
  return m[1].trim();
}

const ANNA = "a0000000-0000-4000-8000-0000000000f1";
const X = "b0000000-0000-4000-8000-0000000000f1";
const ADRESS = "Ringvägen 8";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda({ sald }: { sald: boolean }) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: ADRESS, upplatelseform: "bostadsratt", tilltradesdatum: datum("2021-09-01"),
    kopeskilling: 310_000_000n,
    ...(sald ? { forsaljningsdatum: datum("2026-11-20"), forsaljningspris: 345_000_000n } : {}),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}
function ettKvitto() {
  const p = h.db.lagg("projekt", { bostad_id: X, namn: "Golv", ar: 2023, atgardstyp: "nybyggnad" });
  const k = h.db.lagg("kostnad", {
    bostad_id: X, leverantor: "Bygg AB", totalbelopp: 5_800_000, dokumentdatum: datum("2023-05-01"),
    betaldatum: datum("2023-05-01"), skapad_at: new Date(Date.UTC(2025, 0, 1)),
  });
  const r = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Golv", belopp: 5_800_000 });
  h.db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: p.id, andel: 1 });
}

async function rendera(e: Promise<unknown> | unknown): Promise<HTMLElement> {
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup((await e) as ReactElement);
  return div;
}
const oversikten = () => rendera(OversiktSida({ searchParams: Promise.resolve({}) }));
const deklarationen = () => rendera(SlutforsaljningSida({ searchParams: Promise.resolve({}) }));

/** Skärmens orange element: texten på varje element med accentytan. */
const orange = (sida: HTMLElement) => [...sida.querySelectorAll('[class~="bg-accent"]')].map((e) => ren(e.textContent));
/** Varje Lägg till kvitto på sidan. */
const laggTill = (sida: HTMLElement) => [...sida.querySelectorAll("a")].filter((a) => ren(a.textContent) === "Lägg till kvitto");
const forstaskarmen = (sida: HTMLElement) =>
  [...sida.querySelectorAll("h1")].some((e) => ren(e.textContent).startsWith("Spara kvittona nu"));

describe("A och B: översikten för en såld bostad", () => {
  it("osåld utan kvitton: förstaskärmen och Lägg till kvitto som enda orange", async () => {
    seeda({ sald: false });
    const sida = await oversikten();
    expect(forstaskarmen(sida)).toBe(true);
    expect(sida.querySelector("[data-sald-utan-kvitton]")).toBeNull();
    expect(orange(sida)).toEqual(["Lägg till kvitto"]);
  });

  it("såld utan kvitton, frågor kvar: kortet ur design.md, och Svara på frågorna är enda orange", async () => {
    seeda({ sald: true });
    const sida = await oversikten();
    const { rubrik, rad } = kortetsText(ADRESS);
    expect(forstaskarmen(sida), "förstaskärmen visas inte").toBe(false);
    const kort = sida.querySelector("[data-sald-utan-kvitton]");
    if (!kort) throw new Error("kortet för en såld bostad utan kvitton saknas");
    expect(ren(kort.querySelector("h2")?.textContent)).toBe(rubrik);
    expect(ren(kort.querySelector("p")?.textContent)).toBe(rad);
    expect(laggTill(sida), "ingen Lägg till kvitto på översikten").toEqual([]);
    expect(orange(sida)).toEqual([svaraPaFragorna()]);
    const knapp = sida.querySelector("[data-svara-pa-fragorna]");
    expect(knapp?.getAttribute("href")).toBe("/export/forsaljning");
  });

  it("såld med kvitton, frågor kvar: ingen Lägg till kvitto på översikten, men på fliken Kvitton, och Svara på frågorna orange", async () => {
    seeda({ sald: true });
    ettKvitto();
    const sida = await oversikten();
    expect(sida.querySelector("[data-sald-utan-kvitton]")).toBeNull();
    expect(laggTill(sida), "ingen Lägg till kvitto på översikten").toEqual([]);
    const lista = await rendera(KvittolistaSida({ searchParams: Promise.resolve({}) }));
    expect(laggTill(lista).length, "fliken Kvitton behåller sin").toBe(1);
    expect(orange(sida)).toEqual([svaraPaFragorna()]);
  });

  it("såld utan kvitton, klar: inget kort, 0 kr är rätt en gång, och Öppna underlaget är enda orange", async () => {
    seeda({ sald: true });
    await gorDeklarationenKlar(h.db, X);
    const sida = await oversikten();
    expect(forstaskarmen(sida)).toBe(false);
    expect(sida.querySelector("[data-sald-utan-kvitton]"), "kortet visas inte när deklarationen är klar").toBeNull();
    expect(laggTill(sida)).toEqual([]);
    expect(ren(sida.textContent).split("0 kr är rätt").length - 1, "beskedet står en gång").toBe(1);
    expect(orange(sida)).toEqual(["Öppna underlaget"]);
  });
});

describe("C och D: den klara deklarationen utan kvitton", () => {
  it("översiktens kort: raden ur design.md under talen, och 0 kr står kvar", async () => {
    seeda({ sald: true });
    await gorDeklarationenKlar(h.db, X);
    const kort = (await oversikten()).querySelector("[data-klar-deklaration]");
    if (!kort) throw new Error("det klara deklarationskortet saknas");
    expect(ren(kort.querySelector("[data-inga-forbattringar]")?.textContent)).toBe(ingaForbattringar());
    const ruta4 = [...kort.querySelectorAll(".divide-y > div")].find((r) => /Ruta.4/.test(r.textContent ?? ""));
    expect(ren(ruta4?.lastElementChild?.textContent)).toBe("0 kr");
  });

  it("med kvitton: ingen sådan rad på översikten", async () => {
    seeda({ sald: true });
    ettKvitto();
    await gorDeklarationenKlar(h.db, X);
    const kort = (await oversikten()).querySelector("[data-klar-deklaration]");
    if (!kort) throw new Error("det klara deklarationskortet saknas");
    expect(kort.querySelector("[data-inga-forbattringar]")).toBeNull();
  });

  it("deklarationens sida: raden i Det här förs till, och ingen knapp till kvittona", async () => {
    seeda({ sald: true });
    await gorDeklarationenKlar(h.db, X);
    const sida = await deklarationen();
    const kort = sida.querySelector("[data-redovisningssatt]");
    if (!kort) throw new Error("kortet Det här förs till saknas");
    expect(ren(kort.querySelector("[data-inga-forbattringar]")?.textContent)).toBe(ingaForbattringar());
    const knappar = [...sida.querySelectorAll("a")].map((a) => ren(a.textContent));
    expect(knappar).not.toContain("Visa kvittona bakom beloppen");
    expect(knappar, "Ändra svaren står kvar").toContain("Ändra svaren");
  });

  it("deklarationens sida med kvitton: knappen till kvittona, ingen rad om 0 kr", async () => {
    seeda({ sald: true });
    ettKvitto();
    await gorDeklarationenKlar(h.db, X);
    const sida = await deklarationen();
    expect(sida.querySelector("[data-inga-forbattringar]")).toBeNull();
    const knappar = [...sida.querySelectorAll("a")].map((a) => ren(a.textContent));
    expect(knappar).toContain("Visa kvittona bakom beloppen");
  });
});
