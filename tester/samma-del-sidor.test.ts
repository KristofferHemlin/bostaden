// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gorDeklarationenKlar } from "./_klar-deklaration";
import { REGELPARAMETRAR } from "./_hjalp";
import { lasDesign, lydelseITabellrad } from "./_designtabell";
import { deklarationensAdress } from "@/lib/tillbaka";

// Fragan om samma del av bostaden, provad pa det som renderas och pa serverns
// svar (CLAUDE.md, "Samma byggnadsdel reparerad två gånger"). Berakningen
// sjalv ar provad i tester/samma-del.test.ts; har provas att sidorna och
// flodet foljer den – med den riktiga berakningen under, mot en falsk databas.
//
//   - Steget visas nar minst tva atgarder har reparationsunderlag kvar efter
//     steg 3, och inte annars.
//   - Det kommer efter skickfragorna.
//   - Ja visar hennes egna atgarder med artal; ett tidigare svar ar ifyllt.
//   - Ett sparat svar nollar reparationen i underlaget, med sitt skal.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  class Omdirigering extends Error {
    constructor(public url: string) {
      super(`NEXT_REDIRECT ${url}`);
    }
  }
  return {
    db: skapaFalskDatabas({ forslagForAlla: true }),
    Omdirigering,
    inloggad: null as { id: string; email: string } | null,
  };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new h.Omdirigering(url);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  useRouter: () => ({ push: () => {}, refresh: () => {}, prefetch: () => {} }),
  usePathname: () => "/forsaljning/samma-del",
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

import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { sparaSammaDel } from "@/app/forsaljning/samma-del/actions";
import { sparaFragorOmBostaden } from "@/app/bostaden/fragor/actions";
import { sparaSkickForsaljning } from "@/app/forsaljning/skick/actions";
import { markeraSald } from "@/app/forsaljning/actions";
import { bekraftaAndel } from "@/app/forsaljning/andel/actions";
import { SammaDelFormular } from "@/app/forsaljning/samma-del/formular";
import SammaDelSida from "@/app/forsaljning/samma-del/page";
import SkickSida from "@/app/forsaljning/skick/page";
import ForsaljningSida from "@/app/forsaljning/page";
import ExportSida from "@/app/export/forsaljning/kvitton/page";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import SvaraSida from "@/app/export/svara/[deklaration]/page";
import ProjektSida from "@/app/projekt/[id]/page";
import SvaraForHogSida from "@/app/hogar/svara/page";
import RedigeraProjektSida from "@/app/projekt/[id]/redigera/page";
import {
  SAMMA_DEL_FRAGA,
  SAMMA_DEL_MARKERA,
  SAMMA_DEL_OVRIGA,
  SAMMA_DEL_RAKNAS,
  SAMMA_DEL_RAKNAS_INTE,
  SAMMA_DEL_SKAL,
} from "@/doman/samma-del";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ANNA = "a0000000-0000-4000-8000-000000000001";
const X = "b0000000-0000-4000-8000-00000000000a";
const FASAD = "c0000000-0000-4000-8000-000000000001";
const FASAD_IGEN = "c0000000-0000-4000-8000-000000000002";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda({ forstaBetald = "2022-06-01" }: { forstaBetald?: string } = {}) {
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
    inkopsdatum: datum("2015-06-01"),
    nybyggd_vid_forvarv: false,
    forsta_agare: false,
    forsaljningsdatum: datum("2026-09-15"),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100, bekraftad_andel: 100 });
  reparation(FASAD, "Måla fasaden", 2022, forstaBetald, 3_000_000);
  reparation(FASAD_IGEN, "Måla fasaden igen", 2025, "2025-06-01", 4_000_000);
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

/** En reparation – utbytt, liknande kvalitet, skicket besvarat 1 -> 4. */
function reparation(id: string, namn: string, ar: number, betald: string, belopp: number) {
  h.db.lagg("projekt", {
    id,
    bostad_id: X,
    namn,
    ar,
    erhallet_bidrag: 0, atgardstyp: "utbytt",
    battre_kvalitet: false,
    skick_forvarv: 1,
    skick_forsaljning: 4,
  });
  const k = h.db.lagg("kostnad", {
    bostad_id: X,
    leverantor: "Målerifirman",
    totalbelopp: belopp,
    dokumentdatum: datum(betald),
    betaldatum: datum(betald),
  });
  const rad = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Målning", belopp });
  h.db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: id, andel: 1 });
}

function fd(varden: Record<string, string | string[]>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(varden)) {
    for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  }
  return f;
}

async function omdirigeringFran(anrop: () => Promise<unknown>): Promise<string | null> {
  try {
    await anrop();
    return null;
  } catch (e) {
    if (e instanceof h.Omdirigering) return e.url;
    throw e;
  }
}

function elementFor(nod: unknown, namn: string): ReactElement<Record<string, unknown>>[] {
  if (nod == null || typeof nod !== "object") return [];
  if (Array.isArray(nod)) return nod.flatMap((n) => elementFor(n, namn));
  const el = nod as ReactElement<Record<string, unknown>> & { type?: unknown };
  const egen = typeof el.type === "function" && (el.type as { name: string }).name === namn ? [el] : [];
  return [...egen, ...elementFor(el.props?.children, namn)];
}

/** Renderad HTML som DOM, sa att text provas mot hela element. */
function dom(html: string): HTMLElement {
  const d = document.createElement("div");
  d.innerHTML = html;
  return d;
}

/** Element av en viss sort vars HELA text ar exakt den har – aldrig en delstrang. */
function medText(rot: ParentNode, tagg: string, text: string): Element[] {
  return [...rot.querySelectorAll(tagg)].filter((e) => e.textContent?.trim() === text);
}

