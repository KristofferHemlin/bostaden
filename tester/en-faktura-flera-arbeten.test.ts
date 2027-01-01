import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// docs/design.md, "En faktura för flera arbeten" (Kristoffer 2027-01-01): en
// faktura delas fran sorteringen, varje del ar en egen rad i listan och svaras
// for sig, och ROT foljer med i proportion.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas({ forslagForAlla: true }), inloggad: null as { id: string; email: string } | null };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/hogar",
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test" }),
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => {} }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));

import { laggIHog, raknaInteMedKvittona } from "@/app/hogar/actions";
import SvaraForHogSida from "@/app/hogar/svara/page";
import ValjKvittonSida from "@/app/hogar/valj/page";
import { delaUppKostnad } from "@/app/kostnad/[id]/actions";
import DelaUppSida from "@/app/kostnad/[id]/dela/page";
import { fragetradetsFragor, TOMMA_SVAR } from "@/app/projekt/fragetradet";
import ForsaljningSida from "@/app/export/forsaljning/page";
import { delensFraga, efterDelningen, kvarAttFordela, DELARNA_GAR_IHOP, DELA_UPP_LANK } from "@/lib/dela-upp";

const ANNA = "a0000000-0000-4000-8000-0000000000f7";
const X = "b0000000-0000-4000-8000-0000000000f7";
const FAKTURA = "c0000000-0000-4000-8000-0000000000f1";
const HALL = "d0000000-0000-4000-8000-0000000000f1";
const STAKET = "d0000000-0000-4000-8000-0000000000f2";
const FRAMMANDE_RAD = "d0000000-0000-4000-8000-0000000000f9";
const dag = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const ren = (html: string) => html.replace(/<[^>]+>/g, "|").replace(/\u00a0|&nbsp;/g, " ").replace(/\|+/g, "|");
const design = (rad: string) => lydelseITabellrad(lasDesign(), rad).replace(/^\*"|"\*$/g, "");

/** Faktura pa 30 000 kr med 6 000 i ROT: hallen 20 000 och staketet 10 000. */
async function seeda({ delad }: { delad: boolean }) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: dag(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: dag("2019-06-01"),
    nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: false, skapad_at: dag("2019-06-01"),
  });
  db.lagg("medlemskap", { id: "m1", anvandare_id: ANNA, bostad_id: X, agarandel: 100, skapad_at: dag("2019-06-01") });
  db.lagg("kostnad", {
    id: FAKTURA, bostad_id: X, leverantor: "Bygg & Måleri", anteckning: "Blandad faktura", totalbelopp: 3_000_000,
    rot_utnyttjat: 600_000, dokumentdatum: dag("2025-03-01"), betaldatum: dag("2025-03-01"), skapad_at: dag("2025-03-01"), skapad_av: ANNA,
  });
  if (delad) {
    db.lagg("kostnadsrad", { id: HALL, kostnad_id: FAKTURA, artikel: "Måla hallen", belopp: 2_000_000, skapad_at: dag("2025-03-01") });
    db.lagg("kostnadsrad", { id: STAKET, kostnad_id: FAKTURA, artikel: "Staket", belopp: 1_000_000, skapad_at: dag("2025-03-01") });
  } else {
    db.lagg("kostnadsrad", { id: HALL, kostnad_id: FAKTURA, artikel: "Blandad faktura", belopp: 3_000_000, skapad_at: dag("2025-03-01") });
  }
  await gorDeklarationenKlar(db, X, { kvitton: false });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

const formular = (falt: Record<string, string>, kvitton: string[] = []) => {
  const f = new FormData();
  for (const k of kvitton) f.append("kostnad_ider", k);
  for (const [k, v] of Object.entries(falt)) f.set(k, v);
  return f;
};
const dela = (delar: [string, string][], sortera = "/hogar") => {
  const f = formular({ kostnad_id: FAKTURA, sortera });
  for (const [artikel, belopp] of delar) {
    f.append("artikel", artikel);
    f.append("belopp", belopp);
  }
  return delaUppKostnad({}, f);
};
const svaraFor = async (k: string | string[]) =>
  renderToStaticMarkup((await SvaraForHogSida({ searchParams: Promise.resolve({ k }) } as never)) as never);
