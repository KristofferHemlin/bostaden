// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

// Fragan om paminnelser, fran registreringen till avstangningen (beslutat av
// Kristoffer 2026-12-27). Sidorna, serveratgarderna och den falska databasen
// tillsammans: det som trycks pa har sparas pa riktigt.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  class Omdirigering extends Error {
    constructor(public url: string) {
      super(`NEXT_REDIRECT ${url}`);
    }
  }
  return {
    db: skapaFalskDatabas(),
    Omdirigering,
    inloggad: null as { id: string; email: string } | null,
    kakor: new Map<string, string>(),
    session: true,
  };
});
const NY_ID = "a0000000-0000-4000-8000-0000000000f9";

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new h.Omdirigering(url);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/",
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, prefetch: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test" }),
  cookies: async () => ({
    getAll: () => [],
    get: (namn: string) => (h.kakor.has(namn) ? { name: namn, value: h.kakor.get(namn)! } : undefined),
    set: (namn: string, varde: string) => h.kakor.set(namn, varde),
  }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: h.inloggad } }),
      signUp: async () => ({
        data: { user: { id: NY_ID, identities: [{}] }, session: h.session ? {} : null },
        error: null,
      }),
    },
  }),
}));

import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import Oversikt from "@/app/page";
import KvittolistaSida from "@/app/kostnad/page";
import InstallningarSida from "@/app/installningar/page";
import AvstangningSida from "@/app/avstangning/[nyckel]/page";
import { stangAvPaminnelserna } from "@/app/avstangning/[nyckel]/actions";
import { POST as ettKlick } from "@/app/avstangning/[nyckel]/ett-klick/route";
import { GET as deklareraGET } from "@/app/deklarera/route";
import { arketHarVisats, deklarationenArGjord, svaraISteg3, svaraOmPaminnelser } from "@/app/paminnelser/actions";
import { GET as paminnelserGET } from "@/app/paminnelser/route";
import { slutforRegistrering } from "@/app/registrera/actions";
import { RegistreraFlode } from "@/app/registrera/flode";
import PaminnelserSida from "@/app/registrera/paminnelser/page";
import { VALKOMST_RAD } from "@/components/valkomstruta";
import { FRAGA_KAKA } from "@/lib/paminnelser/kaka";
import { sammanstallPaminnelser } from "@/lib/paminnelser/statistik";
import * as T from "@/lib/paminnelser/texter";
import { VALKOMST_KAKA } from "@/lib/valkomst";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView = () => {};

const ANNA = "a0000000-0000-4000-8000-0000000000f1";
const BERIT = "a0000000-0000-4000-8000-0000000000f2";
const HEM = "b0000000-0000-4000-8000-0000000000f1";
const SALD = "b0000000-0000-4000-8000-0000000000f2";
const BERITS = "b0000000-0000-4000-8000-0000000000f3";
const KVITTO = "c0000000-0000-4000-8000-0000000000f1";
const NYCKEL = "e0000000-0000-4000-8000-0000000000f1";
const dag = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

let behallare: HTMLDivElement;
let rot: Root;

function bostad(id: string, agare: string, over: Record<string, unknown> = {}) {
  h.db.lagg("bostad", {
    id, adress: `Gatan ${id.slice(-1)}`, upplatelseform: "bostadsratt", inkopsdatum: dag("2015-05-01"),
    kopeskilling: 300000000n, ...over,
  });
  h.db.lagg("medlemskap", { anvandare_id: agare, bostad_id: id, agarandel: 100, skapad_at: new Date("2026-06-01T10:00:00Z") });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-02-10T10:00:00Z"));
  h.db.nollstall();
  h.kakor.clear();
  h.session = true;
  for (const r of REGELPARAMETRAR) {
    h.db.lagg("regelparameter", { ...r, giltig_fran: dag(r.giltig_fran), giltig_till: r.giltig_till ? dag(r.giltig_till) : null });
  }
  h.db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se", aktiv_bostad_id: HEM, skapad_at: new Date("2026-06-01T10:00:00Z") });
  h.db.lagg("anvandare", { id: BERIT, epost: "berit@exempel.se", skapad_at: new Date("2026-06-01T10:00:00Z") });
  bostad(HEM, ANNA);
  bostad(BERITS, BERIT, { forsaljningsdatum: dag("2026-08-01") });
  h.db.lagg("kostnad", { id: KVITTO, bostad_id: HEM, skapad_av: ANNA, totalbelopp: 1245000, anteckning: "Nytt golv", dokumentdatum: dag("2027-02-01") });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});
afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

const rendera = async (nod: ReactNode) => act(async () => rot.render(nod));
const text = () => document.body.textContent ?? "";
const knapp = (namn: string) => {
  const k = [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => (b.textContent ?? "").trim() === namn);
  if (!k) throw new Error(`ingen knapp "${namn}" i: ${text().slice(0, 400)}`);
  return k;
};
const arstid = (namn: string) => {
  const k = [...document.querySelectorAll<HTMLButtonElement>("[data-arstider] button")].find((b) => b.textContent?.includes(namn));
  if (!k) throw new Error(`ingen årstid ${namn}`);
  return k;
};
const tryck = async (el: HTMLElement) => act(async () => el.click());
const val = (id = ANNA) => h.db.tabell("mejlval").find((v) => v.anvandare_id === id && v.sort === "paminnelser");
async function dit(fn: () => Promise<unknown>): Promise<string> {
  try {
    await fn();
  } catch (fel) {
    if (fel instanceof h.Omdirigering) return fel.url;
    throw fel;
  }
  throw new Error("ingen omdirigering");
}
const fd = (falt: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(falt)) for (const x of [v].flat()) f.append(k, x);
  return f;
};
const oversikt = (sok: Record<string, string> = {}) => Oversikt({ searchParams: Promise.resolve(sok) });
const BOSTAD = { fas: "bostad", upplatelseform: "bostadsratt", inkopsdatum: "2022-04-01", adress: "Storgatan 1", ort: "", kopeskilling: "3 250 000" };

describe("registreringen", () => {
  beforeEach(() => {
    h.inloggad = null;
  });
  const skapa = () => slutforRegistrering({}, fd({ fas: "konto", epost: "ny@exempel.se", losenord: "langt-losenord" }));

  it("raden om hjälp att komma igång står där kontot skapas, och att den stod där sparas", async () => {
    await rendera(createElement(RegistreraFlode));
    expect(text()).toContain(T.KOM_IGANG_UPPLYSNING);
    expect(text()).toContain("Steg 1 av 3");
    await skapa();
    expect(h.db.tabell("mejlval")).toMatchObject([{ anvandare_id: NY_ID, sort: "kom_igang", svar: "upplyst", textversion: T.TEXTVERSION }]);
  });

  it("med session leder den sparade bostaden till frågan", async () => {
    await skapa();
    h.inloggad = { id: NY_ID, email: "ny@exempel.se" };
    expect(await dit(() => slutforRegistrering({}, fd(BOSTAD)))).toBe("/registrera/paminnelser");
    await rendera(await PaminnelserSida());
    expect(text()).toContain("Steg 3 av 3");
    expect(text()).toContain(T.FRAGA_RUBRIK);
    expect(text()).toContain(T.FRAGA_FINSTILT);
    expect(document.querySelectorAll('[data-arstider] [aria-pressed="true"]')).toHaveLength(4);
  });

  it("utan session (adressen ska bekräftas) kommer frågan vid den första inloggningen, en gång", async () => {
    h.session = false;
    const steg1 = await skapa();
    const svar = await slutforRegistrering({}, fd({ ...BOSTAD, authId: steg1.authId!, harSession: "0" }));
    expect(svar.meddelande).toContain("Bekräfta din e-postadress");
    h.inloggad = { id: NY_ID, email: "ny@exempel.se" };
    expect(await dit(() => oversikt())).toBe("/registrera/paminnelser");
    await PaminnelserSida();
    // Hon lämnade frågan utan att svara: översikten öppnas som vanligt.
    await oversikt();
  });

  it("frågan kan inte stoppa registreringen", async () => {
    const steg1 = await skapa();
    const upsert = vi.spyOn(h.db.klient.mejlval, "upsert").mockRejectedValue(new Error("tabellen saknas"));
    const antal = h.db.tabell("bostad").length;
    const svar = await slutforRegistrering({}, fd({ ...BOSTAD, authId: steg1.authId!, harSession: "0" }));
    expect(svar.meddelande).toBeTruthy();
    expect(h.db.tabell("bostad")).toHaveLength(antal + 1);
    upsert.mockRestore();
  });
});

