// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { designensHjalptexter, normalisera } from "./_merkostnadslydelser";
import { REGELPARAMETRAR } from "./_hjalp";

// "Lägg till kvitton" på ett projekt som redan finns (docs/design.md, "Att
// lägga kvitton till ett projekt som redan finns"): flera kvitton i ett svep,
// med samma lista och samma urval som projektskapandets sista steg. Fas 1 var
// till 2026-11-13 det enda stället det gick.
//
// Och merkostnaden: ett projekt som sparats som bättre kvalitet utan belopp
// väntar på frågan. Får projektet ett belopp här ställs den här, i samma
// formulär, med spärren mot projektets nya belopp – den lämnas inte åt en
// upplysning efteråt.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  class Omdirigering extends Error {
    constructor(public url: string) {
      super(`NEXT_REDIRECT ${url}`);
    }
  }
  return { db: skapaFalskDatabas({ forslagForAlla: true }), Omdirigering, inloggad: null as { id: string; email: string } | null };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new h.Omdirigering(url);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/projekt",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "bostad.test" }) }));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }) },
  }),
}));

import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { laggTillKvitton } from "@/app/projekt/[id]/kvitton/actions";
import LaggTillSida from "@/app/projekt/[id]/kvitton/page";
import KvittolistaSida from "@/app/kostnad/page";
import ProjektSida from "@/app/projekt/[id]/page";
import ValjKvittonSida from "@/app/hogar/valj/page";
import { likvardigtMasteAngesFel, likvardigtOverBeloppetFel } from "@/lib/fragetradet-formdata";
import { LIKVARDIGT_ETIKETT } from "@/app/projekt/fragetradet";
import { MERKOSTNAD_ANDRAD_FRAGA } from "@/doman/regeltext";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
window.scrollTo = () => {};

const ANNA = "a0000000-0000-4000-8000-000000000061";
const X = "b0000000-0000-4000-8000-000000000061";
const Y = "b0000000-0000-4000-8000-000000000062";
const P = "c0000000-0000-4000-8000-000000000061";
const ANNAT = "c0000000-0000-4000-8000-000000000062";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const ids: Record<string, string> = {};

function seeda(projekt: Record<string, unknown> = { atgardstyp: "utbytt", battre_kvalitet: true, merkostnad: null, merkostnad_bas: null, skick_forvarv: 1 }) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  for (const id of [X, Y]) {
    db.lagg("bostad", { id, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"), nybyggd_vid_forvarv: false, forsaljningsdatum: datum("2026-12-30") });
  }
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", { id: P, bostad_id: X, namn: "Nytt golv", ar: 2026, ...projekt });
  db.lagg("projekt", { id: ANNAT, bostad_id: X, namn: "Nya taklampor", ar: 2026, atgardstyp: "utbytt", battre_kvalitet: false, skick_forvarv: 2 });
  for (const [namn, belopp, betald, bostad, kopplad] of [
    ["parkett", 1_200_000, "2026-05-02", X, null],
    ["lister", 80_000, "2026-05-09", X, null],
    ["obetald", 300_000, null, X, null],
    ["lampor", 69_000, "2026-06-03", X, ANNAT],
    ["annans", 50_000, "2026-01-01", Y, null],
  ] as const) {
    const k = db.lagg("kostnad", {
      bostad_id: bostad, leverantor: "Golvpoolen", anteckning: `Kvitto för ${namn}`, totalbelopp: belopp,
      dokumentdatum: betald ? datum(betald) : null,
    });
    ids[namn] = k.id as string;
    const rad = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: namn, belopp });
    if (kopplad) db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: kopplad, andel: 1 });
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

/** `likvardigt` ar svaret pa vad ett likvardigt byte hade kostat – fragan ar
 *  vand sedan 2026-11-18, och merkostnaden ar beloppet minus svaret. */
function formular(kvitton: string[], likvardigt?: string): FormData {
  const f = new FormData();
  f.set("projekt_id", P);
  for (const k of kvitton) f.append("kostnad_ider", ids[k]);
  if (likvardigt !== undefined) f.set("likvardigt_byte", likvardigt);
  return f;
}

