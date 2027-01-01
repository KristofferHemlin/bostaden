import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Delforsaljningens hogar (designforslaget "Hela resan", 2026-12-21): en
// delforsaljning fragar om kvittona fram till sin dag, och kvitton utan hog
// sorteras i dess egna hogar – samma lista och samma fragor som
// slutforsaljningens, med vagen tillbaka till delforsaljningen. Talen ar
// desamma, eftersom en hog sparas med skapaProjekt (hogar-lagg-i-hog.test.ts).
//
// Fallet: Anna salde halften till Doris 2024-03-01, och Gamla Färghandeln
// fran 2022 har inget projekt. Det ar en fraga i Annas delforsaljning.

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
  usePathname: () => "/export/forsaljning",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test", "x-forwarded-proto": "https" }),
  cookies: async () => ({ getAll: () => [], get: () => undefined, set: vi.fn() }),
}));
vi.mock("@/app/bostadsval/actions", () => ({ bytBostad: vi.fn(async () => ({})), hamtaBostadsval: vi.fn(async () => null) }));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({
    storage: { from: () => ({ createSignedUrl: async () => ({ data: null }), createSignedUrls: async () => ({ data: [] }) }) },
  }),
}));

import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { laggIHog } from "@/app/hogar/actions";

// Ett sparat svar leder vidare med en omdirigering fran servern (fynd 1,
// testrundan 2026-12-21; se tester/hogar-lagg-i-hog.test.ts).
async function lagg(f: FormData): Promise<{ fel?: string; nasta?: string }> {
  try {
    return await laggIHog({}, f);
  } catch (fel) {
    const m = fel instanceof Error ? /^NEXT_REDIRECT (.+)$/.exec(fel.message) : null;
    if (m) return { nasta: m[1] };
    throw fel;
  }
}
import DelforsaljningensHogarSida from "@/app/hogar/[deklaration]/page";
import DelforsaljningensValjSida from "@/app/hogar/[deklaration]/valj/page";
import SvaraForHogSida from "@/app/hogar/svara/page";
import SvaraSida from "@/app/export/svara/[deklaration]/page";
import { deklarationensRubrik } from "@/lib/deklaration-text";
import { FORTSATT_SPARADE } from "@/lib/underlag-text";
import OversiktSida from "@/app/page";
import { svarsvagFor } from "@/app/export/svarsvag";
import { hamtaDeklarationerna, samlatForeDelforsaljningen } from "@/lib/deklarationer";
import { hogarnasAdress } from "@/lib/hogar";
import { UTGIFTER_HJALP, UTGIFTER_HJALP_DELAD } from "@/lib/deklaration-text";

const ANNA = "a0000000-0000-4000-8000-0000000000f1";
const DORIS = "a0000000-0000-4000-8000-0000000000f2";
const X = "b0000000-0000-4000-8000-0000000000f1";
const INBJUDAN = "e0000000-0000-4000-8000-0000000000f1";
const GAMMALT = "d0000000-0000-4000-8000-0000000000f3";
const SENARE = "d0000000-0000-4000-8000-0000000000f4";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

async function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("anvandare", { id: DORIS, epost: "doris@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Villagatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"),
    forsaljningsdatum: datum("2026-09-01"),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 50 });
  db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 50 });
  db.lagg("inbjudan", {
    id: INBJUDAN, bostad_id: X, epost: "doris@exempel.se", inbjuden_av: ANNA, agarandel: 50, status: "accepterad",
  });
  db.lagg("agarperiod", { bostad_id: X, anvandare_id: ANNA, fran: datum("2019-06-01"), andel: 100, forvarvssatt: "samma_dag" });
  db.lagg("agarperiod", {
    bostad_id: X, anvandare_id: ANNA, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "salde_del",
  });
  db.lagg("agarperiod", {
    bostad_id: X, anvandare_id: DORIS, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "kop",
    inkopspris: 150_000_000n,
  });
  // Delforsaljningens egna svar: utgifterna, och att den inte redan ar deklarerad.
  const salde = db.tabell("agarperiod").find((p) => p.forvarvssatt === "salde_del")!;
  salde.forsaljningsutgifter = 0n;
  salde.redan_deklarerad = false;
  db.lagg("kostnad", {
    id: GAMMALT, bostad_id: X, leverantor: "Gamla Färghandeln", anteckning: "Fasaden", totalbelopp: 1_200_000,
    dokumentdatum: datum("2022-05-01"), betaldatum: datum("2022-05-01"), skapad_at: datum("2022-05-01"),
  });
  db.lagg("kostnadsrad", { kostnad_id: GAMMALT, artikel: "Färg", belopp: 1_200_000 });
  // Efter delforsaljningen: en fraga i slutforsaljningen, aldrig i delforsaljningen.
  db.lagg("kostnad", {
    id: SENARE, bostad_id: X, leverantor: "Byggmax", totalbelopp: 300_000,
    dokumentdatum: datum("2025-05-01"), betaldatum: datum("2025-05-01"), skapad_at: datum("2025-05-02"),
  });
  db.lagg("kostnadsrad", { kostnad_id: SENARE, artikel: "Trall", belopp: 300_000 });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
  await gorDeklarationenKlar(db, X, { kvitton: false });
}

