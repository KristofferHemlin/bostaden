import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

// Det dagliga utskicket och Resends handelser (src/lib/paminnelser). fetch ar
// utbytt: ingenting skickas. Databasen ar den falska, med riktiga villkor.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas(), rapporterat: [] as unknown[] };
});
vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("@/lib/feltrapportering", () => ({ rapporteraFel: (fel: unknown) => h.rapporterat.push(fel) }));

import { GET as utskickGET } from "@/app/mejl/utskick/route";
import { POST as resendPOST } from "@/app/mejl/resend/route";
import { GET as tillGET, HEAD as tillHEAD } from "@/app/till/[nyckel]/route";
import { arOskyddadSokvag } from "@/lib/oskyddade-sokvagar";
import { MEJLETS_MAL, mejletsInnehall } from "@/lib/paminnelser/mejl";
import { korUtskicket, MEJL_PER_DAG } from "@/lib/paminnelser/utskick";
import type { Mejlsort } from "@/lib/paminnelser/regler";
import { lasPaminnelsestatistik } from "@/lib/paminnelser/statistik";
import { Paminnelser } from "@/app/statistik/paminnelser";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const NU = new Date("2027-04-15T07:00:00.000Z");
const anna = "a0000000-0000-4000-8000-000000000001";
const HEMLIG = `whsec_${Buffer.from("en hemlighet for provet").toString("base64")}`;

interface Anrop { rubriker: Record<string, string>; kropp: Record<string, unknown> & { to: string[]; html: string; text: string } }
let anrop: Anrop[] = [];
let svara: () => Promise<Response>;

function person(id: string, epost: string, over: { svar?: string | null; skapad?: string } = {}) {
  h.db.lagg("anvandare", { id, epost, skapad_at: new Date(over.skapad ?? "2026-06-01T10:00:00Z") });
  const b = h.db.lagg("bostad", { adress: "Hemligvägen 7", forsaljningsdatum: null });
  h.db.lagg("medlemskap", { anvandare_id: id, bostad_id: b.id });
  h.db.lagg("mejlval", { anvandare_id: id, sort: "paminnelser", svar: over.svar === undefined ? "ja" : over.svar });
  return b;
}

