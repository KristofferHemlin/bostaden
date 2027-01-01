// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";
import { REGELPARAMETRAR } from "./_hjalp";

// Projektsidorna i ny form (docs/design.md, "Projektsidorna, ny form",
// beslutat 2026-12-13). Proven här vaktar det avsnittet lägger till:
// lydelserna, som läses ur filen inne i varje prov, och var de står.
// Flödets egna regler – en fråga per skärm, att den går vidare av sig själv
// och fältet Välj del av bostaden – prövas i projekt-nytt-flode.test.ts och
// i webbläsarproven för flödet.
//
// Inga tal prövas här: summorna och vad som räknas med är beräkningens, och
// deras prov är oförändrade.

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
  useSearchParams: () => new URLSearchParams(),
  redirect: (url: string) => {
    throw new h.Omdirigering(url);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/projekt",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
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
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));

import { act } from "react";
import { createRoot } from "react-dom/client";
import HogarSida from "@/app/hogar/page";
import ProjektSida from "@/app/projekt/[id]/page";
import RedigeraSida from "@/app/projekt/[id]/redigera/page";
import ValjSida from "@/app/projekt/[id]/kvitton/page";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ANNA = "a0000000-0000-4000-8000-0000000000f1";
const X = "b0000000-0000-4000-8000-0000000000f1";
const FONSTER = "c0000000-0000-4000-8000-0000000000f1"; // fem kvitton, besvarat
const TOMT = "c0000000-0000-4000-8000-0000000000f2"; // utan kvitton
const HOG = "c0000000-0000-4000-8000-0000000000f3"; // utan svar
const MALADE = "c0000000-0000-4000-8000-0000000000f4"; // merkostnaden ändrad
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda({ frittKvitto = true } = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Kvarnvägen 3", upplatelseform: "fastighet",
    inkopsdatum: datum("2021-03-01"), nybyggd_vid_forvarv: false, forsaljningsdatum: datum("2026-12-30"), ombildning_fran_hyresratt: false,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  let s = 0;
  const skapad = () => new Date(Date.UTC(2025, 0, 1, 0, 0, ++s));
  db.lagg("projekt", {
    id: FONSTER, bostad_id: X, namn: "Bytte fönster", ar: 2024, atgardstyp: "utbytt",
    battre_kvalitet: true, merkostnad: 1_200_000, merkostnad_bas: 6_000_000, skick_forvarv: 1,
    motivering: "Mäklarbilden visar rutten karm", skapad_at: skapad(),
  });
  db.lagg("projekt", { id: TOMT, bostad_id: X, namn: "Byggde förråd", ar: 2024, atgardstyp: "nybyggnad", skapad_at: skapad() });
  db.lagg("projekt", { id: HOG, bostad_id: X, namn: "Rivning", ar: 2024, atgardstyp: null, skapad_at: skapad() });
  db.lagg("projekt", {
    id: MALADE, bostad_id: X, namn: "Målade fasaden", ar: 2024, atgardstyp: "utbytt",
    battre_kvalitet: true, merkostnad: 100_000, merkostnad_bas: 900_000, skick_forvarv: 2, skapad_at: skapad(),
  });
  const kvitto = (leverantor: string, belopp: number, dag: string, projekt: string | null) => {
    const k = db.lagg("kostnad", {
      bostad_id: X, leverantor, totalbelopp: belopp, dokumentdatum: datum(dag), betaldatum: datum(dag), skapad_av: ANNA,
    });
    const rad = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: leverantor, belopp });
    if (projekt) db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: projekt, privat: false, andel: 1 });
  };
  for (const [i, lev] of ["Fönsterfabriken", "Montage AB", "Byggmax", "Bauhaus", "Beijer"].entries()) {
    kvitto(lev, 1_200_000, `2024-04-0${i + 1}`, FONSTER);
  }
  kvitto("Rivab", 800_000, "2024-05-01", HOG);
  kvitto("Färghuset", 500_000, "2024-06-01", MALADE);
  if (frittKvitto) {
    kvitto("Clas Ohlson", 40_000, "2024-07-01", null);
    kvitto("Jula", 60_000, "2024-07-02", null);
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

beforeEach(() => seeda());

/** Avsnittet "Projektsidorna, ny form" ur docs/design.md, läst i provet. */
function avsnittet(): string {
  const d = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
  const start = d.indexOf("### Projektsidorna, ny form");
  if (start < 0) throw new Error('design.md saknar avsnittet "Projektsidorna, ny form"');
  const slut = d.indexOf("\n### ", start + 10);
  return d.slice(start, slut < 0 ? undefined : slut);
}

/** En fetstilad lydelse i avsnittet, **"…"** – eller ett fel som säger vilken. */
function lydelse(fras: string): string {
  if (!avsnittet().includes(`**"${fras}"**`)) throw new Error(`design.md saknar lydelsen **"${fras}"**`);
  return fras;
}

async function rendera(vy: Promise<unknown>): Promise<{ div: HTMLDivElement; stang: () => void }> {
  const div = document.createElement("div");
  document.body.appendChild(div);
  const rot = createRoot(div);
  const element = await vy;
  await act(async () => rot.render(element as never));
  return {
    div,
    stang: () => {
      act(() => rot.unmount());
      div.remove();
    },
  };
}

const sidan = (id: string) => rendera(ProjektSida({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) }));
// Hogarna ersatte projektlistan 2026-12-21, och hogens rad bar det
// projektlistans rad bar: beloppet, och pricken med skalet.
const listan = () => rendera(HogarSida());