describe("svaret i registreringens sista steg", () => {
  it("ja: sparas med årstiderna och textens version, och välkomstrutan säger månaden", async () => {
    expect(await dit(() => svaraISteg3({ fel: false }, fd({ svar: "ja", arstid: ["sommar", "vinter", "hittepå"] })))).toBe("/");
    expect(val()).toMatchObject({ svar: "ja", arstider: ["sommar", "vinter"], textversion: T.TEXTVERSION, kalla: "registrering" });
    expect(h.db.tabell("mejlval_handelse")).toMatchObject([{ svar: "ja", arstider: ["sommar", "vinter"], textversion: T.TEXTVERSION }]);
    expect(h.kakor.get(VALKOMST_KAKA)).toBe("1");
    await rendera(await oversikt());
    expect(text()).toContain(T.valkomstRadMedPaminnelse("Juli"));
    expect(document.querySelector('[data-valkomst] img')?.getAttribute("src")).toBe("/arstider/sommar.svg");
  });

  it("Hoppa över: samma välkomstruta som förut, och inget ja", async () => {
    await dit(() => svaraISteg3({ fel: false }, fd({ svar: "hoppade_over", arstid: ["var"] })));
    expect(val()).toMatchObject({ svar: "hoppade_over", arstider: [] });
    await rendera(await oversikt());
    expect(text()).toContain(VALKOMST_RAD);
    expect(text()).not.toContain("påminnelsen kommer");
  });

  it("den som redan svarat får inte steget igen", async () => {
    await svaraOmPaminnelser({ svar: "nej", arstider: [], kalla: "ark" });
    expect(await dit(() => PaminnelserSida())).toBe("/");
  });
});

describe("arket efter ett sparat kvitto", () => {
  it("frågar en gång, sparar det hon valt och säger vilken månad", async () => {
    await rendera(await oversikt({ sparat: KVITTO }));
    expect(text()).toContain(T.FRAGA_RUBRIK_EFTER_KVITTO);
    expect(val()?.ark_visad_at).toBeTruthy();
    await tryck(arstid("Vår"));
    await tryck(knapp(T.FRAGA_JA));
    expect(val()).toMatchObject({ svar: "ja", arstider: ["sommar", "host", "vinter"], kalla: "ark" });
    expect(text()).toContain(T.jaRubrik("Juli"));
    await tryck(knapp(T.KLAR_KNAPP));
    expect(text()).not.toContain(T.jaRubrik("Juli"));
  });

  it("utan vald årstid går det inte att säga ja", async () => {
    await rendera(await oversikt({ sparat: KVITTO }));
    for (const a of ["Vår", "Sommar", "Höst", "Vinter"]) await tryck(arstid(a));
    expect(knapp(T.FRAGA_INGEN_VALD).disabled).toBe(true);
  });

  it("Nej tack sparas som nej", async () => {
    await rendera(await KvittolistaSida({ searchParams: Promise.resolve({ sparat: KVITTO }) }));
    await tryck(knapp(T.FRAGA_NEJ));
    expect(val()).toMatchObject({ svar: "nej", arstider: [] });
    expect(text()).toContain(T.NEJ_RUBRIK);
  });

  it("den som stänger utan att svara får den inte igen, och har inte sagt något", async () => {
    await arketHarVisats();
    await rendera(await oversikt({ sparat: KVITTO }));
    expect(document.querySelector("[data-paminnelsefraga]")).toBeNull();
    expect(val()?.svar).toBeNull();
  });

  it.each([["ja"], ["nej"]] as const)("den som svarat %s får inte frågan", async (svar) => {
    await svaraOmPaminnelser({ svar, arstider: ["var"], kalla: "installningar" });
    await rendera(await oversikt({ sparat: KVITTO }));
    expect(document.querySelector("[data-paminnelsefraga]")).toBeNull();
  });

  it("inte utan ett sparat kvitto", async () => {
    await rendera(await oversikt());
    expect(document.querySelector("[data-paminnelsefraga]")).toBeNull();
  });

  it("går sparningen fel säger arket det, och svaret går att ge igen", async () => {
    await rendera(await oversikt({ sparat: KVITTO }));
    const fel = vi.spyOn(h.db.klient, "$transaction").mockRejectedValueOnce(new Error("nere"));
    await tryck(knapp(T.FRAGA_JA));
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(T.SVARET_SPARADES_INTE);
    fel.mockRestore();
    await tryck(knapp(T.FRAGA_JA));
    expect(val()?.svar).toBe("ja");
  });
});