const valj = async () => renderToStaticMarkup((await ValjKvittonSida()) as never);
const del = (rad: string) => `${FAKTURA}.${rad}`;
const kopplingar = () =>
  h.db.tabell("radfordelning").map((f) => [f.kostnadsrad_id, f.projekt_id ? "arbete" : "privat", Number(f.andel)]);

describe("vägen till att dela, från sorteringen", () => {
  it("länken står när hon svarar för ett odelat kvitto, och inte för en del", async () => {
    await seeda({ delad: false });
    const html = await svaraFor(FAKTURA);
    expect(html).toContain(design("Länken under den första frågan"));
    expect(DELA_UPP_LANK).toBe(design("Länken under den första frågan"));
    expect(html).toContain(`/kostnad/${FAKTURA}/dela?sortera=`);
    await seeda({ delad: true });
    expect(await svaraFor(del(STAKET))).not.toContain("data-dela-upp");
  });

  it("formuläret frågar efter delen och beloppet, tomma, utan firmans namn och utan arbete", async () => {
    await seeda({ delad: false });
    const html = renderToStaticMarkup(
      (await DelaUppSida({ params: Promise.resolve({ id: FAKTURA }), searchParams: Promise.resolve({ sortera: "/hogar" }) })) as never,
    );
    expect(html).toContain(design("Första delens fält"));
    expect(html).toContain(design("Andra delens fält"));
    expect(html).not.toContain("Bygg &amp; Måleri");
    expect(html).not.toContain("Blandad faktura");
    expect(html).not.toContain("<select");
  });

  it("sparade delar blir två rader och leder till listan", async () => {
    await seeda({ delad: false });
    await expect(dela([["Måla hallen", "20000"], ["Staket", "10000"]])).rejects.toThrow("NEXT_REDIRECT /hogar/valj");
    expect(h.db.tabell("kostnadsrad").map((r) => [r.artikel, r.belopp])).toEqual([["Måla hallen", 2_000_000], ["Staket", 1_000_000]]);
  });

  it("felen talar om delar, inte rader", async () => {
    await seeda({ delad: false });
    h.db.tabell("kostnad")[0].totalbelopp = 1_000_000;
    h.db.tabell("kostnad")[0].rot_utnyttjat = 0;
    expect((await dela([["Hallen", "3000"], ["Staket", "4000"]])).fel?.replace(/\u00a0/g, " ")).toBe(
      design("Felet när delarna inte går ihop, exempel"),
    );
    expect((await dela([["Hallen", "3000"], ["", "7000"]])).fel).toBe(design("Felet när en del saknar namn"));
  });

  it("texterna är design.md:s", () => {
    expect(kvarAttFordela(1_200_000).replace(/\u00a0/g, " ")).toBe(design("Raden längst ner, exempel"));
    expect(kvarAttFordela(-50_000).replace(/\u00a0/g, " ")).toBe(design("Raden längst ner, för mycket, exempel"));
    expect(DELARNA_GAR_IHOP).toBe(design("Raden längst ner, när det går ihop"));
    expect(delensFraga(0)).toBe(design("Första delens fält"));
  });

  it.each([
    ["/hogar", "/hogar/valj"],
    ["/hogar/valj", "/hogar/valj"],
    ["/export/forsaljning", "/hogar/valj"],
  ])("efter delningen från %s kommer %s", (fran, till) => expect(efterDelningen(fran)).toBe(till));
});