/** Texten hon ser: utan det som bara finns för uppläsare och utan dolt. */
function synligText(e: Element): string {
  const k = e.cloneNode(true) as Element;
  k.querySelectorAll(".sr-only, [hidden]").forEach((x) => x.remove());
  return (k.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** Projektets rad i listan, hittad på namnet hon läser. */
function listrad(div: HTMLElement, namn: string): HTMLElement {
  const rad = [...div.querySelectorAll<HTMLElement>("[data-projektrad]")].find((r) =>
    [...r.querySelectorAll("a span")].some((a) => a.textContent === namn),
  );
  if (!rad) throw new Error(`Ingen rad för ${namn}`);
  return rad;
}

describe("högarnas rader", () => {
  it("ett projekt utan kvitton har Inga kvitton än i beloppets plats, aldrig 0 kr", async () => {
    const s = await listan();
    const rad = listrad(s.div, "Byggde förråd");
    const ord = lydelse("Inga kvitton än");
    expect([...rad.querySelectorAll("span, p")].filter((e) => e.textContent === ord)).toHaveLength(1);
    expect(rad.textContent).not.toMatch(/\b0\s?kr/);
    // Förutsättningen: ett projekt med kvitton har ett belopp där i stället.
    expect(listrad(s.div, "Bytte fönster").textContent).not.toContain(ord);
    s.stang();
  });

  it("ett projekt som väntar har pricken och skälet, de andra varken prick eller antal kvitton", async () => {
    const s = await listan();
    const skalet = (namn: string) => {
      const rad = listrad(s.div, namn);
      const prick = rad.querySelector("[data-atgardsprick]");
      // Skälet står efter pricken och året, i stället för vad det räknas som.
      return prick ? prick.nextElementSibling!.textContent!.trim() : null;
    };
    // Ett projekt utan svar står i listan med pricken och raden om frågorna
    // (alternativ C, 2026-12-21), och leder till frågorna.
    expect(skalet("Rivning")).toBe("Frågorna väntar på svar");
    expect(listrad(s.div, "Rivning").querySelector("a")!.getAttribute("href")).toMatch(/\/redigera\?/);
    expect(skalet("Målade fasaden")).toBe(`2024 · ${lydelse("Merkostnaden behöver ett svar")}`);
    expect(skalet("Bytte fönster")).toBeNull();
    expect(skalet("Byggde förråd")).toBeNull();
    // Inget antal kvitton på raderna.
    for (const r of s.div.querySelectorAll("[data-projektrad]")) expect(r.textContent).not.toMatch(/\d+ kvitt/);
    s.stang();
  });
});

describe("projektets sida", () => {
  it("summan står i huvudkortet med räknas med i underlaget under", async () => {
    const s = await sidan(FONSTER);
    const kortet = s.div.querySelector<HTMLElement>("[data-huvudkort]");
    expect(kortet, "huvudkortet").not.toBeNull();
    const summan = kortet!.querySelector("[data-huvudsumma]");
    expect(summan, "summan").not.toBeNull();
    const under = summan!.nextElementSibling;
    expect(under?.textContent).toBe(lydelse("räknas med i underlaget"));
    s.stang();
  });

  // Webbgenomgången 2026-12-23: Saras fasad stod som 60 000 kr räknas med,
  // fast hennes andel är hälften (Kristoffer 2026-12-23). Raden läses ur
  // design.md; summan är densamma.
  it("med flera ägare säger raden under summan att den gäller hela bostaden", async () => {
    const d = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const rad = d.match(/^\| Arbetets sida, under summan, när bostaden har flera ägare \| \*"([^"]+)"\* \|$/m)?.[1];
    if (!rad) throw new Error("design.md saknar raden för flera ägare");
    const ensam = await sidan(FONSTER);
    const summaEnsam = ensam.div.querySelector("[data-huvudsumma]")?.textContent;
    expect(ensam.div.querySelector("[data-raknas-med]")?.textContent).toBe("räknas med i underlaget");
    ensam.stang();

    h.db.lagg("anvandare", { id: "a0000000-0000-4000-8000-0000000000f9", epost: "bo@exempel.se" });
    h.db.lagg("medlemskap", { anvandare_id: "a0000000-0000-4000-8000-0000000000f9", bostad_id: X, agarandel: 50 });
    const delad = await sidan(FONSTER);
    expect(delad.div.querySelector("[data-raknas-med]")?.textContent).toBe(rad);
    expect(delad.div.querySelector("[data-huvudsumma]")?.textContent).toBe(summaEnsam);
    delad.stang();
  });

  // Testrundan 2026-12-21: badrummet stod som 66 380, 65 090 och 53 090 kr
  // utan förklaring (Kristoffer 2026-12-23). Lydelsens form läses ur
  // design.md; talen räknas av beräkningen, och raden prövar att de visas.
  it("under räknas med står talet på kvittona och vad som avgår, och ingen rad utan avdrag", async () => {
    const d = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const exempel = d.match(/^\| Arbetets sida, under det som räknas med, exempel \| \*"([^"]+)"\* \|$/m)?.[1];
    if (!exempel) throw new Error("design.md saknar exemplet för arbetets sida");
    const form = exempel.replace(/\d[\d\u00a0 ]*kr/g, "{belopp}");
    expect(form).toBe("{belopp} på kvittona, varav ROT {belopp} avgår");

    // Färghuset: 10 000 kr, varav 2 000 kr ROT och 1 000 kr som inte hörde till bostaden.
    const { db } = h;
    const k = db.lagg("kostnad", {
      bostad_id: X, leverantor: "Måleri AB", totalbelopp: 1_000_000, rot_utnyttjat: 200_000,
      dokumentdatum: datum("2024-06-02"), betaldatum: datum("2024-06-02"), skapad_av: ANNA,
    });
    const r1 = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Målning", belopp: 900_000 });
    db.lagg("radfordelning", { kostnadsrad_id: r1.id, projekt_id: MALADE, privat: false, andel: 1 });
    const r2 = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Grill", belopp: 100_000 });
    db.lagg("radfordelning", { kostnadsrad_id: r2.id, projekt_id: null, privat: true, andel: 1 });

    const s = await sidan(MALADE);
    const rad = s.div.querySelector("[data-avdragsrad]");
    // 5 000 + 9 000 kr på kvittona; ROT 2 000 kr ligger helt på bostadens 9 000.
    expect(rad?.textContent).toBe(
      form.replace("{belopp}", "14\u00a0000\u00a0kr").replace("{belopp}", "2\u00a0000\u00a0kr"),
    );
    expect(s.div.querySelector("[data-huvudsumma]")?.textContent).toBe("12\u00a0000\u00a0kr");
    s.stang();

    const f = await sidan(FONSTER);
    expect(f.div.querySelector("[data-avdragsrad]"), "utan avdrag ingen rad").toBeNull();
    f.stang();
  });

  it("Byt namn står under rubriken och leder till Vad och var", async () => {
    const d = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const text = d.match(/^\| Flödet och arbetets sida, länken vid namnet \| \*"([^"]+)"\* \|$/m)?.[1];
    if (!text) throw new Error("design.md saknar länken vid namnet");
    const s = await sidan(FONSTER);
    const rubrik = s.div.querySelector("[data-huvudkort] h1");
    const lank = rubrik?.nextElementSibling;
    expect(lank?.textContent).toBe(text);
    expect(lank?.getAttribute("href")).toBe(`/projekt/${FONSTER}/vad-och-var`);
    s.stang();
  });

  it("ett projekt utan svar säger på kvittona under summan, aldrig räknas med i underlaget", async () => {
    const s = await sidan(HOG);
    const kortet = s.div.querySelector<HTMLElement>("[data-huvudkort]")!;
    const summan = kortet.querySelector("[data-huvudsumma]");
    expect(summan, "förutsättningen: projektet har en summa").not.toBeNull();
    expect(summan!.nextElementSibling?.textContent).toBe(lydelse("på kvittona"));
    expect(kortet.textContent).not.toContain("räknas med i underlaget");
    s.stang();
  });

  it("ett projekt utan kvitton har Inga kvitton än i summans plats och Inga kvitton i projektet än under Kvittona", async () => {
    const s = await sidan(TOMT);
    const kortet = s.div.querySelector<HTMLElement>("[data-huvudkort]")!;
    expect(kortet.querySelector("[data-huvudsumma]"), "ingen summa").toBeNull();
    expect([...kortet.querySelectorAll("p")].map((p) => p.textContent)).toContain(lydelse("Inga kvitton än"));
    expect(kortet.textContent).not.toContain("räknas med i underlaget");
    expect(s.div.textContent).toContain(lydelse("Inga kvitton i arbetet än."));
    s.stang();
  });

  it("frågorna som saknar svar står i en enda ruta, med den orange knappen där och Lägg till kvitto i sand", async () => {
    const s = await sidan(HOG);
    const rutor = s.div.querySelectorAll<HTMLElement>("[data-vantar-pa-svar]");
    expect(rutor).toHaveLength(1);
    const text = "Frågorna om det här är inte besvarade än. Det tas med i underlaget när du svarat på dem.";
    expect(avsnittet(), "lydelsen i design.md").toContain(`*"${text}"*`);
    expect(rutor[0].textContent).toContain(text);
    const svara = [...rutor[0].querySelectorAll("a")].find((a) => a.textContent === "Svara på frågorna");
    expect(svara?.className).toMatch(/\bbg-accent\b/);
    const lagg = [...s.div.querySelectorAll("a")].find((a) => synligText(a) === "Lägg till kvitto");
    expect(lagg, "Lägg till kvitto").toBeDefined();
    expect(lagg!.className).not.toMatch(/\bbg-accent\b/);
    // Och ett besvarat projekt har ingen ruta, och då är Lägg till kvitto orange.
    const b = await sidan(FONSTER);
    expect(b.div.querySelectorAll("[data-vantar-pa-svar]")).toHaveLength(0);
    const orange = [...b.div.querySelectorAll("a")].find((a) => synligText(a) === "Lägg till kvitto");
    expect(orange!.className).toMatch(/\bbg-accent\b/);
    b.stang();
    s.stang();
  });

  it("Frågorna visar tre svar, resten bakom Visa alla svar, och Skick vid försäljningen säger Frågas när du sålt", async () => {
    // Raden säger så medan bostaden är osåld.
    h.db.tabell("bostad")[0].forsaljningsdatum = null;
    const s = await sidan(FONSTER);
    const rubrik = [...s.div.querySelectorAll("h2")].find((e) => e.textContent === "Frågorna")!;
    const delen = rubrik.closest("section")!;
    const synliga = () =>
      [...delen.querySelectorAll("div")]
        .filter((d) => d.children.length === 2 && d.children[0].tagName === "SPAN" && !d.closest("[hidden]"))
        .map((d) => d.children[0].textContent);
    expect(synliga()).toEqual(["Vad gjordes", "Kvalitet", "Skick när du köpte"]);
    const knapp = [...delen.querySelectorAll("button")].find((b) => b.textContent === lydelse("Visa alla svar"));
    expect(knapp, "Visa alla svar").toBeDefined();
    await act(async () => knapp!.click());
    expect(knapp!.textContent).toBe(lydelse("Visa färre"));
    expect(synliga()).toEqual(["Vad gjordes", "Kvalitet", "Skick när du köpte", "Hur vet du det?", "Skick vid försäljningen"]);
    const salj = [...delen.querySelectorAll("div")].find(
      (d) => d.children.length === 2 && d.children[0].textContent === "Skick vid försäljningen",
    )!;
    expect(salj.children[1].textContent).toBe(lydelse("Frågas när du sålt"));
    expect(salj.querySelector("[data-atgardsprick]"), "ingen prick").toBeNull();
    await act(async () => knapp!.click());
    expect(knapp!.textContent).toBe("Visa alla svar");
    expect(synliga()).toHaveLength(3);
    s.stang();
  });

  it("Kvittona visar fyra, och resten bakom Visa {n} till", async () => {
    const s = await sidan(FONSTER);
    const rubrik = [...s.div.querySelectorAll("h2")].find((e) => e.textContent === "Kvittona")!;
    const delen = rubrik.closest("section")!;
    const synligaKvitton = () =>
      [...delen.querySelectorAll('a[data-kvittorad]')].filter((a) => !a.closest("[hidden]")).length;
    // Förutsättningen: projektet har fler än fyra kvitton.
    expect(delen.querySelectorAll('a[data-kvittorad]')).toHaveLength(5);
    expect(synligaKvitton()).toBe(4);
    const text = lydelse("Visa {n} till").replace("{n}", "1");
    const knapp = [...delen.querySelectorAll("button")].find((b) => b.textContent === text);
    expect(knapp, text).toBeDefined();
    await act(async () => knapp!.click());
    expect(synligaKvitton()).toBe(5);
    s.stang();
  });

  it("Välj bland dina står bredvid Lägg till kvitto bara när det finns kvitton att välja", async () => {
    const s = await sidan(FONSTER);
    const valj = [...s.div.querySelectorAll("a")].filter((a) => synligText(a) === lydelse("Välj bland dina"));
    expect(valj.map((a) => a.getAttribute("href"))).toEqual([`/projekt/${FONSTER}/kvitton`]);
    s.stang();
    seeda({ frittKvitto: false });
    const utan = await sidan(FONSTER);
    expect([...utan.div.querySelectorAll("a")].filter((a) => synligText(a) === "Välj bland dina")).toHaveLength(0);
    utan.stang();
  });
});

