// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

// "Räkna inte med det" på kvittots sida (docs/design.md, "Räkna inte med det
// finns för alla kvitton", Kristoffer 2027-01-01): en rad i åtgärdskortet för
// varje kvitto, och alltid vändbar med samma rad.
//
// Den tar inte bort något: bilagan och beloppet ligger kvar. En koppling till
// ett arbete lossas; privata rader rörs inte.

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
  usePathname: () => "/kostnad",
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
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({
    createSignedUrl: vi.fn(async () => ({ data: { signedUrl: "https://x/y" }, error: null })),
    createSignedUrls: vi.fn(async () => ({ data: [], error: null })),
  }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));

import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { sattRaknasInteMed } from "@/app/kostnad/[id]/actions";
import { sparaRaknasInteMed } from "@/app/export/deklaration-actions";
import KostnadSida from "@/app/kostnad/[id]/page";
import KvittolistaSida from "@/app/kostnad/page";
import { lasDesign, lydelseITabellrad } from "./_designtabell";
import {
  raknaInteMedFraga,
  raknaInteMedHjalp,
  raknaInteMedText,
  RAKNA_INTE_MED,
  RAKNA_INTE_MED_HJALP,
  RAKNA_MED_DET_IGEN,
  RAKNAS_INTE_MED,
} from "@/lib/deklaration-text";
import { hamtaValbaraKvitton } from "@/lib/valbara-kvitton";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
window.scrollTo = () => {};

const ANNA = "a0000000-0000-4000-8000-000000000071";
const X = "b0000000-0000-4000-8000-000000000071";
const Y = "b0000000-0000-4000-8000-000000000072";
const P = "c0000000-0000-4000-8000-000000000071";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const fd = (v: Record<string, string>) => {
  const f = new FormData();
  for (const [k, x] of Object.entries(v)) f.set(k, x);
  return f;
};

let kvitto = "";
let annans = "";

function seeda({ arkiverad = false } = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  for (const id of [X, Y]) {
    db.lagg("bostad", { id, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"), nybyggd_vid_forvarv: false });
  }
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", { id: P, bostad_id: X, namn: "Måla sovrummet", ar: 2026, atgardstyp: "utbytt", battre_kvalitet: false, skick_forvarv: 2 });
  // Bauhaus-kvittot (produktspec 11): målningsmaterial och ett privat torkställ.
  const k = db.lagg("kostnad", {
    bostad_id: X, leverantor: "Bauhaus Bromma", anteckning: "Färg och penslar till sovrummet",
    totalbelopp: 102_095, dokumentdatum: datum("2026-08-22"), betaldatum: datum("2026-08-22"), arkiverad, skapad_av: ANNA,
  });
  kvitto = k.id as string;
  db.lagg("bilaga", {
    kostnad_id: k.id, lagringsnyckel: `x/${k.id}.jpg`, filnamn: "kvitto.jpg", mimetyp: "image/jpeg",
    storlek: 120_000, uppladdning_bekraftad: true,
  });
  const farg = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "LIVING VÄGGFÄRG HE", belopp: 79_195 });
  if (!arkiverad) db.lagg("radfordelning", { kostnadsrad_id: farg.id, projekt_id: P, andel: 1 });
  const tork = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "TORKSTATIV SUSSI BLA", belopp: 22_900 });
  db.lagg("radfordelning", { kostnadsrad_id: tork.id, projekt_id: null, privat: true, andel: 1 });
  const a = db.lagg("kostnad", {
    bostad_id: Y, leverantor: "Byggmax", totalbelopp: 50_000, dokumentdatum: datum("2026-01-01"), betaldatum: datum("2026-01-01"),
  });
  annans = a.id as string;
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

const kostnaden = () => h.db.tabell("kostnad").find((k) => k.id === kvitto)!;
const fordelningar = () => {
  const rader = new Set(h.db.tabell("kostnadsrad").filter((r) => r.kostnad_id === kvitto).map((r) => r.id));
  return h.db.tabell("radfordelning").filter((f) => rader.has(f.kostnadsrad_id));
};

beforeEach(() => seeda());

