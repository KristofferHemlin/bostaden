import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

// Sidan Bjud in från Inställningar, renderad med den falska databasen
// (docs/design.md, "Bjud in från Inställningar"): den skickar aldrig vidare
// för att någon annan redan har bostaden eller en inbjudan väntar – det är
// det felet steget /bostaden/bjud-in har, och det döljer koden efter Skapa
// inbjudan. Övriga andelar räknas in i Resten.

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
import BjudInFranInstallningarSida from "@/app/installningar/bjud-in/page";
import { Skarm } from "@/components/skarm";

const ANNA = "a0000000-0000-4000-8000-0000000000c1";
const BERTIL = "a0000000-0000-4000-8000-0000000000c2";
const BOSTAD = "b0000000-0000-4000-8000-0000000000c1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda({ annan, inbjudan }: { annan: boolean; inbjudan: boolean }) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: BOSTAD, adress: "Exempelgatan 1", upplatelseform: "fastighet",
    tilltradesdatum: datum("2019-06-01"), nybyggd_vid_forvarv: false, kopeskilling: 350_000_000n,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: BOSTAD, agarandel: 50 });
  if (annan) {
    db.lagg("anvandare", { id: BERTIL, epost: "bertil@exempel.se" });
    db.lagg("medlemskap", { anvandare_id: BERTIL, bostad_id: BOSTAD, agarandel: 20 });
  }
  if (inbjudan) {
    db.lagg("inbjudan", { bostad_id: BOSTAD, epost: "doris@exempel.se", inbjuden_av: ANNA, agarandel: 10, status: "utestaende" });
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

async function html(): Promise<string> {
  return renderToStaticMarkup((await BjudInFranInstallningarSida()) as ReactElement);
}

describe("sidan Bjud in från Inställningar", () => {
  it.each([
    ["ensam", false, false, "Resten: 50 %"],
    ["med en annan delägare", true, false, "Resten: 30 %"],
    ["med en väntande inbjudan", false, true, "Resten: 40 %"],
    ["med båda", true, true, "Resten: 20 %"],
  ])("%s: visar formuläret, skickar inte vidare, och Resten räknar med övriga", async (_namn, annan, inbjudan, resten) => {
    seeda({ annan, inbjudan });
    const sidan = await html();
    expect(sidan).toContain('name="epost"');
    expect(sidan).toMatch(/name="egen_andel"[^>]*value="50"|value="50"[^>]*name="egen_andel"/);
    const m = sidan.match(/data-resten=""[^>]*>([^<]+)</);
    if (!m) throw new Error("märket Resten finns inte på sidan");
    expect(m[1].replace(/[  ]/g, " ")).toBe(resten);
  });

  it("vägen tillbaka leder till inställningarna", async () => {
    seeda({ annan: false, inbjudan: false });
    const element = (await BjudInFranInstallningarSida()) as ReactElement<{ bakLank: unknown }>;
    expect(element.type).toBe(Skarm);
    expect(element.props.bakLank).toEqual({ href: "/installningar", text: "Inställningar" });
  });
});
