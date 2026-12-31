// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Projekt som skapades före omläggningen (docs/design.md, under
// Projektlistan): atgardstyp null, ofta utan namn, med kvitton. Ett sådant
// finns i produktionen och rörs inte där – gränssnittet ska klara det, utan
// /genomgang/fragor:
//
//   * projektsidans Svara på frågorna och underlagets Återstår leder till
//     redigeringen
//   * redigeringen heter Berätta vad du gjort när svaret saknas
//   * ett tomt namn visas som kvittona, aldrig rakt av
//   * årsetiketten sätts till tidigaste betaldatum när svaren ges
//   * Väntar på frågor står kvar i projektlistan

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
import { renderToStaticMarkup } from "react-dom/server";
import { redigeraProjekt } from "@/app/projekt/actions";
import ProjektSida from "@/app/projekt/[id]/page";
import RedigeraSida from "@/app/projekt/[id]/redigera/page";
import HogarSida from "@/app/hogar/page";
import SvaraSida from "@/app/export/svara/[deklaration]/page";

// Efter forsaljningen ar ett projekt som vantar pa sina fragor en fraga i
// deklarationen (CLAUDE.md, "Kvittona efter försäljningen", 2026-12-16). Till
// dess stod det under Återstår i underlaget bakom en klar deklaration, en rad
// per ar.
async function Fragan(fraga: string) {
  await gorDeklarationenKlar(h.db);
  return SvaraSida({
    params: Promise.resolve({ deklaration: "forsaljning" }),
    searchParams: Promise.resolve({ fraga }),
  });
}


const ANNA = "a0000000-0000-4000-8000-000000000081";
const X = "b0000000-0000-4000-8000-000000000081";
const HOG = "c0000000-0000-4000-8000-000000000081";
const KLAR = "c0000000-0000-4000-8000-000000000082";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const design = () => readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");

/** Rubrikerna ur design.md: utan svar ("Undantaget är ett projekt utan
 *  svar"), och med svar – skärmens namn är delens, och frågeträdets del är
 *  den andra av de tre ("Skärmen heter samma sak som delen den ändrar").
 *  Raden under "Projekt som skapades före omläggningen" säger fortfarande
 *  "Ändra projekt" för ett besvarat projekt; den är äldre än delningen och
 *  läses inte här. */
function rubrikerna(): { utan: string; med: string } {
  const utan = design().match(/Undantaget är ett projekt utan svar\.\*\* Då heter skärmen fortfarande \*\*"([^"]+)"\*\*/);
  const delar = design().match(/\*\*Skärmen heter samma sak som delen den ändrar\.\*\* \*([^*]+)\*, \*([^*]+)\*, \*([^*]+)\*\./);
  if (!utan || !delar) throw new Error("design.md saknar skärmarnas rubriker");
  return { utan: utan[1], med: delar[2] };
}

function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false, forsaljningsdatum: datum("2026-12-30"),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  // Som raden i produktionen: inget namn, inga svar, kvitton. Etiketten 2026
  // är fel med flit – kvittona är betalda 2024 och 2025.
  db.lagg("projekt", { id: HOG, bostad_id: X, namn: "", ar: 2026, atgardstyp: null });
  db.lagg("projekt", {
    id: KLAR, bostad_id: X, namn: "Ny altan", ar: 2026, atgardstyp: "nybyggnad",
  });
  for (const [leverantor, dag, projekt] of [
    ["BAUHAUS", "2024-11-02", HOG],
    ["Byggmax", "2025-02-10", HOG],
    ["Byggmax", "2025-03-01", KLAR],
  ] as const) {
    const k = db.lagg("kostnad", {
      bostad_id: X, leverantor, totalbelopp: 600_000, dokumentdatum: datum(dag), betaldatum: datum(dag),
    });
    const rad = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp: 600_000 });
    db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: projekt, andel: 1 });
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

async function dom(vy: unknown): Promise<HTMLDivElement> {
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup((await vy) as Parameters<typeof renderToStaticMarkup>[0]);
  return div;
}

const lankar = (div: HTMLElement, text: string) =>
  [...div.querySelectorAll("a")].filter((a) => a.textContent === text).map((a) => a.getAttribute("href"));

const NAMNET = "2 kvitton · BAUHAUS, Byggmax";

beforeEach(() => seeda());

describe("projektsidan", () => {
  it("heter som sina kvitton, och Svara på frågorna leder till redigeringen", async () => {
    const s = await dom(ProjektSida({ params: Promise.resolve({ id: HOG }), searchParams: Promise.resolve({}) }));
    expect([...s.querySelectorAll("h1")].map((x) => x.textContent)).toEqual([NAMNET]);
    expect(lankar(s, "Svara på frågorna")).toEqual([`/projekt/${HOG}/redigera`]);
    expect(s.innerHTML).not.toContain("/genomgang");
    expect(lankar(s, "Ändra"), "inget svar att ändra").not.toContain(`/projekt/${HOG}/redigera`);
  });

  // Ändra projektet är ersatt av en Ändra per del (docs/design.md,
  // "Projektsidan ändras i delar"); frågorna ändras under Frågorna.
  it("ett besvarat projekt har ingen Svara på frågorna, men en Ändra till frågorna", async () => {
    const s = await dom(ProjektSida({ params: Promise.resolve({ id: KLAR }), searchParams: Promise.resolve({}) }));
    expect(lankar(s, "Svara på frågorna")).toEqual([]);
    expect(lankar(s, "Ändra")).toContain(`/projekt/${KLAR}/redigera`);
  });
});