describe("markeringen", () => {
  it("sätter svaret, lossar arbetet och rör inget annat", async () => {
    const bilagorFore = h.db.tabell("bilaga").length;
    expect(await sattRaknasInteMed(kvitto, true)).toEqual({});
    expect(kostnaden()).toMatchObject({ raknas_inte_med: true, arkiverad: false, totalbelopp: 102_095 });
    expect(fordelningar()).toMatchObject([{ projekt_id: null, privat: true }]);
    expect(h.db.tabell("bilaga")).toHaveLength(bilagorFore);
  });

  it("samma kontroll för tillbaka kvittot – utan projekt, och det går att välja till ett igen", async () => {
    await sattRaknasInteMed(kvitto, true);
    expect(await sattRaknasInteMed(kvitto, false)).toEqual({});
    expect(kostnaden()).toMatchObject({ raknas_inte_med: null, arkiverad: false });
    expect((await hamtaValbaraKvitton(X)).map((k) => k.id)).toEqual([kvitto]);
  });

  it("en annan bostads kvitto går inte att markera", async () => {
    expect(await sattRaknasInteMed(annans, true)).toEqual({ fel: "Kvittot hittades inte." });
    expect(h.db.tabell("kostnad").find((k) => k.id === annans)!.raknas_inte_med ?? null).toBeNull();
  });

  it("ett kvitto med det äldre svaret, arkiverad, tas tillbaka på samma sätt", async () => {
    seeda({ arkiverad: true });
    expect(await sattRaknasInteMed(kvitto, false)).toEqual({});
    expect(kostnaden()).toMatchObject({ raknas_inte_med: null, arkiverad: false });
  });

  it("kvittolistan visar tillståndet, och kvittot är inte med i årets summa", async () => {
    const lista = async () => {
      const div = document.createElement("div");
      div.innerHTML = renderToStaticMarkup(await KvittolistaSida({ searchParams: Promise.resolve({}) }));
      return div;
    };
    // 1 020,95 kr minus den privata delen 229,00 kr.
    const text = (e: HTMLElement) => (e.textContent ?? "").replace(/\s/g, " ");
    expect(text(await lista()), "förutsättningen: summan finns före svaret").toContain("791,95 kr");
    await sattRaknasInteMed(kvitto, true);
    const div = await lista();
    expect(text(div)).not.toContain("791,95 kr");
    const rad = [...div.querySelectorAll("a")].find((a) => a.getAttribute("href") === `/kostnad/${kvitto}`);
    expect(rad?.textContent).toContain("Räknas inte med");
  });
});

// Frågan i förslaget gäller det som är osorterat: delen som redan ligger i ett
// arbete ska fortsätta räknas (docs/design.md, samma avsnitt).
describe("svaret i deklarationsförslaget på ett kvitto som delvis ligger i ett arbete", () => {
  it("lossar inte arbetet, och kvittot räknas fortfarande i listan", async () => {
    expect(await sparaRaknasInteMed({}, fd({ kostnad: kvitto, raknas_inte_med: "ja" }))).toEqual({ sparat: true });
    expect(kostnaden().raknas_inte_med).toBe(true);
    expect(fordelningar().map((f) => f.projekt_id)).toContain(P);
    const div = document.createElement("div");
    div.innerHTML = renderToStaticMarkup(await KvittolistaSida({ searchParams: Promise.resolve({}) }));
    expect((div.textContent ?? "").replace(/\s/g, " ")).toContain("791,95 kr räknas med");
    expect(div.textContent).not.toContain("Räknas inte med");
  });
});

