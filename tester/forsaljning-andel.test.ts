import { readFileSync } from "node:fs";
import { join } from "node:path";
import { forsTillSomText } from "./_fors-till";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { gorDeklarationenKlar } from "./_klar-deklaration";
import { REGELPARAMETRAR } from "./_hjalp";

// Bekraftelsen av agarandelen vid forsaljningen (docs/design.md, "Att bjuda in
// en delägare"). Andelen ar ett utgangsvarde, satt vid inbjudan eller i
// Forvarvet, och bekraftas den vecka den betyder nagot: "ni har angett 50/50 –
// stämmer det?". Installningssidan och inbjudningskortet lovade steget lange
// innan det fanns (uppmatt 2026-10-19).
//
// Bara andelen. Anskaffningsdatum och inkopspris hor till vinstberakningen,
// som appen inte gor – ingenting i berakningen laser dem.
//
// Steget ligger sist fore underlaget (produktspec 4.1). Den som inte
// bekraftat stoppas inte: underlaget visar den lagrade andelen och sager att
// den inte ar bekraftad. Andras andelen efterat ar den obekraftad igen – samma
// monster som merkostnad_bas.
//
// Provat pa det som renderas och pa serverns svar (CLAUDE.md, "Tester").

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
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  usePathname: () => "/export",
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

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AndelSida from "@/app/forsaljning/andel/page";
import { bekraftaAndel } from "@/app/forsaljning/andel/actions";
import { markeraSald } from "@/app/forsaljning/actions";
import { sparaForvarvet } from "@/app/installningar/actions";
import ExportSida from "@/app/export/forsaljning/kvitton/page";
import SlutforsaljningSida from "@/app/export/forsaljning/page";
import SvaraSida from "@/app/export/svara/[deklaration]/page";
import DeklarationSida from "@/app/export/page";

const ANNA = "a0000000-0000-4000-8000-000000000001";
const DORIS = "a0000000-0000-4000-8000-000000000002";
const X = "b0000000-0000-4000-8000-00000000000a";
const EPOST: Record<string, string> = { [ANNA]: "anna@exempel.se", [DORIS]: "doris@exempel.se" };
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda({ doris = true, sald = false }: { doris?: boolean; sald?: boolean } = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("anvandare", { id: ANNA, epost: EPOST[ANNA] });
  db.lagg("bostad", {
    id: X,
    adress: "Storgatan 1",
    upplatelseform: "fastighet",
    tilltradesdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false,
    forsta_agare: false,
    ...(sald ? { forsaljningsdatum: datum("2026-09-15") } : {}),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: doris ? 50 : 100 });
  if (doris) {
    db.lagg("anvandare", { id: DORIS, epost: EPOST[DORIS] });
    db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 50 });
  }
  // Ett kvitto, så att underlaget har en post och visar sin ram – utan någon
  // visar det sitt tomma tillstånd (docs/design.md, Exportvyn).
  const k = db.lagg("kostnad", {
    bostad_id: X, leverantor: "Byggmax", totalbelopp: 120_000,
    dokumentdatum: datum("2025-05-02"), betaldatum: datum("2025-05-02"),
  });
  db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp: 120_000 });
}

function loggaIn(id: string) {
  h.inloggad = { id, email: EPOST[id] };
}

function fd(varden: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(varden)) f.set(k, v);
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

const medlemskap = (vem: string) =>
  h.db.tabell("medlemskap").find((m) => m.anvandare_id === vem && m.bostad_id === X)!;

function elementFor(nod: unknown, namn: string): ReactElement<Record<string, unknown>>[] {
  if (nod == null || typeof nod !== "object") return [];
  if (Array.isArray(nod)) return nod.flatMap((n) => elementFor(n, namn));
  const el = nod as ReactElement<Record<string, unknown>> & { type?: unknown };
  const egen = typeof el.type === "function" && (el.type as { name: string }).name === namn ? [el] : [];
  return [...egen, ...elementFor(el.props?.children, namn)];
}

/** Stegets innehall, renderat ur sidans eget trad. */
async function steget(nasta?: string): Promise<string> {
  const vy = await AndelSida({ searchParams: Promise.resolve(nasta ? { nasta } : {}) });
  const [innehall] = elementFor(vy, "BekraftaAndel");
  expect(innehall, "sidan visar inte steget").toBeTruthy();
  return renderToStaticMarkup(innehall);
}

