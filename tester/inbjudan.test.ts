import { revalidatePath } from "next/cache";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hamtaForsaljningslage } from "@/lib/forsaljningsflode";
import { REGELPARAMETRAR } from "./_hjalp";
import { forsTillSomText } from "./_fors-till";
import { ANDEL_SAKNAS } from "@/lib/agarandel";

// Samagande, del 2: inbjudan (docs/design.md, "Att bjuda in en delagare").
//
// Inbjudan ar en post som adressen binder: den kan bara losas in av den som ar
// inloggad med exakt den adressen. Lanken ar ingen nyckel. Inbjudan ger
// tillgang till ett arkiv, ingenting annat.
//
// Samma databas i minnet som atkomsttesterna (tester/_falsk-databas.ts) – den
// tolkar `where` pa riktigt, sa ett villkor som forsvinner fallerar har.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  class Omdirigering extends Error {
    constructor(public url: string) {
      super(`NEXT_REDIRECT ${url}`);
    }
  }
  class SidanFinnsInte extends Error {}
  return {
    db: skapaFalskDatabas({ forslagForAlla: true }),
    Omdirigering,
    SidanFinnsInte,
    inloggad: null as { id: string; email: string } | null,
    lager: {
      createSignedUrl: vi.fn(),
      createSignedUrls: vi.fn(),
      remove: vi.fn(),
    },
    deleteUser: vi.fn(),
  };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new h.Omdirigering(url);
  },
  notFound: () => {
    throw new h.SidanFinnsInte("NEXT_NOT_FOUND");
  },
  // For listan och checklistan, som renderas pa riktigt.
  usePathname: () => "/export",
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test", "x-forwarded-proto": "https" }),
  // Startskarmen laser valkomstkakan (src/lib/valkomst.ts); den finns aldrig
  // har – ingen av vagarna i filen ar registreringens "Spara bostad".
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: h.inloggad } }),
      signOut: async () => ({ error: null }),
    },
  }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => h.lager,
  lagringsklient: () => ({ auth: { admin: { deleteUser: h.deleteUser } } }),
}));
vi.mock("@/lib/dokumentavlasning/analysera", () => ({ analyseraDokumentbuffert: vi.fn() }));

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import InbjudanSida from "@/app/inbjudan/[id]/page";
import {
  aterkallaInbjudanAction,
  losInInbjudanAction,
  skapaInbjudanAction,
  visaInbjudanAction,
} from "@/app/inbjudan/actions";
import KvittoSida from "@/app/export/forsaljning/kvitton/page";
import DeklarationSida from "@/app/export/page";
import DelforsaljningSida from "@/app/export/delforsaljning/[id]/page";
import KostnadSida from "@/app/kostnad/[id]/page";
import KvittolistaSida from "@/app/kostnad/page";
import { OLIKA_TILLFALLEN_TEXT } from "@/lib/agarperioder-text";
import OversiktSida from "@/app/page";
import RegistreraSida from "@/app/registrera/page";
import InstallningarSida from "@/app/installningar/page";
import { sparaForvarvet } from "@/app/installningar/actions";
import { sparaKostnad } from "@/app/kostnad/nytt/actions";
import { hamtaArkivexportlista } from "@/app/installningar/arkivexport-actions";
import { raderaKonto } from "@/lib/konto/radera";
import { summeraAndelar } from "@/lib/samagande";
import { AVRUNDAT_TILL_HELA_KRONOR } from "@/doman/blankett";
import { kravBostad } from "@/lib/session";
import { delagarlydelse } from "./_delagarlydelser";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Underlaget visas bara bakom en klar deklaration (CLAUDE.md, "Deklarationerna",
// 2026-12-03): provet besvarar bostadens ovriga fragor innan sidan renderas.
// Andelarna satter proven sjalva.
async function ExportSida() {
  await gorDeklarationenKlar(h.db, X, { andelar: false });
  return KvittoSida();
}
import { underlagsbeskedVidAndring } from "@/lib/underlagsbesked-server";
import { hamtaBilagepaketdata } from "@/lib/bilagepaket/hamta";
import SkickForsaljningSida from "@/app/forsaljning/skick/page";
import { sparaSkickForsaljning } from "@/app/forsaljning/skick/actions";
import { sparaSkickVidDelforsaljning } from "@/app/export/delforsaljning-actions";
import { sparaForsaljningsutgifter, sparaKopkostnader, sparaRedanDeklarerad } from "@/app/export/deklaration-actions";
import { KOPKOSTNADER_SAKNAS } from "@/lib/deklaration-text";

const ANNA = "a0000000-0000-4000-8000-000000000001"; // ager bostaden X
const DORIS = "a0000000-0000-4000-8000-000000000002"; // inbjuden, har ingen bostad
const BERTIL = "a0000000-0000-4000-8000-000000000003"; // har en egen bostad Y
const EPOST: Record<string, string> = {
  [ANNA]: "anna@exempel.se",
  [DORIS]: "doris@exempel.se",
  [BERTIL]: "bertil@exempel.se",
};
const X = "b0000000-0000-4000-8000-00000000000a";
const Y = "b0000000-0000-4000-8000-00000000000b";
const PX = "c0000000-0000-4000-8000-000000000001";
const KX = "d0000000-0000-4000-8000-000000000001";
const BX_NYCKEL = `${X}/${KX}/5f2c9a.jpg`;

const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda({ doris = true }: { doris?: boolean } = {}) {
  const { db } = h;
  db.nollstall();
  db.lagg("anvandare", { id: ANNA, epost: EPOST[ANNA] });
  db.lagg("anvandare", { id: BERTIL, epost: EPOST[BERTIL] });
  if (doris) db.lagg("anvandare", { id: DORIS, epost: EPOST[DORIS] });
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("bostad", { id: X, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"), nybyggd_vid_forvarv: false });
  db.lagg("bostad", { id: Y, adress: "Lillgatan 2", upplatelseform: "bostadsratt", inkopsdatum: datum("2021-03-15"), nybyggd_vid_forvarv: false });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  db.lagg("medlemskap", { anvandare_id: BERTIL, bostad_id: Y });

  // En grundforbattring i X: altanen, 12 490 kr hos Beijer Bygg 2025.
  db.lagg("projekt", { id: PX, bostad_id: X, namn: "Altanen", ar: 2025, erhallet_bidrag: 0, atgardstyp: "nybyggnad", klassificerad_av: ANNA });
  db.lagg("kostnad", {
    id: KX, bostad_id: X, leverantor: "Beijer Bygg", totalbelopp: 1_249_000,
    dokumentdatum: datum("2025-05-02"), betaldatum: datum("2025-05-02"), skapad_av: ANNA,
  });
  const rad = db.lagg("kostnadsrad", { kostnad_id: KX, artikel: "Trall", belopp: 1_249_000 });
  db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: PX, andel: 1 });
  db.lagg("bilaga", {
    kostnad_id: KX, lagringsnyckel: BX_NYCKEL, filnamn: "faktura.pdf",
    mimetyp: "application/pdf", storlek: 212_000, uppladdning_bekraftad: true,
  });
}

function loggaIn(id: string | null, epost?: string) {
  h.inloggad = id ? { id, email: epost ?? EPOST[id] } : null;
}

function formular(falt: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(falt)) fd.append(k, v);
  return fd;
}

async function kor(anrop: () => Promise<unknown>): Promise<{ kastat?: unknown; varde?: unknown }> {
  try {
    return { varde: await anrop() };
  } catch (kastat) {
    return { kastat };
  }
}

// Text ur ett JSX-trad utan att rendera underkomponenterna.
function text(nod: unknown): string {
  if (nod == null || typeof nod === "boolean") return "";
  if (typeof nod === "string" || typeof nod === "number") return String(nod);
  if (Array.isArray(nod)) return nod.map(text).join("");
  const props = (nod as { props?: { children?: unknown } }).props;
  return props ? text(props.children) : "";
}

// Props for alla element i tradet vars komponent heter `namn`.
function propsFor(nod: unknown, namn: string): Record<string, unknown>[] {
  if (nod == null || typeof nod !== "object") return [];
  if (Array.isArray(nod)) return nod.flatMap((n) => propsFor(n, namn));
  const el = nod as { type?: unknown; props?: Record<string, unknown> };
  const egen = typeof el.type === "function" && (el.type as { name: string }).name === namn ? [el.props!] : [];
  // Korten ovanfor bostadskortet lamnas till en klientkomponent som en lista
  // (poster[].innehall), inte som children – sa varje prop som bar element
  // gas igenom, inte bara children (2026-12-13).
  const barn = el.props ? Object.values(el.props).filter((v) => v != null && typeof v === "object") : [];
  if (!el.props && !Array.isArray(nod)) {
    // Ett vanligt objekt, till exempel en post { nyckel, innehall }.
    return [...egen, ...Object.values(nod as Record<string, unknown>).flatMap((v) => propsFor(v, namn))];
  }
  return [...egen, ...barn.flatMap((v) => propsFor(v, namn))];
}

// Elementen i tradet vars komponent heter `namn`, for att rendera just dem.
function elementFor(nod: unknown, namn: string): ReactElement[] {
  if (nod == null || typeof nod !== "object") return [];
  if (Array.isArray(nod)) return nod.flatMap((n) => elementFor(n, namn));
  const el = nod as ReactElement<{ children?: unknown }> & { type?: unknown };
  const egen = typeof el.type === "function" && (el.type as { name: string }).name === namn ? [el] : [];
  return [...egen, ...elementFor(el.props?.children, namn)];
}

/** Formularet for en inbjudan – adressen och bada andelarna (50/50 om inget annat). */
function inbjudan_formular(epost: string, egen = "50", inbjuden = "50"): FormData {
  return formular({ epost, egen_andel: egen, inbjuden_andel: inbjuden, nycklar: "samma" });
}

/** Anna bjuder in `epost` och far tillbaka inbjudans id. */
async function bjudIn(epost = EPOST[DORIS], egen = "50", inbjuden = "50"): Promise<string> {
  const forra = h.inloggad;
  loggaIn(ANNA);
  const res = (await skapaInbjudanAction({}, inbjudan_formular(epost, egen, inbjuden))) as {
    ok: boolean;
    lank: string;
  };
  h.inloggad = forra;
  expect(res.ok).toBe(true);
  return res.lank.split("/inbjudan/")[1];
}