async function delen() {
  const vy = await hamtaDeklarationerna(X, ANNA, 50);
  const d = vy.deklarationer.find((x) => x.slag === "del");
  if (!d || d.slag !== "del") throw new Error("Annas delförsäljning finns inte");
  return { vy, d };
}

const kvittofragor = (d: Awaited<ReturnType<typeof delen>>["d"]) =>
  d.fragor.flatMap((f) => (f.nyckel === "kvitto" && f.kvittofraga && !f.besvarad ? [f.kvittofraga.id] : []));

function formular(svar: Record<string, string>, kvitton: string[]): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(svar)) f.set(k, v);
  for (const k of kvitton) f.append("kostnad_ider", k);
  f.set("forsakringsarende", "nej");
  return f;
}

/** Tillbakalanken i sidhuvudet. */
const bakat = (html: string): string | undefined =>
  [...html.matchAll(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].find((m) => m[2].replace(/<[^>]+>/g, "").trim().startsWith("←"))?.[1];

describe("delforsaljningens hogar", () => {
  it("forutsattningen: det gamla kvittot ar en fraga i delforsaljningen, det senare inte", async () => {
    await seeda();
    const { d } = await delen();
    expect(kvittofragor(d)).toEqual([GAMMALT]);
    // Och ingen annan fraga ar obesvarad: en fraga i taget borjar med den.
    expect(d.fragor.filter((f) => !f.besvarad).map((f) => f.nyckel)).toEqual(["kvitto"]);
  });

  // Till 2026-12-23 ledde raden till listan över högar, två steg från valet
  // (testrundan 2026-12-21, beslutat av Kristoffer 2026-12-23). Nu direkt till
  // sorteringen av just det kvittot, som efter sparandet leder till
  // delförsäljningens högar.
  it("checklistans rad och en fraga i taget leder direkt till sorteringen av kvittot", async () => {
    await seeda();
    const { vy, d } = await delen();
    expect(hogarnasAdress(d)).toBe(`/hogar/${d.id}`);
    // Med vägen tillbaka till det hon kom från: checklistan eller frågorna
    // (beslutat av Kristoffer 2026-12-27).
    const adress = `/hogar/svara?k=${GAMMALT}&d=${d.id}`;
    const f = d.fragor.find((x) => x.nyckel === "kvitto" && !x.besvarad)!;
    expect(svarsvagFor(d, vy)(f)).toEqual({
      slag: "sida",
      href: `${adress}&tillbaka=${encodeURIComponent(`/export/delforsaljning/${d.id}`)}`,
    });
    await expect(
      SvaraSida({ params: Promise.resolve({ deklaration: d.id }), searchParams: Promise.resolve({}) }),
    ).rejects.toThrow(`NEXT_REDIRECT ${adress}&tillbaka=${encodeURIComponent(`/export/svara/${d.id}?av=${d.kvar}`)}`);
  });

  it("listan visar delforsaljningens kvitton, och tillbakalanken leder till delforsaljningen", async () => {
    await seeda();
    const { d } = await delen();
    const html = renderToStaticMarkup(
      (await DelforsaljningensHogarSida({ params: Promise.resolve({ deklaration: d.id }) })) as ReactElement,
    );
    expect(bakat(html)).toBe(`/export/delforsaljning/${d.id}`);
    // Raden overst leder till delforsaljningens val av kvitton.
    const knapp = html.match(/<a[^>]*href="([^"]*)"[^>]*>Sortera<\/a>/);
    expect(knapp?.[1]).toBe(`/hogar/${d.id}/valj`);
    // Valet: kvittona star med leverantoren (KvittoKryssLista), och
    // tillbakalanken leder till forslaget.
    const valet = renderToStaticMarkup(
      (await DelforsaljningensValjSida({ params: Promise.resolve({ deklaration: d.id }) })) as ReactElement,
    );
    expect(valet).toContain("Gamla Färghandeln");
    expect(valet, "ett kvitto efter delförsäljningen hör till slutförsäljningen").not.toContain("Byggmax");
    expect(bakat(valet)).toBe(`/export/delforsaljning/${d.id}`);
  });

  // Fynd 4 i genomtestningen 2027-01-01: checklistan sa 3 arbeten, listan
  // visade 8, ocksa fran efter delforsaljningen.
  it("arbetena i listan ar de checklistan raknar, inte de fran efter delforsaljningen", async () => {
    await seeda();
    const { d } = await delen();
    await lagg(formular({ byggde_nytt: "ja" }, [GAMMALT]));
    await lagg(formular({ byggde_nytt: "ja" }, [SENARE]));
    const arbeten = h.db.tabell("projekt");
    expect(arbeten.length, "förutsättningen: två arbeten").toBe(2);
    const { vy } = await delen();
    const { antalProjekt } = samlatForeDelforsaljningen(vy.underlag, "2024-03-01");
    expect(antalProjekt).toBe(1);
    const html = renderToStaticMarkup(
      (await DelforsaljningensHogarSida({ params: Promise.resolve({ deklaration: d.id }) })) as ReactElement,
    );
    expect(html).toContain("Fasaden");
    expect(html).not.toContain("Byggmax");
  });

  it("en adress som inte ar lasarens delforsaljning leder till deklarationerna", async () => {
    await seeda();
    await expect(
      DelforsaljningensHogarSida({ params: Promise.resolve({ deklaration: "e0000000-0000-4000-8000-0000000000ff" }) }),
    ).rejects.toThrow("NEXT_REDIRECT /export");
    // Doris kopte, hon salde ingenting: Annas delforsaljning ar inte hennes.
    const { d } = await delen();
    h.inloggad = { id: DORIS, email: "doris@exempel.se" };
    await expect(DelforsaljningensHogarSida({ params: Promise.resolve({ deklaration: d.id }) })).rejects.toThrow(
      "NEXT_REDIRECT /export",
    );
  });

  it("svaren leder tillbaka till delforsaljningens hogar, och fragan ar besvarad", async () => {
    await seeda();
    const { d } = await delen();
    const adress = `/hogar/${d.id}`;
    const html = renderToStaticMarkup(
      (await SvaraForHogSida({ searchParams: Promise.resolve({ k: GAMMALT, d: d.id }) })) as ReactElement,
    );
    expect(html).toContain(`name="hogarna" value="${adress}"`);
    expect(bakat(html)).toBe(adress);
    const f = formular({ byggde_nytt: "ja", hogarna: adress }, [GAMMALT]);
    const svar = await lagg(f);
    expect(svar.nasta).toBe(adress);
    expect(kvittofragor((await delen()).d)).toEqual([]);
  });

  it("en hogaradress som inte ar en ger slutforsaljningens hogar", async () => {
    await seeda();
    const svar = await lagg(formular({ byggde_nytt: "ja", hogarna: "https://exempel.se/hogar" }, [GAMMALT]));
    expect(svar.nasta).toBe("/hogar");
    await seeda();
    const html = renderToStaticMarkup(
      (await SvaraForHogSida({ searchParams: Promise.resolve({ k: GAMMALT, d: "../projekt" }) })) as ReactElement,
    );
    expect(html).toContain('name="hogarna" value="/hogar"');
  });

  it("oversikten: tva forslag pa gang ger en rad var, med forsaljningens namn och ratt vag", async () => {
    await seeda();
    const { d } = await delen();
    const html = renderToStaticMarkup((await OversiktSida({ searchParams: Promise.resolve({}) })) as ReactElement);
    const rader = [...html.matchAll(/<a[^>]*data-fortsatt-forslaget="(del|slut)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({
      slag: m[1],
      href: m[0].match(/href="([^"]*)"/)?.[1],
      text: m[2].replace(/<[^>]+>/g, "|").replace(/\|+/g, "|"),
    }));
    expect(rader.map((r) => [r.slag, r.href])).toEqual([["del", `/hogar/${d.id}/valj`], ["slut", "/hogar/valj"]]);
    expect(rader[0].text).toContain(`|${deklarationensRubrik(d, true)}|${FORTSATT_SPARADE}|`);
    // Inga antal: raden ska inte bli en rakneverk over det som ar kvar.
    expect(html).not.toMatch(/fragor? kvar|kvar att sortera/);
  });
});