/** Underlagets forsta kort – uppgifterna overst – renderat. */
async function underlagetsUppgifter(): Promise<string> {
  const vy = await ExportSida();
  return elementFor(vy, "Kort").map((k) => forsTillSomText(renderToStaticMarkup(k))).join("\n");
}

beforeEach(() => seeda());

// Ordningen sedan 2026-11-13 (produktspec 4.1): datum, bostadsfragorna,
// skicket, samma del, andelen, underlaget. Andelen ar sista steget fore
// underlaget. Hela ordningen provas i tester/forsaljningsflode.test.ts.
describe("steget ligger i flodet, sist fore underlaget", () => {
  it("markera som sald leder till bekraftelsen nar andelen inte ar bekraftad", async () => {
    loggaIn(ANNA);
    const till = await omdirigeringFran(() =>
      markeraSald({}, fd({ forsaljningsdatum: "2026-09-15", forsaljningspris: "" })),
    );
    expect(till).toBe("/forsaljning/andel");
  });

  it("ar andelen redan bekraftad gar flodet forbi den, till underlaget", async () => {
    medlemskap(ANNA).bekraftad_andel = 50;
    loggaIn(ANNA);
    const till = await omdirigeringFran(() =>
      markeraSald({}, fd({ forsaljningsdatum: "2026-09-15", forsaljningspris: "" })),
    );
    expect(till).toBe("/export");
  });

  it("bekraftelsen lagrar andelen och gar vidare till underlaget", async () => {
    seeda({ sald: true });
    loggaIn(ANNA);
    const till = await omdirigeringFran(() => bekraftaAndel({}, fd({ agarandel: "50" })));
    expect(till).toBe("/export");
    expect(Number(medlemskap(ANNA).bekraftad_andel)).toBe(50);
    // Den andras bekraftelse ror den inte.
    expect(medlemskap(DORIS).bekraftad_andel).toBeNull();
  });

  it("fran underlaget gar den tillbaka till underlaget", async () => {
    seeda({ sald: true });
    loggaIn(DORIS);
    const till = await omdirigeringFran(() =>
      bekraftaAndel({}, fd({ agarandel: "50", nasta: "export" })),
    );
    expect(till).toBe("/export");
  });

  it("en ogiltig andel bekraftas inte och leder ingenstans", async () => {
    seeda({ sald: true });
    loggaIn(ANNA);
    const svar = await bekraftaAndel({}, fd({ agarandel: "500" }));
    expect(svar).toMatchObject({ falt: "agarandel" });
    expect(medlemskap(ANNA).bekraftad_andel).toBeNull();
  });
});

describe("servern vagrar en summa over 100 %", () => {
  it("en hojning som tar summan over 100 % avvisas och ingenting skrivs", async () => {
    seeda({ sald: true });
    loggaIn(ANNA);
    const svar = await bekraftaAndel({}, fd({ agarandel: "60" }));
    expect(svar.fel).toBe("Tillsammans blir andelarna 110\u00a0%. En bostad kan inte ägas till mer än 100\u00a0%.");
    expect(Number(medlemskap(ANNA).agarandel)).toBe(50);
    expect(medlemskap(ANNA).bekraftad_andel).toBeNull();
  });

  it("en summa som redan ar over 100 % gar inte att bekrafta, ens oforandrad", async () => {
    // Forvarvet slapper igenom en sankning av en for hog summa – men en
    // bekraftad andel maste ingå i en summa som gar ihop.
    seeda({ sald: true });
    medlemskap(ANNA).agarandel = 100;
    medlemskap(DORIS).agarandel = 100;
    loggaIn(ANNA);
    const svar = await bekraftaAndel({}, fd({ agarandel: "100" }));
    // Doris har redan 100 %: inget tal Anna skriver går igenom, och sedan
    // 2026-11-24 säger meningen det (docs/design.md, "Vid försäljningen
    // räcker det inte alltid att ändra sitt eget fält").
    expect(normalisera(svar.fel ?? "")).toBe(lasningensLydelse());
    expect(medlemskap(ANNA).bekraftad_andel).toBeNull();
  });

  it("de andras andelar är redan 100 %: varje tal vägras med låsningens mening, också när hennes saknas", async () => {
    seeda({ sald: true });
    medlemskap(ANNA).agarandel = null;
    medlemskap(DORIS).agarandel = 100;
    loggaIn(ANNA);
    for (const andel of ["1", "50"]) {
      const svar = await bekraftaAndel({}, fd({ agarandel: andel }));
      expect(normalisera(svar.fel ?? ""), andel).toBe(lasningensLydelse());
    }
    expect(medlemskap(ANNA).agarandel).toBeNull();
  });

  it("motprovet: under 100 % hos de andra ger den vanliga meningen, inte låsningens", async () => {
    seeda({ sald: true });
    loggaIn(ANNA);
    const svar = await bekraftaAndel({}, fd({ agarandel: "60" }));
    expect(normalisera(svar.fel ?? "")).not.toBe(lasningensLydelse());
    expect(svar.fel).toMatch(/^Tillsammans blir andelarna/);
  });
});