const losIn = (id: string) => kor(() => losInInbjudanAction({}, formular({ inbjudan_id: id })));
const medlemmarI = (bostad: string) =>
  h.db.tabell("medlemskap").filter((m) => m.bostad_id === bostad).map((m) => m.anvandare_id);
const inbjudan = (id: string) => h.db.tabell("inbjudan").find((i) => i.id === id)!;

beforeEach(() => {
  vi.clearAllMocks();
  seeda();
  h.inloggad = null;
  h.lager.createSignedUrl.mockImplementation(async (n: string) => ({ data: { signedUrl: `https://lagring.test/${n}` }, error: null }));
  h.lager.createSignedUrls.mockImplementation(async (ns: string[]) => ({
    data: ns.map((n) => ({ path: n, signedUrl: `https://lagring.test/${n}`, error: null })),
    error: null,
  }));
  h.lager.remove.mockResolvedValue({ data: [], error: null });
  h.deleteUser.mockResolvedValue({ error: null });
});

// ---------------------------------------------------------------------------

// Steget Bjud in en delägare (/bostaden/bjud-in) skickar vidare den som når
// det när bostaden redan har en väntande inbjudan. revalidatePath i en
// server-action får Next att rendera om den sida hon står på, i samma svar –
// framkallat i en egen Next 15-app 2026-12-20 – och då skickade sidan vidare
// i stället för att visa "Inbjudan är skapad". Från steget uppdateras därför
// inga sidor; från inställningarna som förut.
describe("efter en skapad inbjudan", () => {
  it("från steget uppdateras ingen sida, så att skärmen med koden står kvar", async () => {
    loggaIn(ANNA);
    const fd = inbjudan_formular("doris@exempel.se");
    fd.set("uppdatera_sidorna", "nej");
    const res = (await skapaInbjudanAction({}, fd)) as { ok?: boolean };
    expect(res.ok).toBe(true);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("från inställningarna uppdateras sidorna som förut", async () => {
    loggaIn(ANNA);
    const res = (await skapaInbjudanAction({}, inbjudan_formular("doris@exempel.se"))) as { ok?: boolean };
    expect(res.ok).toBe(true);
    expect(vi.mocked(revalidatePath).mock.calls.map((c) => c[0]).sort()).toEqual(["/", "/export", "/installningar"]);
  });
});

describe("att bjuda in", () => {
  it("skapar en post med bostaden, adressen, vem som bjod in och status – och en lank och QR-kod", async () => {
    loggaIn(ANNA);
    const res = (await skapaInbjudanAction({}, inbjudan_formular("  Doris@Exempel.se "))) as Record<string, unknown>;

    expect(res.ok).toBe(true);
    expect(res.lank).toMatch(/^https:\/\/bostad\.test\/inbjudan\/[0-9a-f-]{36}$/);
    expect(res.qrSvg).toContain("<svg");
    const [rad] = h.db.tabell("inbjudan");
    expect(rad).toMatchObject({ bostad_id: X, epost: "doris@exempel.se", inbjuden_av: ANNA, status: "utestaende" });
    expect(rad.skapad_at).toBeInstanceOf(Date);
  });

  // Samma tva meningar som pa inloggningen och i registreringen
  // (tester/epostfalt.test.ts): tomt ar inte ogiltigt.
  it("ett tomt adressfalt far meningen om att fylla i, ett ogiltigt den om giltig adress", async () => {
    loggaIn(ANNA);
    const tomt = (await skapaInbjudanAction({}, inbjudan_formular(""))) as { fel?: string };
    const ogiltigt = (await skapaInbjudanAction({}, inbjudan_formular("doris@exempelse"))) as { fel?: string };
    expect(tomt.fel).toBe("Fyll i din e-postadress.");
    expect(ogiltigt.fel).toBe("Fyll i en giltig e-postadress, t.ex. du@exempel.se.");
  });

  it("sager om adressen redan har ett konto – och nar den inte har det", async () => {
    loggaIn(ANNA);
    const med = (await skapaInbjudanAction({}, inbjudan_formular(EPOST[DORIS], "34", "33"))) as { harKonto: boolean };
    const utan = (await skapaInbjudanAction({}, inbjudan_formular("ny@exempel.se", "34", "33"))) as { harKonto: boolean };
    expect(med.harKonto).toBe(true);
    expect(utan.harKonto).toBe(false);
  });

  it("ett nytt forsok till samma adress ger samma inbjudan, inte en till", async () => {
    const forsta = await bjudIn();
    const andra = await bjudIn();
    expect(andra).toBe(forsta);
    expect(h.db.tabell("inbjudan")).toHaveLength(1);
  });

  it("att bjuda in samma adress igen ersatter inbjudan – och andrar andelen", async () => {
    const forsta = await bjudIn(EPOST[DORIS], "50", "50");
    const andra = await bjudIn(EPOST[DORIS], "70", "30");
    expect(andra).toBe(forsta);
    expect(h.db.tabell("inbjudan").filter((i) => i.status === "utestaende")).toHaveLength(1);
    expect(Number(inbjudan(forsta).agarandel)).toBe(30);

    // Och den andelen blir medlemskapets.
    loggaIn(DORIS);
    await losIn(forsta);
    const medlemskap = h.db.tabell("medlemskap").find((m) => m.anvandare_id === DORIS && m.bostad_id === X);
    expect(Number(medlemskap?.agarandel)).toBe(30);
  });

  it("avvisar den egna adressen och en adress som redan har tillgang", async () => {
    loggaIn(ANNA);
    expect(await skapaInbjudanAction({}, inbjudan_formular("ANNA@exempel.se"))).toEqual({ fel: "Det är din egen adress." });
    const id = await bjudIn();
    loggaIn(DORIS);
    await losIn(id);
    loggaIn(ANNA);
    expect(await skapaInbjudanAction({}, inbjudan_formular(EPOST[DORIS]))).toEqual({
      fel: "Den adressen har redan tillgång till bostaden.",
    });
  });

  it("kan aterkallas av en medlem i bostaden, men inte av nagon annan", async () => {
    const id = await bjudIn();

    loggaIn(BERTIL);
    expect(await aterkallaInbjudanAction({}, formular({ inbjudan_id: id }))).toHaveProperty("fel");
    expect(inbjudan(id).status).toBe("utestaende");

    loggaIn(ANNA);
    expect(await aterkallaInbjudanAction({}, formular({ inbjudan_id: id }))).toEqual({});
    expect(inbjudan(id).status).toBe("aterkallad");
  });
});

describe("att losa in", () => {
  it("ratt adress far medlemskap, och inbjudan blir accepterad", async () => {
    const id = await bjudIn();
    loggaIn(DORIS);

    const utfall = await losIn(id);

    expect(utfall.kastat).toBeInstanceOf(h.Omdirigering);
    // Till oversikten, som sager vilken bostad man nu tittar pa.
    expect((utfall.kastat as { url: string }).url).toBe("/?ansluten=1");
    expect(medlemmarI(X).sort()).toEqual([ANNA, DORIS].sort());
    expect(inbjudan(id).status).toBe("accepterad");
    expect(inbjudan(id).besvarad_at).toBeInstanceOf(Date);
    expect((await kravBostad()).bostadId).toBe(X);
    expect(h.db.tabell("anvandare").find((a) => a.id === DORIS)?.aktiv_bostad_id).toBe(X);
  });

  it("adressen jamfors utan hansyn till versaler", async () => {
    const id = await bjudIn("Doris@Exempel.SE");
    loggaIn(DORIS, "doris@exempel.se");
    await losIn(id);
    expect(medlemmarI(X)).toContain(DORIS);
  });

  it("samma inbjudan kan inte losas in en gang till", async () => {
    const id = await bjudIn();
    loggaIn(DORIS);
    await losIn(id);

    const igen = await losIn(id);

    expect(igen.varde).toEqual({ fel: "Inbjudan är redan använd." });
    expect(medlemmarI(X).filter((m) => m === DORIS)).toHaveLength(1);
  });

  it("en aterkallad inbjudan kan inte losas in", async () => {
    const id = await bjudIn();
    loggaIn(ANNA);
    await aterkallaInbjudanAction({}, formular({ inbjudan_id: id }));

    loggaIn(DORIS);
    const utfall = await losIn(id);

    expect(utfall.varde).toEqual({ fel: "Inbjudan är återkallad. Be den som bjöd in dig om en ny." });
    expect(medlemmarI(X)).toEqual([ANNA]);
  });

  it("en inloggad med fel adress kan inte losa in den – och far veta varfor", async () => {
    const id = await bjudIn();
    const INKRAKTARE = "a0000000-0000-4000-8000-000000000009";
    h.db.lagg("anvandare", { id: INKRAKTARE, epost: "hittade.lanken@exempel.se" });
    loggaIn(INKRAKTARE);

    const utfall = await losIn(id);

    expect((utfall.varde as { fel: string }).fel).toContain("Inbjudan gäller doris@exempel.se");
    expect((utfall.varde as { fel: string }).fel).toContain("annan adress");
    expect(medlemmarI(X)).toEqual([ANNA]);
    expect(inbjudan(id).status).toBe("utestaende");
  });

  it("den som redan har en bostad ansluts: den gamla ligger kvar, den nya blir aktiv", async () => {
    const id = await bjudIn(EPOST[BERTIL]);
    loggaIn(BERTIL);

    // Kortet pa startskarmen har en knapp, inget besked om en bostad per person.
    // Inbjudan ska sta ensam ovanfor bostadskortet: med fler kort blir alla
    // kompakta och knappen ligger bakom kortet (docs/design.md, "Översikten,
    // ny form", 2026-12-13). Y saknar annars köpeskilling och Bertils andel.
    const y = h.db.tabell("bostad").find((b) => b.id === Y)!;
    y.kopeskilling = 250_000_000n;
    h.db.tabell("medlemskap").find((m) => m.anvandare_id === BERTIL && m.bostad_id === Y)!.agarandel = 100;
    const fore = await OversiktSida({ searchParams: Promise.resolve({}) });
    // Sekundar: "Lägg till kvitto" behaller orange (docs/design.md).
    expect(propsFor(fore, "AnslutKnapp")).toEqual([{ inbjudanId: id, sekundar: true }]);
    expect(text(fore)).not.toContain("en bostad per person");

    const utfall = await losIn(id);

    expect((utfall.kastat as { url: string }).url).toBe("/?ansluten=1");
    expect(inbjudan(id).status).toBe("accepterad");
    expect(medlemmarI(X).sort()).toEqual([ANNA, BERTIL].sort());
    expect(medlemmarI(Y)).toEqual([BERTIL]);
    expect(h.db.tabell("bostad").map((b) => b.id).sort()).toEqual([X, Y].sort());
    expect((await kravBostad()).bostadId).toBe(X);

    // Appen sager vilken bostad han nu tittar pa, och var den andra finns.
    const efter = text(await OversiktSida({ searchParams: Promise.resolve({ ansluten: "1" }) }));
    expect(efter).toContain("Du är nu ansluten till Storgatan 1.");
    expect(efter).toContain("Din andra bostad når du genom att trycka på adressen högst upp.");
  });

  it("redan medlem i just den bostaden: ett besked, inget andra medlemskap och inget databasfel", async () => {
    const id = await bjudIn();
    loggaIn(DORIS);
    await losIn(id);
    // En aldre utestaende inbjudan till samma adress och bostad – fran innan
    // skapaInbjudan ersatte, eller fran en adress som bytts. Lagd direkt i
    // databasen: appen skapar inte langre en sadan.
    const gammal = h.db.lagg("inbjudan", { bostad_id: X, epost: EPOST[DORIS], inbjuden_av: ANNA }).id as string;

    const utfall = await losIn(gammal);

    expect(utfall.varde).toEqual({ fel: "Du har redan tillgång till den här bostaden." });
    expect(medlemmarI(X).sort()).toEqual([ANNA, DORIS].sort());
    expect(inbjudan(gammal).status).toBe("utestaende");

    // Skyddsnatet: kortet visas inte pa startskarmen, och sidan bakom koden
    // sager hur det ar i stallet for att visa en knapp.
    const oversikt = await OversiktSida({ searchParams: Promise.resolve({}) });
    expect(propsFor(oversikt, "AnslutKnapp")).toEqual([]);
    const sida = text(await InbjudanSida({ params: Promise.resolve({ id: gammal }) }));
    expect(sida).toContain("Du har redan tillgång till den här bostaden.");
    expect(sida).not.toContain("Anslut till bostaden");
  });

  it("sidan bakom koden visar anslutningsknappen aven for den som redan har en bostad", async () => {
    const id = await bjudIn(EPOST[BERTIL]);
    loggaIn(BERTIL);
    const sida = await InbjudanSida({ params: Promise.resolve({ id }) });
    expect(propsFor(sida, "AnslutKnapp")).toEqual([{ inbjudanId: id }]);
    expect(text(sida)).not.toContain("en bostad per person");
  });

  it("en okand eller trasig kod ger ett besked, inget fel", async () => {
    loggaIn(DORIS);
    expect((await losIn("inte-ett-id")).varde).toEqual({ fel: "Inbjudan finns inte. Kontrollera länken, eller be om en ny." });
    expect((await losIn("f0000000-0000-4000-8000-000000000000")).varde).toHaveProperty("fel");
  });
});

describe("sidan bakom koden", () => {
  const sida = async (id: string) => text(await InbjudanSida({ params: Promise.resolve({ id }) }));

  it("utan session: har adressen ett konto star det 'Logga in for att ansluta'", async () => {
    const id = await bjudIn();
    loggaIn(null);
    expect(await sida(id)).toContain("Logga in för att ansluta");
  });

  it("utgangen avgors nar sidan oppnas, inte nar koden skapades", async () => {
    seeda({ doris: false });
    const id = await bjudIn();
    loggaIn(null);
    expect(await sida(id)).toContain("Skapa konto");

    // Doris hinner skapa konto innan hon oppnar lanken igen.
    h.db.lagg("anvandare", { id: DORIS, epost: EPOST[DORIS] });
    expect(await sida(id)).toContain("Logga in för att ansluta");
  });

  it("fel adress ger ett begripligt besked och en utloggning", async () => {
    const id = await bjudIn();
    loggaIn(BERTIL);
    const t = await sida(id);
    expect(t).toContain("Inbjudan gäller doris@exempel.se");
    expect(t).toContain("Logga ut");
  });

  it("en aterkallad inbjudan sager det", async () => {
    const id = await bjudIn();
    loggaIn(ANNA);
    await aterkallaInbjudanAction({}, formular({ inbjudan_id: id }));
    loggaIn(null);
    expect(await sida(id)).toContain("återkallad");
  });
});

describe("registreringen", () => {
  it("den inloggade utan bostad ser inbjudan och ansluts i stallet for att skapa en egen", async () => {
    const id = await bjudIn();
    loggaIn(DORIS);

    const vy = await RegistreraSida({ searchParams: Promise.resolve({}) });
    // Rubriken star i ramen sedan 2026-12-13 (docs/design.md,
    // "Registreringen efter designförslaget 2026-12-13").
    expect(propsFor([vy], "Ram")).toHaveLength(1);
    expect(text(propsFor([vy], "Ram")[0].children)).toContain("Du är inbjuden");
    expect(propsFor(vy, "AnslutKnapp")[0].inbjudanId).toBe(id);
    expect(propsFor(vy, "RegistreraFlode")).toHaveLength(0);

    await losIn(id);
    expect(h.db.tabell("bostad")).toHaveLength(2);
    expect(medlemmarI(X)).toContain(DORIS);
  });
});

describe("efter anslutningen", () => {
  beforeEach(async () => {
    const id = await bjudIn();
    loggaIn(DORIS);
    await losIn(id);
  });

  it("bada ser samma kvitton och bada kan lagga in nya", async () => {
    // Doris ser Annas kvitto.
    loggaIn(DORIS);
    await expect(KostnadSida({ params: Promise.resolve({ id: KX }), searchParams: Promise.resolve({}) })).resolves.toBeTruthy();

    // Doris lagger in ett, Anna ser det.
    const doris = (await sparaKostnad(
      formular({ leverantor: "Byggmax", totalbelopp: "1 249,00", dokumentdatum: "2025-06-10", betaldatum: "2025-06-10" }),
    )) as { kostnadId: string };
    loggaIn(ANNA);
    await expect(KostnadSida({ params: Promise.resolve({ id: doris.kostnadId }), searchParams: Promise.resolve({}) })).resolves.toBeTruthy();

    // Anna lagger in ett, Doris ser det.
    const anna = (await sparaKostnad(
      formular({ leverantor: "Hornbach", totalbelopp: "845,50", dokumentdatum: "2025-06-12", betaldatum: "2025-06-12" }),
    )) as { kostnadId: string };
    loggaIn(DORIS);
    await expect(KostnadSida({ params: Promise.resolve({ id: anna.kostnadId }), searchParams: Promise.resolve({}) })).resolves.toBeTruthy();

    const iX = h.db.tabell("kostnad").filter((k) => k.bostad_id === X);
    expect(iX.map((k) => k.skapad_av).sort()).toEqual([ANNA, ANNA, DORIS].sort());
  });

  // CLAUDE.md, "Agarandel". Uppmatt i produktionen 2026-10-19: med tva
  // delagare pa 50/50 stod hela bostadens tal bredvid "Förs till K5, ruta 4"
  // hos bada – tillsammans ett dubbelt yrkande.
  it("delagarna pa 50/50 ser var sin halva bredvid Förs till – aldrig hela bostaden", async () => {
    for (const vem of [ANNA, DORIS]) {
      loggaIn(vem);
      const vy = await ExportSida();
      const t = text(vy);
      expect(t).toContain("hela bostaden");
      expect(t).toContain("Ägarandel");
      const [ruta4] = propsFor(vy, "RutaCallout");
      expect(ruta4.ruta).toEqual({ etikett: "Förs till K5, ruta 4", belopp: 624_500, avrundat: false });
      expect(ruta4.gemensam).toBe(true);
      expect(ruta4.brutto).toBe(1_249_000);
      for (const s of propsFor(vy, "SidaBlock")) expect(s.gemensam).toBe(true);
    }
  });

  it("en ensam agare med 50 % far fortfarande sin andel", async () => {
    // Doris lamnar; Anna ar ensam igen med sin gamla andel.
    await raderaKonto(DORIS);
    h.db.tabell("medlemskap").find((m) => m.anvandare_id === ANNA)!.agarandel = 50;
    loggaIn(ANNA);
    const vy = await ExportSida();
    expect(text(vy)).toContain("Ägarandel");
    const [ruta4] = propsFor(vy, "RutaCallout");
    expect(ruta4.gemensam).toBe(true);
    expect(ruta4.ruta).toEqual({ etikett: "Förs till K5, ruta 4", belopp: 624_500, avrundat: false });
  });

  it("kontoraderingen: den som lamnar en delad bostad tar inte med sig nagon fil", async () => {
    loggaIn(DORIS);
    const arkiv = await hamtaArkivexportlista();
    expect(arkiv.ok && arkiv.filer).toHaveLength(1);

    const foreBilagor = structuredClone(h.db.tabell("bilaga"));
    expect(await raderaKonto(DORIS)).toEqual({ ok: true });

    expect(h.lager.remove).not.toHaveBeenCalled();
    expect(h.db.tabell("bilaga")).toEqual(foreBilagor);
    expect(medlemmarI(X)).toEqual([ANNA]);
    loggaIn(ANNA);
    expect(await hamtaArkivexportlista()).toEqual(arkiv);
  });

  it("kontoraderingen: den sista medlemmen tar bort bostaden, dess inbjudningar och filer", async () => {
    await raderaKonto(DORIS);
    loggaIn(ANNA);
    await skapaInbjudanAction({}, inbjudan_formular("ny@exempel.se"));

    expect(await raderaKonto(ANNA)).toEqual({ ok: true });

    expect(h.db.tabell("bostad").map((b) => b.id)).toEqual([Y]);
    expect(h.db.tabell("inbjudan")).toHaveLength(0);
    expect(h.lager.remove).toHaveBeenCalledWith([BX_NYCKEL]);
  });
});

// ---------------------------------------------------------------------------
// Agarandelen vid inbjudan (docs/design.md, "Att bjuda in en delagare").
// Steget satter bada andelarna; summan far aldrig overstiga 100 % men garna
// vara under. Gar de ihop multiplicerar de underlaget (CLAUDE.md, "Agarandel").
// ---------------------------------------------------------------------------

/** Andelen som den ligger i databasen – null nar den inte ar angiven. Inte
 *  Number() rakt av: Number(null) ar 0, och da ser en obesvarad andel ut som
 *  ett svar aven i testerna (CLAUDE.md, "Andelen ar null tills den besvarats"). */
const andelFor = (anvandare: string): number | null => {
  const varde = h.db.tabell("medlemskap").find((m) => m.anvandare_id === anvandare)!.agarandel;
  return varde === null ? null : Number(varde);
};

describe("agarandelen vid inbjudan", () => {
  it("en inbjudan utan andel ger ett medlemskap utan andel – inte 100", async () => {
    // Fran innan inbjudan fragade efter andelen. Till 2026-10-28 gav den
    // kolumnens standardvarde, 100.
    const gammal = h.db.lagg("inbjudan", { bostad_id: X, epost: EPOST[DORIS], inbjuden_av: ANNA, agarandel: null })
      .id as string;
    loggaIn(DORIS);
    await losIn(gammal);
    expect(andelFor(DORIS)).toBeNull();
  });

  it("den som bjuder in maste ange sin egen andel – ett tomt falt ar inte hela bostaden", async () => {
    h.db.tabell("medlemskap").find((m) => m.anvandare_id === ANNA)!.agarandel = null;
    loggaIn(ANNA);
    const res = await skapaInbjudanAction({}, inbjudan_formular(EPOST[DORIS], "", "50"));

    expect(res).toEqual({ fel: `Din andel: ${ANDEL_SAKNAS}` });
    expect(h.db.tabell("inbjudan")).toHaveLength(0);
    expect(andelFor(ANNA)).toBeNull();
  });

  it("en inbjudan med andel ger medlemskapet den andelen nar den loses in", async () => {
    const id = await bjudIn(EPOST[DORIS], "60", "40");
    expect(Number(inbjudan(id).agarandel)).toBe(40);

    loggaIn(DORIS);
    await losIn(id);

    expect(andelFor(DORIS)).toBe(40);
  });

  // Medlemskapets agarandel har standardvardet 100 i schemat (och i den falska
  // databasen). Skrevs den angivna andelen over av standardvardet vid
  // inlosen skulle varje nytt par sta pa 150 % forsta dagen – en bugg, inte en
  // text att formulera battre. Uppmatt hos det forsta paret 2026-10-02; dar
  // var orsaken att inbjudan skapades innan andelen fragades (agarandel null).
  it("inbjudan med 50 % angiven, accepterad: medlemskapets andel ar 50, inte 100", async () => {
    const id = await bjudIn(EPOST[DORIS], "50", "50");
    expect(Number(inbjudan(id).agarandel)).toBe(50);

    loggaIn(DORIS);
    await losIn(id);

    expect(inbjudan(id).status).toBe("accepterad");
    expect(andelFor(DORIS)).toBe(50);
    expect(andelFor(ANNA)).toBe(50);
    expect(summeraAndelar([andelFor(ANNA), andelFor(DORIS)])).toBe(100);
  });

  it("den som bjuder in kan sanka sin egen andel i samma steg, och den sparas", async () => {
    expect(andelFor(ANNA)).toBe(100);
    await bjudIn(EPOST[DORIS], "50", "50");
    expect(andelFor(ANNA)).toBe(50);
  });

  it("en inbjudan dar de tva andelarna tillsammans overstiger 100 % avvisas pa servern", async () => {
    loggaIn(ANNA);
    const res = await skapaInbjudanAction({}, inbjudan_formular(EPOST[DORIS], "60", "50"));

    expect((res as { fel: string }).fel).toContain("110");
    expect(h.db.tabell("inbjudan")).toHaveLength(0);
    expect(andelFor(ANNA)).toBe(100); // den egna andelen sparas inte heller
  });

  it("en inbjudan vars andel skulle ta summan over 100 % avvisas pa servern", async () => {
    // Anna och Doris ager halften var. En tredje inbjudan pa 10 % far inte plats.
    const id = await bjudIn(EPOST[DORIS], "50", "50");
    loggaIn(DORIS);
    await losIn(id);

    loggaIn(ANNA);
    const res = await skapaInbjudanAction({}, inbjudan_formular("erik@exempel.se", "50", "10"));

    expect((res as { fel: string }).fel).toContain("110");
    expect(h.db.tabell("inbjudan").filter((i) => i.epost === "erik@exempel.se")).toHaveLength(0);
  });

  it("en utestaende inbjudan reserverar sin andel", async () => {
    await bjudIn(EPOST[DORIS], "50", "50");
    loggaIn(ANNA);
    const res = await skapaInbjudanAction({}, inbjudan_formular("erik@exempel.se", "50", "10"));
    expect((res as { fel: string }).fel).toContain("110");
  });

  it("den inbjudnas andel maste anges", async () => {
    loggaIn(ANNA);
    const res = await skapaInbjudanAction({}, inbjudan_formular(EPOST[DORIS], "50", ""));
    expect(res).toEqual({ fel: "Ange andelen för den du bjuder in." });
  });

  it("en andring av egen andel som skulle ta summan over 100 % avvisas pa servern", async () => {
    const id = await bjudIn(EPOST[DORIS], "50", "50");
    loggaIn(DORIS);
    await losIn(id);

    const res = await sparaForvarvet({}, formular({ inkopsdatum: "2019-06-01", agarandel: "60", forsta_agare: "nej" }));

    expect(res.fel).toContain("110");
    expect(andelFor(DORIS)).toBe(50);
  });

  it("en summa under 100 % tillats och syns i kortet Tillgang", async () => {
    const id = await bjudIn(EPOST[DORIS], "25", "25");
    loggaIn(DORIS);
    await losIn(id);

    loggaIn(ANNA);
    const sida = await InstallningarSida({ searchParams: Promise.resolve({}) });
    const kort = propsFor(sida, "InstallningarKort")[0] as {
      tillgang: { medlemmar: { epost: string; du: boolean; andel: number }[] };
    };
    expect(kort.tillgang.medlemmar).toEqual([
      { epost: EPOST[ANNA], du: true, andel: 25 },
      { epost: EPOST[DORIS], du: false, andel: 25 },
    ]);
    // Summan och dess rad raknas fram i kortet med samma rena funktioner
    // (src/lib/samagande.ts), provade i tester/andelssumma.test.ts.
  });

  // docs/design.md, "Och frågan tar med din andel": forslaget vid en
  // aterkallelse lagger bara tillbaka inbjudans andel hos den som bjod in.
  // Faltet sjalvt provas i tester/aterkalla-inbjudan-andel-dom.test.ts.
  it("kortet Tillgang vet vem som bjod in: den som bjod in, inte en annan medlem", async () => {
    const id = await bjudIn(EPOST[DORIS], "50", "25");
    loggaIn(DORIS);
    await losIn(id);
    await bjudIn("erik@exempel.se", "50", "25");

    const inbjudningar = async (vem: string) => {
      loggaIn(vem);
      const sida = await InstallningarSida({ searchParams: Promise.resolve({}) });
      const kort = propsFor(sida, "InstallningarKort")[0] as {
        tillgang: { inbjudningar: { epost: string; franDig: boolean }[] };
      };
      return kort.tillgang.inbjudningar.map((i) => [i.epost, i.franDig]);
    };
    expect(await inbjudningar(ANNA)).toEqual([["erik@exempel.se", true]]);
    expect(await inbjudningar(DORIS)).toEqual([["erik@exempel.se", false]]);
  });
});

describe("exportvyns rad om samagandet", () => {
  const RAD_OKAND = "Sammanställningen gäller hela bostaden – var och en deklarerar sin andel av den.";

  // docs/design.md, "Samägande – medlemskapet". Uppmatt i produktionen
  // 2026-10-20: sedan talet bredvid "Förs till" blivit lasarens andel bad raden
  // "Du äger 50 % – det är den andelen du för in i din deklaration." henne ta
  // 50 % av ett tal som redan var hennes 50 %. En mening skriven for att
  // kompensera ett trasigt tal blev fel i samma stund talet lagades.
  it("ber aldrig lasaren sjalv ta sin andel av ett tal som redan ar hennes", async () => {
    const id = await bjudIn(EPOST[DORIS], "70", "30");
    loggaIn(DORIS);
    await losIn(id);

    for (const vem of [ANNA, DORIS]) {
      loggaIn(vem);
      const vy = await ExportSida();
      const t = text(vy);
      expect(t).not.toContain("Du äger");
      expect(t).not.toContain("för in i din deklaration");
      expect(t).not.toContain(RAD_OKAND);
      // Meningen som star kvar ar den som sager varfor bada talen visas –
      // ordagrant ur design.md, och utan att rakna de ovriga delagarna
      // ("Appen räknar aldrig de andra delägarna"). Rutans hela text.
      const lydelse = delagarlydelse("Underlaget vid andel under 100 %");
      const rutor = propsFor(vy, "Meddelanderuta").map((p) => text(p.children));
      if (rutor.length === 0) throw new Error("exportvyn renderade ingen Meddelanderuta");
      expect(rutor).toContain(lydelse);
    }
  });

  // Till 2026-12-03 sa raden att sammanstallningen galler hela bostaden.
  // Sedan dess ar andelar som inte gar ihop en obesvarad fraga i
  // deklarationen, och underlaget visas inte (CLAUDE.md, "Deklarationerna").
  it("nar andelarna inte gar ihop visas inget underlag", async () => {
    // Tva medlemmar som bada angett 100 %. Till 2026-10-28 uppstod det har av
    // sig sjalvt – bada stod pa kolumnens standardvarde – och testet provade
    // da forvalet, inte regeln. Nu maste talen vara angivna for att ga over.
    h.db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 100 });
    loggaIn(ANNA);
    await expect(ExportSida()).rejects.toThrow("NEXT_REDIRECT /export/forsaljning");
  });

  it("en delagare som inte svarat ar inte 100 % – andelarna gar fortfarande ihop", async () => {
    // Doris har ingen andel. Lastes den som 100 gick summan over och ingen
    // fick etiketten; den hoppas over, och Anna har sin.
    h.db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X });
    loggaIn(ANNA);
    expect(text(await ExportSida())).not.toContain(RAD_OKAND);
  });

  it("finns inte alls for en ensam agare", async () => {
    loggaIn(ANNA);
    expect(text(await ExportSida())).not.toContain("hela bostaden");
  });

  // Talet bredvid "Förs till" ar lasarens eget sa snart andelarna gar ihop,
  // aven under 100 %. Gar de inte ihop visas hela bostadens tal utan etiketten.
  it("Förs till star bara bredvid lasarens eget tal, vilka andelar som an satts", async () => {
    const id = await bjudIn(EPOST[DORIS], "50", "50");
    loggaIn(DORIS);
    await losIn(id);

    const ETIKETT = "Förs till K5, ruta 4";
    type Ruta = { etikett: string; belopp: number; avrundat: boolean };
    const fors = (belopp: number, avrundat = false): Ruta => ({ etikett: ETIKETT, belopp, avrundat });
    const fall: [number, number, Ruta[]][] = [
      [50, 50, [fors(624_500), fors(624_500)]],
      [70, 30, [fors(874_300), fors(374_700)]],
      // 3 122,50 kr – blanketten tar hela kronor, uppat (CLAUDE.md).
      [25, 25, [fors(312_300, true), fors(312_300, true)]],
      // [100, 100] gav hela bostadens tal utan etiketten till 2026-12-03.
      // Sedan dess visas inget underlag nar andelarna inte gar ihop.
    ];
    for (const [anna, doris, vantat] of fall) {
      h.db.tabell("medlemskap").find((m) => m.anvandare_id === ANNA)!.agarandel = anna;
      h.db.tabell("medlemskap").find((m) => m.anvandare_id === DORIS)!.agarandel = doris;
      for (const [i, vem] of [ANNA, DORIS].entries()) {
        loggaIn(vem);
        const vy = await ExportSida();
        const [ruta4] = propsFor(vy, "RutaCallout");
        expect(ruta4.ruta).toEqual(vantat[i]);
        expect(ruta4.brutto).toBe(1_249_000);
        // Renderad, inte bara last: text() gar inte in i RutaCallout, sa det
        // som star i rutan syns forst nar rutan renderas.
        const t = elementFor(vy, "RutaCallout").map((e) => forsTillSomText(renderToStaticMarkup(e))).join("");
        // Under sidan star "Förs till" aldrig vid en andel under 100 %: talet
        // heter Din andel, och kortet overst sager vad som fors in
        // (docs/design.md, "Två sätt att redovisa").
        expect(t).not.toContain("Förs till");
        const kort = propsFor(vy, "Redovisningssatt");
        expect(t).toContain(">Din andel</span>");
        expect(kort).toHaveLength(1);
        expect((kort[0].ruta4 as { minAndel: unknown }).minAndel).toEqual({
          belopp: vantat[i].belopp,
          avrundat: vantat[i].avrundat,
        });
        // Meningen om avrundningen star bara dar talet faktiskt avrundats.
        if (vantat[i].avrundat) expect(t).toContain(AVRUNDAT_TILL_HELA_KRONOR);
        else expect(t).not.toContain(AVRUNDAT_TILL_HELA_KRONOR);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Det som inte andras nar spärren ar borta (docs/design.md, "Att äga flera
// bostäder"). Provat pa Bertil, som redan har bostaden Y – det lage som forut
// stoppades av spärren och nu ar natt.
// ---------------------------------------------------------------------------

describe("reglerna som star kvar, for den som redan har en bostad", () => {
  it("inbjudan kan bara losas in med just den adressen", async () => {
    const id = await bjudIn(EPOST[DORIS]);
    loggaIn(BERTIL);
    const utfall = await losIn(id);
    expect((utfall.varde as { fel: string }).fel).toContain("Inbjudan gäller doris@exempel.se");
    expect(medlemmarI(X)).toEqual([ANNA]);
    expect(inbjudan(id).status).toBe("utestaende");
    expect((await kravBostad()).bostadId).toBe(Y);
  });

  it("summan av andelarna far inte overstiga 100 %", async () => {
    loggaIn(ANNA);
    const res = await skapaInbjudanAction({}, inbjudan_formular(EPOST[BERTIL], "80", "30"));
    expect(res).toHaveProperty("fel");
    expect((res as { fel: string }).fel).toBe("Tillsammans blir andelarna 110\u00a0%. En bostad kan inte ägas till mer än 100\u00a0%.");
    expect(h.db.tabell("inbjudan")).toHaveLength(0);
  });

  it("inbjudan ar engangs", async () => {
    const id = await bjudIn(EPOST[BERTIL]);
    loggaIn(BERTIL);
    await losIn(id);
    const igen = await losIn(id);
    expect(igen.varde).toEqual({ fel: "Inbjudan är redan använd." });
    expect(medlemmarI(X).sort()).toEqual([ANNA, BERTIL].sort());
  });

  it("inbjudan gar att aterkalla, och en aterkallad kan inte losas in", async () => {
    const id = await bjudIn(EPOST[BERTIL]);
    loggaIn(ANNA);
    expect(await aterkallaInbjudanAction({}, formular({ inbjudan_id: id }))).toEqual({});
    loggaIn(BERTIL);
    const utfall = await losIn(id);
    expect(utfall.varde).toEqual({ fel: "Inbjudan är återkallad. Be den som bjöd in dig om en ny." });
    expect(medlemmarI(X)).toEqual([ANNA]);
    expect((await kravBostad()).bostadId).toBe(Y);
  });
});

// ---------------------------------------------------------------------------
// Delägaren köpte sin andel senare (src/doman/agarperioder.ts, branchen
// delagare-olika-kopdatum). Anna tillträdde 2019-06-01 och säljer hälften
// till Doris 2024-01-01 för 500 000 kr.

const KOP_2020 = "d0000000-0000-4000-8000-000000000002";
const mellanslagNormala = (t: string) => t.replace(/\u00a0|\u202f/g, " ");

function kopformular(over: Record<string, string> = {}): FormData {
  return formular({
    epost: EPOST[DORIS],
    egen_andel: "50",
    inbjuden_andel: "50",
    nycklar: "senare",
    hur_andelen: "kop",
    kopdatum: "2024-01-01",
    kop_pris: "500 000",
    ...over,
  });
}

async function bjudInMedKop(over: Record<string, string> = {}): Promise<string> {
  loggaIn(ANNA);
  const res = (await skapaInbjudanAction({}, kopformular(over))) as { ok: boolean; lank: string };
  expect(res.ok).toBe(true);
  return res.lank.split("/inbjudan/")[1];
}

const perioder = () =>
  h.db
    .tabell("agarperiod")
    .map((p) => ({
      vem: p.anvandare_id,
      fran: (p.fran as Date).toISOString().slice(0, 10),
      andel: Number(p.andel),
      satt: p.forvarvssatt,
      pris: p.inkopspris === null ? null : Number(p.inkopspris),
    }))
    .sort((a, b) => `${a.vem ?? ""}${a.fran}`.localeCompare(`${b.vem ?? ""}${b.fran}`));

// Nyckelfrågan har inget förval sedan 2026-12-18 (docs/design.md, "Delägare
// som fick sina andelar vid olika tillfällen"). Servern prövar samma sak som
// knappen: ett obesvarat svar är ett fel, aldrig samma dag.
describe("servern kräver svaren på nycklarna och hur", () => {
  function lydelse(var_: string): string {
    const d = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
    const rubrik = "#### Delägare som fick sina andelar vid olika tillfällen";
    const start = d.indexOf(rubrik);
    if (start < 0) throw new Error(`design.md saknar avsnittet ${rubrik}`);
    const slut = d.indexOf("\n#", start + rubrik.length);
    const rad = d.slice(start, slut).split("\n").find((r) => r.startsWith(`| ${var_} |`));
    const m = rad?.match(/\| \*"([^"]+)"\* \|$/);
    if (!m) throw new Error(`design.md saknar raden "${var_}"`);
    return m[1];
  }

  it("utan svar om nycklarna: felet, och ingen inbjudan", async () => {
    loggaIn(ANNA);
    const res = await skapaInbjudanAction({}, kopformular({ nycklar: "" }));
    expect(res).toEqual({ fel: lydelse("Felet utan svar om nycklarna") });
    expect(h.db.tabell("inbjudan")).toHaveLength(0);
  });

  it("utan fältet nycklar alls: samma fel", async () => {
    loggaIn(ANNA);
    const fd = formular({ epost: EPOST[DORIS], egen_andel: "50", inbjuden_andel: "50" });
    expect(await skapaInbjudanAction({}, fd)).toEqual({ fel: lydelse("Felet utan svar om nycklarna") });
  });

  it("Nej, senare utan svar om hur: felet, och ingen inbjudan", async () => {
    loggaIn(ANNA);
    const res = await skapaInbjudanAction({}, kopformular({ hur_andelen: "" }));
    expect(res).toEqual({ fel: lydelse("Felet utan svar om hur") });
    expect(h.db.tabell("inbjudan")).toHaveLength(0);
  });

  it("motprov: Ja, samma dag räcker", async () => {
    loggaIn(ANNA);
    const res = (await skapaInbjudanAction({}, kopformular({ nycklar: "samma", hur_andelen: "" }))) as { ok?: boolean };
    expect(res.ok).toBe(true);
  });
});

describe("en delägare som köpte sin andel senare", () => {
  it("samma dag skriver inga perioder – som innan frågan fanns", async () => {
    await bjudIn(EPOST[DORIS], "50", "50");
    expect(h.db.tabell("agarperiod")).toHaveLength(0);
  });

  it("På annat sätt räknas som samma dag", async () => {
    await bjudInMedKop({ hur_andelen: "annat" });
    expect(h.db.tabell("agarperiod")).toHaveLength(0);
  });

  it("ett köp ger Anna 100 % före och 50 % efter, och Doris 50 % från köpet med sitt pris", async () => {
    await bjudInMedKop();
    expect(perioder()).toEqual([
      { vem: null, fran: "2024-01-01", andel: 50, satt: "kop", pris: 50_000_000 },
      { vem: ANNA, fran: "2019-06-01", andel: 100, satt: "samma_dag", pris: null },
      { vem: ANNA, fran: "2024-01-01", andel: 50, satt: "salde_del", pris: null },
    ]);
  });

  it("Doris period blir hennes när inbjudan löses in", async () => {
    const id = await bjudInMedKop();
    loggaIn(DORIS);
    await losIn(id);
    expect(perioder().filter((p) => p.satt === "kop").map((p) => p.vem)).toEqual([DORIS]);
  });

  it("en återkallad inbjudan tar perioderna med sig", async () => {
    const id = await bjudInMedKop();
    loggaIn(ANNA);
    await aterkallaInbjudanAction({}, formular({ inbjudan_id: id }));
    expect(h.db.tabell("agarperiod")).toHaveLength(0);
  });

  it("en ny inbjudan till samma adress ersätter perioderna i stället för att lägga till", async () => {
    await bjudInMedKop();
    await bjudInMedKop({ kopdatum: "2023-01-01" });
    expect(perioder().map((p) => p.fran)).toEqual(["2023-01-01", "2019-06-01", "2023-01-01"]);
  });

  it("ett köpdatum före tillträdet, eller utan pris, avvisas och ingenting sparas", async () => {
    loggaIn(ANNA);
    const fore = await skapaInbjudanAction({}, kopformular({ kopdatum: "2019-06-01" }));
    expect((fore as { fel: string }).fel).toContain("efter ditt köp");
    const utanPris = await skapaInbjudanAction({}, kopformular({ kop_pris: "" }));
    expect((utanPris as { fel: string }).fel).toBe("Ange vad delägaren betalade för sin andel.");
    expect(h.db.tabell("inbjudan")).toHaveLength(0);
    expect(h.db.tabell("agarperiod")).toHaveLength(0);
    expect(andelFor(ANNA)).toBe(100);
  });

  describe("underlaget", () => {
    beforeEach(async () => {
      // Ett kvitto från före köpet: altanens första del, 10 000 kr 2020.
      h.db.lagg("kostnad", {
        id: KOP_2020, bostad_id: X, leverantor: "Beijer Bygg", totalbelopp: 1_000_000,
        dokumentdatum: datum("2020-05-02"), betaldatum: datum("2020-05-02"), skapad_av: ANNA,
      });
      const rad = h.db.lagg("kostnadsrad", { kostnad_id: KOP_2020, artikel: "Stolpar", belopp: 1_000_000 });
      h.db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: PX, andel: 1 });
      const id = await bjudInMedKop();
      loggaIn(DORIS);
      await losIn(id);
    });

    it("Doris: kvittot från 2020 står under Före din tid med 0 kr, och hon får hälften av 2025", async () => {
      loggaIn(DORIS);
      const vy = await ExportSida();
      const [ruta4] = propsFor(vy, "RutaCallout");
      expect((ruta4.ruta as { belopp: number }).belopp).toBe(624_500);
      const [sida1] = elementFor(vy, "SidaBlock");
      const html = renderToStaticMarkup(sida1);
      expect(html).toContain("Före din tid");
      expect(html).toContain("ingår i priset du betalade för din andel");
    });

    it("Doris: kortet döljer växeln och säger varför, utan att upprepa raderna ovanför", async () => {
      loggaIn(DORIS);
      const vy = await ExportSida();
      const [kort] = elementFor(vy, "Redovisningssatt");
      const html = renderToStaticMarkup(kort);
      expect(html).not.toContain("Gemensamma belopp");
      expect(html).toContain(OLIKA_TILLFALLEN_TEXT);
      expect(html).not.toContain("Ditt inköpspris");
    });

    // docs/design.md, "Ett kvitto från före ditt köp räknas inte för dig".
    it("kvittot från 2020: Doris ser att det inte räknas för henne, Anna att det räknas", async () => {
      const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
      const mening = design.match(/kvittots sida säger det: \*"([^"]+)"\*/)?.[1];
      if (!mening) throw new Error("design.md saknar raden för ett kvitto från före läsarens köp");
      const normal = (s: string | null | undefined) => (s ?? "").replace(/\s/g, " ");
      const text = (html: string) => normal(html.replace(/<[^>]+>/g, " ")).replace(/ +/g, " ");
      const las = async () => {
        const lista = renderToStaticMarkup(await KvittolistaSida({ searchParams: Promise.resolve({}) }));
        const sida = renderToStaticMarkup(await KostnadSida({ params: Promise.resolve({ id: KOP_2020 }), searchParams: Promise.resolve({}) }));
        const rad = lista.split("<a ").find((a) => a.includes(`href="/kostnad/${KOP_2020}"`));
        const kort = sida.split('data-huvudkort=""')[1]?.split('data-atgarder=""')[0];
        if (!rad || !kort) throw new Error("hittade inte kvittots rad eller kort");
        return { rad: text(rad.split("</a>")[0]), kort: text(kort) };
      };
      loggaIn(DORIS);
      const doris = await las();
      expect(doris.rad).toContain(mening);
      expect(doris.rad).not.toContain("räknas med");
      expect(doris.kort).toContain(mening);
      loggaIn(ANNA);
      const anna = await las();
      expect(anna.rad).toContain("10 000 kr räknas med");
      expect(anna.rad).not.toContain(mening);
      expect(anna.kort).not.toContain(mening);
    });

    // Testrundan 2026-12-21: Ali såg "Hela bostaden 190 000 kr · din andel 50 %"
    // under 45 000 kr (Kristoffer 2026-12-23). Meningen läses ur design.md.
    it("Doris: under den sista summan står en gång varför talet är hennes, inte hela bostaden gånger andelen", async () => {
      loggaIn(DORIS);
      const vy = await ExportSida();
      const rutor = elementFor(vy, "RutaCallout").map((e) => renderToStaticMarkup(e).replace(/[\u00a0\u202f]/g, " "));
      const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
      const mening = design.match(/\| Under den sista summan, den som köpt in sig \| \*"([^"]+)"\* \|/)?.[1];
      if (!mening) throw new Error("design.md saknar meningen under den sista summan för den som köpt in sig");
      // Webbgenomgången 2026-12-23: meningen stod under båda summorna. Den
      // står en gång, under den sista (Kristoffer 2026-12-23).
      expect(rutor.length, "två summor när bostaden är såld").toBe(2);
      expect(rutor.map((r) => r.split(mening).length - 1)).toEqual([0, 1]);
      for (const r of rutor) expect(r).not.toContain("Hela bostaden");
    });

    it("Anna, som sålde en andel: ingen rad om hela bostaden och ingen mening om köpet", async () => {
      loggaIn(ANNA);
      const vy = await ExportSida();
      const html = renderToStaticMarkup(elementFor(vy, "RutaCallout")[0]);
      expect(html).not.toContain("Hela bostaden");
      expect(html).not.toContain("data-kopte-in-rad");
    });

    it("Anna: hälften av 2020 är kvar att dra av, och kortet säger varför", async () => {
      loggaIn(ANNA);
      const vy = await ExportSida();
      const [kvar] = propsFor(vy, "KvarFranTidigareKort");
      expect(kvar.summa).toBe(500_000);
      const html = renderToStaticMarkup(elementFor(vy, "KvarFranTidigareKort")[0]);
      expect(html).toContain("Kvar att dra av från tiden innan du sålde en andel");
      expect(html).toContain("När du sålde hälften av bostaden 2024 hörde den delen till den försäljningen.");
      const [ruta4] = propsFor(vy, "RutaCallout");
      // 10 000 × min(100, 50) % + 12 490 × 50 %.
      expect((ruta4.ruta as { belopp: number }).belopp).toBe(500_000 + 624_500);
    });

    // Beskedet före ett sparande och bilagepaketet räknar på samma indata som
    // exportvyn (src/lib/underlagets-indata.ts). Doris är fallet som skiljer:
    // utan perioder hade hon fått hälften också av kvittot från 2020,
    // 1 124 500 kr i stället för 624 500.
    const exportvynsTal = async (vem: string) => {
      loggaIn(vem);
      const [ruta4] = propsFor(await ExportSida(), "RutaCallout");
      return (ruta4.ruta as { belopp: number }).belopp;
    };

    it.each([
      ["Doris", DORIS, 624_500],
      ["Anna", ANNA, 1_124_500],
    ])("%s: beskedet före ett sparande säger kvittonas belopp, inte någons andel", async (_namn, vem, tal) => {
      // Underlaget skiljer sig mellan dem – förutsättningen för att likheten
      // nedan säger något.
      expect(await exportvynsTal(vem)).toBe(tal);
      // Ett tillträde efter altanen tar båda kvittona ur underlaget. Beskedet
      // är det som slutar räknas med för hela bostaden, före andelen
      // (CLAUDE.md, "Ett fält som ändrar vilka kvitton som räknas", beslutat
      // 2026-12-04) – samma tal för båda: Annas 1 124 500 kr är halva det.
      const besked = await underlagsbeskedVidAndring(X, vem, 50, { inkopsdatum: datum("2025-06-01") });
      expect(besked).toMatchObject({ slutarRaknas: 2_249_000, borjarRaknas: 0 });
    });

    // Delforsaljningen ar sedan 2026-12-03 en egen deklaration, med egen
    // checklista och egen sida (CLAUDE.md, "Deklarationerna", "Delförsäljningen").
    const annasPeriod = () =>
      h.db.tabell("agarperiod").find((p) => p.anvandare_id === ANNA && p.forvarvssatt === "salde_del")!;
    const delforsaljningssidan = async () => {
      loggaIn(ANNA);
      return DelforsaljningSida({
        params: Promise.resolve({ id: annasPeriod().id as string }),
        searchParams: Promise.resolve({}),
      });
    };
    /** Svarar pa fragorna som bara checklistan staller, genom deras egna atgarder. */
    const svaraPaChecklistan = async (utgifter = "0", kopkostnader = "0") => {
      loggaIn(ANNA);
      const deklaration = annasPeriod().id as string;
      expect(await sparaKopkostnader({}, formular({ deklaration, kopkostnader }))).toEqual({ sparat: true });
      expect(await sparaForsaljningsutgifter({}, formular({ deklaration, forsaljningsutgifter: utgifter }))).toEqual({ sparat: true });
      expect(await sparaRedanDeklarerad({}, formular({ deklaration, redan_deklarerad: "nej" }))).toEqual({ sparat: true });
    };
    const kortetPa = async () => {
      const vy = await delforsaljningssidan();
      const [d] = propsFor(vy, "DelforsaljningKort");
      return {
        d: d?.delforsaljning as Record<string, unknown> | undefined,
        html: d ? mellanslagNormala(renderToStaticMarkup(elementFor(vy, "DelforsaljningKort")[0])) : "",
        checklista: propsFor(vy, "Checklista").length,
      };
    };

    it("Anna har en deklaration för delförsäljningen 2024 innan bostaden är såld, Doris inte", async () => {
      await h.db.klient.bostad.update({ where: { id: X }, data: { kopeskilling: BigInt(200_000_000) } });
      loggaIn(ANNA);
      // En enda försäljning: fliken visar dess underlag direkt, utan lista.
      const underlaget = mellanslagNormala(renderToStaticMarkup((await DeklarationSida({ searchParams: Promise.resolve({}) })) as ReactElement));
      expect(underlaget).not.toContain("data-deklaration=");
      expect(underlaget).toContain("Andelen såld 50 %");

      // Försäljningsutgifterna och om den redan är deklarerad är obesvarade:
      // checklistan, inga belopp.
      const fore = await kortetPa();
      expect(fore.checklista).toBe(1);
      expect(fore.d).toBeUndefined();

      await svaraPaChecklistan();
      const { d, html } = await kortetPa();
      // Kvittot från 2020 är det enda före försäljningen: 10 000 × 50 %.
      expect(d).toMatchObject({
        ar: 2024,
        sald_andel: 50,
        forsaljningspris: 50_000_000,
        forsaljningsutgifter: 0,
        inkopspris: 100_000_000,
        grundforbattringar: 500_000,
        reparationer: 0,
        resultat: 50_000_000 - 0 - 100_000_000 - 500_000,
      });
      expect(html).toContain("Förlust");
      expect(html).toContain("505 000 kr");
      expect(html).toContain("Det här förs till K5");
      // Påminnelsen om när den deklareras är borttagen (Kristoffer 2027-01-01).
      expect(html).not.toContain("Deklareras våren 2025, för inkomståret 2024.");

      loggaIn(DORIS);
      // Doris har inte sålt något: fliken finns inte för henne.
      await expect(DeklarationSida({ searchParams: Promise.resolve({}) })).rejects.toThrow(/NEXT_REDIRECT \/$/);
    });

    // CLAUDE.md, "Köpkostnaderna": Annas köpkostnader vid tillträdet är
    // bostadens, och den sålda hälften bär hälften av dem.
    it("köpkostnaderna ingår i delförsäljningens inköpspris: (2 000 000 + 20 000) × 50 %", async () => {
      await h.db.klient.bostad.update({ where: { id: X }, data: { kopeskilling: BigInt(200_000_000) } });
      // Förutsättningen: obesvarade är en fråga i checklistan.
      expect((await kortetPa()).checklista).toBe(1);
      await svaraPaChecklistan("0", "20 000");
      expect((await kortetPa()).d).toMatchObject({ inkopspris: 101_000_000, resultat: 50_000_000 - 101_000_000 - 500_000 });
      const b = await h.db.klient.bostad.findUniqueOrThrow({ where: { id: X } });
      expect(b.kopkostnader, "Annas svar är bostadens").toBe(2_000_000n);
    });

    it("Doris köpkostnader är hennes egna, på hennes köp – aldrig bostadens", async () => {
      loggaIn(DORIS);
      expect(await sparaKopkostnader({}, formular({ deklaration: "slut", kopkostnader: "7 500" }))).toEqual({ sparat: true });
      const doris = h.db.tabell("agarperiod").find((p) => p.anvandare_id === DORIS && p.forvarvssatt === "kop")!;
      expect(doris.kopkostnader).toBe(750_000n);
      const b = await h.db.klient.bostad.findUniqueOrThrow({ where: { id: X } });
      expect(b.kopkostnader ?? null, "bostadens rörs inte").toBeNull();
    });

    it("ett tomt svar är inget svar", async () => {
      loggaIn(ANNA);
      // Lydelsen prövas mot design.md i deklarationer-lydelser.test.ts.
      const svar = await sparaKopkostnader({}, formular({ deklaration: "slut", kopkostnader: "" }));
      expect(svar.fel).toBe(KOPKOSTNADER_SAKNAS);
      expect(h.db.tabell("bostad")[0].kopkostnader ?? null).toBeNull();
    });

    it("försäljningsutgifterna dras av i resultatet, som Skatteverket räknar", async () => {
      await h.db.klient.bostad.update({ where: { id: X }, data: { kopeskilling: BigInt(200_000_000) } });
      await svaraPaChecklistan("10 000");
      expect((await kortetPa()).d).toMatchObject({
        forsaljningsutgifter: 1_000_000,
        resultat: 50_000_000 - 1_000_000 - 100_000_000 - 500_000,
      });
    });

    it("redan deklarerad: inget förslag, inga frågor och inga avdragsbelopp, och svaret går att ändra", async () => {
      await h.db.klient.bostad.update({ where: { id: X }, data: { kopeskilling: BigInt(200_000_000) } });
      loggaIn(ANNA);
      const deklaration = annasPeriod().id as string;
      expect(await sparaRedanDeklarerad({}, formular({ deklaration, redan_deklarerad: "ja" }))).toEqual({ sparat: true });

      // Sedan 2026-12-31 finns ingen sida med svaret: den leder till
      // underlaget, som säger vad hon svarat och har Ändra svaret (docs/design.md, "Fliken Underlag").
      await expect(delforsaljningssidan()).rejects.toThrow(`NEXT_REDIRECT /export/underlag/${deklaration}`);
      const underlaget = mellanslagNormala(renderToStaticMarkup((await DeklarationSida({ searchParams: Promise.resolve({}) })) as ReactElement));
      expect(underlaget).toContain('data-deklarationsforslag="ej_startad"');
      expect(underlaget).toContain("redan är deklarerad");
      expect(underlaget).toContain("Ändra svaret");
      expect(underlaget).not.toMatch(/Ruta|Vinst|Förlust/);

      // Svaret går att ändra: ett nej ger checklistan tillbaka.
      expect(await sparaRedanDeklarerad({}, formular({ deklaration, redan_deklarerad: "nej" }))).toEqual({ sparat: true });
      expect((await kortetPa()).checklista).toBe(1);
    });

    it("Annas fasadmålning 2022 räknas i delförsäljningen när hon svarat på skicket när hon sålde andelen", async () => {
      // 20 000 kr, skick 0 när Anna tillträdde. Hälften såld 2024.
      const FASAD_DEL = "c0000000-0000-4000-8000-0000000000f2";
      const KD = "d0000000-0000-4000-8000-0000000000f2";
      await h.db.klient.bostad.update({ where: { id: X }, data: { kopeskilling: BigInt(200_000_000) } });
      h.db.lagg("projekt", {
        id: FASAD_DEL, bostad_id: X, namn: "Fasadmålning", ar: 2022, erhallet_bidrag: 0, atgardstyp: "utbytt",
        battre_kvalitet: false, skick_forvarv: 0, skick_forsaljning: 5, klassificerad_av: ANNA,
      });
      h.db.lagg("kostnad", {
        id: KD, bostad_id: X, leverantor: "Målarna AB", totalbelopp: 2_000_000,
        dokumentdatum: datum("2022-06-02"), betaldatum: datum("2022-06-02"), skapad_av: ANNA,
      });
      const r = h.db.lagg("kostnadsrad", { kostnad_id: KD, artikel: "Målning", belopp: 2_000_000 });
      h.db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: FASAD_DEL, andel: 1 });
      await svaraPaChecklistan();

      // Obesvarat: frågan står i checklistan, och inga belopp visas – skicket
      // vid slutförsäljningen (5 på projektet) används inte.
      const fore = await kortetPa();
      expect(fore.d).toBeUndefined();
      const html = renderToStaticMarkup((await delforsaljningssidan()) as ReactElement);
      expect(html).toMatch(/<li[^>]*data-fraga="skick"(?![^>]*data-besvarad)[^>]*>/);
      expect(mellanslagNormala(html)).toContain("Fasadmålning");

      // Doris sålde ingen andel och kan inte svara.
      loggaIn(DORIS);
      const doris = await sparaSkickVidDelforsaljning({}, formular({ projekt_id: FASAD_DEL, datum: "2024-01-01", skick: "5" }));
      expect(doris.fel).toBe("Du sålde ingen andel den dagen.");

      loggaIn(ANNA);
      expect(await sparaSkickVidDelforsaljning({}, formular({ projekt_id: FASAD_DEL, datum: "2024-01-01", skick: "5" }))).toEqual({});
      // 20 000 × 50 % × (5 − 0) / 5.
      expect((await kortetPa()).d).toMatchObject({ reparationer: 1_000_000 });

      // Ett ändrat svar ersätter det gamla: 0 → 3 ger 6 000 kr.
      await sparaSkickVidDelforsaljning({}, formular({ projekt_id: FASAD_DEL, datum: "2024-01-01", skick: "3" }));
      expect((await kortetPa()).d).toMatchObject({ reparationer: 600_000 });
      expect(h.db.tabell("skick_delforsaljning")).toHaveLength(1);
    });

    // Till 2026-12-03 stod har ett block om underlaget medan bostadsfragorna
    // vantar. Det laget finns inte langre: en obesvarad fraga om forsta
    // agaren ar en rad i varje deklarations checklista, och beloppen visas
    // forst nar den ar besvarad (CLAUDE.md, "Deklarationerna").
    // Till 2026-12-22 väntade delförsäljningen på frågan också här. Den har
    // bara en grundförbättring, som svaret inte kan ändra, och frågan ställs
    // sedan dess bara när en reparation kan ändras av svaret (beslutat av
    // Kristoffer 2026-12-22). Att den väntar när en reparation finns prövas i
    // tester/forsta-agaren-fragan.test.ts och tester/deklarationer.test.ts.
    it("med obesvarade bostadsfrågor och bara en grundförbättring ställs frågan inte, och beloppen syns", async () => {
      await h.db.klient.bostad.update({
        where: { id: X },
        data: { kopeskilling: BigInt(200_000_000), nybyggd_vid_forvarv: null },
      });
      await svaraPaChecklistan();
      const html = renderToStaticMarkup((await delforsaljningssidan()) as ReactElement);
      expect(html).not.toMatch(/data-fraga="forsta_agaren"/);
      expect((await kortetPa()).d).toMatchObject({ grundforbattringar: 500_000 });
    });

    describe("skicket när var och en köpte: Anna och Doris svarar för sitt köp", () => {
      // Fasadmålningen 2025, 20 000 kr, en förbättrande reparation, gjord när
      // Anna och Doris ägde hälften var. Annas svar om skicket när hon köpte
      // bostaden, 2, gäller bara henne. Doris svarar om sitt köp (CLAUDE.md,
      // "Skicket när var och en köpte", beslutat 2026-12-29; till dess gällde
      // ett svar båda). Vid försäljningen skick 5.
      const FASAD = "c0000000-0000-4000-8000-0000000000f1";
      const KF = "d0000000-0000-4000-8000-0000000000f1";

      beforeEach(async () => {
        h.db.lagg("projekt", {
          id: FASAD, bostad_id: X, namn: "Fasadmålning", ar: 2025, erhallet_bidrag: 0, atgardstyp: "utbytt",
          battre_kvalitet: false, skick_forvarv: 2, klassificerad_av: ANNA,
        });
        h.db.lagg("kostnad", {
          id: KF, bostad_id: X, leverantor: "Målarna AB", totalbelopp: 2_000_000,
          dokumentdatum: datum("2025-06-02"), betaldatum: datum("2025-06-02"), skapad_av: ANNA,
        });
        const r = h.db.lagg("kostnadsrad", { kostnad_id: KF, artikel: "Målning", belopp: 2_000_000 });
        h.db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: FASAD, andel: 1 });
        await h.db.klient.bostad.update({ where: { id: X }, data: { forsaljningsdatum: datum("2026-01-01") } });
      });

      const ruta5 = async (vem: string) => {
        loggaIn(vem);
        const [, r5] = propsFor(await ExportSida(), "RutaCallout");
        return (r5.ruta as { belopp: number }).belopp;
      };

      it("Doris svarar om sitt köp, 4, och om försäljningen, 5: 2 000 kr för henne, 6 000 kr för Anna", async () => {
        loggaIn(DORIS);
        await expect(
          sparaSkickForsaljning({}, formular({ projekt_id: FASAD, skick_kop: "4", skick_forsaljning: "5" })),
        ).rejects.toThrow("NEXT_REDIRECT /forsaljning/skick");
        // Doris: 20 000 × 50 % × (5 − 4) / 5. Anna: 20 000 × 50 % × (5 − 2) / 5.
        expect(await ruta5(DORIS)).toBe(200_000);
        expect(await ruta5(ANNA)).toBe(600_000);
        // Annas svar på projektet rörs inte.
        expect(h.db.tabell("projekt").find((p) => p.id === FASAD)?.skick_forvarv).toBe(2);
      });

      it("utan Doris svar om sitt köp räknas hennes reparation med 0 kr, aldrig med Annas svar", async () => {
        await h.db.klient.projekt.update({ where: { id: FASAD }, data: { skick_forsaljning: 5 } });
        // Beräkningen ger 0 kr för henne; deklarationen visar inga belopp
        // förrän hon svarat, och skickar till sina frågor.
        const paket = await hamtaBilagepaketdata(X, 50, DORIS);
        if (!paket.ok) throw new Error(`bilagepaketet byggdes inte: ${paket.fel}`);
        expect(paket.data.ex.ruta5_individuellt).toBe(0);
        loggaIn(DORIS);
        await gorDeklarationenKlar(h.db, X, { andelar: false, skickKop: false });
        await expect(KvittoSida()).rejects.toThrow("NEXT_REDIRECT /export/forsaljning");
        expect((await hamtaForsaljningslage(X, DORIS)).skickAttBedoma).toBe(true);
        expect((await hamtaForsaljningslage(X, ANNA)).skickAttBedoma).toBe(false);
        // Sist: ExportSida svarar på Doris fråga åt provet (_klar-deklaration).
        expect(await ruta5(ANNA)).toBe(600_000);
      });

      describe("köket 2022, från före Doris tid", () => {
        const KOK = "c0000000-0000-4000-8000-0000000000f2";
        const KK = "d0000000-0000-4000-8000-0000000000f2";

        beforeEach(() => {
          h.db.lagg("projekt", {
            id: KOK, bostad_id: X, namn: "Köket", ar: 2022, erhallet_bidrag: 0, atgardstyp: "utbytt",
            battre_kvalitet: false, skick_forvarv: 1, klassificerad_av: ANNA,
          });
          h.db.lagg("kostnad", {
            id: KK, bostad_id: X, leverantor: "Köksfirman AB", totalbelopp: 3_000_000,
            dokumentdatum: datum("2022-05-02"), betaldatum: datum("2022-05-02"), skapad_av: ANNA,
          });
          const r = h.db.lagg("kostnadsrad", { kostnad_id: KK, artikel: "Kök", belopp: 3_000_000 });
          h.db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: KOK, andel: 1 });
        });

        const iFlodet = async (vem: string) => {
          loggaIn(vem);
          const [flode] = propsFor(await SkickForsaljningSida({ searchParams: Promise.resolve({}) }), "SkickForsaljningFlode");
          return ((flode?.atgarder ?? []) as { id: string }[]).map((a) => a.id).sort();
        };

        it("Doris får bara frågan om fasaden, Anna om båda", async () => {
          expect(await iFlodet(DORIS)).toEqual([FASAD]);
          expect(await iFlodet(ANNA)).toEqual([FASAD, KOK].sort());
        });

        it("när fasaden är besvarad har Doris inget skick kvar, Anna köket", async () => {
          await h.db.klient.projekt.update({ where: { id: FASAD }, data: { skick_forsaljning: 5 } });
          h.db.lagg("skick_vid_kop", { projekt_id: FASAD, anvandare_id: DORIS, skick: 2 });
          expect((await hamtaForsaljningslage(X, DORIS)).skickAttBedoma).toBe(false);
          expect((await hamtaForsaljningslage(X, ANNA)).skickAttBedoma).toBe(true);
        });

        it("Doris kan inte svara på köket, och svaret sparas inte", async () => {
          loggaIn(DORIS);
          const svar = await sparaSkickForsaljning({}, formular({ projekt_id: KOK, skick_forsaljning: "5" }));
          expect(svar.fel).toBe("Det här arbetet är från före din tid, så skicket svarar en annan delägare på.");
          expect(h.db.tabell("projekt").find((p) => p.id === KOK)?.skick_forsaljning ?? null).toBeNull();
        });
      });

      it("Doris ser inte Annas svar i försäljningsflödet, utan frågan om sitt köp", async () => {
        loggaIn(DORIS);
        const [flode] = propsFor(await SkickForsaljningSida({ searchParams: Promise.resolve({}) }), "SkickForsaljningFlode");
        const atgarder = (flode?.atgarder ?? []) as Record<string, unknown>[];
        expect(atgarder.find((a) => a.id === FASAD)).toEqual({
          id: FASAD,
          namn: "Fasadmålning",
          arText: "2025",
          skickForvarv: null,
          forval: null,
        });
        expect(flode?.kop).toBe("andelen");
      });

      it("Doris eget svar visas för henne, Annas för Anna", async () => {
        h.db.lagg("skick_vid_kop", { projekt_id: FASAD, anvandare_id: DORIS, skick: 4 });
        for (const [vem, skick] of [[DORIS, 4], [ANNA, 2]] as const) {
          loggaIn(vem);
          const [flode] = propsFor(await SkickForsaljningSida({ searchParams: Promise.resolve({}) }), "SkickForsaljningFlode");
          const atgarder = (flode?.atgarder ?? []) as Record<string, unknown>[];
          expect(atgarder.find((a) => a.id === FASAD)?.skickForvarv).toBe(skick);
        }
      });
    });

    it.each([
      ["Doris", DORIS, 624_500],
      ["Anna", ANNA, 1_124_500],
    ])("%s: bilagepaketet ger samma tal som underlaget", async (_namn, vem, tal) => {
      await h.db.klient.bostad.update({ where: { id: X }, data: { forsaljningsdatum: datum("2026-01-01") } });
      expect(await exportvynsTal(vem)).toBe(tal);
      const paket = await hamtaBilagepaketdata(X, 50, vem);
      if (!paket.ok) throw new Error(`bilagepaketet byggdes inte: ${paket.fel}`);
      expect(paket.data.ex.ruta4_individuellt).toBe(tal);
    });
  });
});

