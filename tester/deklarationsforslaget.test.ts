// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Deklarationsforslaget ar ett val (docs/design.md, "Fliken Underlag och
// deklarationsförslaget"; CLAUDE.md, "Deklarationsförslaget är ett val",
// beslutat av Kristoffer 2026-12-31). Riktiga rader i tabellen – inte
// forslagForAlla – sa att det ar valet som provas:
//
//   * utan ett val: inga fragor, ingen sortering och inga avdragsbelopp
//     nagonstans, och varje sida inne i forslaget leder till sidan fore det
//   * Kom igang, Fortsatt, Jag deklarerar pa annat satt och Kom igang igen,
//     utan att ett svar gar forlorat
//   * valet ar lasarens eget, per bostad och forsaljning
//   * underlaget: vad som ar med i summan och vad som inte ar det
//
// Forutsattningen for varje "syns inte" ar samma skarm med ett paborjat
// forslag, dar det syns.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas(), inloggad: null as { id: string; email: string } | null, lankar: vi.fn() };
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
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({ createSignedUrls: h.lankar }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));

import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import OversiktSida from "@/app/page";
import KvittolistaSida from "@/app/kostnad/page";
import DeklarationSida from "@/app/export/page";
import UnderlagSida from "@/app/export/underlag/[forsaljning]/page";
import { hamtaUnderlagsfilen } from "@/app/export/underlag/actions";
import ForslagetsForstaSida from "@/app/export/forslag/[forsaljning]/page";
import { avslutaForslaget, startaForslaget } from "@/app/export/forslag/actions";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import BakomBeloppenSida from "@/app/export/forsaljning/kvitton/page";
import SvaraSida from "@/app/export/svara/[deklaration]/page";
import SkickSida from "@/app/forsaljning/skick/page";
import SammaDelSida from "@/app/forsaljning/samma-del/page";
import AndelSida from "@/app/forsaljning/andel/page";
import FragorSida from "@/app/bostaden/fragor/page";
import KvittoSida from "@/app/kostnad/[id]/page";
import SvaraForHogSida from "@/app/hogar/svara/page";
import { laggIHog, raknaInteMedKvittona } from "@/app/hogar/actions";
import HogarSida from "@/app/hogar/page";
import ValjKvittonSida from "@/app/hogar/valj/page";
import { forslagslage } from "@/doman/deklarationsforslag";
import { kravBostad } from "@/lib/session";
import { rensa, byggUnderlagspdf } from "@/lib/underlagspdf";

const LYDIA = "a0000000-0000-4000-8000-0000000000e1";
const JOAKIM = "a0000000-0000-4000-8000-0000000000e2";
const SALD = "b0000000-0000-4000-8000-0000000000e1";
const OSALD = "b0000000-0000-4000-8000-0000000000e2";
const dag = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const ren = (t: string | null | undefined) => (t ?? "").replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim();
const tom = { searchParams: Promise.resolve({}) };
const slut = { params: Promise.resolve({ forsaljning: "forsaljning" }), searchParams: Promise.resolve({}) };

/** Ett citat i designfilens tabell for underlaget: `del` ar radens forsta cell. */
function lydelse(del: string): string {
  const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
  const rad = design.split("\n").find((r) => r.startsWith(`| ${del} |`));
  if (!rad) throw new Error(`design.md saknar raden "${del}"`);
  return rad.split("|")[2].trim().replace(/^\*"|"\*$/g, "");
}

function kvitto(o: { id?: string; belopp: number | null; datum: string | null; projekt?: string } & Record<string, unknown>) {
  const { belopp, datum, projekt, ...rest } = o;
  const k = h.db.lagg("kostnad", {
    bostad_id: SALD, leverantor: "Bauhaus", totalbelopp: belopp, dokumentdatum: datum ? dag(datum) : null, skapad_av: LYDIA, ...rest,
  });
  if (belopp !== null) {
    const r = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp });
    if (projekt) h.db.lagg("radfordelning", { kostnadsrad_id: r.id, projekt_id: projekt, andel: 1 });
  }
  return k;
}