/** Låsningens mening, ordagrant ur design.md – läst inne i provet. */
function lasningensLydelse(): string {
  const design = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
  const m = design.match(/^> \*\*(Övriga andelar är redan [^*]+)\*\*$/m);
  if (!m) throw new Error("design.md saknar låsningens lydelse under \"Summan av andelarna får inte överstiga 100 %\"");
  return m[1];
}
const normalisera = (t: string) => t.replace(/\u00a0/g, " ");

describe("fragan stalls med det som star lagrat", () => {
  it("tva delagare: ni har angett 50/50 – stämmer det?", async () => {
    seeda({ sald: true });
    loggaIn(ANNA);
    const html = await steget();
    expect(html).toContain("Ni har angett 50/50 – stämmer det?");
    expect(html).toMatch(/<input[^>]*name="agarandel"[^>]*value="50"/);
    expect(html).toContain(EPOST[DORIS]);
  });

  it("ensam agare: du har angett att du ager 100 %", async () => {
    seeda({ doris: false, sald: true });
    loggaIn(ANNA);
    const html = await steget();
    // Hart mellanslag fore procenttecknet (formateraAndel).
    expect(html).toContain("Du har angett att du äger 100\u00a0% av bostaden – stämmer det?");
  });

  // CLAUDE.md, "Andelen ar null tills den besvarats": finns ingen andel att
  // bekrafta ar "Du har angett …" osant. Lydelsen for det laget ar inte
  // bestamd; till dess stalls ingen sadan fraga och faltet borjar tomt.
  it("ensam agare utan angiven andel: ingen fraga om vad hon angett, och faltet ar tomt", async () => {
    seeda({ doris: false, sald: true });
    medlemskap(ANNA).agarandel = null;
    loggaIn(ANNA);
    const html = await steget();
    expect(html).not.toContain("angett");
    expect(html).not.toContain("0\u00a0%");
    expect(html).toMatch(/<input[^>]*name="agarandel"[^>]*value=""/);
  });

  it("delagaren har inte svarat: ingen fraga om ni har angett, och hennes andel star som Inte angiven", async () => {
    seeda({ sald: true });
    medlemskap(DORIS).agarandel = null;
    loggaIn(ANNA);
    const html = await steget();
    expect(html).not.toContain("Ni har angett");
    expect(html).toMatch(new RegExp(`${EPOST[DORIS].replace(".", "\\.")}</span><span[^>]*>\\s*Inte angiven`));
  });

  it("inte sald: steget hor inte hemma har", async () => {
    loggaIn(ANNA);
    const till = await omdirigeringFran(() => AndelSida({ searchParams: Promise.resolve({}) }));
    expect(till).toBe("/forsaljning");
  });
});

// Sedan 2026-12-03 ar bekraftelsen en fraga i slutforsaljningens checklista
// (CLAUDE.md, "Deklarationerna"): den som inte bekraftat far fragan, inte ett
// underlag med raden "Inte bekräftad". Bara hennes egen bekraftelse kravs –
// en annan delagare som inte svarat stoppar henne inte.

/** Checklistans rad om andelarna, som den renderas pa slutforsaljningens sida. */
async function andelsraden(): Promise<string> {
  const html = renderToStaticMarkup(
    (await SlutforsaljningSida({ searchParams: Promise.resolve({ fragor: "1" }) })) as ReactElement,
  );
  const rad = html.match(/<li[^>]*data-fraga="andelar"[^>]*>[\s\S]*?<\/li>/)?.[0];
  if (!rad) throw new Error("checklistan saknar raden om andelarna");
  return rad;
}
const besvarad = (rad: string) => /^<li[^>]*data-besvarad/.test(rad);

