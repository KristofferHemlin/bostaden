import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

// Provmejlet fran /statistik: bara till en sjalv, bakom losenordet, och utan
// att raknas nagonstans. fetch ar utbytt: ingenting skickas.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas(), kaka: true, id: "a0000000-0000-4000-8000-000000000001" };
});
vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("@/lib/feltrapportering", () => ({ rapporteraFel: vi.fn() }));
vi.mock("@/lib/session", () => ({ kravAnvandare: async () => ({ id: h.id }) }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "x" }) }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (till: string) => { throw new Error(`NEXT_REDIRECT ${till}`); } }));
vi.mock("@/lib/bostadstips/statistikatkomst", () => ({ STATISTIK_KAKA: "k", kakanStammer: () => h.kaka, nyckelForLosenord: () => null }));

import { skickaProvmejl } from "@/app/statistik/actions";
import { valjMejl } from "@/lib/paminnelser/regler";
import { lasPaminnelsestatistik, lasProvmejl } from "@/lib/paminnelser/statistik";
import { korUtskicket, lasMottagare } from "@/lib/paminnelser/utskick";

let till: string[][] = [];
let status = 200;
const formular = (mejl: string) => { const f = new FormData(); f.set("mejl", mejl); return f; };

beforeEach(() => {
  h.db.nollstall();
  h.kaka = true;
  till = [];
  status = 200;
  for (const r of REGELPARAMETRAR) {
    h.db.lagg("regelparameter", {
      ...r,
      giltig_fran: new Date(`${r.giltig_fran}T00:00:00Z`),
      giltig_till: r.giltig_till ? new Date(`${r.giltig_till}T00:00:00Z`) : null,
    });
  }
  for (const [id, epost] of [[h.id, "jag@exempel.se"], ["a0000000-0000-4000-8000-000000000002", "bo@exempel.se"]]) {
    h.db.lagg("anvandare", { id, epost, skapad_at: new Date("2026-01-01T10:00:00Z") });
    const b = h.db.lagg("bostad", { adress: "Hemligvägen 7", forsaljningsdatum: null });
    h.db.lagg("medlemskap", { anvandare_id: id, bostad_id: b.id });
    h.db.lagg("mejlval", { anvandare_id: id, sort: "paminnelser", svar: "ja" });
  }
  let n = 0;
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    till.push(JSON.parse(String(init.body)).to);
    return new Response(JSON.stringify({ id: `re_${++n}` }), { status });
  });
  vi.stubEnv("RESEND_API_KEY", "re_prov");
  vi.stubEnv("PAMINNELSER_UTSKICK", "");
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "kvittobo.com");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("provmejlet", () => {
  it("går bara till den inloggade, fast utskicken är avstängda", async () => {
    expect(await skickaProvmejl({}, formular("april"))).toEqual({});
    expect(till).toEqual([["jag@exempel.se"]]);
    expect(await korUtskicket()).toEqual({ lage: "avstangt" });
    expect(await lasProvmejl(h.id)).toMatchObject([{ namn: "April", levererat: false, klickat: false }]);
    expect(await lasProvmejl("a0000000-0000-4000-8000-000000000002")).toEqual([]);
  });

  it("räknas varken i statistiken eller i spärren för nästa riktiga mejl", async () => {
    await skickaProvmejl({}, formular("januari"));
    expect((await lasPaminnelsestatistik()).mejl).toEqual([]);
    const jag = (await lasMottagare()).find((m) => m.anvandareId === h.id)!;
    expect(jag.mottagare.tidigareMejl).toEqual([]);
    const ar = new Date().getUTCFullYear() + 1;
    expect(valjMejl(jag.mottagare, `${ar}-01-15`)).toEqual({ sort: "januari", period: String(ar) });
  });

  it("samma mejl går att skicka igen", async () => {
    await skickaProvmejl({}, formular("april"));
    await new Promise((r) => setTimeout(r, 5));
    await skickaProvmejl({}, formular("april"));
    expect(till).toHaveLength(2);
  });

  it("utan lösenordet skickas inget", async () => {
    h.kaka = false;
    await expect(skickaProvmejl({}, formular("april"))).rejects.toThrow("NEXT_REDIRECT /statistik");
    expect(till).toEqual([]);
  });

  it("okänt mejl och ett nej från Resend ger ett fel och ingen rad", async () => {
    expect((await skickaProvmejl({}, formular("toString"))).fel).toBeTruthy();
    expect(till).toEqual([]);
    status = 500;
    expect((await skickaProvmejl({}, formular("april"))).fel).toBeTruthy();
    expect(h.db.tabell("paminnelsemejl")).toEqual([]);
  });
});

it("det dagliga utskicket går på kvällen, svensk tid, året om", () => {
  const { crons } = JSON.parse(readFileSync("vercel.json", "utf8"));
  const timme = Number(crons.find((c: { path: string }) => c.path === "/mejl/utskick").schedule.split(" ")[1]);
  const svensk = (dag: string) =>
    Number(new Date(`${dag}T${String(timme).padStart(2, "0")}:00:00Z`).toLocaleString("sv-SE", { timeZone: "Europe/Stockholm", hour: "2-digit" }));
  expect([svensk("2027-01-15"), svensk("2027-07-01")]).toEqual([19, 20]);
});