describe("redigeringen", () => {
  async function rendera(id: string): Promise<HTMLDivElement> {
    const div = document.createElement("div");
    document.body.appendChild(div);
    const rot = createRoot(div);
    await act(async () => rot.render(await RedigeraSida({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) })));
    const kopia = div.cloneNode(true) as HTMLDivElement;
    act(() => rot.unmount());
    div.remove();
    return kopia;
  }

  // Bakåtlänken med projektets namn är sedan 2026-12-13 Avbryt i toppraden
  // (docs/design.md, "Projektsidorna, ny form"); den leder dit hon kom
  // ifrån. Namnet på ett projekt utan namn prövas på sidorna som visar det.
  it("heter Berätta vad du gjort när svaret saknas, och Avbryt leder till projektet", async () => {
    const s = await rendera(HOG);
    expect([...s.querySelectorAll("h1")].map((x) => x.textContent)).toEqual([rubrikerna().utan]);
    expect(lankar(s, "Avbryt")).toEqual([`/projekt/${HOG}`]);
    // Och inget tomt namn skrivs ut rakt av någonstans på skärmen.
    expect(lankar(s, "← ")).toEqual([]);
  });

  it("heter Frågorna när svaret finns – som delen den ändrar", async () => {
    const s = await rendera(KLAR);
    expect([...s.querySelectorAll("h1")].map((x) => x.textContent)).toEqual([rubrikerna().med]);
  });

  function svar(id: string, namn: string): FormData {
    const f = new FormData();
    f.set("projekt_id", id);
    f.set("namn", namn);
    f.set("byggde_nytt", "ja");
    return f;
  }

  it("när svaren ges sätts årsetiketten till tidigaste betaldatum", async () => {
    await expect(redigeraProjekt({}, svar(HOG, "Nytt förråd"))).rejects.toThrow(`NEXT_REDIRECT /projekt/${HOG}`);
    expect(h.db.tabell("projekt").find((p) => p.id === HOG)).toMatchObject({
      namn: "Nytt förråd", atgardstyp: "nybyggnad", ar: 2024,
    });
  });

  it("ett projekt som redan har svar behåller sin etikett", async () => {
    await expect(redigeraProjekt({}, svar(KLAR, "Ny altan"))).rejects.toThrow("NEXT_REDIRECT");
    expect(h.db.tabell("projekt").find((p) => p.id === KLAR)!.ar).toBe(2026);
  });
});

describe("listan och underlaget", () => {
  // Hogarna ersatte projektlistan 2026-12-21: det gamla projektet star
  // under Väntar på svar och leder till redigeringen, och bara det.
  it("högarna visar det gamla projektet som väntande, och bara det", async () => {
    const s = await dom(HogarSida());
    // Sedan alternativ C (2026-12-21) star det i listan, med pricken och
    // raden om fragorna, och leder till fragorna.
    const rader = [...s.querySelectorAll("li[data-projektrad]")];
    const vantar = rader.filter((li) => li.textContent?.includes("Frågorna väntar på svar"));
    expect(vantar).toHaveLength(1);
    const lank = vantar[0].querySelector("a")!;
    expect(lank.querySelector("span span")?.textContent).toBe(NAMNET);
    expect(vantar[0].querySelector("[data-atgardsprick]")).not.toBeNull();
    expect(new URL(lank.getAttribute("href")!, "https://bostad.test").pathname).toBe(`/projekt/${HOG}/redigera`);
    expect(rader.some((li) => li.textContent?.includes("Ny altan") && !li.textContent.includes("Frågorna väntar"))).toBe(true);
  });

  it("deklarationens fråga leder från det gamla projektet till redigeringen", async () => {
    const s = await dom(Fragan(`projekt-${HOG}`));
    // En fråga för projektet, fast kvittona är betalda 2024 och 2025. Med
    // ursprunget, så att Avbryt och bakåt leder till deklarationen
    // (docs/design.md, "Avbryt lämnar henne där hon stod").
    expect(s.querySelector("h1")?.textContent).toBe(`${NAMNET}: arbetet väntar på sina frågor`);
    // Med vägen tillbaka till frågan, sedan 2026-12-16 (CLAUDE.md, "Kvittona
    // efter försäljningen"): sparandet leder dit och inte till projektet.
    const svara = lankar(s, "Svara på arbetets frågor").map((href) => new URL(href ?? "", "https://bostad.test"));
    expect(svara.map((u) => u.pathname)).toEqual([`/projekt/${HOG}/redigera`]);
    expect(svara[0].searchParams.get("fran")).toBe("aterstar");
    expect(svara[0].searchParams.get("tillbaka")).toMatch(/^\/export\/(forsaljning|svara\/forsaljning(\?av=\d+)?)$/);
    expect(s.innerHTML).not.toContain('href="/genomgang');
  });
});