const projekt = (id: string) => h.db.tabell("projekt").find((p) => p.id === id)!;
const bostaden = () => h.db.tabell("bostad").find((b) => b.id === X)!;
/** Hennes eget svar: de atgarder hon sag nar hon senast svarade. */
const svaretFor = (anvandare: string) =>
  h.db.tabell("medlemskap").find((m) => m.bostad_id === X && m.anvandare_id === anvandare)!
    .samma_del_besvarad_for as string[];

beforeEach(() => seeda());

describe("när steget visas", () => {
  it("två åtgärder med reparationsunderlag: sidan ställer frågan", async () => {
    const vy = await SammaDelSida({ searchParams: Promise.resolve({}) });
    const [formular] = elementFor(vy, "SammaDelFormular");
    expect(formular, "sidan visar inte fragan").toBeTruthy();
    const html = dom(renderToStaticMarkup(formular));
    expect(medText(html, "legend", SAMMA_DEL_FRAGA)).toHaveLength(1);
  });

  // docs/design.md, "Året härleds på varje skärm som nämner det": hennes
  // åtgärder med årtal, och årtalet är kvittonas, inte etiketten. Till
  // 2026-11-19 visade frågan etiketten.
  it("åtgärderna står med kvittonas år, inte etiketten", async () => {
    seeda({ forstaBetald: "2023-06-01" });
    // Förutsättningen: etiketten och kvittot säger olika år.
    expect(h.db.tabell("projekt").find((p) => p.id === FASAD)!.ar).toBe(2022);
    const [formular] = elementFor(await SammaDelSida({ searchParams: Promise.resolve({}) }), "SammaDelFormular");
    expect(formular, "sidan visar inte frågan").toBeTruthy();
    // Det sidan lämnar formuläret; formuläret skriver "år · namn" efter ett
    // ja (provat under "formuläret" nedan).
    const kandidater = formular.props.kandidater as { ar: string; namn: string }[];
    expect(kandidater.map((k) => `${k.ar} · ${k.namn}`)).toEqual(["2023 · Måla fasaden", "2025 · Måla fasaden igen"]);
  });

  it("den ena utanför femårsfönstret: steget visas inte, sidan går till underlaget", async () => {
    seeda({ forstaBetald: "2019-06-01" });
    expect(await omdirigeringFran(() => SammaDelSida({ searchParams: Promise.resolve({}) }))).toBe("/export");
  });
});

describe("steget kommer efter skickfrågorna", () => {
  it("när alla skick är bedömda leder skickfrågorna till frågan", async () => {
    expect(await omdirigeringFran(() => SkickSida({ searchParams: Promise.resolve({}) }))).toBe("/forsaljning/samma-del");
  });

  it("utan fråga att ställa stannar skickfrågorna på sitt eget slut", async () => {
    seeda({ forstaBetald: "2019-06-01" });
    expect(await omdirigeringFran(() => SkickSida({ searchParams: Promise.resolve({}) }))).toBeNull();
  });
});

describe("att svara", () => {
  it("ja med den tidigare markerad: markeringen och kandidaterna sparas", async () => {
    const till = await omdirigeringFran(() =>
      sparaSammaDel({}, fd({ svar: "ja", markerad: [FASAD] })),
    );
    expect(till).toBe("/export");
    expect(projekt(FASAD).tidigare_gang_samma_del).toBe(true);
    expect(projekt(FASAD_IGEN).tidigare_gang_samma_del).toBeNull();
    expect([...svaretFor(ANNA)].sort()).toEqual(
      [FASAD, FASAD_IGEN].sort(),
    );
    // Ett svar som klassificeringen – "Besvarat av".
    expect(projekt(FASAD).klassificerad_av).toBe(ANNA);
  });

  it("båda markerade avvisas – ingenting sparas", async () => {
    const svar = await sparaSammaDel({}, fd({ svar: "ja", markerad: [FASAD, FASAD_IGEN] }));
    expect(svar).toEqual({ fel: "Den senaste gången lämnar du omarkerad." });
    expect(projekt(FASAD).tidigare_gang_samma_del).toBeNull();
    expect(svaretFor(ANNA)).toEqual([]);
  });

  it("nej efter ja tar bort markeringen", async () => {
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "ja", markerad: [FASAD] })));
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "nej" })));
    expect(projekt(FASAD).tidigare_gang_samma_del).toBeNull();
  });
});

describe("i underlaget", () => {
  // Sedan 2026-12-03 ar fragan en rad i slutforsaljningens checklista, och
  // underlaget visas forst nar den ar besvarad (CLAUDE.md, "Deklarationerna").
  // Ovriga fragor besvaras av provet; den om samma del lamnas.
  beforeEach(async () => {
    await gorDeklarationenKlar(h.db, undefined, { sammaDel: false });
  });

  async function sida2(): Promise<HTMLElement> {
    const vy = await ExportSida();
    return dom(elementFor(vy, "Kort").map((k) => renderToStaticMarkup(k)).join("\n"));
  }

  async function checklistansRad(): Promise<Element> {
    const vy = await SlutforsaljningSida({ searchParams: Promise.resolve({ fragor: "1" }) });
    const rad = dom(renderToStaticMarkup(vy as never)).querySelector('[data-fraga="samma_del"]');
    if (!rad) throw new Error("checklistan saknar fragan om samma del");
    return rad;
  }

  it("ett sparat ja ger den markerade nollan sitt skäl", async () => {
    expect(await omdirigeringFran(() => ExportSida())).toBe("/export/forsaljning");
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "ja", markerad: [FASAD] })));
    expect(medText(await sida2(), "*", SAMMA_DEL_SKAL).length).toBeGreaterThan(0);
  });

  it("en obesvarad fråga står obesvarad i checklistan, och ett svar bockar av den", async () => {
    const fore = await checklistansRad();
    expect(fore.hasAttribute("data-besvarad")).toBe(false);
    // En fråga i taget (docs/design.md, "Checklistan", 2026-12-16) öppnar
    // frågans sida direkt, utan ett extra Svara (beslutat av Kristoffer
    // 2026-12-27), med vägen tillbaka till frågorna.
    expect(await omdirigeringFran(() => SvaraSida({ params: Promise.resolve({ deklaration: "forsaljning" }), searchParams: Promise.resolve({}) }))).toBe(
      `/forsaljning/samma-del?tillbaka=${encodeURIComponent("/export/svara/forsaljning?av=1&kvar=1")}`,
    );
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "nej" })));
    expect((await checklistansRad()).hasAttribute("data-besvarad")).toBe(true);
    expect(medText(await sida2(), "*", SAMMA_DEL_SKAL)).toHaveLength(0);
  });
});