/** Lydia har en sald villa med kvitton, och en osald bostadsratt. */
function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: dag(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: LYDIA, epost: "lydia@exempel.se", aktiv_bostad_id: SALD });
  db.lagg("anvandare", { id: JOAKIM, epost: "joakim@exempel.se", aktiv_bostad_id: SALD });
  db.lagg("bostad", {
    id: SALD, adress: "Björkvägen 12", upplatelseform: "fastighet", inkopsdatum: dag("2019-06-01"),
    kopeskilling: 300_000_000n, forsaljningsdatum: dag("2026-05-04"),
  });
  db.lagg("bostad", { id: OSALD, adress: "Ringvägen 8", upplatelseform: "bostadsratt", inkopsdatum: dag("2024-02-01") });
  db.lagg("medlemskap", { anvandare_id: LYDIA, bostad_id: SALD, agarandel: 50, skapad_at: dag("2019-06-01") });
  db.lagg("medlemskap", { anvandare_id: JOAKIM, bostad_id: SALD, agarandel: 50, skapad_at: dag("2019-06-02") });
  db.lagg("medlemskap", { anvandare_id: LYDIA, bostad_id: OSALD, agarandel: 100, skapad_at: dag("2024-02-01") });
  h.inloggad = { id: LYDIA, email: "lydia@exempel.se" };
  h.lankar.mockReset().mockResolvedValue({ data: [], error: null });
}
beforeEach(seeda);

async function rendera(e: Promise<unknown>): Promise<HTMLElement> {
  const div = document.createElement("div");
  div.innerHTML = renderToStaticMarkup((await e) as ReactElement);
  return div;
}
const vart = async (e: () => Promise<unknown>) => {
  try {
    await e();
    return "visas";
  } catch (fel) {
    return (fel as Error).message;
  }
};
const form = (forsaljning = "slut") => {
  const f = new FormData();
  f.set("forsaljning", forsaljning);
  return f;
};
const borja = () => vart(() => startaForslaget({}, form()));
const avsluta = () => vart(() => avslutaForslaget({}, form()));
const rader = () => h.db.tabell("deklarationsforslag").map((r) => [r.anvandare_id, r.bostad_id, r.forsaljning, r.avslutat_at === null]);

const INNE: [string, () => Promise<unknown>][] = [
  ["deklarationen", () => SlutforsaljningSida(tom)],
  ["en fråga i taget", () => SvaraSida({ params: Promise.resolve({ deklaration: "forsaljning" }), searchParams: Promise.resolve({}) })],
  ["högarna", () => HogarSida()],
  ["valet av kvitton", () => ValjKvittonSida()],
];

describe("utan ett valt förslag", () => {
  it.each(INNE)("%s leder till sidan före förslaget", async (_namn, sidan) => {
    kvitto({ belopp: 1_000_000, datum: "2023-05-01" });
    expect(await vart(sidan)).toBe("NEXT_REDIRECT /export/forslag/forsaljning");
    // Forutsattningen: samma sida leder inte dit nar hon har borjat.
    await borja();
    expect(await vart(sidan)).not.toContain("/export/forslag/");
  });

  it("kvittona bakom beloppen visar inga belopp", async () => {
    await gorDeklarationenKlar(h.db, SALD);
    expect(await vart(() => BakomBeloppenSida())).toBe("NEXT_REDIRECT /export/forslag/forsaljning");
    await borja();
    expect(await vart(() => BakomBeloppenSida()), "förutsättningen").toBe("visas");
  });

  it("översikten och kvittolistan frågar ingenting och ber inte om sortering", async () => {
    kvitto({ belopp: 1_000_000, datum: "2023-05-01" });
    const sidorna = async () => [await rendera(OversiktSida(tom)), await rendera(KvittolistaSida(tom))].map((s) => ren(s.textContent));
    for (const t of await sidorna()) {
      expect(t).toContain("Bauhaus");
      // Kortet om deklarationen namner forslaget som ett val (2027-01-01).
      expect(t.replace(ren(lydelse("Kortet om deklarationen och vårens mejl")), "")).not.toMatch(/att sortera|frågor? kvar|Sortera kvittona|deklarationsförslag|Ruta \d/i);
    }
    await borja();
    expect((await sidorna())[0], "förutsättningen: med ett förslag står raden på översikten").toContain(
      ren(lydelse("Översikten, förslag på gång")),
    );
  });

  it("underlaget visas direkt, med nedladdningen och erbjudandet, och utan en fråga", async () => {
    kvitto({ belopp: 1_000_000, datum: "2023-05-01" });
    const s = await rendera(DeklarationSida(tom));
    expect(s.querySelector("[data-deklarationsforslag]")?.getAttribute("data-deklarationsforslag")).toBe("ej_startad");
    expect(ren(s.textContent)).toContain("Ladda ner underlaget");
    expect(ren(s.textContent)).not.toMatch(/frågor? kvar|Ruta \d|att sortera/i);
    const fil = await hamtaUnderlagsfilen("slut", SALD);
    expect(fil.ok).toBe(true);
    expect(rader(), "nedladdningen är inget val").toEqual([]);
  });
});

