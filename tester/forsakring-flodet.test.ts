// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { normalisera } from "./_merkostnadslydelser";

// Försäkringsfrågan i projektflödet, prövad på det som renderas
// (docs/design.md, "Försäkringsärendet"; CLAUDE.md, 2026-12-09). Den riktiga
// sidan körs mot en falsk databas; bara server-actionen är utbytt, så att
// provet ser vad som skickas. Lydelserna läses ur designfilen inne i provet.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return {
    db: skapaFalskDatabas(),
    inloggad: null as { id: string; email: string } | null,
    skapaProjekt: vi.fn(async (_f: unknown, _d: FormData): Promise<{ skapat?: string; nasta?: string; fel?: string; falt?: string }> => ({})),
    ersatt: vi.fn(),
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
  usePathname: () => "/projekt/nytt",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: h.ersatt }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test" }),
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => {} }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }) },
  }),
}));
vi.mock("@/app/projekt/actions", () => ({ skapaProjekt: h.skapaProjekt }));

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import NyttProjektSida from "@/app/projekt/nytt/page";
import { utkastNyckel } from "@/app/projekt/nytt/flode";
import {
  FORSAKRING_ETIKETT,
  FORSAKRING_FRAGA,
  FORSAKRING_HJALP,
  FORSAKRING_HJALPTEXT,
  FORSAKRING_JA,
  FORSAKRING_MASTE_ANGES,
  FORSAKRING_NEJ,
  FORSAKRING_ANDRAD,
  forsakringOverBetaltFel,
  forsakringResultatRad,
} from "@/lib/forsakring-formdata";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ANNA = "a0000000-0000-4000-8000-0000000000f1";
const X = "b0000000-0000-4000-8000-0000000000f1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const FARG = "Färg och penslar till sovrummet, väggarna var slitna sedan vi flyttade in";
let fargId = "";

function seeda() {
  const { db } = h;
  db.nollstall();
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Kvarnvägen 3", upplatelseform: "bostadsratt",
    tilltradesdatum: datum("2021-03-01"), nybyggd_vid_forvarv: false,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  // Bauhaus-kvittot (produktspec 11): 1 020,95 kr, varav 229 kr privat.
  const k = db.lagg("kostnad", {
    bostad_id: X, leverantor: "Bauhaus Bromma", anteckning: FARG, totalbelopp: 102_095,
    dokumentdatum: datum("2026-08-22"), betaldatum: datum("2026-08-22"), skapad_av: ANNA,
  });
  fargId = k.id as string;
  db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "LIVING VÄGGFÄRG HE", belopp: 79_195 });
  const privat = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "TORKSTATIV SUSSI BLA", belopp: 22_900 });
  db.lagg("radfordelning", { kostnadsrad_id: privat.id, projekt_id: null, privat: true, andel: 1 });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

let behallare: HTMLDivElement;
let rot: Root;

beforeEach(() => {
  seeda();
  h.skapaProjekt.mockReset();
  h.skapaProjekt.mockResolvedValue({});
  h.ersatt.mockReset();
  window.localStorage.clear();
  vi.stubGlobal("scrollTo", () => {});
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
  vi.unstubAllGlobals();
});

async function rendera() {
  const vy = await NyttProjektSida({ searchParams: Promise.resolve({}) });
  await act(async () => rot.render(vy));
}

/** Synligt = inte inne i nagot med attributet hidden. */
function synlig(el: Element): boolean {
  return el.closest("[hidden]") === null;
}

function synligText(): string {
  const kopia = behallare.cloneNode(true) as HTMLElement;
  kopia.querySelectorAll("[hidden]").forEach((e) => e.remove());
  return kopia.textContent ?? "";
}

