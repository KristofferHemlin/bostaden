import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Inbjudningsmejlet (docs/design.md, "Inbjudningsmejlet"; beslutat av
// Kristoffer 2026-12-18). Resend nas aldrig har: fetch ar utbytt mot en
// attrapp som svarar det provet sager, och nyckeln ar en provnyckel som
// satts och tas bort i varje prov. Databasen ar den falska i minnet, som
// tolkar `where` pa riktigt – sa sparrens villkor provas, inte en mock av det.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas(), capture: vi.fn() };
});
vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("@sentry/nextjs", () => ({ captureException: h.capture, setUser: vi.fn() }));

import {
  INBJUDNINGSMEJL_PER_DYGN,
  MEJL_ANDRA_STYCKET,
  MEJL_AMNE,
  MEJL_AVSANDARE,
  MEJL_KNAPP,
  MEJL_UNDER_KNAPPEN,
  inbjudningsmejletsInnehall,
  mejlFot,
  mejlForstaStycket,
  mejlRubrik,
  skickaInbjudningsmejl,
} from "@/lib/inbjudningsmejl";

const BOSTAD = "b0000000-0000-4000-8000-0000000000a1";
const ANNAN_BOSTAD = "b0000000-0000-4000-8000-0000000000a2";
const INBJUDAN = "e0000000-0000-4000-8000-0000000000e1";
const ANVANDARE = "a0000000-0000-4000-8000-0000000000c1";
const LANK = `https://kvittobo.com/inbjudan/${INBJUDAN}`;
// 12:00 svensk tid (vintertid, UTC+1).
const NU = new Date("2026-12-18T11:00:00Z");

const fetchAttrapp = vi.fn();

function grund() {
  h.db.nollstall();
  h.db.lagg("bostad", { id: BOSTAD, adress: "Exempelgatan 1", upplatelseform: "fastighet" });
  h.db.lagg("bostad", { id: ANNAN_BOSTAD, adress: "Annangatan 2", upplatelseform: "fastighet" });
  h.db.lagg("inbjudan", { id: INBJUDAN, bostad_id: BOSTAD, epost: "ali@exempel.se" });
}

function skicka(over: Partial<Parameters<typeof skickaInbjudningsmejl>[0]> = {}) {
  return skickaInbjudningsmejl({
    bostadId: BOSTAD,
    inbjudanId: INBJUDAN,
    anvandareId: ANVANDARE,
    till: "ali@exempel.se",
    inbjudare: "anna@exempel.se",
    bostadsnamn: "Exempelgatan 1",
    lank: LANK,
    nu: NU,
    ...over,
  });
}

function skickadeTidigare(bostadId: string, ...tider: string[]) {
  for (const t of tider) h.db.lagg("inbjudningsmejl", { bostad_id: bostadId, inbjudan_id: INBJUDAN, skickat_at: new Date(t) });
}

const anropet = () => {
  expect(fetchAttrapp).toHaveBeenCalledTimes(1);
  const [url, init] = fetchAttrapp.mock.calls[0] as [string, RequestInit];
  return { url, init, kropp: JSON.parse(String(init.body)) as Record<string, unknown> };
};

