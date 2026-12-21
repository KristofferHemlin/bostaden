import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

// Startsidans kort Högar togs bort 2026-12-21, beslutat av Kristoffer
// (docs/design.md, "Startskärmen med innehåll"): sorteringen nas fran fliken
// Kvitton. Provat pa sidan som den renderas, med den falska databasen.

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
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test", "x-forwarded-proto": "https" }),
  cookies: async () => ({ getAll: () => [], get: () => undefined, set: vi.fn() }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }), signOut: async () => ({ error: null }) },
  }),
}));

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import OversiktSida from "@/app/page";
import { atgardKategoriText } from "@/doman/fragetradet";

const design = () => readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");

const ANNA = "a0000000-0000-4000-8000-0000000000e1";
const BOSTAD = "b0000000-0000-4000-8000-0000000000e1";
const PROJEKT = "c0000000-0000-4000-8000-0000000000e1";
const HOG = "c0000000-0000-4000-8000-0000000000e2";
const KVITTO = "d0000000-0000-4000-8000-0000000000e1";
const BELOPP = 1_800_000; // 18 000 kr, som i matningen
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda({ projekt }: { projekt: "klassificerat" | "hog" | "inget" }) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  // Kopeskilling och andel besvarade: fragekortet pa startsidan syns inte, sa
  // att det inte ar det som bar en lank eller ett belopp.
  db.lagg("bostad", {
    id: BOSTAD, adress: "Storgatan 1", upplatelseform: "fastighet",
    inkopsdatum: datum("2019-06-01"), nybyggd_vid_forvarv: false, kopeskilling: 350_000_000n,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: BOSTAD, agarandel: 100 });
  db.lagg("kostnad", {
    id: KVITTO, bostad_id: BOSTAD, leverantor: "Beijer Bygg", totalbelopp: BELOPP,
    dokumentdatum: datum("2025-05-02"), betaldatum: datum("2025-05-02"), anteckning: "Ny altan mot trädgården",
  });
  const rad = h.db.lagg("kostnadsrad", { kostnad_id: KVITTO, artikel: "Trall", belopp: BELOPP });
  if (projekt === "klassificerat") {
    // Etiketten ar 2024 men kvittot betalades 2025 – raden ska saga 2025,
    // som projektets egen sida (docs/design.md, "Projektets år följer
    // kvittonas betaldatum").
    db.lagg("projekt", { id: PROJEKT, bostad_id: BOSTAD, namn: "Ny altan", ar: 2024, atgardstyp: "nybyggnad" });
    db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: PROJEKT, andel: 1 });
  }
  if (projekt === "hog") {
    db.lagg("projekt", { id: HOG, bostad_id: BOSTAD, namn: "", ar: 2025, atgardstyp: null });
    db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: HOG, andel: 1 });
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

async function startsidan(): Promise<string> {
  return renderToStaticMarkup((await OversiktSida({ searchParams: Promise.resolve({}) })) as ReactElement);
}

const utanTaggar = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

describe("startsidan har inget kort for de sorterade kvittona", () => {
  it("design.md säger att kortet är borttaget", () => {
    expect(design()).toContain("**Startsidan har inget kort för de sorterade kvittona – borttaget 2026-12-21, beslutat av Kristoffer.**");
  });

  it("ett sorterat arbete ger ingen rubrik Högar och ingen länk till arbetet eller sorteringen", async () => {
    seeda({ projekt: "klassificerat" });
    const html = await startsidan();
    // Forutsattningen: sidan renderade med kvittot, sa att fraanvaron betyder nagot.
    expect(utanTaggar(html)).toContain("Lägg till kvitto");
    expect(utanTaggar(html)).toContain("Senaste kvitton");
    expect(html).not.toContain(">Högar</h2>");
    expect(html).not.toContain(`href="/projekt/${PROJEKT}"`);
    expect(html).not.toContain('href="/hogar"');
    expect(utanTaggar(html)).not.toContain(atgardKategoriText("nybyggnad", null));
  });
});
