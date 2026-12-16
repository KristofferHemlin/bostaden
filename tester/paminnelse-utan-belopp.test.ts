// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Påminnelsen om kvitton som saknar belopp, och raden om lagringen
// (docs/design.md, beslutat av Kristoffer 2026-12-15):
//
//   1. Nästa steg på översikten: "1 kvitto saknar belopp" går först, från ett
//      kvitto, och leder till kvittot – flera leder till kvittolistan. Ett
//      tomt utkast räknas inte.
//   2. Översiktens klara deklarationskort säger varför talen är preliminära:
//      en rad per skäl och länken Visa till Återstår. Samma villkor som
//      ordet – ett kvitto före tillträdet ger varken ordet eller en rad.
//      Talen är desamma med och utan kvittot.
//   3. Registreringens mörka fält: "Kvitton och bilder lagras inom EU."
//
// Sidan renderas mot den falska databasen, och lydelserna läses ur design.md
// inne i proven, aldrig på modulnivå (CLAUDE.md, "Tester").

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
import { Ram } from "@/app/registrera/ram";
import { PAMINNELSE_ORDNING, paminnelseText } from "@/lib/aterstar";

const design = () => readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
const ren = (t: string | null | undefined) => (t ?? "").replace(/[  ]/g, " ").replace(/\s+/g, " ").trim();

/** Tabellen som börjar med rubrikraden `huvud`, rad för rad, cellerna
 *  trimmade. Faller med namn om den saknas. */
function tabell(huvud: string): string[][] {
  const rader = design().split("\n");
  const i = rader.indexOf(huvud);
  if (i < 0) throw new Error(`design.md saknar tabellen ${huvud}`);
  const ut: string[][] = [];
  for (let j = i + 2; j < rader.length && rader[j].startsWith("|"); j++) {
    ut.push(rader[j].split("|").slice(1, -1).map((c) => c.trim()));
  }
  if (ut.length === 0) throw new Error(`tabellen ${huvud} i design.md är tom`);
  return ut;
}
/** Nästa stegs rubrik och rad, ur tabellen "Antal | Rubrik | Rad". */
function nastaSteget(antal: number): { rubrik: string; rad: string } {
  const [ett, flera] = tabell("| Antal | Rubrik | Rad |");
  const [, rubrik, rad] = antal === 1 ? ett : flera;
  return { rubrik: rubrik.replace("{n}", String(antal)), rad };
}
/** Deklarationskortets rader, ur tabellen "Skäl | Ett | Flera". */
const skalensRader = () => tabell("| Skäl | Ett | Flera |");

const ANNA = "a0000000-0000-4000-8000-0000000000e1";
const X = "b0000000-0000-4000-8000-0000000000e1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", tilltradesdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false, kopeskilling: 270_000_000n,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

/** Egen tidsstämpel per kvitto, så att ordningen är bestämd (CLAUDE.md,
 *  "Lika tidsstämplar är ingen ordning"). */
let n = 0;
const stampel = () => new Date(Date.UTC(2025, 0, 1, 0, 0, ++n));

/** Ett fotat kvitto som aldrig fyllts i: en bilaga, inget belopp. */
function utkast(leverantor = "Snickeri Nord AB"): string {
  const k = h.db.lagg("kostnad", { bostad_id: X, leverantor, totalbelopp: null, skapad_at: stampel() });
  h.db.lagg("bilaga", { kostnad_id: k.id, sokvag: `x/${k.id}.jpg`, filtyp: "image/jpeg" });
  return k.id as string;
}
/** Ett tomt utkast: varken bilaga eller fält – finns inte för henne. */
function tomtUtkast() {
  h.db.lagg("kostnad", { bostad_id: X, totalbelopp: null, skapad_at: stampel() });
}
function kvittoUtanProjekt() {
  const k = h.db.lagg("kostnad", {
    bostad_id: X, leverantor: "Beijer Bygg", totalbelopp: 120_000,
    dokumentdatum: datum("2025-05-02"), betaldatum: datum("2025-05-02"), skapad_at: stampel(),
  });
  h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp: 120_000 });
}

async function sidan(): Promise<HTMLElement> {
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup((await OversiktSida({ searchParams: Promise.resolve({}) })) as ReactElement);
  return div;
}

describe("nästa steg: kvitton som saknar belopp", () => {
  it("ett kvitto: rubriken och raden ur design.md, och kortet leder till kvittot", async () => {
    seeda();
    const id = utkast();
    const sida = await sidan();
    const kort = sida.querySelector("[data-nasta-steg] [data-kvitton-utan-belopp]");
    if (!kort) throw new Error("kortet för kvitton utan belopp renderas inte");
    const { rubrik, rad } = nastaSteget(1);
    expect(ren(kort.querySelector("h2")?.textContent)).toBe(rubrik);
    expect(ren(kort.querySelector("p")?.textContent)).toBe(rad);
    expect(kort.getAttribute("href")).toBe(`/kostnad/nytt?utkast=${id}&fran=/`);
  });

  it("två kvitton: pluralis, och kortet leder till kvittolistan", async () => {
    seeda();
    utkast();
    utkast("Byggmax");
    const sida = await sidan();
    const kort = sida.querySelector("[data-kvitton-utan-belopp]");
    if (!kort) throw new Error("kortet för kvitton utan belopp renderas inte");
    const { rubrik, rad } = nastaSteget(2);
    expect(ren(kort.querySelector("h2")?.textContent)).toBe(rubrik);
    expect(ren(kort.querySelector("p")?.textContent)).toBe(rad);
    expect(kort.getAttribute("href")).toBe("/kostnad");
  });

  it("går före kvitton utan projekt", async () => {
    seeda();
    kvittoUtanProjekt();
    kvittoUtanProjekt();
    // Kontrollen: utan utkastet står kortet för kvitton utan projekt där.
    expect((await sidan()).querySelector("[data-nasta-steg] [data-kvitton-utan-projekt]")).not.toBeNull();
    utkast();
    const sida = await sidan();
    expect(sida.querySelector("[data-nasta-steg] [data-kvitton-utan-belopp]")).not.toBeNull();
    expect(sida.querySelector("[data-nasta-steg] [data-kvitton-utan-projekt]")).toBeNull();
  });

  it("ett tomt utkast ger inget kort", async () => {
    seeda();
    // Obesvarad andel: nästa steg finns, så att frånvaron av kortet betyder
    // något och inte bara att inget steg visades.
    h.db.tabell("medlemskap")[0].agarandel = null;
    tomtUtkast();
    const sida = await sidan();
    // Kontrollen: sidan renderade nästa steg, så att frånvaron betyder något.
    expect(sida.querySelector("[data-nasta-steg]")).not.toBeNull();
    expect(sida.querySelector("[data-kvitton-utan-belopp]")).toBeNull();
  });
});