beforeEach(() => {
  grund();
  h.capture.mockClear();
  fetchAttrapp.mockReset();
  fetchAttrapp.mockResolvedValue(new Response(JSON.stringify({ id: "x" }), { status: 200 }));
  vi.stubGlobal("fetch", fetchAttrapp);
  vi.stubEnv("RESEND_API_KEY", "re_provnyckel");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("utskicket", () => {
  it("skickar till den inbjudna, fran Kvittobo, med svar till den som bjod in", async () => {
    expect(await skicka()).toBe("skickat");
    const { url, init, kropp } = anropet();
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_provnyckel");
    expect(kropp.from).toBe(MEJL_AVSANDARE);
    expect(kropp.to).toEqual(["ali@exempel.se"]);
    expect(kropp.reply_to).toBe("anna@exempel.se");
    expect(kropp.subject).toBe(MEJL_AMNE);
  });

  it("skriver en rad for mejlet, i ratt bostad och inbjudan", async () => {
    await skicka();
    expect(h.db.tabell("inbjudningsmejl")).toEqual([
      expect.objectContaining({ bostad_id: BOSTAD, inbjudan_id: INBJUDAN }),
    ]);
  });

  it("amnet namner inte bostaden", async () => {
    await skicka();
    expect(String(anropet().kropp.subject)).not.toContain("Exempelgatan");
  });

  it("lanken star i mejlet, som knapp och som text", async () => {
    await skicka();
    const { kropp } = anropet();
    expect(String(kropp.text)).toContain(LANK);
    expect(String(kropp.html).split(`href="${LANK}"`).length - 1).toBe(2);
  });
});

describe("ett mejl som inte gar fram stoppar ingenting", () => {
  it("Resend svarar med fel: utfallet ar fel, ingen rad, och rapporten saknar adressen", async () => {
    fetchAttrapp.mockResolvedValue(new Response(JSON.stringify({ message: "ali@exempel.se ar ogiltig" }), { status: 422 }));
    expect(await skicka()).toBe("fel");
    expect(h.db.tabell("inbjudningsmejl")).toEqual([]);
    expect(h.capture).toHaveBeenCalledTimes(1);
    const rapporten = JSON.stringify(h.capture.mock.calls[0], (_k, v) => (v instanceof Error ? v.message : v));
    expect(rapporten).toContain("422");
    expect(rapporten).not.toContain("ali@exempel.se");
    expect(rapporten).not.toContain("anna@exempel.se");
  });

  it("natverksfel eller tidsgrans: utfallet ar fel, och kastar inte", async () => {
    fetchAttrapp.mockRejectedValue(new TypeError("fetch failed for ali@exempel.se"));
    expect(await skicka()).toBe("fel");
    expect(h.db.tabell("inbjudningsmejl")).toEqual([]);
    const rapporten = JSON.stringify(h.capture.mock.calls[0], (_k, v) => (v instanceof Error ? v.message : v));
    expect(rapporten).not.toContain("ali@exempel.se");
  });

  it("utan nyckel i miljon: utfallet ar fel, och Resend anropas inte", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    expect(await skicka()).toBe("fel");
    expect(fetchAttrapp).not.toHaveBeenCalled();
  });

  it("gar raden inte att skriva ar mejlet anda skickat", async () => {
    const skapa = h.db.klient.inbjudningsmejl.create;
    h.db.klient.inbjudningsmejl.create = vi.fn(async () => {
      throw new Error("databasen svarar inte");
    }) as typeof skapa;
    try {
      expect(await skicka()).toBe("skickat");
    } finally {
      h.db.klient.inbjudningsmejl.create = skapa;
    }
  });
});

describe("sparren: hogst fem per bostad och dygn, i svensk tid", () => {
  it("talet ar fem", () => {
    expect(INBJUDNINGSMEJL_PER_DYGN).toBe(5);
  });

  it("fyra skickade i dag: det femte skickas", async () => {
    skickadeTidigare(BOSTAD, "2026-12-18T07:00:00Z", "2026-12-18T08:00:00Z", "2026-12-18T09:00:00Z", "2026-12-18T10:00:00Z");
    expect(await skicka()).toBe("skickat");
  });

  it("fem skickade i dag: inget sjatte, och Resend anropas inte", async () => {
    skickadeTidigare(
      BOSTAD,
      "2026-12-18T07:00:00Z", "2026-12-18T08:00:00Z", "2026-12-18T09:00:00Z", "2026-12-18T10:00:00Z", "2026-12-18T10:30:00Z",
    );
    expect(await skicka()).toBe("sparr");
    expect(fetchAttrapp).not.toHaveBeenCalled();
    expect(h.db.tabell("inbjudningsmejl")).toHaveLength(5);
  });

  it("dygnet borjar vid midnatt svensk tid, inte UTC", async () => {
    // 23:30 UTC den 17:e ar 00:30 den 18:e i Stockholm: raknas till i dag.
    skickadeTidigare(
      BOSTAD,
      "2026-12-17T23:30:00Z", "2026-12-18T08:00:00Z", "2026-12-18T09:00:00Z", "2026-12-18T10:00:00Z", "2026-12-18T10:30:00Z",
    );
    expect(await skicka()).toBe("sparr");
  });

  it("i gar raknas inte", async () => {
    // 22:30 UTC den 17:e ar 23:30 den 17:e i Stockholm.
    skickadeTidigare(
      BOSTAD,
      "2026-12-17T22:30:00Z", "2026-12-18T08:00:00Z", "2026-12-18T09:00:00Z", "2026-12-18T10:00:00Z", "2026-12-18T10:30:00Z",
    );
    expect(await skicka()).toBe("skickat");
  });

  it("en annan bostads mejl raknas inte", async () => {
    skickadeTidigare(
      ANNAN_BOSTAD,
      "2026-12-18T07:00:00Z", "2026-12-18T08:00:00Z", "2026-12-18T09:00:00Z", "2026-12-18T10:00:00Z", "2026-12-18T10:30:00Z",
    );
    expect(await skicka()).toBe("skickat");
  });

  it("ett mejl som inte gick fram raknas inte", async () => {
    fetchAttrapp.mockResolvedValue(new Response("{}", { status: 500 }));
    for (let i = 0; i < INBJUDNINGSMEJL_PER_DYGN; i++) expect(await skicka()).toBe("fel");
    fetchAttrapp.mockResolvedValue(new Response("{}", { status: 200 }));
    expect(await skicka()).toBe("skickat");
  });
});

describe("innehallet", () => {
  it("bara vem som bjuder in, bostadens namn och lanken – ingen andel, inga belopp", () => {
    const { text } = inbjudningsmejletsInnehall({ inbjudare: "anna@exempel.se", bostadsnamn: "Exempelgatan 1", lank: LANK });
    expect(text).toContain("anna@exempel.se");
    expect(text).toContain("Exempelgatan 1");
    expect(text).not.toMatch(/%|kr\b/);
  });

  it("adressen och bostadens namn kodas i HTML:en", () => {
    const { html } = inbjudningsmejletsInnehall({
      inbjudare: "anna@exempel.se",
      bostadsnamn: `<a href="https://elak.test">Klicka</a>`,
      lank: LANK,
    });
    expect(html).not.toContain(`<a href="https://elak.test">`);
    expect(html).toContain("&lt;a href=&quot;https://elak.test&quot;&gt;Klicka&lt;/a&gt;");
  });
});

describe("mejlets lydelser star i docs/design.md", () => {
  // Exemplen i tabellen: Anna bjuder in Ali till Exempelgatan.
  const fall: [string, () => string][] = [
    ["Mejlets avsändare", () => MEJL_AVSANDARE],
    ["Mejlets ämne", () => MEJL_AMNE],
    ["Mejlets rubrik", () => mejlRubrik("Exempelgatan")],
    ["Mejlets första stycke", () => mejlForstaStycket("anna@exempel.se")],
    ["Mejlets andra stycke", () => MEJL_ANDRA_STYCKET],
    ["Mejlets knapp", () => MEJL_KNAPP],
    ["Raden under knappen", () => MEJL_UNDER_KNAPPEN],
    ["Mejlets fot", () => mejlFot("anna@exempel.se")],
  ];
  for (const [rad, kod] of fall) {
    it(rad, () => {
      expect(`*"${kod()}"*`).toBe(lydelseITabellrad(lasDesign(), rad));
    });
  }
});