describe("bekraftelsen ar en fraga i deklarationen", () => {
  it("den som inte bekraftat har fragan kvar, med vagen till steget, och inga belopp", async () => {
    seeda({ sald: true });
    await gorDeklarationenKlar(h.db, X, { andelar: false });
    medlemskap(ANNA).bekraftad_andel = 50;
    medlemskap(DORIS).bekraftad_andel = null;
    loggaIn(DORIS);
    const rad = await andelsraden();
    expect(besvarad(rad)).toBe(false);
    // En fråga i taget (docs/design.md, "Checklistan", 2026-12-16) öppnar
    // steget, med vägen tillbaka till frågorna – som sedan 2026-12-05 till
    // checklistan.
    const fragan = renderToStaticMarkup(
      (await SvaraSida({ params: Promise.resolve({ deklaration: "forsaljning" }), searchParams: Promise.resolve({}) })) as ReactElement,
    );
    expect(fragan).toContain('data-en-fraga="andelar"');
    expect(fragan).toContain('href="/forsaljning/andel?nasta=export&amp;tillbaka=%2Fexport%2Fsvara%2Fforsaljning%3Fav%3D1"');
    expect(await omdirigeringFran(() => ExportSida())).toBe("/export/forsaljning");
  });

  it("den som bekraftat ar klar, fast den andra delagaren inte svarat", async () => {
    seeda({ sald: true });
    await gorDeklarationenKlar(h.db, X, { andelar: false });
    medlemskap(ANNA).bekraftad_andel = 50;
    medlemskap(DORIS).bekraftad_andel = null;
    loggaIn(ANNA);
    expect(besvarad(await andelsraden())).toBe(true);
    // Anna ager 50 %: underlaget visar sig, och "förs till" star i kortet
    // overst (docs/design.md, "Två sätt att redovisa").
    const kort = elementFor(await ExportSida(), "Redovisningssatt");
    expect(kort, "kortet överst").toHaveLength(1);
    expect(renderToStaticMarkup(kort[0]).replace(/<!-- -->/g, "")).toContain(">Det här förs till K5</h2>");
  });

  it("andras andelen efterat ar fragan obesvarad igen", async () => {
    seeda({ sald: true });
    await gorDeklarationenKlar(h.db, X, { andelar: false });
    medlemskap(ANNA).bekraftad_andel = 50;
    loggaIn(ANNA);
    expect(besvarad(await andelsraden())).toBe(true);
    const svar = await sparaForvarvet(
      {},
      fd({ tilltradesdatum: "2019-06-01", kopeskilling: "", kopkostnader: "", agarandel: "40", forsta_agare: "nej" }),
    );
    expect(svar.fel).toBeUndefined();
    expect(besvarad(await andelsraden())).toBe(false);
  });

  it("fore forsaljningen fragas ingenting – det finns ingen deklaration", async () => {
    loggaIn(ANNA);
    const html = renderToStaticMarkup((await DeklarationSida()) as ReactElement);
    expect(html).not.toContain("data-deklaration=");
    expect(html).not.toContain("data-fraga=");
    expect(html).toContain("data-samlat");
  });
});

// Utgangen ur steget (docs/design.md, "Inuti ett flöde heter utgången inte
// Avbryt alls": den ligger i huvudet, heter "Deklaration" och leder dit
// flodet startades). Skickfragorna och samma del har den; andelssteget i
// flodet "Markera som såld" saknade den till 2026-12-08.
describe("andelssteget har en vag ut", () => {
  async function bakLank(sok: Record<string, string>): Promise<unknown> {
    const vy = (await AndelSida({ searchParams: Promise.resolve(sok) })) as ReactElement<{ bakLank?: unknown }>;
    return vy.props.bakLank;
  }

  it("i flodet: Deklaration", async () => {
    seeda({ sald: true });
    loggaIn(ANNA);
    expect(await bakLank({})).toEqual({ href: "/export", text: "Deklaration" });
  });

  it("fran en deklaration: tillbaka till den", async () => {
    seeda({ sald: true });
    loggaIn(ANNA);
    expect(await bakLank({ nasta: "export", tillbaka: "/export/forsaljning" })).toEqual({
      href: "/export/forsaljning",
      text: "Deklaration",
    });
  });
});