beforeEach(() => {
  h.db.nollstall();
  h.rapporterat.length = 0;
  anrop = [];
  for (const r of REGELPARAMETRAR) {
    h.db.lagg("regelparameter", {
      ...r,
      giltig_fran: new Date(`${r.giltig_fran}T00:00:00Z`),
      giltig_till: r.giltig_till ? new Date(`${r.giltig_till}T00:00:00Z`) : null,
    });
  }
  let n = 0;
  svara = async () => new Response(JSON.stringify({ id: `re_${++n}` }), { status: 200 });
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    anrop.push({ rubriker: init.headers as Record<string, string>, kropp: JSON.parse(String(init.body)) });
    return svara();
  });
  vi.stubGlobal("setTimeout", ((fn: () => void) => { queueMicrotask(fn); return 0; }) as unknown as typeof setTimeout);
  vi.stubEnv("RESEND_API_KEY", "re_prov");
  vi.stubEnv("PAMINNELSER_UTSKICK", "pa");
  vi.stubEnv("PAMINNELSER_BARA_TILL", "");
  vi.stubEnv("CRON_SECRET", "schemat");
  vi.stubEnv("RESEND_WEBHOOK_SECRET", HEMLIG);
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "kvittobo.com");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("utskicket", () => {
  it("är avstängt tills det slås på, och läser då inte ens databasen", async () => {
    person(anna, "anna@exempel.se");
    for (const varde of ["", "av", "true"]) {
      vi.stubEnv("PAMINNELSER_UTSKICK", varde);
      expect(await korUtskicket(NU)).toEqual({ lage: "avstangt" });
    }
    expect(anrop).toEqual([]);
    expect(h.db.tabell("paminnelsemejl")).toEqual([]);
  });

  it("skickar ett mejl per person, och samma dag en gång till ingenting", async () => {
    person(anna, "anna@exempel.se");
    person("a0000000-0000-4000-8000-000000000002", "nej@exempel.se", { svar: "nej" });
    // Aldrig svarat, med ett nytt konto utan kvitton: inte heller Kom igång.
    h.db.lagg("anvandare", { epost: "gammal@exempel.se", skapad_at: new Date("2027-04-05T10:00:00Z") });
    expect(await korUtskicket(NU)).toEqual({ lage: "klart", skickade: 1, fel: 0, kvar: 0 });
    expect(anrop.map((a) => a.kropp.to)).toEqual([["anna@exempel.se"]]);
    const [rad] = h.db.tabell("paminnelsemejl");
    expect(rad).toMatchObject({ anvandare_id: anna, sort: "april", period: "2027", resend_id: "re_1" });
    expect(anrop[0].kropp.tags).toEqual([{ name: "mejl", value: rad.id }]);
    expect(anrop[0].rubriker["Idempotency-Key"]).toBe(rad.id);
    const huvuden = anrop[0].kropp.headers as Record<string, string>;
    expect(huvuden["List-Unsubscribe"]).toBe(`<https://kvittobo.com/avstangning/${rad.nyckel}/ett-klick>`);
    expect(anrop[0].kropp.from).toBe("Kvittobo <hej@kvittobo.com>");
    expect(huvuden["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    // Avstangningen star i bada formaten, och inget ur kontot foljer med.
    for (const t of [anrop[0].kropp.html, anrop[0].kropp.text]) {
      expect(t).toContain(`https://kvittobo.com/avstangning/${rad.nyckel}`);
      expect(t).not.toContain("Hemligvägen");
      expect(t).not.toContain("anna@");
    }
    expect(await korUtskicket(NU)).toEqual({ lage: "klart", skickade: 0, fel: 0, kvar: 0 });
    expect(anrop).toHaveLength(1);
  });

  it("skickar inget på helgen; mejlet går på måndagen", async () => {
    person(anna, "anna@exempel.se");
    // Lördag 17, söndag 18 och måndag 19 april 2027.
    expect(await korUtskicket(new Date("2027-04-17T18:00:00Z"))).toEqual({ lage: "helg" });
    expect(await korUtskicket(new Date("2027-04-18T18:30:00Z"))).toEqual({ lage: "helg" });
    expect(anrop).toEqual([]);
    expect(await korUtskicket(new Date("2027-04-19T18:00:00Z"))).toMatchObject({ skickade: 1 });
  });

  it("med PAMINNELSER_BARA_TILL går mejlen bara dit", async () => {
    person(anna, "anna@exempel.se");
    person("a0000000-0000-4000-8000-000000000002", "bo@exempel.se");
    vi.stubEnv("PAMINNELSER_BARA_TILL", " BO@exempel.se ");
    await korUtskicket(NU);
    expect(anrop.map((a) => a.kropp.to[0])).toEqual(["bo@exempel.se"]);
  });

  it(`högst ${MEJL_PER_DAG} om dagen; resten går nästa dag`, async () => {
    for (let i = 0; i < MEJL_PER_DAG + 5; i++) {
      person(`a0000000-0000-4000-8000-${String(i).padStart(12, "0")}`, `p${i}@exempel.se`);
    }
    expect(await korUtskicket(NU)).toEqual({ lage: "klart", skickade: MEJL_PER_DAG, fel: 0, kvar: 5 });
    expect(await korUtskicket(NU)).toMatchObject({ skickade: 0, kvar: 5 });
    expect(await korUtskicket(new Date("2027-04-16T07:00:00Z"))).toMatchObject({ skickade: 5, kvar: 0 });
    expect(new Set(anrop.map((a) => a.kropp.to[0])).size).toBe(MEJL_PER_DAG + 5);
  });

  it("säger Resend nej tas raden bort, så att mejlet kan gå nästa dag; tre nej i rad avslutar", async () => {
    for (let i = 0; i < 5; i++) person(`a0000000-0000-4000-8000-00000000000${i}`, `p${i}@exempel.se`);
    svara = async () => new Response("{}", { status: 429 });
    expect(await korUtskicket(NU)).toEqual({ lage: "klart", skickade: 0, fel: 3, kvar: 2 });
    expect(h.db.tabell("paminnelsemejl")).toEqual([]);
    expect(JSON.stringify(h.rapporterat.map(String))).not.toContain("@");
  });

  it("svarar Resend inte alls står raden kvar: mejlet kan ha gått", async () => {
    person(anna, "anna@exempel.se");
    svara = async () => { throw new Error("connect till anna@exempel.se"); };
    expect(await korUtskicket(NU)).toMatchObject({ skickade: 0, fel: 1 });
    expect(h.db.tabell("paminnelsemejl")).toHaveLength(1);
    await korUtskicket(new Date("2027-04-16T07:00:00Z"));
    expect(anrop).toHaveLength(1);
    expect(JSON.stringify(h.rapporterat.map(String))).not.toContain("anna@");
  });

  it("deklarationen går till den som sålt, men inte när hon sagt att den är gjord", async () => {
    const mars = new Date("2027-03-15T07:00:00Z");
    const b = person(anna, "anna@exempel.se");
    b.forsaljningsdatum = new Date("2026-09-10T00:00:00Z");
    const klart = h.db.lagg("deklarationskort_klart", { anvandare_id: anna, bostad_id: b.id });
    expect(await korUtskicket(mars)).toMatchObject({ skickade: 0 });
    h.db.tabell("deklarationskort_klart").splice(0, 1);
    expect(klart.bostad_id).toBe(b.id);
    expect(await korUtskicket(mars)).toMatchObject({ skickade: 1 });
    const [rad] = h.db.tabell("paminnelsemejl");
    expect(anrop[0].kropp.html).toContain(`href="https://kvittobo.com/till/${rad.nyckel}"`);
    expect(MEJLETS_MAL.deklarera).toBe("/deklarera");
  });
});

describe("schemats anrop", () => {
  it.each([[undefined], ["Bearer fel"], ["schemat"]])("avvisas med %s", async (rubrik) => {
    person(anna, "anna@exempel.se");
    const svar = await utskickGET(new Request("http://x/mejl/utskick", { headers: rubrik ? { authorization: rubrik } : {} }));
    expect(svar.status).toBe(401);
    expect(anrop).toEqual([]);
  });
  it("avvisas när hemligheten saknas i miljön", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await utskickGET(new Request("http://x", { headers: { authorization: "Bearer " } }))).status).toBe(401);
  });
  it("släpps in med rätt hemlighet", async () => {
    vi.stubEnv("PAMINNELSER_UTSKICK", "");
    const svar = await utskickGET(new Request("http://x", { headers: { authorization: "Bearer schemat" } }));
    expect(await svar.json()).toEqual({ lage: "avstangt" });
  });
});