describe("var kontrollen står", () => {
  async function kvittosidan(): Promise<{ div: HTMLDivElement; andra: () => Promise<void>; stang: () => void }> {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const rot = createRoot(div);
    await act(async () => rot.render(await KostnadSida({ params: Promise.resolve({ id: kvitto }), searchParams: Promise.resolve({}) })));
    return {
      div,
      andra: async () => {
        const knapp = [...div.querySelectorAll("button")].find((b) => b.textContent === "Ändra uppgifterna")!;
        await act(async () => knapp.click());
      },
      stang: () => {
        act(() => rot.unmount());
        div.remove();
      },
    };
  }

  const kontrollen = (div: HTMLElement) =>
    [...div.querySelectorAll("button")].filter((b) => /^Räkna (inte med det|med det igen)/.test(b.textContent ?? ""));

  // Sedan 2026-12-13 (docs/design.md, "Kvittosidorna, ny form") står
  // kontrollen i läslägets åtgärdskort, som tredje av fyra val, och inte
  // längre i ändringsläget under privatfältet. Proven till dess krävde
  // motsatsen och är omskrivna efter den nya platsen.
  const atgarderna = (div: HTMLElement) =>
    [...div.querySelectorAll("[data-atgarder] button, [data-atgarder] a")].map((e) => e.textContent);

  it("i läslägets åtgärdskort, som tredje val, och aldrig i ändringsläget", async () => {
    const s = await kvittosidan();
    expect(atgarderna(s.div)).toEqual([
      "Ändra uppgifterna",
      "Dela upp kvittot",
      `${RAKNA_INTE_MED}${RAKNA_INTE_MED_HJALP}`,
      "Ta bort kvittot",
    ]);
    await s.andra();
    const lagret = s.div.querySelector("[data-andringslage]")!;
    expect(lagret, "förutsättningen: ändringsläget är öppet").not.toBeNull();
    expect(kontrollen(lagret as HTMLElement)).toEqual([]);
    s.stang();
  });

  it.each([
    ["svaret", async () => void (await sattRaknasInteMed(kvitto, true))],
    ["det äldre svaret, arkiverad", async () => seeda({ arkiverad: true })],
  ])("efter %s: märket under beloppet, inget räknas med, och raden tar tillbaka det", async (_namn, satt) => {
    await satt();
    const s = await kvittosidan();
    const kort = s.div.querySelector("[data-huvudkort]")!;
    expect(kort.querySelector("[data-utan-projekt]")?.textContent).toBe(RAKNAS_INTE_MED);
    expect(kort.querySelector("[data-raknas-med]")).toBeNull();
    expect(s.div.querySelector("[data-vad-gallde-kvittot]")).toBeNull();
    expect(atgarderna(s.div)[2]).toBe(RAKNA_MED_DET_IGEN);
    s.stang();
  });

  // docs/design.md, "Ett arbete som blir tomt tas bort" (Kristoffer 2027-01-01).
  it("är kvittot det enda i arbetet frågar den först, och Avbryt ändrar ingenting", async () => {
    const m = lasDesign().match(/Frågan: \*"(Räkna inte med kvittot\?[^"]+)"\* Delas bostaden står sist \*"([^"]+)"\*/);
    if (!m) throw new Error("design.md saknar frågan innan Räkna inte med det");
    const fraga = m[1].replace("Fasaden", "Måla sovrummet");
    const s = await kvittosidan();
    const tryck = async (text: RegExp) => {
      const knapp = [...s.div.querySelectorAll("button")].find((b) => text.test(b.textContent ?? ""))!;
      await act(async () => knapp.click());
    };
    const rutan = () => s.div.querySelector('[data-rakna-inte-med] [role="dialog"] p')?.textContent ?? null;
    await tryck(/^Räkna inte med det/);
    expect(rutan()).toBe(fraga);
    expect(h.db.tabell("projekt").map((p) => p.id)).toContain(P);
    await tryck(/^Avbryt$/);
    expect(rutan()).toBeNull();
    expect(kostnaden().raknas_inte_med ?? null).toBeNull();
    await tryck(/^Räkna inte med det/);
    await tryck(/^Räkna inte med det$/);
    expect(kostnaden().raknas_inte_med).toBe(true);
    expect(h.db.tabell("projekt").map((p) => p.id)).not.toContain(P);
    s.stang();
    expect(raknaInteMedFraga(["Måla sovrummet"], true)).toBe(`${fraga} ${m[2]}`);
  });

  it("har arbetet fler kvitton sparas valet direkt", async () => {
    const k = h.db.lagg("kostnad", { bostad_id: X, leverantor: "Colorama", totalbelopp: 50_000, dokumentdatum: datum("2026-08-23") });
    const r = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Färg", belopp: 50_000 });
    h.db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: P, andel: 1 });
    const s = await kvittosidan();
    await act(async () => kontrollen(s.div)[0].click());
    expect(s.div.querySelector('[role="dialog"]')).toBeNull();
    expect(kostnaden().raknas_inte_med).toBe(true);
    s.stang();
  });

  it("valet och hjälptexten för flera kvitton på en gång, ur design.md", () => {
    const cell = (rad: string) => lydelseITabellrad(lasDesign(), rad).slice(2, -2);
    expect(raknaInteMedText(6)).toBe(cell("Valet, flera kvitton på en gång"));
    expect(raknaInteMedHjalp(6)).toBe(cell("Hjälptexten, flera kvitton på en gång"));
    expect([raknaInteMedText(1), raknaInteMedHjalp(1)]).toEqual([RAKNA_INTE_MED, RAKNA_INTE_MED_HJALP]);
  });

  // Beslutat av Kristoffer 2027-01-01 (docs/design.md, "Kvittots sida"): varje
  // kort har sin egen ram, och ingen ram går runt dem.
  it("inget kort ligger inne i ett annat", async () => {
    const s = await kvittosidan();
    const kort = [...s.div.querySelectorAll("main .rounded-xl.border")];
    expect(kort.length, "förutsättningen: sidan har flera kort").toBeGreaterThan(2);
    expect(kort.filter((k) => k.parentElement!.closest(".rounded-xl.border"))).toEqual([]);
    s.stang();
  });
});