// CLAUDE.md, "Detsamma gäller frågan om samma del av bostaden" (2026-12-05).
// Uppmätt i produktionen: Ali fick frågan med Saras kök bland åtgärderna.
// Här köper Doris hälften av Anna 2024; fasaden 2022 är från före hennes tid.
describe("den som köpt in sig ser bara åtgärder hon ägde något av", () => {
  const DORIS = "a0000000-0000-4000-8000-000000000002";
  const FONSTER = "c0000000-0000-4000-8000-000000000003";
  const INBJUDAN = "d0000000-0000-4000-8000-000000000001";

  function koptIn({ tredje = true } = {}) {
    const { db } = h;
    db.tabell("medlemskap")[0].agarandel = 50;
    db.tabell("medlemskap")[0].bekraftad_andel = 50;
    db.lagg("anvandare", { id: DORIS, epost: "doris@exempel.se" });
    db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 50, bekraftad_andel: 50 });
    db.lagg("inbjudan", {
      id: INBJUDAN, bostad_id: X, epost: "doris@exempel.se", inbjuden_av: ANNA, agarandel: 50, status: "accepterad",
    });
    db.lagg("agarperiod", { bostad_id: X, anvandare_id: ANNA, fran: datum("2015-06-01"), andel: 100, forvarvssatt: "samma_dag" });
    db.lagg("agarperiod", {
      bostad_id: X, anvandare_id: ANNA, inbjudan_id: INBJUDAN, fran: datum("2024-01-01"), andel: 50, forvarvssatt: "salde_del",
    });
    db.lagg("agarperiod", {
      bostad_id: X, anvandare_id: DORIS, inbjudan_id: INBJUDAN, fran: datum("2024-01-01"), andel: 50, forvarvssatt: "kop",
      inkopspris: 100_000_000n,
    });
    if (tredje) reparation(FONSTER, "Byta fönstren", 2025, "2025-09-01", 2_000_000);
  }
  const somDoris = () => (h.inloggad = { id: DORIS, email: "doris@exempel.se" });
  const somAnna = () => (h.inloggad = { id: ANNA, email: "anna@exempel.se" });
  async function kandidaterPaSidan(): Promise<string[]> {
    const [formular] = elementFor(await SammaDelSida({ searchParams: Promise.resolve({}) }), "SammaDelFormular");
    if (!formular) throw new Error("sidan visar inte frågan");
    return (formular.props.kandidater as { id: string }[]).map((k) => k.id);
  }

  it("hennes två åtgärder, inte fasaden från före hennes tid", async () => {
    koptIn();
    somDoris();
    expect(await kandidaterPaSidan()).toEqual([FASAD_IGEN, FONSTER]);
  });

  it("förutsättningen: Anna, som ägde allt, ser alla tre", async () => {
    koptIn();
    somAnna();
    expect(await kandidaterPaSidan()).toEqual([FASAD, FASAD_IGEN, FONSTER]);
  });

  it("med bara en åtgärd från hennes tid ställs frågan inte till henne – men till Anna", async () => {
    koptIn({ tredje: false });
    somDoris();
    expect(await omdirigeringFran(() => SammaDelSida({ searchParams: Promise.resolve({}) }))).toBe("/export");
    somAnna();
    expect(await kandidaterPaSidan()).toEqual([FASAD, FASAD_IGEN]);
  });

  it("servern avvisar en markering av fasaden från före hennes tid", async () => {
    koptIn();
    somDoris();
    const svar = await sparaSammaDel({}, fd({ svar: "ja", markerad: [FASAD] }));
    expect(svar).toEqual({ fel: "Ett av arbetena går inte att markera längre. Ladda om sidan och svara igen." });
    expect(projekt(FASAD).tidigare_gang_samma_del).toBeNull();
  });

  it("hennes nej tar inte bort Annas markering, och Annas svar står kvar som besvarat", async () => {
    koptIn();
    somAnna();
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "ja", markerad: [FASAD] })));
    expect(projekt(FASAD).tidigare_gang_samma_del).toBe(true);
    somDoris();
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "nej" })));
    expect(projekt(FASAD).tidigare_gang_samma_del).toBe(true);
    somAnna();
    const [formular] = elementFor(await SammaDelSida({ searchParams: Promise.resolve({}) }), "SammaDelFormular");
    expect(formular.props.andrad, "Annas svar ska inte se ändrat ut").toBe(false);
  });

  // CLAUDE.md, "Markeringen är gemensam, svaret är var och ens" (2026-12-05).
  // Uppmätt i koden: svaret sparades en gang for bostaden, och den som aldrig
  // svarat sag fragan som andrad sedan hon svarade.
  async function formularet() {
    const [formular] = elementFor(await SammaDelSida({ searchParams: Promise.resolve({}) }), "SammaDelFormular");
    if (!formular) throw new Error("sidan visar inte frågan");
    return formular.props as { besvarad: boolean; andrad: boolean; kandidater: { id: string; markerad: boolean }[] };
  }

  it("Doris svar besvarar inte frågan för Anna, som aldrig svarat", async () => {
    koptIn();
    somDoris();
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "nej" })));
    expect([...svaretFor(DORIS)].sort(), "förutsättningen: Doris svar är sparat").toEqual([FASAD_IGEN, FONSTER].sort());
    somAnna();
    const f = await formularet();
    expect(f.andrad, "Anna har aldrig svarat – frågan är inte ändrad sedan dess").toBe(false);
    expect(f.besvarad).toBe(false);
    expect(svaretFor(ANNA)).toEqual([]);
  });

  it("Annas markering på en åtgärd Doris såg gör frågan obesvarad för Doris, med markeringen förifylld", async () => {
    koptIn();
    somDoris();
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "nej" })));
    somAnna();
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "ja", markerad: [FASAD_IGEN] })));
    expect(projekt(FASAD_IGEN).tidigare_gang_samma_del).toBe(true);
    expect(svaretFor(DORIS)).toEqual([]);
    somDoris();
    const f = await formularet();
    expect(f.besvarad).toBe(false);
    expect(f.andrad).toBe(false);
    expect(f.kandidater.filter((k) => k.markerad).map((k) => k.id)).toEqual([FASAD_IGEN]);
  });

  it("Annas markering på fasaden före Doris tid rör inte Doris svar", async () => {
    koptIn();
    somDoris();
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "nej" })));
    somAnna();
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "ja", markerad: [FASAD] })));
    expect([...svaretFor(DORIS)].sort()).toEqual([FASAD_IGEN, FONSTER].sort());
    somDoris();
    expect((await formularet()).besvarad).toBe(true);
  });

  it("samma svar igen ändrar ingen markering, och Doris svar står kvar", async () => {
    koptIn();
    somAnna();
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "ja", markerad: [FASAD_IGEN] })));
    somDoris();
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "ja", markerad: [FASAD_IGEN] })));
    somAnna();
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "ja", markerad: [FASAD_IGEN] })));
    expect([...svaretFor(DORIS)].sort()).toEqual([FASAD_IGEN, FONSTER].sort());
  });

  // Fråga 6:s hjälptext följer antalet medlemmar (docs/design.md, beslutat
  // av Kristoffer 2026-12-05); komponenten prövas i skick-forvarv-hjalp.test.ts.
  it("sidorna där fråga 6 ställs säger till frågeträdet att bostaden har flera ägare", async () => {
    // Ett kvitto utan hog, sa att hogflodet (som ersatte Nytt projekt
    // 2026-12-21) har nagot att fraga om.
    const fritt = h.db.lagg("kostnad", {
      bostad_id: X, leverantor: "Färghandeln", totalbelopp: 100_000,
      dokumentdatum: datum("2025-09-01"), betaldatum: datum("2025-09-01"),
    });
    h.db.lagg("kostnadsrad", { kostnad_id: fritt.id, artikel: "Färg", belopp: 100_000 });
    // Sedan 2026-12-29 följer frågan läsarens köp (docs/design.md,
    // "Skickfrågan frågar om läsarens eget köp"): Doris köpte sin andel.
    const kop = async () => [
      elementFor(await SvaraForHogSida({ searchParams: Promise.resolve({ k: fritt.id as string }) }), "HogFlode")[0]?.props.kop,
      elementFor(
        await RedigeraProjektSida({ params: Promise.resolve({ id: FASAD }), searchParams: Promise.resolve({}) } as never),
        "RedigeraProjektForm",
      )[0]?.props.kop,
    ];
    expect(await kop()).toEqual(["bostaden", "bostaden"]);
    koptIn();
    somDoris();
    expect(await kop()).toEqual(["andelen", "andelen"]);
    somAnna();
    expect(await kop()).toEqual(["bostaden", "bostaden"]);
  });

  // Underlaget bakom hennes klara deklaration (CLAUDE.md, "Varningen om saknat
  // skick på underlagets sida räknar samma urval", 2026-12-05). Uppmätt i
  // produktionen: Ali fick "1 projekt på sida 2 saknar bedömningen av
  // skicket" och "Bedöm skicket" för Saras kök.
  async function underlagetSomDoris(): Promise<HTMLElement> {
    const vy = await ExportSida();
    return dom(renderToStaticMarkup(vy as never));
  }

  it("ett obedömt skick på fasaden från före hennes tid ger ingen varning hon inte kan åtgärda", async () => {
    koptIn();
    await gorDeklarationenKlar(h.db, X);
    projekt(FASAD).skick_forsaljning = null;
    somDoris();
    const sidan = await underlagetSomDoris();
    expect(medText(sidan, "a", "Bedöm skicket")).toHaveLength(0);
    expect(medText(sidan, "p", "Skick vid försäljningen")).toHaveLength(0);
  });

  it("Annas obesvarade fråga om samma del står inte som en uppgift i Doris underlag", async () => {
    koptIn();
    await gorDeklarationenKlar(h.db, X, { sammaDel: false });
    somDoris();
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "nej" })));
    const sidan = await underlagetSomDoris();
    expect(medText(sidan, "a", "Svara på frågan")).toHaveLength(0);
  });

  // docs/design.md, "Meningen om underlaget vid andel under 100 % visas inte
  // när delägarna fick sina andelar vid olika tillfällen" (2026-12-05).
  it("meningen om att övriga delägare kan använda samma underlag visas inte", async () => {
    koptIn();
    await gorDeklarationenKlar(h.db, X);
    somDoris();
    const mening = lydelseITabellrad(lasDesign(), "Underlaget vid andel under 100 %").replace(/^\*"|"\*$/g, "");
    expect(mening.length).toBeGreaterThan(40);
    expect((await underlagetSomDoris()).textContent).not.toContain(mening);
  });
});