describe("Resends händelser", () => {
  const MEJL = "d0000000-0000-4000-8000-000000000001";
  function handelse(typ: string, over: Record<string, unknown> = {}, opts: { hemlighet?: string; tid?: number } = {}) {
    const kropp = JSON.stringify({
      type: typ,
      created_at: "2027-04-15T09:00:00.000Z",
      data: { email_id: "re_x", tags: { mejl: MEJL }, click: { ipAddress: "192.0.2.7", link: "https://kvittobo.com", userAgent: "Prov/1" }, ...over },
    });
    const tid = String(opts.tid ?? Math.floor(Date.now() / 1000));
    const nyckel = Buffer.from((opts.hemlighet ?? HEMLIG).slice(6), "base64");
    const signatur = createHmac("sha256", nyckel).update(`msg_1.${tid}.${kropp}`).digest("base64");
    return resendPOST(new Request("http://x/mejl/resend", {
      method: "POST", body: kropp,
      headers: { "svix-id": "msg_1", "svix-timestamp": tid, "svix-signature": `v1,AAAA v1,${signatur}` },
    }));
  }
  const raden = () => h.db.tabell("paminnelsemejl")[0];
  beforeEach(() => {
    person(anna, "anna@exempel.se");
    h.db.lagg("paminnelsemejl", { id: MEJL, anvandare_id: anna, sort: "april", period: "2027", resend_id: "re_x" });
  });

  it("fel signatur, gammal tid och saknad hemlighet tas inte emot", async () => {
    expect((await handelse("email.delivered", {}, { hemlighet: `whsec_${Buffer.from("annan").toString("base64")}` })).status).toBe(401);
    expect((await handelse("email.delivered", {}, { tid: Math.floor(Date.now() / 1000) - 3600 })).status).toBe(401);
    vi.stubEnv("RESEND_WEBHOOK_SECRET", "");
    expect((await handelse("email.delivered")).status).toBe(401);
    expect(raden().levererat_at).toBeNull();
  });

  it("händelser om andra mejl lämnas", async () => {
    const fore = h.db.ogonblick();
    expect((await handelse("email.delivered", { email_id: "re_inbjudan", tags: {} })).status).toBe(200);
    expect((await handelse("email.opened")).status).toBe(200);
    expect((await handelse("email.clicked")).status).toBe(200);
    expect(h.db.ogonblick()).toEqual(fore);
  });

  it("en permanent studs stoppar kommande mejl, en tillfällig gör det inte", async () => {
    await handelse("email.bounced", { bounce: { type: "Transient" } });
    expect(raden().studsat_at).toBeNull();
    await handelse("email.bounced", { bounce: { type: "Permanent" } });
    expect(raden().studsat_at).not.toBeNull();
    await korUtskicket(new Date("2027-07-01T07:00:00Z"));
    expect(anrop).toEqual([]);
  });

  it("den som anmäler mejlet som skräp får inga fler", async () => {
    await handelse("email.complained");
    expect(h.db.tabell("mejlval")[0]).toMatchObject({ svar: "nej", kalla: "skrapanmalan" });
  });
});