const kopplade = (projekt: string) => {
  const radTillKostnad = new Map(h.db.tabell("kostnadsrad").map((r) => [r.id as string, r.kostnad_id as string]));
  const namn = new Map(Object.entries(ids).map(([n, id]) => [id, n]));
  return h.db.tabell("radfordelning").filter((f) => f.projekt_id === projekt).map((f) => namn.get(radTillKostnad.get(f.kostnadsrad_id as string)!)).sort();
};
const projektet = () => h.db.tabell("projekt").find((p) => p.id === P)!;

beforeEach(() => seeda({ atgardstyp: "utbytt", battre_kvalitet: false, merkostnad: null, skick_forvarv: 1 }));

describe("flera kvitton i ett svep", () => {
  it("kopplar de valda, och hoppar över ett som hör till ett annat projekt eller en annan bostad", async () => {
    await expect(laggTillKvitton({}, formular(["parkett", "lister", "lampor", "annans"]))).rejects.toThrow(`NEXT_REDIRECT /projekt/${P}`);
    expect(kopplade(P)).toEqual(["lister", "parkett"]);
    expect(kopplade(ANNAT)).toEqual(["lampor"]);
  });

  it("utan valt kvitto sparas ingenting", async () => {
    const fore = h.db.ogonblick();
    expect(await laggTillKvitton({}, formular([]))).toEqual({ fel: "Välj minst ett kvitto.", falt: "kvitton" });
    expect(h.db.ogonblick()).toEqual(fore);
  });

  it("ett kvitto som kopplas någon annanstans under tiden – ingenting sparas", async () => {
    let kapat = false;
    h.db.lyssna((modell) => {
      if (modell !== "kostnad" || kapat) return;
      kapat = true;
      const rad = h.db.tabell("kostnadsrad").find((r) => r.kostnad_id === ids.lister)!;
      h.db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: ANNAT, andel: 1 });
    });
    const svar = await laggTillKvitton({}, formular(["parkett", "lister"]));
    expect(kapat).toBe(true);
    expect(svar.fel).toBe("Ett av kvittona hann kopplas till ett annat projekt medan du valde. Ladda om sidan och välj kvittona igen.");
    expect(kopplade(P)).toEqual([]);
  });
});

describe("merkostnaden som väntade", () => {
  beforeEach(() => seeda());

  it("får projektet ett belopp krävs svaret, och ingenting kopplas utan det", async () => {
    const fore = h.db.ogonblick();
    expect(await laggTillKvitton({}, formular(["parkett"]))).toEqual({ fel: likvardigtMasteAngesFel(1_200_000, false), falt: "merkostnad" });
    expect(h.db.ogonblick()).toEqual(fore);
  });

  it("spärren gäller mot projektets nya belopp – ett svar lika med beloppet avvisas", async () => {
    expect(await laggTillKvitton({}, formular(["parkett", "lister"], "12 800"))).toEqual({
      fel: likvardigtOverBeloppetFel(1_280_000, false),
      falt: "merkostnad",
    });
  });

  it("och svaret 0 kr – merkostnaden hade varit hela beloppet – avvisas", async () => {
    expect(await laggTillKvitton({}, formular(["parkett", "lister"], "0"))).toEqual({
      fel: likvardigtMasteAngesFel(1_280_000, false),
      falt: "merkostnad",
    });
  });

  it("ett giltigt svar sparas med det nya beloppet som bas", async () => {
    // 12 800 kr kostade det, 7 800 kr hade ett likvardigt byte kostat:
    // merkostnaden ar 5 000 kr.
    await expect(laggTillKvitton({}, formular(["parkett", "lister"], "7 800"))).rejects.toThrow("NEXT_REDIRECT");
    expect(projektet()).toMatchObject({ merkostnad: 500_000, merkostnad_bas: 1_280_000, klassificerad_av: ANNA });
    expect(kopplade(P)).toEqual(["lister", "parkett"]);
  });

  it("bara ett kvitto utan datum ger inget belopp – frågan väntar vidare", async () => {
    await expect(laggTillKvitton({}, formular(["obetald"]))).rejects.toThrow("NEXT_REDIRECT");
    expect(projektet()).toMatchObject({ merkostnad: null, merkostnad_bas: null });
    expect(kopplade(P)).toEqual(["obetald"]);
  });

  it("ett projekt med givet svar frågas inte här – det ändrade projektet frågar på sin sida", async () => {
    seeda({ atgardstyp: "utbytt", battre_kvalitet: true, merkostnad: 100_000, merkostnad_bas: 1_200_000, skick_forvarv: 1 });
    // Förutsättningen: svaret stämmer mot projektet innan något läggs till.
    h.db.lagg("radfordelning", { kostnadsrad_id: h.db.tabell("kostnadsrad").find((r) => r.kostnad_id === ids.parkett)!.id, projekt_id: P, andel: 1 });
    const foreSida = document.createElement("div");
    foreSida.innerHTML = renderToStaticMarkup(await ProjektSida({ params: Promise.resolve({ id: P }), searchParams: Promise.resolve({}) }));
    expect(foreSida.textContent).not.toContain(MERKOSTNAD_ANDRAD_FRAGA);

    await expect(laggTillKvitton({}, formular(["lister"], "999 999"))).rejects.toThrow("NEXT_REDIRECT");
    expect(projektet()).toMatchObject({ merkostnad: 100_000, merkostnad_bas: 1_200_000 });
    const sida = document.createElement("div");
    sida.innerHTML = renderToStaticMarkup(await ProjektSida({ params: Promise.resolve({ id: P }), searchParams: Promise.resolve({}) }));
    expect(sida.textContent).toContain(MERKOSTNAD_ANDRAD_FRAGA);
  });
});