describe("det klara deklarationskortet säger varför talen är preliminära", () => {
  async function klar() {
    seeda();
    const p = h.db.lagg("projekt", { bostad_id: X, namn: "Altan", ar: 2022, atgardstyp: "nybyggnad" });
    const k = h.db.lagg("kostnad", {
      bostad_id: X, leverantor: "Bygg AB", totalbelopp: 5_800_000, dokumentdatum: datum("2022-05-01"),
      betaldatum: datum("2022-05-01"), skapad_at: stampel(),
    });
    const r = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Altan", belopp: 5_800_000 });
    h.db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: p.id, andel: 1 });
    const b = h.db.tabell("bostad")[0];
    b.forsaljningsdatum = datum("2026-06-01");
    b.forsaljningspris = 320_000_000n;
    b.forsaljningsutgifter = 6_000_000n;
    await gorDeklarationenKlar(h.db, X);
  }
  function kortet(sida: HTMLElement): Element {
    const kort = sida.querySelector("[data-klar-deklaration]");
    if (!kort) throw new Error("det klara deklarationskortet renderas inte");
    return kort;
  }
  const ruta4 = (kort: Element) =>
    ren([...kort.querySelectorAll(".divide-y > div")].find((r) => /Ruta.4/.test(r.textContent ?? ""))?.lastElementChild?.textContent);

  it("ett kvitto utan belopp: Preliminärt står kvar, raden ur design.md och Visa till Återstår", async () => {
    await klar();
    const fore = kortet(await sidan());
    expect(fore.querySelector("[data-paminnelser]"), "utan kvittot: ingen rad").toBeNull();
    expect(ruta4(fore)).toBe("58 000 kr");
    const id = utkast();
    // Sedan 2026-12-16 oppnar ett nytt utkast efter forsaljningen
    // deklarationen igen (CLAUDE.md, "Kvittona efter försäljningen"): utan
    // svar finns inget klart kort. Med svaret "Räkna inte med det" ar den
    // klar, och raden om varfor star kvar.
    expect((await sidan()).querySelector("[data-klar-deklaration]"), "obesvarat: inget klart kort").toBeNull();
    h.db.tabell("kostnad").find((k) => k.id === id)!.raknas_inte_med = true;
    const kort = kortet(await sidan());
    const raderna = kort.querySelector("[data-paminnelser]");
    if (!raderna) throw new Error("raderna om varför renderas inte");
    const [, ett] = skalensRader().find(([skal]) => skal === "Saknar belopp")!;
    expect([...raderna.querySelectorAll("li")].map((li) => ren(li.textContent))).toEqual([ett]);
    const visa = raderna.querySelector("a");
    expect(ren(visa?.textContent)).toBe("Visa");
    expect(visa?.getAttribute("href")).toBe("/export/forsaljning/kvitton#aterstar");
    // Talet är detsamma; bara ordet framför det är nytt.
    expect(ruta4(kort)).toBe("Preliminärt 58 000 kr");
  });

  it("ett kvitto före tillträdet ger varken ordet eller en rad", async () => {
    await klar();
    const k = h.db.lagg("kostnad", {
      bostad_id: X, leverantor: "Gammal faktura", totalbelopp: 300_000, dokumentdatum: datum("2018-01-10"),
      betaldatum: datum("2018-01-10"), skapad_at: stampel(),
    });
    h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Färg", belopp: 300_000 });
    const kort = kortet(await sidan());
    expect(kort.querySelector("[data-paminnelser]")).toBeNull();
    expect(ruta4(kort)).toBe("58 000 kr");
  });

  it("varje skäl har sina två rader ur design.md, i tabellens ordning", () => {
    const tab = skalensRader();
    expect(tab).toHaveLength(PAMINNELSE_ORDNING.length);
    PAMINNELSE_ORDNING.forEach((skal, i) => {
      const [, ett, flera] = tab[i];
      expect(paminnelseText({ skal, antal: 1 })).toBe(ett);
      expect(paminnelseText({ skal, antal: 3 })).toBe(flera.replace("{n}", "3"));
    });
  });
});

describe("registreringens mörka fält", () => {
  it("raden nederst säger lagras inom EU, ordagrant ur design.md", () => {
    const m = design().match(/Nederst: \*"([^"]+)"\*/);
    if (!m) throw new Error("design.md saknar raden nederst i registreringens mörka fält");
    const div = document.createElement("div");
    div.innerHTML = renderToStaticMarkup(createElement(Ram, { sidofalt: null, children: null }));
    const rader = [...div.querySelectorAll("aside p")].map((p) => ren(p.textContent));
    expect(rader).toContain(m[1]);
  });
});