describe("länkarna i mejlen", () => {
  const NYCKEL = "e0000000-0000-4000-8000-000000000001";
  const raden = () => h.db.tabell("paminnelsemejl")[0];
  const tryck = (nyckel: string, fraga = "") =>
    tillGET(new Request(`https://kvittobo.com/till/${nyckel}${fraga}`, { headers: { "x-forwarded-for": "192.0.2.7", "user-agent": "Prov/1" } }), {
      params: Promise.resolve({ nyckel }),
    });
  const mejl = (sort: Mejlsort) => {
    person(anna, "anna@exempel.se");
    h.db.lagg("paminnelsemejl", { anvandare_id: anna, sort, period: "2027", nyckel: NYCKEL });
  };

  it.each([["kom_igang", "/kostnad/nytt"], ["april", "/kostnad/nytt"], ["juli", "/kostnad/nytt"], ["oktober", "/kostnad/nytt"], ["januari", "/kostnad/nytt"], ["deklarera", "/deklarera"]] as const)("%s leder till %s och räknas", async (sort, mal) => {
    mejl(sort);
    const svar = await tryck(NYCKEL);
    expect([svar.status, svar.headers.get("location")]).toEqual([307, mal]);
    expect(raden().klickat_at).toBeInstanceOf(Date);
    expect(JSON.stringify(h.db.ogonblick())).not.toMatch(/192\.0\.2\.7|Prov\/1/);
  });

  it("bara det första klicket sparas", async () => {
    mejl("kom_igang");
    raden().klickat_at = new Date("2027-01-01T00:00:00Z");
    expect((await tryck(NYCKEL)).headers.get("location")).toBe("/kostnad/nytt");
    expect(raden().klickat_at).toEqual(new Date("2027-01-01T00:00:00Z"));
  });

  it("HEAD räknas inte som ett klick", async () => {
    mejl("april");
    expect(tillHEAD().status).toBe(307);
    expect(raden().klickat_at).toBeNull();
  });

  it.each([["skrap"], ["e0000000-0000-4000-8000-00000000000f"]])("okänd nyckel %s leder till startsidan och ändrar inget", async (nyckel) => {
    mejl("april");
    const fore = h.db.ogonblick();
    expect((await tryck(nyckel, "?till=https://annan.se")).headers.get("location")).toBe("/");
    expect(h.db.ogonblick()).toEqual(fore);
  });

  it("fungerar utan inloggning, men öppnar inte sidor som bara börjar likadant", () => {
    expect(arOskyddadSokvag(`/till/${NYCKEL}`)).toBe(true);
    expect(arOskyddadSokvag("/tilltrade")).toBe(false);
  });
});