describe("förslagets frågor utan ett förslag", () => {
  const tomt = { searchParams: Promise.resolve({}) };
  it.each([
    ["skicket", () => SkickSida(tomt)],
    ["samma del", () => SammaDelSida(tomt)],
    ["andelen", () => AndelSida(tomt)],
    ["bostadsfrågorna", () => FragorSida(tomt)],
  ])("%s leder till underlaget", async (_namn, sidan) => {
    await gorDeklarationenKlar(h.db, SALD);
    expect(await vart(sidan)).toBe("NEXT_REDIRECT /export");
  });

  it("med ett förslag visas andelen och bostadsfrågorna", async () => {
    await gorDeklarationenKlar(h.db, SALD);
    await borja();
    expect(await vart(() => AndelSida(tomt))).toBe("visas");
    expect(await vart(() => FragorSida(tomt))).toBe("visas");
  });
});

describe("sorteringen gäller bara förslagets kvitton", () => {
  const svara = (id: string) => vart(() => SvaraForHogSida({ searchParams: Promise.resolve({ k: id }) }));
  const kvittosidan = async (id: string) =>
    ren((await rendera(KvittoSida({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) }))).textContent);

  it("den som köpt in sig sorterar inte ett kvitto från före sitt köp", async () => {
    h.db.lagg("agarperiod", { bostad_id: SALD, anvandare_id: LYDIA, fran: dag("2024-01-01"), andel: 50, forvarvssatt: "kop" });
    const fore = kvitto({ belopp: 100_000, datum: "2022-05-01" }).id as string;
    const efter = kvitto({ belopp: 100_000, datum: "2025-05-01" }).id as string;
    await borja();
    expect(await svara(efter), "förutsättningen").toBe("visas");
    expect(await svara(fore)).toMatch(/^NEXT_REDIRECT/);
    expect(await kvittosidan(efter), "förutsättningen").toContain("Vad gällde kvittot?");
    expect(await kvittosidan(fore)).not.toContain("Vad gällde kvittot?");
    const f = new FormData();
    f.append("kostnad_ider", fore);
    f.set("byggde_nytt", "ja");
    expect((await laggIHog({}, f)).fel).toBeTruthy();
    expect((await raknaInteMedKvittona({}, f)).fel).toBeTruthy();
    expect(h.db.tabell("projekt")).toEqual([]);
  });

  it("ett förslag för bara delförsäljningen gäller kvittona till och med dess dag", async () => {
    h.db.tabell("bostad").find((b) => b.id === SALD)!.forsaljningsdatum = null;
    h.db.lagg("agarperiod", { bostad_id: SALD, anvandare_id: LYDIA, fran: dag("2019-06-01"), andel: 100, forvarvssatt: "tilltrade" });
    const del = h.db.lagg("agarperiod", { bostad_id: SALD, anvandare_id: LYDIA, fran: dag("2024-01-01"), andel: 50, forvarvssatt: "salde_del" }).id as string;
    h.db.lagg("deklarationsforslag", { bostad_id: SALD, anvandare_id: LYDIA, forsaljning: del, avslutat_at: null });
    const fore = kvitto({ belopp: 100_000, datum: "2022-05-01" }).id as string;
    const efter = kvitto({ belopp: 100_000, datum: "2025-05-01" }).id as string;
    expect(await svara(fore), "förutsättningen").toBe("visas");
    expect(await svara(efter)).toMatch(/^NEXT_REDIRECT/);
  });
});