// Fynd 22 i testrundan 2026-12-21: vid en delad slutforsaljning visste
// delagaren inte om utgifterna var hela bostadens eller hennes del. De ar hela
// bostadens, och hon ser sin andel (CLAUDE.md, Deklarationerna). En
// delforsaljnings utgifter ar saljarens egna, och den texten ar oforandrad.
describe("hjälptexten till försäljningsutgifterna", () => {
  const hjalpFor = (d: Awaited<ReturnType<typeof hamtaDeklarationerna>>["deklarationer"][number], vy: Awaited<ReturnType<typeof hamtaDeklarationerna>>) => {
    const f = d.fragor.find((x) => x.nyckel === "utgifter");
    if (!f) throw new Error(`Frågan om försäljningsutgifter saknas i ${d.slag}`);
    const vag = svarsvagFor(d, vy)(f);
    if (vag.slag !== "utgifter") throw new Error(`Frågan leder till ${vag.slag}, inte till beloppsfältet`);
    return vag.hjalp;
  };

  it("slutförsäljningen i en delad bostad säger att beloppet gäller hela bostaden", async () => {
    await seeda();
    const vy = await hamtaDeklarationerna(X, ANNA, 50);
    const slut = vy.deklarationer.find((x) => x.slag === "slut");
    if (!slut) throw new Error("Slutförsäljningen finns inte");
    expect(hjalpFor(slut, vy)).toBe(UTGIFTER_HJALP_DELAD);
  });

  it("delförsäljningen behåller säljarens egen text", async () => {
    await seeda();
    const { vy, d } = await delen();
    expect(hjalpFor(d, vy)).toBe(UTGIFTER_HJALP);
  });
});