/** En lydelse ur en tabellrad i docs/design.md, läst inne i testet. */
function lydelse(rad: string): string {
  const cell = lydelseITabellrad(lasDesign(), rad);
  const m = cell.match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat: ${cell}`);
  return m[1];
}

describe("projektsidan visar markeringen där talet står", () => {
  async function innehall(id: string): Promise<HTMLElement> {
    const vy = await ProjektSida({ params: Promise.resolve({ id }), searchParams: Promise.resolve({}) });
    const [skarm] = elementFor(vy, "Skarm");
    return dom(renderToStaticMarkup(createElement("div", null, skarm.props.children as never)));
  }
  /** Radens varde, for etiketten – hela texten, aldrig en delstrang. */
  function radvarde(rot: HTMLElement, etikett: string): string[] {
    return medText(rot, "span", etikett).map((e) => e.nextElementSibling?.textContent?.trim() ?? "");
  }

  beforeEach(async () => {
    await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "ja", markerad: [FASAD] })));
  });

  // Raden heter Gjort förut sedan 2026-12-29 (docs/design.md, "Frågan om
  // samma del i sorteringen"). En markering från försäljningen säger inte
  // vilket arbete som gjorde om det, så värdet är "Räknas inte".
  it("ett markerat projekt har raden Gjort förut, med Ändra", async () => {
    const rot = await innehall(FASAD);
    expect(radvarde(rot, lydelse("Sammanfattningen och arbetets sida, etiketten"))).toEqual([
      `${lydelse("Värdet när det senare arbetet är borttaget")}Ändra`,
    ]);
    expect(medText(rot, "a", "Ändra").map((a) => a.getAttribute("href"))).toContain(`/projekt/${FASAD}/samma-del`);
  });

  it("ett omarkerat projekt bredvid en markering utan länk säger inte Nej", async () => {
    const rot = await innehall(FASAD_IGEN);
    expect(radvarde(rot, lydelse("Sammanfattningen och arbetets sida, etiketten"))).toEqual([]);
    // Men skickraden finns – raden ovan hor till samma block.
    expect(radvarde(rot, "Skick vid försäljningen")).toEqual(["4 – Nästan nytt skickÄndra"]);
  });
});

// docs/design.md, "Ändrade försäljningsuppgifter leder tillbaka till
// deklarationen" (Kristoffer 2026-12-12): rutan lovar bara datum och pris,
// också när frågan om samma del ställs, och sparandet leder till deklarationen.
describe("Försäljningsuppgifter lovar bara det som går", () => {
  async function meddelande(): Promise<string> {
    const vy = await ForsaljningSida({ searchParams: Promise.resolve({}) });
    const [ruta] = elementFor(vy, "Meddelanderuta");
    return dom(renderToStaticMarkup(ruta)).textContent!.trim();
  }
  const lovat = () =>
    lydelseITabellrad(lasDesign(), "Försäljningsuppgifter, meddelanderutan").replace(/^\*"|"\*$/g, "");

  it("med frågan om samma del: bara datum och pris", async () => {
    expect(await meddelande()).toBe(lovat());
  });

  it("utan frågan: bara datum och pris – aldrig bedömningen per reparation", async () => {
    seeda({ forstaBetald: "2019-06-01" });
    expect(await meddelande()).toBe(lovat());
  });
});

describe("ändrade försäljningsuppgifter leder tillbaka dit hon kom från", () => {
  const deklarationen = deklarationensAdress({ slag: "slut" });

  const underlaget = "/export/underlag/forsaljning";

  it("sparat pris leder till underlaget, inte vidare till en fråga", async () => {
    // Förutsättningen: frågan om samma del ställs för bostaden, så flödet
    // hade kunnat leda dit.
    expect(await omdirigeringFran(() => SammaDelSida({ searchParams: Promise.resolve({}) }))).toBeNull();
    expect(
      await omdirigeringFran(() => markeraSald({}, fd({ forsaljningsdatum: "2026-09-15", forsaljningspris: "900000" }))),
    ).toBe(underlaget);
    expect(bostaden().forsaljningspris).toBe(90_000_000n);
  });

  it("tillbakalänken leder till underlaget", async () => {
    const vy = await ForsaljningSida({ searchParams: Promise.resolve({}) });
    const [skarm] = elementFor(vy, "Skarm");
    expect(skarm.props.bakLank).toEqual({ href: underlaget, text: "Underlag" });
  });

  // Raden "Har du sålt bostaden?" på översikten är enda vägen hit medan
  // bostaden är osåld, sedan fliken Underlag bara finns när något är sålt.
  it("en osåld bostad leder tillbaka till översikten", async () => {
    bostaden().forsaljningsdatum = null;
    bostaden().forsaljningspris = null;
    const vy = await ForsaljningSida({ searchParams: Promise.resolve({}) });
    const [skarm] = elementFor(vy, "Skarm");
    expect(skarm.props.rubrik, "förutsättningen: sidan för en osåld bostad").toBe("Markera som såld");
    expect(skarm.props.bakLank).toEqual({ href: "/", text: "Översikt" });
  });

  it("en osåld bostad från ett förslag leder tillbaka dit", async () => {
    bostaden().forsaljningsdatum = null;
    bostaden().forsaljningspris = null;
    const vy = await ForsaljningSida({ searchParams: Promise.resolve({ tillbaka: deklarationen }) });
    const [skarm] = elementFor(vy, "Skarm");
    expect(skarm.props.bakLank).toEqual({ href: deklarationen, text: "Deklarationsförslag" });
  });
});

describe("formuläret", () => {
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

  const kandidater = [
    { id: FASAD, namn: "Måla fasaden", ar: "2022", markerad: false, delar: [] },
    { id: FASAD_IGEN, namn: "Måla fasaden igen", ar: "2025", markerad: false, delar: [] },
  ];
  const knapp = (text: string) => medText(behallare, "button", text)[0] as HTMLButtonElement;
  // Ett arbete att bocka för heter sitt namn plus vad bocken gör (förslag 2,
  // 2026-12-26): "2022 · Måla fasaden" och under det "Räknas".
  const arbete = (namn: string) =>
    [...behallare.querySelectorAll("button")].find((b) => b.firstElementChild?.textContent === namn) as HTMLButtonElement;
  const markerade = () =>
    [...behallare.querySelectorAll<HTMLInputElement>('input[name="markerad"]')].map((i) => i.value);

  it("ja visar hennes åtgärder med årtal, och en markering följer med formuläret", async () => {
    await act(async () =>
      rot.render(createElement(SammaDelFormular, { kandidater, besvarad: false, andrad: false, hoppaOver: "/export" })),
    );
    expect(medText(behallare, "legend", SAMMA_DEL_MARKERA)).toHaveLength(0);
    await act(async () => knapp("Ja").click());
    expect(medText(behallare, "legend", SAMMA_DEL_MARKERA)).toHaveLength(1);
    expect(arbete("2022 · Måla fasaden")).toBeTruthy();
    expect(arbete("2025 · Måla fasaden igen")).toBeTruthy();

    await act(async () => arbete("2022 · Måla fasaden").click());
    expect(markerade()).toEqual([FASAD]);
    expect(arbete("2022 · Måla fasaden").getAttribute("aria-pressed")).toBe("true");
  });

  it("ett tidigare ja är ifyllt med sina markeringar", async () => {
    await act(async () =>
      rot.render(
        createElement(SammaDelFormular, {
          kandidater: [{ ...kandidater[0], markerad: true }, kandidater[1]],
          besvarad: true,
          andrad: false,
          hoppaOver: "/export",
        }),
      ),
    );
    expect(knapp("Ja").getAttribute("aria-pressed")).toBe("true");
    expect(markerade()).toEqual([FASAD]);
  });

  // Förslag 2, på prov sedan 2026-12-26: arbeten som rörde samma del står
  // tillsammans överst, resten under Övriga arbeten, och under varje arbete
  // står vad bocken gör. Lydias fyra arbeten, med olika namn på köken.
  const LYDIA = [
    { id: "k22", namn: "Nytt kök", ar: "2022", markerad: false, delar: ["KOK" as const] },
    { id: "f23", namn: "Målade fasaden", ar: "2023", markerad: false, delar: ["FASAD" as const] },
    { id: "b24", namn: "Badrummet", ar: "2024", markerad: false, delar: ["BADRUM" as const] },
    { id: "k25", namn: "Köket", ar: "2025", markerad: false, delar: ["KOK" as const] },
  ];
  const kastar = (vad: string): never => {
    throw new Error(vad);
  };
  /** Det som står på skärmen efter Ja, i ordning: grupprubriker och arbeten. */
  const listan = () =>
    [
      ...(medText(behallare, "legend", SAMMA_DEL_MARKERA)[0]?.parentElement ?? kastar("listan saknas")).querySelectorAll(
        "p, button",
      ),
    ].map((e) =>
      e.tagName === "BUTTON"
        ? [...e.children].map((c) => c.textContent).join(" | ")
        : e.textContent,
    );

  it("köken står tillsammans överst under Kök, resten under Övriga arbeten", async () => {
    await act(async () =>
      rot.render(createElement(SammaDelFormular, { kandidater: LYDIA, besvarad: false, andrad: false, hoppaOver: "/export" })),
    );
    await act(async () => knapp("Ja").click());
    expect(listan()).toEqual([
      "Kök",
      `2022 · Nytt kök | ${SAMMA_DEL_RAKNAS}`,
      `2025 · Köket | ${SAMMA_DEL_RAKNAS}`,
      SAMMA_DEL_OVRIGA,
      `2023 · Målade fasaden | ${SAMMA_DEL_RAKNAS}`,
      `2024 · Badrummet | ${SAMMA_DEL_RAKNAS}`,
    ]);
  });

  it("en bock ändrar raden till Räknas inte, gjordes om senare – och tillbaka", async () => {
    await act(async () =>
      rot.render(createElement(SammaDelFormular, { kandidater: LYDIA, besvarad: false, andrad: false, hoppaOver: "/export" })),
    );
    await act(async () => knapp("Ja").click());
    await act(async () => arbete("2022 · Nytt kök").click());
    expect(arbete("2022 · Nytt kök").lastElementChild?.textContent).toBe(SAMMA_DEL_RAKNAS_INTE);
    expect(arbete("2025 · Köket").lastElementChild?.textContent).toBe(SAMMA_DEL_RAKNAS);
    expect(markerade()).toEqual(["k22"]);
    await act(async () => arbete("2022 · Nytt kök").click());
    expect(arbete("2022 · Nytt kök").lastElementChild?.textContent).toBe(SAMMA_DEL_RAKNAS);
  });

  it("köket 2022 utan svar på Vad rörde arbetet?: inga grupper, alla fyra i årsordning och utan rubrik", async () => {
    const utanSvar = LYDIA.map((k) => (k.id === "k22" ? { ...k, delar: [] } : k));
    await act(async () =>
      rot.render(createElement(SammaDelFormular, { kandidater: utanSvar, besvarad: false, andrad: false, hoppaOver: "/export" })),
    );
    await act(async () => knapp("Ja").click());
    expect(listan()).toEqual([
      `2022 · Nytt kök | ${SAMMA_DEL_RAKNAS}`,
      `2023 · Målade fasaden | ${SAMMA_DEL_RAKNAS}`,
      `2024 · Badrummet | ${SAMMA_DEL_RAKNAS}`,
      `2025 · Köket | ${SAMMA_DEL_RAKNAS}`,
    ]);
    // Det går fortfarande att bocka för det.
    await act(async () => arbete("2022 · Nytt kök").click());
    expect(markerade()).toEqual(["k22"]);
  });

  it("ett tidigare nej är ifyllt", async () => {
    await act(async () =>
      rot.render(createElement(SammaDelFormular, { kandidater, besvarad: true, andrad: false, hoppaOver: "/export" })),
    );
    expect(knapp("Nej").getAttribute("aria-pressed")).toBe("true");
    expect(markerade()).toEqual([]);
  });
});

// docs/design.md, Deklarationsresan, "En rad som leder till en egen sida leder
// tillbaka till checklistan" (2026-12-05). Uppmätt i produktionen: Saras
// skickfråga ledde vidare genom samma del och andelen, och Var du första
// ägaren? från delförsäljningen ledde till listan.
describe("från checklistan tillbaka till checklistan", () => {
  const SLUT = "/export/forsaljning";
  const DEL = "/export/delforsaljning/e0000000-0000-4000-8000-000000000001";

  async function checklistansLankar(fragor: boolean = true): Promise<string[]> {
    const vy = await SlutforsaljningSida({ searchParams: Promise.resolve(fragor ? { fragor: "1" } : {}) });
    return [...dom(renderToStaticMarkup(vy as never)).querySelectorAll("[data-fraga] a")].map(
      (a) => a.getAttribute("href") ?? "",
    );
  }

  /** Knappen i en fraga i taget, for en fraga eller den forsta obesvarade.
   *  Andelen, samma del och skicket oppnas direkt (2026-12-27): da ar
   *  omdirigeringen vagen, och fragans id star i adressen. */
  async function svaraLank(fraga?: string): Promise<{ id: string; href: string }> {
    const anrop = () =>
      SvaraSida({
        params: Promise.resolve({ deklaration: "forsaljning" }),
        searchParams: Promise.resolve(fraga ? { fraga } : {}),
      });
    const dit = await omdirigeringFran(anrop);
    if (dit !== null) {
      const id = dit.startsWith("/forsaljning/samma-del") ? "samma_del" : dit.startsWith("/forsaljning/skick") ? "skick" : dit.startsWith("/forsaljning/andel") ? "andelar" : dit;
      return { id, href: dit };
    }
    const sida = dom(renderToStaticMarkup((await anrop()) as never));
    const id = sida.querySelector("[data-en-fraga]")?.getAttribute("data-en-fraga");
    const href = sida.querySelector("[data-en-fraga] a")?.getAttribute("href");
    if (!id || !href) throw new Error(`en fråga i taget saknar fråga eller knapp (${fraga ?? "första"})`);
    return { id, href };
  }

  it("raderna med en egen sida bär slutförsäljningens adress, och frågorna i taget sin egen", async () => {
    await gorDeklarationenKlar(h.db, undefined, { sammaDel: false });
    projekt(FASAD_IGEN).skick_forsaljning = null;
    // Raden satte till 2026-12-16 bostaden().forsta_agare = null, en kolumn som
    // inte finns: forsta agaren var hela tiden besvarad har, och dess lank var
    // "Ändra". Det provas nu som det ar.
    const tb = `tillbaka=${encodeURIComponent(SLUT)}`;
    // Besvarad: "Ändra" leder till sidan och tillbaka till checklistan –
    // till frågelistan när den öppnades med Ändra svaren (?fragor=1),
    // annars till deklarationen, som då själv visar frågorna
    // (docs/design.md, Kristoffer 2026-12-23).
    expect(await checklistansLankar(false)).toContain(`/forsaljning?${tb}`);
    expect(await checklistansLankar()).toContain(`/forsaljning?tillbaka=${encodeURIComponent(`${SLUT}?fragor=1`)}`);
    // Ändra en fråga: tillbaka till checklistan.
    expect((await svaraLank("forsta_agaren")).href).toBe(`/bostaden/fragor?fran=export&${tb}`);
    expect((await svaraLank(`skick-${FASAD_IGEN}`)).href).toBe(`/forsaljning/skick?${tb}`);
    expect((await svaraLank("samma_del")).href).toBe(`/forsaljning/samma-del?${tb}`);
    // Svara på frågorna: tillbaka till frågorna, som visar nästa.
    expect(await svaraLank()).toEqual({
      id: "samma_del",
      href: `/forsaljning/samma-del?tillbaka=${encodeURIComponent("/export/svara/forsaljning?av=2&kvar=2")}`,
    });
  });

  it("skickfrågorna går tillbaka när allt är bedömt, inte vidare till samma del", async () => {
    // Förutsättningen: utan tillbaka går de vidare till frågan om samma del.
    expect(await omdirigeringFran(() => SkickSida({ searchParams: Promise.resolve({}) }))).toBe("/forsaljning/samma-del");
    expect(await omdirigeringFran(() => SkickSida({ searchParams: Promise.resolve({ tillbaka: SLUT }) }))).toBe(SLUT);
  });

  it("ett sparat skick stannar i skickfrågorna med tillbaka kvar", async () => {
    projekt(FASAD_IGEN).skick_forsaljning = null;
    expect(
      await omdirigeringFran(() =>
        sparaSkickForsaljning({}, fd({ projekt_id: FASAD_IGEN, skick_forsaljning: "4", tillbaka: SLUT })),
      ),
    ).toBe(`/forsaljning/skick?tillbaka=${encodeURIComponent(SLUT)}`);
  });

  // Fyndet från resa 2 i produktionen, 2026-12-07: Hoppa över ledde till
  // listan över deklarationer i stället för tillbaka till checklistan.
  async function hoppaOverLankar(sok: { tillbaka?: string }): Promise<string[]> {
    const vy = await SammaDelSida({ searchParams: Promise.resolve(sok) });
    return [...dom(renderToStaticMarkup(vy as never)).querySelectorAll("a")]
      .filter((a) => a.textContent?.trim() === "Svara senare")
      .map((a) => a.getAttribute("href") ?? "");
  }

  it("Svara senare går tillbaka till checklistan", async () => {
    expect(await hoppaOverLankar({ tillbaka: SLUT })).toEqual([SLUT]);
  });

  it("Svara senare i försäljningsflödet går till nästa steg, som skickfrågans", async () => {
    // Andelen är obekräftad, så nästa steg efter samma del är andelen.
    for (const m of h.db.tabell("medlemskap")) m.bekraftad_andel = null;
    expect(await hoppaOverLankar({})).toEqual(["/forsaljning/andel"]);
  });

  it("svaret om samma del går tillbaka", async () => {
    expect(await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "nej", tillbaka: SLUT })))).toBe(SLUT);
  });

  it("frågorna om bostaden går tillbaka till delförsäljningen", async () => {
    expect(await omdirigeringFran(() => sparaFragorOmBostaden({}, fd({ forsta_agare: "nej", nasta: DEL })))).toBe(DEL);
  });

  it("datum och pris går tillbaka", async () => {
    expect(
      await omdirigeringFran(() =>
        markeraSald({}, fd({ forsaljningsdatum: "2026-09-15", forsaljningspris: "3000000", tillbaka: SLUT })),
      ),
    ).toBe(SLUT);
  });

  it("andelen går tillbaka", async () => {
    expect(
      await omdirigeringFran(() => bekraftaAndel({}, fd({ agarandel: "100", nasta: "export", tillbaka: SLUT }))),
    ).toBe(SLUT);
  });

  // En fråga i taget (docs/design.md, "Checklistan", 2026-12-16): sidorna
  // leder tillbaka till frågorna, som visar nästa obesvarade.
  const FLODET = "/export/svara/forsaljning?av=3";
  const FLODET_DEL = "/export/svara/e0000000-0000-4000-8000-000000000001";

  it("svaren går tillbaka till en fråga i taget", async () => {
    expect(await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "nej", tillbaka: FLODET })))).toBe(FLODET);
    expect(await omdirigeringFran(() => sparaFragorOmBostaden({}, fd({ forsta_agare: "nej", nasta: FLODET_DEL })))).toBe(
      FLODET_DEL,
    );
    expect(
      await omdirigeringFran(() =>
        markeraSald({}, fd({ forsaljningsdatum: "2026-09-15", forsaljningspris: "3000000", tillbaka: FLODET })),
      ),
    ).toBe(FLODET);
  });

  it.each([
    "/export/svara/forsaljning?av=3&till=https://exempel.se",
    "/export/svara/forsaljning?fraga=samma_del",
    "/export/svara/forsaljning?av=0",
    "/export/svara/forsaljning?kvar=2",
    "/export/svara/forsaljning?av=3&kvar=0",
    "/export/svara/nagot-annat",
    "/export/svara/forsaljning/",
  ])("en adress till frågorna som inte är exakt den styr ingenting: %s", async (adress) => {
    const till = await omdirigeringFran(() => sparaSammaDel({}, fd({ svar: "nej", tillbaka: adress })));
    expect(till).not.toBe(adress);
    expect(till).not.toContain("exempel.se");
  });

  it("en adress som inte är en deklaration styr ingenting", async () => {
    const till = await omdirigeringFran(() =>
      sparaSammaDel({}, fd({ svar: "nej", tillbaka: "https://exempel.se/export/forsaljning" })),
    );
    expect(till).not.toContain("exempel.se");
  });
});

// Fynd 22, motprovet till tester/hogar-delforsaljning.test.ts: en ensam
// agare far den vanliga texten, eftersom det inte finns nagon del att rakna.
describe("hjälptexten till försäljningsutgifterna, ensam ägare", () => {
  it("är den vanliga, utan hela bostaden", async () => {
    seeda();
    const { hamtaDeklarationerna } = await import("@/lib/deklarationer");
    const { svarsvagFor } = await import("@/app/export/svarsvag");
    const { UTGIFTER_HJALP } = await import("@/lib/deklaration-text");
    const vy = await hamtaDeklarationerna(X, ANNA, 100);
    const slut = vy.deklarationer.find((x) => x.slag === "slut");
    if (!slut) throw new Error("Slutförsäljningen finns inte");
    const f = slut.fragor.find((x) => x.nyckel === "utgifter");
    if (!f) throw new Error("Frågan om försäljningsutgifter saknas");
    const vag = svarsvagFor(slut, vy)(f);
    if (vag.slag !== "utgifter") throw new Error(`Frågan leder till ${vag.slag}`);
    expect(vag.hjalp).toBe(UTGIFTER_HJALP);
  });
});