describe("mejlen", () => {
  const innehall = (sort: Mejlsort, over = {}) =>
    mejletsInnehall({ sort, nyckel: MEJLNYCKEL, bas: new URL("https://kvittobo.com"), troskelbeloppOren: 500_000, ...over });
  const MEJLNYCKEL = "e0000000-0000-4000-8000-000000000001";

  it.each([["kom_igang"], ["april"], ["juli"], ["oktober"], ["januari"], ["deklarera"]] as const)("%s: bilden finns, och text och HTML säger samma sak", async (sort) => {
    const { existsSync } = await import("node:fs");
    const m = innehall(sort);
    const bild = m.html.match(/https:\/\/kvittobo\.com(\/arstider\/[a-z-]+\.png)/)![1];
    expect(existsSync(`public${bild}`)).toBe(true);
    const ren = m.html.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
    for (const rad of m.text.split("\n").filter((r) => r.length > 60 && !r.includes("http"))) {
      for (const del of rad.split(/(?<=[.?]) /)) expect(ren, del).toContain(del.replace(/^[^:]{1,30}: /, ""));
    }
  });

  it("5 000 kr i oktober följer regelparametern", () => {
    const vanliga = (t: string) => t.replace(/\s/g, " ");
    expect(vanliga(innehall("oktober").text)).toContain("minst 5 000 kr under");
    expect(vanliga(innehall("oktober", { troskelbeloppOren: 700_000 }).html)).toContain("minst 7 000 kr under");
  });

});

describe("sidan /statistik: så många når vi i dag", () => {
  it("räknar ur databasen, också konton som aldrig fått frågan", async () => {
    person(anna, "anna@exempel.se");
    person("a0000000-0000-4000-8000-000000000002", "bo@exempel.se");
    person("a0000000-0000-4000-8000-000000000003", "cia@exempel.se", { svar: "nej" });
    h.db.lagg("anvandare", { id: "a0000000-0000-4000-8000-000000000004", epost: "dan@exempel.se", skapad_at: new Date("2026-06-01T10:00:00Z") });

    const html = renderToStaticMarkup(createElement(Paminnelser, { s: await lasPaminnelsestatistik() }));
    const celler = [...html.split('data-rackvidd=""')[1].split("</table>")[0].matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map((m) => m[1]);
    expect(celler).toEqual(["Kom igång", "0", "April", "2", "Juli", "2", "Oktober", "2", "Januari", "2", "Dags att deklarera", "0"]);
    expect(html).toContain(">2 av 4 konton står på listan för minst ett mejl.<");
    expect(html).toContain("2 har sagt ja till mejlen, 1 nej, och 1 har inte svarat.");
    expect(html).not.toContain("@exempel.se");
  });
});