/** Framsteget som "N av M". */
function framsteg(): string {
  // Stegindikatorns aktuella steg av alla dess steg (docs/design.md,
  // "Projektsidorna, ny form"). Stannar om den saknas.
  const indikatorer = behallare.querySelectorAll("[data-stegindikator]");
  expect(indikatorer, "stegindikatorn ska stå en gång").toHaveLength(1);
  const steg = [...indikatorer[0].querySelectorAll("li")];
  const aktuella = steg.filter((li) => li.getAttribute("aria-current") === "step");
  expect(aktuella, "ett aktuellt steg").toHaveLength(1);
  return `${steg.indexOf(aktuella[0]) + 1} av ${steg.length}`;
}

function knapp(text: string): HTMLButtonElement {
  const k = [...behallare.querySelectorAll("button")].find((b) => synlig(b) && b.textContent === text);
  if (!k) throw new Error(`Ingen synlig knapp "${text}"`);
  return k;
}

async function tryck(text: string) {
  await act(async () => knapp(text).click());
}

async function skrivNamn(namn: string) {
  const falt = behallare.querySelector<HTMLInputElement>('input[type="text"]')!;
  const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    satt.call(falt, namn);
    falt.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function synligaLarm(): string[] {
  return [...behallare.querySelectorAll('[role="alert"]')].filter(synlig).map((e) => e.textContent!);
}


async function svaraBygghNytt() {
  await skrivNamn("Badrummet efter vattenskadan");
  await tryck("Nästa");
  await tryck("Ja, det är helt nytt");
  await tryck("Nästa");
}

function forsakringsfalt(): HTMLInputElement | null {
  const etikett = [...behallare.querySelectorAll("label")].find(
    (l) => synlig(l) && l.textContent?.startsWith(FORSAKRING_ETIKETT),
  );
  return etikett?.querySelector<HTMLInputElement>("input") ?? null;
}

async function skriv(falt: HTMLInputElement, text: string) {
  const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    satt.call(falt, text);
    falt.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function kryssa() {
  await act(async () => behallare.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click());
}

async function spara() {
  await act(async () => knapp("Spara projektet").closest("form")!.requestSubmit(knapp("Spara projektet")));
}

/** Elementet vars hela text ar `text`, synligt. */
function finns(text: string): boolean {
  return [...behallare.querySelectorAll("p, legend, button, span")].some(
    (e) => synlig(e) && normalisera(e.textContent ?? "") === normalisera(text),
  );
}

// Läses inne i provet, aldrig på modulnivå (CLAUDE.md).
function avsnitt(): string {
  const text = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
  const start = text.indexOf("#### Försäkringsärendet");
  expect(start, "avsnittet Försäkringsärendet i design.md").toBeGreaterThanOrEqual(0);
  const slut = text.indexOf("\n**Ett formulär i ett steg är inget flöde", start);
  expect(slut, "slutet på avsnittet").toBeGreaterThan(start);
  return text.slice(start, slut);
}

/** Citatraderna i avsnittet, utan markering, i ordning. */
function citat(): string[] {
  return avsnitt()
    .split("\n")
    .filter((r) => r.startsWith(">"))
    .map((r) => normalisera(r.replace(/^>\s?/, "").replace(/\*\*/g, "")));
}

describe("lydelserna är designfilens", () => {
  it("frågan, hjälprutan, etiketten och hjälptexten", () => {
    const c = citat();
    expect(c[0]).toBe(normalisera(FORSAKRING_FRAGA));
    expect(c[1]).toBe(normalisera(FORSAKRING_HJALP));
    expect(c[2]).toBe(normalisera(FORSAKRING_ETIKETT));
    expect(c[3]).toBe(normalisera(FORSAKRING_HJALPTEXT));
  });

  it("de två felen, med avsnittets tal 120 000 kr", () => {
    const c = citat();
    expect(c[4]).toBe(normalisera(FORSAKRING_MASTE_ANGES));
    expect(c[5]).toBe(normalisera(forsakringOverBetaltFel(12_000_000)));
  });

  it("upplysningen när projektet ändrats", () => {
    expect(citat()[6]).toBe(normalisera(`${FORSAKRING_ANDRAD} Svara på frågan`));
  });

  it("alternativen och raden under fältet", () => {
    const a = avsnitt();
    expect(a).toContain(`**"${FORSAKRING_JA}"** och **"${FORSAKRING_NEJ}"**`);
    expect(normalisera(a)).toContain(`*"${normalisera(forsakringResultatRad(12_000_000, 8_000_000))}"*`);
  });
});

describe("frågan i flödet", () => {
  it("står i kvittosteget först när ett kvitto med något hon betalat är valt", async () => {
    await rendera();
    await svaraBygghNytt();
    expect(framsteg()).toBe("3 av 3");
    expect(finns(FORSAKRING_FRAGA), "ingen fråga utan valt kvitto").toBe(false);
    await kryssa();
    expect(finns(FORSAKRING_FRAGA), "frågan när kvittot valts").toBe(true);
    expect(forsakringsfalt(), "inget beloppsfält före Ja").toBeNull();
  });

  it("utan valt kvitto skickas inget svar", async () => {
    await rendera();
    await svaraBygghNytt();
    await spara();
    expect(h.skapaProjekt).toHaveBeenCalledTimes(1);
    expect(h.skapaProjekt.mock.calls[0][1].has("forsakringsarende")).toBe(false);
  });

  it("obesvarad går att spara, och skickas som obesvarad", async () => {
    await rendera();
    await svaraBygghNytt();
    await kryssa();
    await spara();
    expect(h.skapaProjekt).toHaveBeenCalledTimes(1);
    expect(h.skapaProjekt.mock.calls[0][1].get("forsakringsarende")).toBe("");
  });

  it("Nej skickas som nej", async () => {
    await rendera();
    await svaraBygghNytt();
    await kryssa();
    await tryck(FORSAKRING_NEJ);
    await spara();
    expect(h.skapaProjekt.mock.calls[0][1].get("forsakringsarende")).toBe("nej");
  });

  it("Ja kräver ett belopp större än noll och högst det hon betalade, 791,95 kr", async () => {
    // Bauhaus-kvittot: 1 020,95 kr, varav 229 kr privat och ingen ROT.
    await rendera();
    await svaraBygghNytt();
    await kryssa();
    await tryck(FORSAKRING_JA);
    await spara();
    expect(h.skapaProjekt).not.toHaveBeenCalled();
    expect(synligaLarm()).toEqual([FORSAKRING_MASTE_ANGES]);

    await skriv(forsakringsfalt()!, "791,96");
    await spara();
    expect(h.skapaProjekt).not.toHaveBeenCalled();
    expect(synligaLarm()).toEqual([forsakringOverBetaltFel(79_195)]);

    await skriv(forsakringsfalt()!, "500");
    expect(finns(forsakringResultatRad(79_195, 50_000)), "raden under fältet").toBe(true);
    expect(normalisera(forsakringResultatRad(79_195, 50_000))).toBe("Du betalade själv 791,95 kr. 291,95 kr räknas med.");
    await spara();
    expect(h.skapaProjekt).toHaveBeenCalledTimes(1);
    const data = h.skapaProjekt.mock.calls[0][1];
    expect(data.get("forsakringsarende")).toBe("ja");
    expect(data.get("forsakringsersattning")).toBe("500");
  });

  it("lika med det hon betalade går igenom", async () => {
    await rendera();
    await svaraBygghNytt();
    await kryssa();
    await tryck(FORSAKRING_JA);
    await skriv(forsakringsfalt()!, "791,95");
    await spara();
    expect(h.skapaProjekt).toHaveBeenCalledTimes(1);
  });

  it("svaret ligger kvar i utkastet", async () => {
    await rendera();
    await svaraBygghNytt();
    await kryssa();
    await tryck(FORSAKRING_JA);
    await skriv(forsakringsfalt()!, "400");
    act(() => rot.unmount());
    rot = createRoot(behallare);
    await rendera();
    expect(forsakringsfalt()?.value).toBe("400");
  });
});