describe("sidan", () => {
  async function rendera(vy: unknown): Promise<{ div: HTMLDivElement; stang: () => void }> {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const rot = createRoot(div);
    await act(async () => rot.render((await vy) as Parameters<typeof rot.render>[0]));
    return { div, stang: () => { act(() => rot.unmount()); div.remove(); } };
  }

  // Högarnas lista ersatte projektskapandets sista steg 2026-12-21.
  it("är samma lista som högarnas val av kvitton, rad för rad", async () => {
    // Ett kvitto utan datum är deklarationens fråga om datumet, inte
    // sorteringens, så det får ett datum här.
    h.db.tabell("kostnad").find((k) => k.anteckning === "Kvitto för obetald")!.dokumentdatum = datum("2026-05-20");
    const lagg = await rendera(LaggTillSida({ params: Promise.resolve({ id: P }), searchParams: Promise.resolve({}) }));
    const hogar = await rendera(ValjKvittonSida());
    const lista = (div: HTMLElement) => div.querySelector('ul:has(input[type="checkbox"])')!.outerHTML;
    // Förutsättningen: listan har rader, och samma rader som urvalet säger.
    expect(lagg.div.querySelectorAll('input[type="checkbox"]')).toHaveLength(3);
    expect(lista(lagg.div)).toBe(lista(hogar.div));
    lagg.stang();
    hogar.stang();
  });

  it("merkostnadsfältet kommer när ett valt kvitto ger projektet ett belopp", async () => {
    seeda();
    const s = await rendera(LaggTillSida({ params: Promise.resolve({ id: P }), searchParams: Promise.resolve({}) }));
    const falt = () =>
      [...s.div.querySelectorAll("label")]
        .find((l) => l.textContent?.startsWith(LIKVARDIGT_ETIKETT))
        ?.querySelector<HTMLInputElement>("input") ?? null;
    const ruta = (namn: string) =>
      [...s.div.querySelectorAll("label")].find((l) => l.textContent?.includes(`Kvitto för ${namn}`))!.querySelector("input")!;
    expect(falt()).toBeNull();
    await act(async () => ruta("obetald").click());
    expect(falt(), "ett kvitto utan datum ger inget belopp").toBeNull();
    await act(async () => ruta("parkett").click());
    expect(falt()).not.toBeNull();
    s.stang();
  });

  // Uppmätt 2026-11-16: kryssrutelistan visade bara beloppet, medan
  // kvittolistan sade vad som avgår och vad som räknas med. Det är samma
  // kvitto och samma tal (avgarForKvitto), så raderna jämförs med
  // kvittolistans – hela texten, rad för rad.
  it("kryssrutelistan säger vad som avgår och vad som räknas med, som kvittolistan", async () => {
    seeda();
    const id = "d0000000-0000-4000-8000-000000000061";
    h.db.lagg("kostnad", {
      id, bostad_id: X, leverantor: "Hantverkarna AB", anteckning: "Kvitto med avdrag", totalbelopp: 1_800_000,
      rot_utnyttjat: 300_000, dokumentdatum: datum("2026-04-02"), betaldatum: datum("2026-04-02"),
    });
    h.db.lagg("kostnadsrad", { kostnad_id: id, artikel: "Arbete", belopp: 1_200_000 });
    const egen = h.db.lagg("kostnadsrad", { kostnad_id: id, artikel: "Privat", belopp: 600_000 });
    h.db.lagg("radfordelning", { kostnadsrad_id: egen.id, projekt_id: null, privat: true, andel: 1 });

    const avdrag = (t: string) => /, avgår$| räknas med$/.test(t);
    const lista = document.createElement("div");
    lista.innerHTML = renderToStaticMarkup(await KvittolistaSida({ searchParams: Promise.resolve({}) }));
    // I kvittolistan star "räknas med" sist pa den sista avdragsraden sedan
    // 2026-12-13 (docs/design.md, "Kvittosidorna, ny form"), atskilt med " · ".
    const iListan = [...lista.querySelector(`a[href="/kostnad/${id}"]`)!.querySelectorAll("p")]
      .flatMap((p) => (p.textContent ?? "").split(" · ")).filter(avdrag);
    // Förutsättningen: kvittolistan har båda avdragsraderna. Kvittot är inte
    // sorterat, så kvittolistan säger "Inte sorterat" i stället för "räknas
    // med" sedan 2026-12-23 (Kristoffer, docs/design.md). I kryssrutelistan,
    // där varje kvitto är osorterat, står "räknas med" kvar: den säger vad
    // kvittot räknas med när det läggs i arbetet.
    expect(iListan).toHaveLength(2);

    const s = await rendera(LaggTillSida({ params: Promise.resolve({ id: P }), searchParams: Promise.resolve({}) }));
    const etikett = [...s.div.querySelectorAll("label")].find((l) => l.textContent?.includes("Kvitto med avdrag"));
    expect(etikett, "kvittot i kryssrutelistan").toBeTruthy();
    const iRutan = [...etikett!.querySelectorAll("span")]
      .filter((e) => e.children.length === 0)
      .map((e) => e.textContent ?? "").filter(avdrag);
    expect(iRutan.slice(0, 2)).toEqual(iListan);
    expect(iRutan).toHaveLength(3);
    expect(iRutan[2]).toMatch(/ räknas med$/);
    s.stang();
  });

  it("projektets sida har länken under Kvitton när det finns kvitton att välja, annars inte", async () => {
    const lankar = async () => {
      const div = document.createElement("div");
      div.innerHTML = renderToStaticMarkup(await ProjektSida({ params: Promise.resolve({ id: P }), searchParams: Promise.resolve({}) }));
      return [...div.querySelectorAll("a")].filter((a) => a.textContent === "Välj bland dina kvitton").map((a) => a.getAttribute("href"));
    };
    expect(await lankar()).toEqual([`/projekt/${P}/kvitton`]);
    for (const k of ["parkett", "lister", "obetald"]) {
      h.db.lagg("radfordelning", { kostnadsrad_id: h.db.tabell("kostnadsrad").find((r) => r.kostnad_id === ids[k])!.id, projekt_id: ANNAT, andel: 1 });
    }
    expect(await lankar()).toEqual([]);
  });
});

