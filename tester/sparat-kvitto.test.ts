// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

// Bekraftelseraden efter Spara (docs/design.md, "Kvittosidorna, ny form"):
// pa sidan hon kom ifran, med vad kvittot gallde, beloppet och en lank till
// det. Bara ett kvitto i hennes egen bostad ger en rad – ett id i adressen
// far aldrig visa nagon annans kvitto.
//
// Lydelsen ar en konstant i koden tills avsnittet star i docs/design.md.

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
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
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

function seeda() {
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
  // Tre oklassificerade kvitton i tva ar – listan har bade ingangen till
  // genomgangen och tva arsrubriker.
  for (const [i, ar] of [[1, "2024"], [2, "2025"], [3, "2025"]] as const) {
    const id = `d0000000-0000-4000-8000-00000000000${i}`;
    h.db.lagg("kostnad", {
      id,
      bostad_id: X,
      leverantor: "BAUHAUS",
      totalbelopp: 465_800,
      dokumentdatum: datum(`${ar}-05-02`),
      betaldatum: datum(`${ar}-05-02`),
      skapad_av: ANNA,
    });
    h.db.lagg("kostnadsrad", { kostnad_id: id, artikel: "Färg", belopp: 465_800 });
  }
  // Ett kvitto i en annan bostad, som Anna inte ar medlem i.
  db.lagg("bostad", {
    id: Y,
    adress: "Lillgatan 2",
    upplatelseform: "fastighet",
    inkopsdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false,
  });
  db.lagg("kostnad", {
    id: FRAMMANDE,
    bostad_id: Y,
    leverantor: "Hemlig AB",
    totalbelopp: 100_000,
    dokumentdatum: datum("2025-05-02"),
    betaldatum: datum("2025-05-02"),
  });
  // Ett med anteckning, som raden ska namna.
  db.lagg("kostnad", {
    id: MALNING,
    bostad_id: X,
    leverantor: "Bygghandeln",
    anteckning: "Målade om sovrummet",
    totalbelopp: 1_250_000,
    dokumentdatum: datum("2025-06-02"),
    betaldatum: datum("2025-06-02"),
    skapad_av: ANNA,
  });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}


import { renderToStaticMarkup } from "react-dom/server";
import KvittolistaSida from "@/app/kostnad/page";
import ProjektSida from "@/app/projekt/[id]/page";
import { kvittotArSparat, kvittotArSparatI } from "./_kvittosidorna-design";
import { formateraKronor } from "@/lib/format";
import { REGELPARAMETRAR } from "./_hjalp";

const ANNA = "a0000000-0000-4000-8000-000000000001";
const X = "b0000000-0000-4000-8000-00000000000a";
const Y = "b0000000-0000-4000-8000-00000000000b";
const MALNING = "d0000000-0000-4000-8000-0000000000a1";
const FRAMMANDE = "d0000000-0000-4000-8000-0000000000b1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function raden(html: string): Element | null {
  const dok = new DOMParser().parseFromString(html, "text/html");
  return dok.querySelector("[data-sparat-kvitto]");
}

async function listan(sparat?: string): Promise<string> {
  return renderToStaticMarkup(await KvittolistaSida({ searchParams: Promise.resolve(sparat ? { sparat } : {}) }));
}

describe("bekräftelseraden efter Spara", () => {
  it("säger vad kvittot gällde och beloppet, och länkar till kvittot", async () => {
    seeda();
    const rad = raden(await listan(MALNING));
    if (!rad) throw new Error("ingen bekraftelserad pa kvittolistan");
    expect(rad.querySelector("p")?.textContent).toBe(
      `${kvittotArSparat()} Målade om sovrummet · ${formateraKronor(1_250_000)}. Visa kvittot`,
    );
    expect(rad.querySelector("a")?.getAttribute("href")).toBe(`/kostnad/${MALNING}`);
    expect(rad.getAttribute("role")).toBe("status");
    expect(rad.querySelector('button[aria-label="Stäng"]')).not.toBeNull();
  });

  it("utan parameter: ingen rad", async () => {
    seeda();
    expect(raden(await listan())).toBeNull();
  });

  it("ett kvitto i en annan bostad ger ingen rad, och dess leverantör syns inte", async () => {
    seeda();
    const html = await listan(FRAMMANDE);
    expect(raden(html)).toBeNull();
    expect(html).not.toContain("Hemlig AB");
  });

  it("bytte hon bostad i en annan flik säger raden vilken bostad kvittot ligger i, utan länk", async () => {
    seeda();
    h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: Y, agarandel: 100 });
    h.db.tabell("anvandare")[0].aktiv_bostad_id = X;
    const rad = raden(await listan(FRAMMANDE));
    if (!rad) throw new Error("ingen bekraftelserad for kvittot i den andra bostaden");
    expect(rad.querySelector("p")?.textContent).toBe(`${kvittotArSparatI("Lillgatan 2")} Hemlig AB · ${formateraKronor(100_000)}.`);
    expect(rad.querySelector("a")).toBeNull();
  });

  it("kom hon från ett projekt i den andra bostaden leder sparandet till översikten", async () => {
    seeda();
    h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: Y, agarandel: 100 });
    h.db.tabell("anvandare")[0].aktiv_bostad_id = X;
    const PROJEKT_Y = "c0000000-0000-4000-8000-0000000000b1";
    h.db.lagg("projekt", { id: PROJEKT_Y, bostad_id: Y, namn: "Altan", ar: 2025 });
    const sidan = (sparat?: string) =>
      ProjektSida({ params: Promise.resolve({ id: PROJEKT_Y }), searchParams: Promise.resolve(sparat ? { sparat } : {}) });
    await expect(sidan(FRAMMANDE)).rejects.toThrow(`NEXT_REDIRECT /?sparat=${FRAMMANDE}`);
    await expect(sidan()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("ett id som inte är ett id ger ingen rad", async () => {
    seeda();
    expect(raden(await listan("inte-ett-id"))).toBeNull();
  });
});