describe("delarna i sorteringen", () => {
  beforeEach(() => seeda({ delad: true }));

  it("är varsin rad med delens belopp och delens ROT avdraget", async () => {
    const t = ren(await valj());
    expect(t).toContain("|Måla hallen|Del av Blandad faktura|16 000 kr räknas med|20 000 kr|");
    expect(t).toContain("|Staket|Del av Blandad faktura|8 000 kr räknas med|10 000 kr|");
  });

  it("svaret för en del gör ett arbete som heter som delen, och den andra ligger kvar", async () => {
    await expect(laggIHog({}, formular({ byggde_nytt: "ja" }, [del(STAKET)]))).rejects.toThrow("NEXT_REDIRECT");
    expect(h.db.tabell("projekt").map((p) => p.namn)).toEqual(["Staket"]);
    expect(kopplingar()).toEqual([[STAKET, "arbete", 1]]);
    const t = ren(await valj());
    expect(t).toContain("|Måla hallen|");
    expect(t).not.toContain("|Staket|");
  });

  it("i deklarationen räknas delen med sin andel av ROT: 8 000 kr", async () => {
    await expect(laggIHog({}, formular({ byggde_nytt: "ja" }, [del(STAKET)]))).rejects.toThrow("NEXT_REDIRECT");
    await expect(
      laggIHog({}, formular({ byggde_nytt: "nej", andrade_planlosning: "nej", nytt_eller_bytt: "bytt", battre_eller_liknande: "liknande", skick_forvarv: "0" }, [del(HALL)])),
    ).rejects.toThrow("NEXT_REDIRECT");
    for (const p of h.db.tabell("projekt")) if (p.atgardstyp === "utbytt") p.skick_forsaljning = 5;
    for (const p of h.db.tabell("projekt")) p.erhallet_bidrag = 0;
    await gorDeklarationenKlar(h.db, X, { kvitton: false });
    // Ruta 4: staketet, 10 000 − 2 000. Ruta 5: hallen, 20 000 − 4 000.
    const html = ren(renderToStaticMarkup((await ForsaljningSida({ searchParams: Promise.resolve({}) } as never)) as never));
    expect(html).toContain("|Ruta 4| · grundförbättringar|8 000 kr|");
    expect(html).toContain("|Ruta 5| · förbättrande reparationer|16 000 kr|");
  });

  it("räkna inte med en del: bara den hör inte till bostaden, kvittot räknas fortfarande", async () => {
    expect(await raknaInteMedKvittona({}, formular({}, [del(STAKET)]))).toEqual({ klar: true });
    expect(kopplingar()).toEqual([[STAKET, "privat", 1]]);
    expect(h.db.tabell("kostnad")[0].raknas_inte_med ?? null).toBeNull();
    const t = ren(await valj());
    // ROT hor till bostadens del: 20 000 − 6 000.
    expect(t).toContain("14 000 kr räknas med");
    expect(t).not.toContain("|Staket|");
  });

  it("ryms inte ROT i det som blir kvar sägs det, och inget ändras", async () => {
    h.db.tabell("kostnad")[0].rot_utnyttjat = 1_500_000;
    expect((await raknaInteMedKvittona({}, formular({}, [del(HALL)]))).fel).toBeTruthy();
    expect(kopplingar()).toEqual([]);
  });

  it("en rad som inte hör till kvittot, eller redan är sorterad, avvisas", async () => {
    const svar = { byggde_nytt: "ja" };
    expect((await laggIHog({}, formular(svar, [del(FRAMMANDE_RAD)]))).fel).toBeTruthy();
    await expect(laggIHog({}, formular(svar, [del(STAKET)]))).rejects.toThrow("NEXT_REDIRECT");
    expect((await laggIHog({}, formular(svar, [del(STAKET)]))).fel).toBeTruthy();
    expect((await raknaInteMedKvittona({}, formular({}, [del(STAKET)]))).fel).toBeTruthy();
    expect(h.db.tabell("projekt")).toHaveLength(1);
  });

  it("arbetet heter efter sitt största kvitto", async () => {
    await expect(laggIHog({}, formular({ byggde_nytt: "ja" }, [del(STAKET), del(HALL)]))).rejects.toThrow("NEXT_REDIRECT");
    expect(h.db.tabell("projekt").map((p) => p.namn)).toEqual(["Måla hallen"]);
  });
});

describe("nytt eller bytt (Kristoffer 2027-01-01)", () => {
  it("förklaringen syns alltid, och svaren är design.md:s", () => {
    const f = fragetradetsFragor({ ...TOMMA_SVAR, byggdeNytt: "nej", andradePlanlosning: "nej" }).find((x) => x.falt === "nytt_eller_bytt")!;
    expect(f.hjalpAlltid).toBe(true);
    expect(f.hjalp).toBe(design("Nytt eller bytt, förklaringen"));
    expect(f.alternativ.map((a) => a.text)).toEqual([design("Nytt eller bytt, första svaret"), design("Nytt eller bytt, andra svaret")]);
  });
});