// ROT-lydelsen i avvisningen (docs/design.md, "Svaret är lika med eller större
// än projektets belopp"): merkostnadsfrågan nås både i projektflödet och här,
// så lydelsen prövas här också – på servern och vid fältet (CLAUDE.md, "Räknar
// en regel upp N ställen, pröva alla N"). Lydelserna själva mot design.md:
// tester/likvardigt-byte.test.ts.
describe("ROT-lydelsen gäller också här", () => {
  const KOK = 6_081_250; // före ROT; 49 225 kr att betala
  function laggTillKoket() {
    const k = h.db.lagg("kostnad", {
      bostad_id: X, leverantor: "Köksbolaget AB", anteckning: "Kvitto för köket", totalbelopp: KOK,
      rot_utnyttjat: 1_158_750, dokumentdatum: datum("2026-05-03"), betaldatum: datum("2026-05-03"),
    });
    ids.kok = k.id as string;
    h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Kök och montering", belopp: KOK });
  }
  beforeEach(() => {
    seeda();
    laggTillKoket();
  });

  it("servern: ett kvitto med ROT ger lydelsen före ROT-avdraget", async () => {
    expect(await laggTillKvitton({}, formular(["kok"], "60 812,50"))).toEqual({
      fel: likvardigtOverBeloppetFel(KOK, true),
      falt: "merkostnad",
    });
  });

  it("servern: utan ROT bland de valda, lydelsen utan ROT – samma väg, andra kvitton", async () => {
    expect(await laggTillKvitton({}, formular(["parkett"], "12 000"))).toEqual({
      fel: likvardigtOverBeloppetFel(1_200_000, false),
      falt: "merkostnad",
    });
  });

  it("vid fältet: hjälptexten och avvisningen med ROT, innan något skickas", async () => {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const rot = createRoot(div);
    await act(async () => rot.render((await LaggTillSida({ params: Promise.resolve({ id: P }), searchParams: Promise.resolve({}) })) as Parameters<typeof rot.render>[0]));
    const ruta = [...div.querySelectorAll("label")].find((l) => l.textContent?.includes("Kvitto för köket"))!.querySelector("input")!;
    await act(async () => ruta.click());
    const label = [...div.querySelectorAll("label")].find((l) => l.textContent?.startsWith(LIKVARDIGT_ETIKETT));
    expect(label, "merkostnadsfrågan").toBeTruthy();
    // Hela hjälptexten, ordagrant ur design.md – citatet med ROT är skrivet
    // för just 60 812,50 kr, köksfakturans belopp före avdraget.
    expect(normalisera(label!.lastElementChild!.textContent!)).toBe(designensHjalptexter()[1][1]);
    const falt = label!.querySelector("input")!;
    const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      satt.call(falt, "60 812,50");
      falt.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const form = div.querySelector("form")!;
    await act(async () => form.requestSubmit());
    const larm = [...div.querySelectorAll('[role="alert"]')].map((e) => e.textContent);
    expect(larm).toEqual([likvardigtOverBeloppetFel(KOK, true)]);
    act(() => rot.unmount());
    div.remove();
  });

  // docs/design.md, "Svaret är noll eller tomt" (2026-11-24): felet ersätter
  // hjälptexten, så ett tomt fält ska också få projektets belopp och bas.
  // Prövar webbläsarens egen spärr – formulärets validera i
  // src/app/projekt/[id]/kvitton/formular.tsx – som ingen annan fil når.
  it("vid fältet: ett tomt svar ger felet med beloppet före ROT, innan något skickas", async () => {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const rot = createRoot(div);
    await act(async () => rot.render((await LaggTillSida({ params: Promise.resolve({ id: P }), searchParams: Promise.resolve({}) })) as Parameters<typeof rot.render>[0]));
    const ruta = [...div.querySelectorAll("label")].find((l) => l.textContent?.includes("Kvitto för köket"))!.querySelector("input")!;
    await act(async () => ruta.click());
    const label = [...div.querySelectorAll("label")].find((l) => l.textContent?.startsWith(LIKVARDIGT_ETIKETT));
    expect(label, "merkostnadsfrågan").toBeTruthy();
    expect(label!.querySelector("input")!.value, "förutsättningen: fältet är tomt").toBe("");
    const form = div.querySelector("form")!;
    await act(async () => form.requestSubmit());
    const larm = [...div.querySelectorAll('[role="alert"]')].map((e) => e.textContent);
    expect(larm).toEqual([likvardigtMasteAngesFel(KOK, true)]);
    expect(kopplade(P), "ingenting kopplades").toEqual([]);
    act(() => rot.unmount());
    div.remove();
  });
});