// ---------------------------------------------------------------------------

// Inbjudningsmejlet (docs/design.md, "Inbjudningsmejlet"): Skapa inbjudan
// skickar mejlet, och inbjudan ar sparad vad som an hander med det. Resend
// nas aldrig – fetch ar en attrapp. Sparren och felen provas i
// tester/inbjudningsmejl.test.ts; har provas att vagen fran knappen bar fram.
describe("inbjudningsmejlet fran Skapa inbjudan", () => {
  const fetchAttrapp = vi.fn();
  beforeEach(() => {
    fetchAttrapp.mockReset();
    fetchAttrapp.mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchAttrapp);
    vi.stubEnv("RESEND_API_KEY", "re_provnyckel");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  const kropp = () => JSON.parse(String((fetchAttrapp.mock.calls[0] as [string, RequestInit])[1].body)) as Record<string, unknown>;

  it("skickar till den inbjudna med svar till den som bjod in, och lanken i mejlet ar inbjudans", async () => {
    loggaIn(ANNA);
    const res = (await skapaInbjudanAction({}, inbjudan_formular(EPOST[DORIS]))) as { ok: boolean; lank: string; mejl: string };
    expect(res.ok).toBe(true);
    expect(res.mejl).toBe("skickat");
    expect(fetchAttrapp).toHaveBeenCalledTimes(1);
    expect(kropp().to).toEqual([EPOST[DORIS].toLowerCase()]);
    expect(kropp().reply_to).toBe(EPOST[ANNA]);
    expect(String(kropp().text)).toContain(res.lank);
    expect(String(kropp().text)).toContain("Storgatan 1");
    const [mejl] = h.db.tabell("inbjudningsmejl");
    expect(mejl).toMatchObject({ bostad_id: X, inbjudan_id: res.lank.split("/inbjudan/")[1] });
  });

  it("ett mejl som inte gar fram: inbjudan ar anda skapad", async () => {
    fetchAttrapp.mockResolvedValue(new Response("{}", { status: 500 }));
    loggaIn(ANNA);
    const res = (await skapaInbjudanAction({}, inbjudan_formular(EPOST[DORIS]))) as { ok: boolean; mejl: string };
    expect(res).toMatchObject({ ok: true, mejl: "fel" });
    expect(h.db.tabell("inbjudan")).toHaveLength(1);
    expect(h.db.tabell("inbjudningsmejl")).toHaveLength(0);
  });

  it("en inbjudan som inte gar att skapa skickar inget mejl", async () => {
    loggaIn(ANNA);
    expect(await skapaInbjudanAction({}, inbjudan_formular(EPOST[DORIS], "60", "50"))).toMatchObject({ fel: expect.any(String) });
    expect(fetchAttrapp).not.toHaveBeenCalled();
  });

  it("Visa länken igen sager om lanken har mejlats", async () => {
    loggaIn(ANNA);
    const id = await bjudIn("ny@exempel.se");
    const igen = (await visaInbjudanAction({}, formular({ inbjudan_id: id }))) as { mejlad: boolean };
    expect(igen.mejlad).toBe(true);

    fetchAttrapp.mockResolvedValue(new Response("{}", { status: 500 }));
    const annan = await bjudIn("annan@exempel.se", "34", "16");
    const utan = (await visaInbjudanAction({}, formular({ inbjudan_id: annan }))) as { mejlad: boolean };
    expect(utan.mejlad).toBe(false);
  });
});