describe("valet: börja, avsluta och börja om", () => {
  it("Börja skriver en rad för henne och leder till sorteringen; Jag deklarerar på annat sätt tillbaka till underlaget", async () => {
    kvitto({ belopp: 1_000_000, datum: "2023-05-01" });
    expect(await borja()).toBe("NEXT_REDIRECT /hogar/valj");
    expect(rader()).toEqual([[LYDIA, SALD, "slut", true]]);
    const pagar = await rendera(DeklarationSida(tom));
    expect(pagar.querySelector("[data-deklarationsforslag]")?.getAttribute("data-deklarationsforslag")).toBe("pagar");

    expect(await avsluta()).toBe("NEXT_REDIRECT /export/underlag/forsaljning");
    expect(rader()).toEqual([[LYDIA, SALD, "slut", false]]);
    expect((await rendera(OversiktSida(tom))).querySelector("[data-fortsatt-forslaget]")).toBeNull();
    expect((await rendera(DeklarationSida(tom))).querySelector("[data-deklarationsforslag]")?.getAttribute("data-deklarationsforslag")).toBe("ej_startad");

    // Om igen: samma rad, inte en till.
    expect(await borja()).toBe("NEXT_REDIRECT /hogar/valj");
    expect(rader()).toEqual([[LYDIA, SALD, "slut", true]]);
  });

  it("svaren står kvar när förslaget avslutas, och hon kommer tillbaka till samma ställe", async () => {
    await borja();
    const fore = h.db.ogonblick();
    await avsluta();
    await borja();
    expect(h.db.ogonblick()).toEqual(fore);
  });

  // docs/design.md, "Ångrar hon sig fortsätter hon där hon var" (Kristoffer 2027-01-01).
  it("Fortsätt på ett avslutat förslag startar det direkt, utan förslagets första sida", async () => {
    const kortet = async () => (await rendera(UnderlagSida(slut))).querySelector("[data-deklarationsforslag]")!;
    const lanken = (k: Element) => k.querySelector('a[href^="/export/forslag/"]');
    expect(lanken(await kortet()), "förutsättningen: innan hon börjat leder Kom igång till sidan").not.toBeNull();
    await borja();
    await avsluta();
    const k = await kortet();
    expect(lanken(k)).toBeNull();
    const formular = k.querySelector("form")!;
    expect(formular.querySelector("button")!.textContent).toBe("Fortsätt");
    const fd = new FormData();
    for (const i of formular.querySelectorAll<HTMLInputElement>("input[name]")) fd.set(i.name, i.value);
    expect(await vart(() => startaForslaget({}, fd))).toMatch(/^NEXT_REDIRECT \/export\/svara\/forsaljning/);
    expect(rader()).toEqual([[LYDIA, SALD, "slut", true]]);
  });

  it("utan kvitton att sortera leder Börja till frågorna, och med allt besvarat till beloppen", async () => {
    expect(await borja()).toMatch(/^NEXT_REDIRECT \/export\/svara\/forsaljning/);
    await avsluta();
    await gorDeklarationenKlar(h.db, SALD);
    expect(await borja()).toBe("NEXT_REDIRECT /export/forsaljning");
  });

  it("valet är hennes eget: Joakim har inget förslag, och hans avslut rör inte hennes", async () => {
    await borja();
    h.inloggad = { id: JOAKIM, email: "joakim@exempel.se" };
    expect(await vart(() => SlutforsaljningSida(tom))).toBe("NEXT_REDIRECT /export/forslag/forsaljning");
    expect((await rendera(OversiktSida(tom))).querySelector("[data-fortsatt-forslaget]")).toBeNull();
    await avsluta();
    expect(rader()).toEqual([[LYDIA, SALD, "slut", true]]);
  });

  it("en osåld bostad har inget förslag att börja på och inget underlag", async () => {
    h.db.tabell("anvandare").find((a) => a.id === LYDIA)!.aktiv_bostad_id = OSALD;
    expect(await startaForslaget({}, form())).toEqual({ fel: "Försäljningen hittades inte." });
    expect(rader()).toEqual([]);
    expect(await vart(() => DeklarationSida(tom))).toBe("NEXT_REDIRECT /");
    expect(await vart(() => UnderlagSida(slut))).toBe("NEXT_REDIRECT /export");
    expect(await vart(() => ForslagetsForstaSida(slut))).toBe("NEXT_REDIRECT /export");
  });

  it("två bostäder: tredje fliken finns för den sålda och inte för den andra", async () => {
    const { bostader } = await kravBostad();
    expect(Object.fromEntries(bostader.map((b) => [b.id, b.harForsaljning]))).toEqual({ [SALD]: true, [OSALD]: false });
  });
});