describe("Välj när i mejlet Kom igång", () => {
  it("leder till frågan, också genom inloggningen", async () => {
    h.inloggad = null;
    expect(await dit(() => paminnelserGET())).toBe("/login");
    expect(h.kakor.get(FRAGA_KAKA)).toBe("1");
    h.inloggad = { id: ANNA, email: "anna@exempel.se" };
    await rendera(await oversikt());
    expect(text()).toContain(T.FRAGA_RUBRIK_FRAN_MEJLET);
  });
  it("den som redan sagt ja kommer till Inställningar", async () => {
    await svaraOmPaminnelser({ svar: "ja", arstider: ["var"], kalla: "ark" });
    expect(await dit(() => paminnelserGET())).toBe("/installningar");
  });
});

describe("Inställningar", () => {
  const sida = async () => rendera(await InstallningarSida({ searchParams: Promise.resolve({}) }));
  const reglage = () => document.querySelector<HTMLButtonElement>('[role="switch"]')!;

  it("av för den som inte sagt ja; reglaget slår på alla fyra, och sista årstiden bort stänger av", async () => {
    await sida();
    expect(reglage().getAttribute("aria-checked")).toBe("false");
    expect(text()).toContain(T.INSTALLNING_AV);
    await tryck(reglage());
    expect(val()).toMatchObject({ svar: "ja", arstider: ["var", "sommar", "host", "vinter"], kalla: "installningar" });
    expect(text()).toContain(T.INSTALLNING_PA);
    for (const a of ["Vår", "Sommar", "Höst"]) await tryck(arstid(a));
    expect(val()?.arstider).toEqual(["vinter"]);
    await tryck(arstid("Vinter"));
    expect(val()).toMatchObject({ svar: "nej", arstider: [] });
    expect(reglage().getAttribute("aria-checked")).toBe("false");
    // Varje ändring finns kvar för sig.
    expect(h.db.tabell("mejlval_handelse")).toHaveLength(5);
  });

  it("täta tryck: det sista läget är det som sparas", async () => {
    await svaraOmPaminnelser({ svar: "ja", arstider: ["var"], kalla: "ark" });
    await sida();
    await act(async () => {
      arstid("Sommar").click();
    });
    await act(async () => {
      arstid("Höst").click();
      arstid("Vår").click();
    });
    const visat = [...document.querySelectorAll('[data-arstider] [aria-pressed="true"]')].length;
    expect((val()?.arstider as string[]).length).toBe(visat);
  });
});

describe("avstängningen från ett mejl", () => {
  beforeEach(async () => {
    await svaraOmPaminnelser({ svar: "ja", arstider: ["var"], kalla: "ark" });
    h.db.lagg("paminnelsemejl", { anvandare_id: ANNA, sort: "april", period: "2027", nyckel: NYCKEL });
    h.inloggad = null;
  });
  const sida = async (nyckel: string) => AvstangningSida({ params: Promise.resolve({ nyckel }) });

  it("att bara hämta sidan stänger inte av – det gör den när den öppnas", async () => {
    const nod = await sida(NYCKEL);
    expect(val()?.svar).toBe("ja");
    await rendera(nod);
    expect(val()).toMatchObject({ svar: "nej", arstider: [], kalla: "mejl" });
    expect(h.db.tabell("paminnelsemejl")[0].avstangt_at).toBeTruthy();
    expect(text()).toContain(T.AVSTANGT_RUBRIK);
    expect(text()).not.toContain("anna@");
  });

  it("mejlprogrammets knapp gör samma sak", async () => {
    const svar = await ettKlick(new Request("http://x", { method: "POST" }), { params: Promise.resolve({ nyckel: NYCKEL }) });
    expect(svar.status).toBe(200);
    expect(val()?.svar).toBe("nej");
  });

  it.each([["inte-en-nyckel"], ["e0000000-0000-4000-8000-0000000000ff"]])("okänd nyckel (%s) ändrar inget och säger det", async (nyckel) => {
    const fore = h.db.ogonblick();
    expect(await stangAvPaminnelserna(nyckel)).toEqual({ ok: false });
    await rendera(await sida(nyckel));
    expect(text()).toContain(T.AVSTANGNING_FEL_RUBRIK);
    expect(h.db.ogonblick()).toEqual(fore);
  });
});