describe("Frågorna och Välj bland dina kvitton", () => {
  it("hjälptexten står bakom Visa förklaringen och fälls ut till Dölj förklaringen", async () => {
    const s = await rendera(RedigeraSida({ params: Promise.resolve({ id: FONSTER }), searchParams: Promise.resolve({}) }));
    const visa = lydelse("Visa förklaringen");
    const lankar = [...s.div.querySelectorAll("button")].filter((b) => b.textContent === visa);
    expect(lankar.length, "en länk per fråga med hjälp").toBeGreaterThan(0);
    // Hjälptexten finns inte förrän hon bett om den, utom på nytt eller bytt,
    // där den alltid syns (Kristoffer 2027-01-01).
    const alltid = [...s.div.querySelectorAll("[data-hjalpruta]")];
    expect(alltid.map((r) => r.textContent)).toEqual([lydelseITabellrad(lasDesign(), "Nytt eller bytt, förklaringen").replace(/^\*"|"\*$/g, "")]);
    await act(async () => lankar[0].click());
    expect(lankar[0].textContent).toBe(lydelse("Dölj förklaringen"));
    expect(lankar[0].getAttribute("aria-expanded")).toBe("true");
    const rutor = [...s.div.querySelectorAll("[data-hjalpruta]")].filter((r) => r !== alltid[0]);
    expect(rutor, "en utfälld hjälptext").toHaveLength(1);
    expect(rutor[0].closest("fieldset")).toBe(lankar[0].closest("fieldset"));
    await act(async () => lankar[0].click());
    expect(lankar[0].textContent).toBe(visa);
    expect(s.div.querySelectorAll("[data-hjalpruta]")).toHaveLength(1);
    s.stang();
  });

  it("foten säger hur många kvitton som läggs till", async () => {
    const s = await rendera(ValjSida({ params: Promise.resolve({ id: FONSTER }), searchParams: Promise.resolve({}) }));
    const knapp = () => s.div.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(avsnittet()).toContain('*"Lägg till"* när inget är valt');
    expect(knapp().textContent).toBe("Lägg till");
    const rutor = [...s.div.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
    expect(rutor, "två kvitton att välja").toHaveLength(2);
    await act(async () => rutor[0].click());
    expect(avsnittet()).toContain('*"Lägg till 1 kvitto"* för ett');
    expect(knapp().textContent).toBe("Lägg till 1 kvitto");
    await act(async () => rutor[1].click());
    expect(knapp().textContent).toBe(lydelse("Lägg till {n} kvitton").replace("{n}", "2"));
    s.stang();
  });
});
