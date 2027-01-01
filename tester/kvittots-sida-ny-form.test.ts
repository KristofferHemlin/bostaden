// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Kvittots sida i ny form (docs/design.md, "Kvittosidorna, ny form",
// 2026-12-13). Lasläget: tillbakalanken dit hon kom ifran, huvudkortet med
// "{leverantör} · {datum}", vad det gallde som rubrik, totalbeloppet stort i
// Fraunces och "{x} räknas med" till hoger i text-klart; bilagan som en rad;
// och sist atgardskortet med fyra val. Andringslaget ar ett lager over
// skarmen pa samma sida, med topprad och Spara i foten.
//
// Provet renderar sidan ur sitt eget trad i jsdom och laser det hon ser –
// texten och vart lankarna gar – inte komponenternas props.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return {
    db: skapaFalskDatabas(),
    inloggad: null as { id: string; email: string } | null,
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
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));
vi.mock("@/lib/dokumentavlasning/analysera", () => ({ analyseraDokumentbuffert: vi.fn() }));

import { REGELPARAMETRAR } from "./_hjalp";
import { leverantorExempel } from "./_kvittosidorna-design";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import KostnadSida from "@/app/kostnad/[id]/page";
import { inlagtForKostnad } from "@/doman/berakningar";
import { tillDomanKostnad } from "@/lib/doman-fran-db";
import { filstorlekText } from "@/lib/filstorlek";
import { formateraKronor } from "@/lib/format";

const ANNA = "a0000000-0000-4000-8000-000000000001";
const X = "b0000000-0000-4000-8000-00000000000a";
const P = "c0000000-0000-4000-8000-000000000001";
const K = "d0000000-0000-4000-8000-000000000001";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
window.scrollTo = () => {};