describe("Dags att deklarera, i appen", () => {
  beforeEach(() => {
    vi.setSystemTime(new Date("2027-03-20T10:00:00Z"));
    bostad(SALD, ANNA, { forsaljningsdatum: dag("2026-09-10") });
  });
  const kortet = () => document.querySelector("[data-dags-att-deklarera]");

  it("visas för den som sålt förra året och inte får mejlen, tills hon säger att det är gjort", async () => {
    await rendera(await oversikt());
    expect(kortet()?.textContent).toContain(T.DEKLARERA_RAD);
    await tryck(knapp(T.DEKLARERA_REDAN_GJORT));
    expect(kortet()).toBeNull();
    expect(h.db.tabell("deklarationskort_klart")).toMatchObject([{ anvandare_id: ANNA, bostad_id: SALD }]);
    act(() => rot.unmount());
    rot = createRoot(behallare);
    await rendera(await oversikt());
    expect(kortet()).toBeNull();
  });

  it("inte för den som får mejlen, och inte i februari", async () => {
    vi.setSystemTime(new Date("2027-02-20T10:00:00Z"));
    await rendera(await oversikt());
    expect(kortet()).toBeNull();
    vi.setSystemTime(new Date("2027-03-20T10:00:00Z"));
    await svaraOmPaminnelser({ svar: "ja", arstider: ["var"], kalla: "ark" });
    await rendera(await oversikt());
    expect(kortet()).toBeNull();
  });

  it("knappen öppnar deklarationen för bostaden hon sålde, fast en annan är öppen", async () => {
    expect(await dit(() => deklareraGET())).toBe("/export/forsaljning");
    expect(h.db.tabell("anvandare").find((a) => a.id === ANNA)?.aktiv_bostad_id).toBe(SALD);
  });

  it("en annans bostad går inte att markera", async () => {
    expect(await deklarationenArGjord([BERITS, "skräp"])).toEqual({ ok: false });
    expect(h.db.tabell("deklarationskort_klart")).toEqual([]);
  });
});

describe("texterna och statistiken", () => {
  // Texten hon sagt ja till ska gå att se i efterhand. Ändras den ska
  // TEXTVERSION ändras i samma steg, och raden här med den.
  it("samtyckets text hör till sin version", async () => {
    const { createHash } = await import("node:crypto");
    const samtycket = [T.FRAGA_RUBRIK, T.FRAGA_RAD, T.FRAGA_JA, T.FRAGA_FINSTILT, T.INSTALLNING_TITEL, T.INSTALLNING_PA, T.KOM_IGANG_UPPLYSNING];
    const summa = createHash("sha256").update(samtycket.join("\n")).digest("hex").slice(0, 12);
    expect({ [T.TEXTVERSION]: summa }).toEqual({ "2026-12-27": "4d541d814407" });
  });

  it("räknar ett kvitto inom 14 dagar, en gång per mejl", () => {
    const mejl = { anvandare_id: ANNA, sort: "april", period: "2027", skickat_at: new Date("2027-04-15T07:00:00Z"), levererat_at: null, klickat_at: new Date(), avstangt_at: null };
    const s = sammanstallPaminnelser({
      mejl: [mejl, { ...mejl, anvandare_id: BERIT, klickat_at: null }],
      kvitton: ["2027-04-14", "2027-04-16", "2027-04-20"].map((d) => ({ skapad_av: ANNA, skapad_at: dag(d) })).concat([{ skapad_av: BERIT, skapad_at: dag("2027-05-01") }]),
      val: [{ svar: "ja", steg3: null, ark_visad_at: null }, { svar: null, steg3: "vantar", ark_visad_at: null }],
    });
    expect(s.mejl).toEqual([{ nyckel: "april-2027", namn: "April 2027", skickade: 2, levererade: 0, klickade: 1, kvitto: 1, avstangda: 0 }]);
    expect(s.fragan).toEqual({ fatt: 1, ja: 1, nej: 0, hoppadeOver: 0 });
  });
});