describe("läget", () => {
  const d = (lage: "fragor_kvar" | "klar" | "redan_deklarerad") => ({ id: "slut", lage });
  it.each([
    ["ingen rad", d("fragor_kvar"), [], "ej_startad"],
    ["en annan försäljnings rad", d("fragor_kvar"), [{ forsaljning: "x", avslutat_at: null }], "ej_startad"],
    ["en öppen rad", d("fragor_kvar"), [{ forsaljning: "slut", avslutat_at: null }], "pagar"],
    ["en öppen rad och allt besvarat", d("klar"), [{ forsaljning: "slut", avslutat_at: null }], "pagar"],
    ["en avslutad rad", d("fragor_kvar"), [{ forsaljning: "slut", avslutat_at: new Date() }], "avslutad"],
    ["redan deklarerad", d("redan_deklarerad"), [{ forsaljning: "slut", avslutat_at: null }], "avslutad"],
  ] as const)("%s", (_namn, dekl, rad, vantat) => {
    expect(forslagslage(dekl, rad)).toBe(vantat);
  });
});

describe("underlagets summor", () => {
  /** 2023: 10 000 − 3 000 ROT, och 2 500. 2021: 4 000. Utanfor: 7 777. */
  function kvittona() {
    const p = h.db.lagg("projekt", { bostad_id: SALD, namn: "Badrum", ar: 2023 }).id as string;
    kvitto({ belopp: 1_000_000, rot_utnyttjat: 300_000, datum: "2023-05-01", projekt: p });
    kvitto({ belopp: 250_000, datum: "2023-08-01" });
    kvitto({ belopp: 400_000, datum: "2021-03-01" });
    kvitto({ belopp: 777_700, datum: "2019-01-15", leverantor: "Före köpet AB" });
    kvitto({ belopp: null, datum: "2022-01-15", leverantor: "Utan belopp AB" });
  }

  it("sidan: per år och totalt efter ROT, och det som inte är med står för sig", async () => {
    kvittona();
    const s = await rendera(DeklarationSida(tom));
    expect([...s.querySelectorAll("[data-ar]")].map((r) => ren(r.textContent))).toEqual(["20232 kvitton9 500 kr", "20211 kvitto4 000 kr"]);
    expect(ren(s.querySelector("[data-totalt]")?.textContent)).toBe("Totalt13 500 kr");
    const vid = ren(s.querySelector("[data-inte-med]")?.textContent);
    expect(vid).toContain("1 kvitto räknas inte med");
    // Ett tryck bort: kvittot med butik, datum, skal och belopp.
    const utanfor = [...s.querySelectorAll("[data-utanfor-summan] li")];
    expect(utanfor).toHaveLength(1);
    expect(s.querySelector("[data-utanfor-summan] summary")?.textContent).toBe("1 kvitto räknas inte med");
    expect(ren(utanfor[0].textContent)).toContain("Före köpet AB");
    expect(ren(utanfor[0].textContent)).toContain("2019-01-15Daterat före köpet7 777 kr");
    expect(utanfor[0].querySelector("a")?.getAttribute("href")).toMatch(
      /^\/kostnad\/[0-9a-f-]{36}\?fran=%2Fexport%2Funderlag%2Fforsaljning$/,
    );
    expect(vid).toContain("1 kvitto saknar belopp");
  });

  it("filen: samma summa, alla kvitton med, och en pdf som går att läsa", async () => {
    kvittona();
    const fil = await hamtaUnderlagsfilen("slut", SALD);
    if (!fil.ok) throw new Error(fil.fel);
    expect(fil.pdf.underlag.totalt).toBe(1_350_000);
    expect(fil.pdf.underlag.inte_med.map((k) => [k.leverantor ?? k.namn, k.notering])).toEqual([["Före köpet AB", "Daterat före köpet"]]);
    expect(fil.pdf.utan_fil).toHaveLength(5);
    expect(fil.filnamn).toBe("Underlag Björkvägen 12 2026.zip");
    const pdf = await byggUnderlagspdf(fil.pdf);
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-");
  });

  it("går länkarna till filerna inte att skapa får hon besked i ord, inte serverns fel", async () => {
    const k = kvitto({ belopp: 100_000, datum: "2023-05-01" });
    h.db.lagg("bilaga", { kostnad_id: k.id, lagringsnyckel: `${SALD}/${k.id}/a.jpg`, filnamn: "a.jpg", mimetyp: "image/jpeg", uppladdning_bekraftad: true });
    h.lankar.mockResolvedValue({ data: null, error: { message: "relation storage.objects" } });
    expect(await hamtaUnderlagsfilen("slut", SALD)).toEqual({ ok: false, fel: lydelse("Fel, servern kunde inte göra filen") });
    expect(h.lankar, "förutsättningen: länkarna begärdes").toHaveBeenCalled();
  });

  it("saknas en enda fil säger felet hur många och vilken", async () => {
    for (const [i, lev] of ["Bauhaus", "Hornbach"].entries()) {
      const k = kvitto({ belopp: 100_000, datum: `2023-05-0${i + 1}`, leverantor: lev });
      h.db.lagg("bilaga", { kostnad_id: k.id, lagringsnyckel: `${SALD}/${k.id}/a.jpg`, filnamn: "a.jpg", mimetyp: "image/jpeg", uppladdning_bekraftad: true });
    }
    h.lankar.mockResolvedValue({ data: [{ signedUrl: "https://x/1" }, { signedUrl: null }], error: null });
    const fil = await hamtaUnderlagsfilen("slut", SALD);
    if (fil.ok) throw new Error("filen skulle inte bli av");
    expect(fil.fel).toBe("1 av 2 filer kunde inte hämtas, så ingenting laddades ner.");
    expect(fil.saknade).toHaveLength(1);
    expect(fil.saknade![0]).toContain("Hornbach");
  });

  it("är bostaden bytt i en annan flik laddas inte den andras fil ner", async () => {
    expect(await hamtaUnderlagsfilen("slut", OSALD)).toEqual({
      ok: false,
      fel: lydelse("Fel, bostaden är bytt i en annan flik"),
    });
  });

  it("ett obesvarat kvitto från efter försäljningen är med i summan och har en rad, och kostnaderna sägs gälla hela bostaden", async () => {
    kvitto({ belopp: 90_000, datum: "2026-06-01" });
    const s = await rendera(DeklarationSida(tom));
    expect(ren(s.querySelector("[data-totalt]")?.textContent)).toBe("Totalt900 kr");
    const vid = ren(s.querySelector("[data-inte-med]")?.textContent);
    expect(vid).toContain(", 900 kr, är daterat efter försäljningen. Det är med i summan, men ger bara avdrag om arbetet gjordes före försäljningen.");
    const ett = s.querySelector("[data-daterat-efter]")!;
    expect(ett.querySelector("a")?.getAttribute("href")).toMatch(/^\/kostnad\/.+fran=/);
    // Flera: en rad att fälla ut, med en länk per kvitto.
    kvitto({ belopp: 50_000, datum: "2026-06-02" });
    const flera = (await rendera(DeklarationSida(tom))).querySelector("details[data-daterat-efter]")!;
    expect(ren(flera.querySelector("summary")?.textContent)).toBe("2 kvitton är daterade efter försäljningen");
    expect(flera.querySelectorAll("li a")).toHaveLength(2);
    expect(vid).toContain(lydelse("Underlag, när bostaden delas"));
    expect(ren((await rendera(KvittolistaSida(tom))).textContent)).not.toContain("räknas inte i underlaget");
  });

  it("den gröna raden visas bara direkt efter markeringen", async () => {
    const grona = lydelse("Underlag, gröna raden");
    expect(ren((await rendera(DeklarationSida({ searchParams: Promise.resolve({ sald: "1" }) }))).textContent)).toContain(grona);
    expect(ren((await rendera(DeklarationSida(tom))).textContent)).not.toContain(grona);
  });

  it("ett tecken pdf:ens typsnitt saknar stoppar inte filen", async () => {
    kvitto({ belopp: 100_000, datum: "2023-05-01", leverantor: "Målar’n 🎨 Łódź − 漢字", anteckning: "Rad ett\nrad två" });
    const fil = await hamtaUnderlagsfilen("slut", SALD);
    if (!fil.ok) throw new Error(fil.fel);
    await expect(byggUnderlagspdf(fil.pdf)).resolves.toBeInstanceOf(Uint8Array);
    expect(rensa("Målar’n 🎨 5\u202f000 − 1\nnytt")).toBe("Målar’n  5\u00a0000 - 1 nytt");
  });
});