function seeda({ bilagor }: { bilagor: number }) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X,
    adress: "Storgatan 1",
    upplatelseform: "fastighet",
    inkopsdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("projekt", { id: P, bostad_id: X, namn: "Badrummet", ar: 2025, atgardstyp: "nybyggnad" });
  db.lagg("kostnad", {
    id: K,
    bostad_id: X,
    leverantor: "Hantverkarna AB",
    anteckning: "Kakel till badrummet",
    totalbelopp: 1_800_000,
    rot_utnyttjat: 300_000,
    dokumentdatum: datum("2025-05-02"),
    betaldatum: datum("2025-05-02"),
    arkiverad: false,
    skapad_av: ANNA,
  });
  const rad = db.lagg("kostnadsrad", { kostnad_id: K, artikel: "Badrum", belopp: 1_800_000 });
  db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: P, andel: 1 });
  for (let i = 0; i < bilagor; i++) {
    db.lagg("bilaga", {
      kostnad_id: K,
      sokvag: `x/${K}-${i}.jpg`,
      mimetyp: "image/jpeg",
      filnamn: `kvitto-${i}.jpg`,
      storlek: 1000,
      // Olika tider, sa att ordningen ar bestamd (CLAUDE.md, "Lika tidsstämplar är ingen ordning").
      skapad_at: new Date(Date.UTC(2025, 4, 2, 10, i)),
    });
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

async function berakningensTal(): Promise<string> {
  const rad = await h.db.klient.kostnad.findFirst({
    where: { id: K },
    include: { rader: { include: { fordelningar: true } } },
  });
  const kostnad = tillDomanKostnad(rad as unknown as Parameters<typeof tillDomanKostnad>[0]);
  return `${formateraKronor(inlagtForKostnad(kostnad))} räknas med`;
}

let behallare: HTMLDivElement;
let rot: Root;

beforeEach(() => {
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
});

async function sidan(fran?: string) {
  const vy = await KostnadSida({
    params: Promise.resolve({ id: K }),
    searchParams: Promise.resolve(fran ? { fran } : {}),
  });
  await act(async () => rot.render(vy as ReactElement));
}

function ett(valjare: string): HTMLElement {
  const el = behallare.querySelector<HTMLElement>(valjare);
  if (!el) throw new Error(`hittade inget "${valjare}"`);
  return el;
}

const text = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim();

describe("kvittots lasläge", () => {
  it("huvudkortet: leverantör och datum, rubriken, totalbeloppet och vad som räknas med", async () => {
    seeda({ bilagor: 1 });
    await sidan();
    const kort = ett("[data-huvudkort]");

    const huvudrad = kort.querySelector("[data-huvudrad]");
    expect(huvudrad && text(huvudrad)).toBe("Hantverkarna AB · 2025-05-02");
    // Datumet bryts aldrig.
    expect(huvudrad?.querySelector(".whitespace-nowrap")?.textContent).toBe("2025-05-02");

    const rubrik = kort.querySelector("h1");
    expect(rubrik?.textContent).toBe("Kakel till badrummet");

    const belopp = kort.querySelector("[data-totalbelopp]");
    expect(belopp?.textContent).toBe(formateraKronor(1_800_000));
    expect(belopp?.className).toContain("font-rubrik");

    const raknas = kort.querySelector("[data-raknas-med]");
    expect(raknas?.textContent).toBe(await berakningensTal());
    expect(raknas?.className).toContain("text-text-klart");
  });

  it("bilagan är en rad med Kvittot och antalet bilder, utan stor förhandsvisning", async () => {
    seeda({ bilagor: 3 });
    await sidan();
    const rad = ett("[data-bilagerad]");
    // Nod for nod: textContent fogar ihop "Kvittot" och "3 bilder" utan
    // mellanrum (CLAUDE.md, "Ett mått på text måste bevara ordgränsen").
    expect([...rad.querySelectorAll("span.block")].map((s) => s.textContent)).toEqual(["Kvittot", "3 bilder"]);
    expect(rad.tagName).toBe("BUTTON");
    expect(behallare.querySelector('button[aria-label^="Öppna"]')).toBeNull();
  });

  it("utan bilaga står dagens mening i radens ställe", async () => {
    seeda({ bilagor: 0 });
    await sidan();
    expect(text(ett("[data-bilagerad]"))).toBe(
      "Inga bilagor än. Ett kvitto utan bild är inget fel – underlaget blir bara svagare.",
    );
  });

  it("åtgärdskortet har fyra val, i ordning, och Ta bort är aldrig orange", async () => {
    seeda({ bilagor: 1 });
    await sidan();
    const val = [...ett("[data-atgarder]").querySelectorAll("button, a")];
    expect(val.map(text)).toEqual([
      "Ändra uppgifterna",
      "Dela upp kvittot",
      "Räkna inte med detDet hörde inte till bostaden, eller du vill inte dra av det. Kvittot ligger kvar och svaret går att ändra.",
      "Ta bort kvittot",
    ]);
    expect(val[1].getAttribute("href")).toBe(`/kostnad/${K}/dela`);
    const taBort = val[3].className.split(/\s+/);
    expect(taBort).toContain("text-accent-mork");
    expect(taBort).not.toContain("text-accent");
    expect(taBort).not.toContain("bg-accent");
  });

  it("tillbakalänken leder dit hon kom ifrån", async () => {
    seeda({ bilagor: 0 });
    await sidan("/");
    expect([...behallare.querySelectorAll("a")].filter((a) => a.getAttribute("href") === "/").map(text)).toContain("← Översikt");
    act(() => rot.unmount());
    rot = createRoot(behallare);
    await sidan();
    expect([...behallare.querySelectorAll("a")].filter((a) => a.getAttribute("href") === "/kostnad").map(text)).toContain("← Kvitton");
  });
});

async function oppnaAndringslaget(): Promise<HTMLElement> {
  const andra = [...behallare.querySelectorAll("button")].find((b) => text(b) === "Ändra uppgifterna");
  if (!andra) throw new Error("hittade ingen knapp Ändra uppgifterna");
  await act(async () => andra.click());
  return ett("[data-andringslage]");
}

describe("bilagan i ändringsläget är som i Nytt kvitto", () => {
  it("utan bilaga: knappen med kameraikon, och ingen ruta med Lägg till", async () => {
    seeda({ bilagor: 0 });
    await sidan();
    const lagret = await oppnaAndringslaget();
    const knapp = [...lagret.querySelectorAll("button")].find((b) => text(b) === "Välj kvitto eller ta ett foto");
    if (!knapp) throw new Error("hittade ingen knapp Välj kvitto eller ta ett foto i ändringsläget");
    expect(knapp.querySelector("svg"), "kameraikonen").not.toBeNull();
    expect([...lagret.querySelectorAll("label, button")].map(text)).not.toContain("+ Lägg till");
    expect([...lagret.querySelectorAll("label, button")].map(text)).not.toContain("Lägg till");
  });

  it("med bilagor: en rad per bilaga med filnamn och storlek, och Lägg till en bilaga till", async () => {
    seeda({ bilagor: 2 });
    await sidan();
    const lagret = await oppnaAndringslaget();
    const rader = [...lagret.querySelectorAll("[data-bilagerader] [data-bilagerad]")];
    expect(rader).toHaveLength(2);
    expect(rader.map((r) => [...r.querySelectorAll("p")].map((p) => p.textContent))).toEqual([
      ["kvitto-0.jpg", filstorlekText(1000)],
      ["kvitto-1.jpg", filstorlekText(1000)],
    ]);
    expect(rader.map((r) => r.querySelector('button[aria-label^="Ta bort"]')?.getAttribute("aria-label"))).toEqual([
      "Ta bort kvitto-0.jpg",
      "Ta bort kvitto-1.jpg",
    ]);
    // Plustecknet ar dolt for skarmlasaren; knappens text ar resten.
    const utanDolt = (el: Element) => {
      const k = el.cloneNode(true) as Element;
      k.querySelectorAll("[aria-hidden]").forEach((d) => d.remove());
      return text(k);
    };
    expect([...lagret.querySelectorAll("button")].map(utanDolt)).toContain("Lägg till en bilaga till");
    // Krysset raderar inte direkt: fragan kommer forst, som forut.
    await act(async () => (rader[1].querySelector('button[aria-label^="Ta bort"]') as HTMLButtonElement).click());
    expect(rader[1].className).toContain("border-text-primar");
    expect(rader[0].className).toContain("opacity-40");
  });
});

describe("kvittots ändringsläge", () => {
  it("öppnas som ett lager på samma sida, med Ändra kvittot, Avbryt och Spara ändringarna", async () => {
    seeda({ bilagor: 1 });
    await sidan();
    expect(behallare.querySelector("[data-andringslage]")).toBeNull();
    const andra = [...behallare.querySelectorAll("button")].find((b) => text(b) === "Ändra uppgifterna");
    if (!andra) throw new Error("hittade ingen knapp Ändra uppgifterna");
    await act(async () => andra.click());

    const lagret = ett("[data-andringslage]");
    expect(lagret.className.split(/\s+/)).toEqual(expect.arrayContaining(["fixed", "inset-0", "overflow-y-auto"]));
    expect(lagret.querySelector("h1")?.textContent).toBe("Ändra kvittot");
    const spara = lagret.querySelector<HTMLButtonElement>("[data-fast-fot] button");
    expect(spara?.textContent).toBe("Spara ändringarna");
    expect(spara?.getAttribute("form")).toBe(lagret.querySelector("form")?.id);
    expect(lagret.querySelector<HTMLInputElement>('input[name="leverantor"]')?.placeholder).toBe(leverantorExempel());

    const avbryt = [...lagret.querySelectorAll("button")].find((b) => text(b) === "Avbryt");
    if (!avbryt) throw new Error("hittade ingen Avbryt i lagret");
    await act(async () => avbryt.click());
    expect(behallare.querySelector("[data-andringslage]")).toBeNull();
  });
});
