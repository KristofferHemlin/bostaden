import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Att lagga kvitton i en hog (src/app/hogar/actions.ts) ska ge exakt
// samma databas och exakt samma deklaration som att skapa ett projekt med
// samma svar i projektflodet – utom projektets namn, som hogen tar ur
// kvittona. Bada korningarna startar fran samma rader, med samma id, och
// jamfors rad for rad och sedan som hela deklarationsvyn: underlaget, K5:s
// rutor, resultatet och fragorna.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  class Omdirigering extends Error {
    constructor(public url: string) {
      super(`NEXT_REDIRECT ${url}`);
    }
  }
  return { db: skapaFalskDatabas(), Omdirigering, inloggad: null as { id: string; email: string } | null };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new h.Omdirigering(url);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  // Fliken renderas i bostadens skarm med flikraden.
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
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }) },
  }),
}));

import { skapaProjekt } from "@/app/projekt/actions";
import { laggIHog, raknaInteMedKvittona } from "@/app/hogar/actions";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { renderToStaticMarkup } from "react-dom/server";
import HogarSida from "@/app/hogar/page";
import ValjKvittonSida from "@/app/hogar/valj/page";
import SvaraForHogSida from "@/app/hogar/svara/page";
import { writeFileSync } from "node:fs";

const ANNA = "a0000000-0000-4000-8000-0000000000e7";
const X = "b0000000-0000-4000-8000-0000000000e7";
const ROR = "c0000000-0000-4000-8000-0000000000e1";
const KAKEL = "c0000000-0000-4000-8000-0000000000e2";
const BLANDAT = "c0000000-0000-4000-8000-0000000000e3";
const ANDRA_BOSTADEN = "b0000000-0000-4000-8000-0000000000e8";
const FRAMMANDE = "c0000000-0000-4000-8000-0000000000e9";
const dag = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

async function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: dag(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  for (const id of [X, ANDRA_BOSTADEN]) {
    db.lagg("bostad", {
      id, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: dag("2019-06-01"),
      nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: false, skapad_at: dag("2019-06-01"),
    });
  }
  db.lagg("medlemskap", { id: "m1", anvandare_id: ANNA, bostad_id: X, agarandel: 100, skapad_at: dag("2019-06-01") });
  // Tre kvitton: ett med ROT, ett utan, ett med en privat rad.
  for (const [id, anteckning, belopp, rot, datum] of [
    [ROR, "Badrummet", 7_200_000, 1_200_000, "2024-03-01"],
    [KAKEL, "Badrummet", 4_800_000, 0, "2025-03-02"],
  ] as const) {
    db.lagg("kostnad", {
      id, bostad_id: X, leverantor: "Rörfirman", anteckning, totalbelopp: belopp, rot_utnyttjat: rot,
      dokumentdatum: dag(datum), betaldatum: dag(datum), skapad_at: dag(datum), skapad_av: ANNA,
    });
    db.lagg("kostnadsrad", { id: `${id}-r`, kostnad_id: id, artikel: anteckning, belopp, skapad_at: dag(datum) });
  }
  db.lagg("kostnad", {
    id: BLANDAT, bostad_id: X, leverantor: "Bauhaus", anteckning: null, totalbelopp: 1_000_000, rot_utnyttjat: 0,
    dokumentdatum: dag("2025-04-01"), betaldatum: dag("2025-04-01"), skapad_at: dag("2025-04-01"), skapad_av: ANNA,
  });
  db.lagg("kostnadsrad", { id: "rad-bostad", kostnad_id: BLANDAT, artikel: "Fog", belopp: 600_000, skapad_at: dag("2025-04-01") });
  db.lagg("kostnadsrad", { id: "rad-privat", kostnad_id: BLANDAT, artikel: "Grill", belopp: 400_000, skapad_at: dag("2025-04-01") });
  db.lagg("radfordelning", { id: "f-privat", kostnadsrad_id: "rad-privat", projekt_id: null, privat: true, andel: 1, skapad_at: dag("2025-04-01") });
  // Ett kvitto i en annan bostad, for avslagen.
  db.lagg("kostnad", {
    id: FRAMMANDE, bostad_id: ANDRA_BOSTADEN, leverantor: "Annan", anteckning: "Annat", totalbelopp: 500_000, rot_utnyttjat: 0,
    dokumentdatum: dag("2025-04-01"), betaldatum: dag("2025-04-01"), skapad_at: dag("2025-04-01"), skapad_av: ANNA,
  });
  db.lagg("kostnadsrad", { id: "rad-frammande", kostnad_id: FRAMMANDE, artikel: "Annat", belopp: 500_000, skapad_at: dag("2025-04-01") });
  await gorDeklarationenKlar(db, X, { kvitton: false });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

function formular(svar: Record<string, string>, kvitton: string[]): FormData {
  const f = new FormData();
  for (const k of kvitton) f.append("kostnad_ider", k);
  for (const [k, v] of Object.entries(svar)) f.set(k, v);
  return f;
}

/** Tabellerna och hela deklarationsvyn, med nya id utbytta sa att tva
 *  korningar kan jamforas. */
async function avlasning() {
  // Skicket vid forsaljningen, samma i bada korningarna, sa att
  // reparationsdelen raknas och syns i underlaget.
  for (const p of h.db.tabell("projekt")) p.skick_forsaljning ??= p.atgardstyp === "utbytt" ? 4 : null;
  const vy = await hamtaDeklarationerna(X, ANNA, 100);
  const tabeller = h.db.ogonblick();
  const nya = new Map<string, string>();
  for (const p of tabeller.projekt) nya.set(p.id as string, `P${nya.size}`);
  const text = JSON.stringify({ tabeller, vy }, (k, v) => {
    if (k === "skapad_at" || k === "andrad_at" || k === "uppdaterad_at") return undefined;
    if (v instanceof Map) return [...v.entries()];
    if (v instanceof Set) return [...v];
    if (typeof v === "bigint") return `${v}n`;
    return v;
  });
  let ut = text;
  for (const [id, ersatt] of nya) ut = ut.split(id).join(ersatt);
  // Radfordelningarnas egna id ar nya i bada korningarna.
  ut = ut.replace(/"id":"[0-9a-f-]{36}"/g, '"id":"NY"');
  return JSON.parse(ut);
}

const FALL: [string, Record<string, string>, string[]][] = [
  ["byggde nytt, alla tre kvittona", { byggde_nytt: "ja" }, [ROR, KAKEL, BLANDAT]],
  [
    "bytt mot battre, merkostnad och skick, med den privata raden",
    { byggde_nytt: "nej", andrade_planlosning: "nej", nytt_eller_bytt: "bytt", battre_eller_liknande: "battre", likvardigt_byte: "30 000", skick_forvarv: "1" },
    [ROR, KAKEL, BLANDAT],
  ],
  [
    "bytt mot liknande, forsakringsarende",
    { byggde_nytt: "nej", andrade_planlosning: "nej", nytt_eller_bytt: "bytt", battre_eller_liknande: "liknande", skick_forvarv: "2", forsakringsarende: "ja", forsakringsersattning: "20 000" },
    [ROR, KAKEL],
  ],
  ["nytt tillagg, ett kvitto, inget forsakringsarende", { byggde_nytt: "nej", andrade_planlosning: "nej", nytt_eller_bytt: "nytt", forsakringsarende: "nej" }, [KAKEL]],
  ["andrad planlosning", { byggde_nytt: "nej", andrade_planlosning: "ja" }, [ROR]],
];

beforeEach(seeda);

// Ett sparat svar leder vidare med en omdirigering fran servern, inte med ett
// svar som flodet sedan skickar vidare pa: sidan /hogar/svara renderas om i
// samma svar, och dess egen omdirigering till hogarna (kvittot ar inte
// osorterat langre) hann fore, sa att fragorna om bostaden aldrig kom (fynd 1,
// testrundan 2026-12-21). Ett fel kommer fortfarande som ett svar.
async function lagg(f: FormData): Promise<{ fel?: string; nasta?: string; omdirigerad?: boolean }> {
  try {
    return await laggIHog({}, f);
  } catch (fel) {
    if (fel instanceof h.Omdirigering) return { nasta: fel.url, omdirigerad: true };
    throw fel;
  }
}

describe("en hog ger samma rader och samma deklaration som ett projekt", () => {
  it.each(FALL)("%s", async (_namn, svar, kvitton) => {
    const viaProjekt = await skapaProjekt({}, formular({ ...svar, namn: "Projektets namn" }, kvitton));
    expect(viaProjekt.fel).toBeUndefined();
    expect(h.db.tabell("projekt")).toHaveLength(1);
    const fore = await avlasning();

    await seeda();
    const viaHog = await lagg(formular(svar, kvitton));
    expect(viaHog.fel).toBeUndefined();
    expect(viaHog).toEqual({ nasta: "/hogar", omdirigerad: true });
    // Namnet ar det enda som far skilja; det provas for sig nedan. Har satts
    // det till projektflodets, sa att resten jamfors.
    const projekt = h.db.tabell("projekt");
    expect(projekt).toHaveLength(1);
    expect(projekt[0]!.namn).not.toBe("Projektets namn");
    projekt[0]!.namn = "Projektets namn";
    const efter = await avlasning();

    // Forutsattningen: svaret syns i underlaget, annars bevisar likheten
    // ingenting. Projektet har en rad med ett belopp over noll.
    expect(JSON.stringify(fore.vy.underlag.indata.projekt)).toContain('"id":"P0"');
    expect(fore.tabeller.radfordelning.filter((f: { projekt_id: string | null }) => f.projekt_id === "P0").length).toBeGreaterThan(0);
    expect(efter).toEqual(fore);
  });

  it("det första bytet leder till frågorna om bostaden, med en omdirigering från servern", async () => {
    const bostad = h.db.tabell("bostad").find((b) => b.id === X)!;
    bostad.nybyggd_vid_forvarv = null;
    bostad.ombildning_fran_hyresratt = null;
    const svar = await lagg(formular({ byggde_nytt: "nej", andrade_planlosning: "nej", nytt_eller_bytt: "bytt", battre_eller_liknande: "liknande", skick_forvarv: "3", forsakringsarende: "nej" }, [ROR]));
    expect(svar).toEqual({ nasta: "/bostaden/fragor?fran=projekt", omdirigerad: true });
    expect(h.db.tabell("projekt")).toHaveLength(1);
  });

  // Steget "Vad rörde arbetet?" i sorteringen (förslag A, valt av Kristoffer
  // 2026-12-26): svaret sparas på arbetet och ändrar ingen beräkning.
  it("svaret på vad arbetet rörde sparas på arbetet, och deklarationen blir densamma", async () => {
    const bytt = { byggde_nytt: "nej", andrade_planlosning: "nej", nytt_eller_bytt: "bytt", battre_eller_liknande: "liknande", skick_forvarv: "1", forsakringsarende: "nej" };
    await lagg(formular(bytt, [ROR, KAKEL]));
    expect(h.db.tabell("projekt_bostadsdel")).toEqual([]);
    const utan = await avlasning();

    await seeda();
    const f = formular({ ...bytt, bostadsdel_fragad: "1" }, [ROR, KAKEL]);
    f.append("bostadsdel", "BADRUM");
    f.append("bostadsdel", "VVS");
    await lagg(f);
    const delar = h.db.tabell("projekt_bostadsdel").map((d) => d.del).sort();
    expect(delar).toEqual(["BADRUM", "VVS"]);
    const med = await avlasning();

    // Förutsättningen: arbetet har en reparationsdel i underlaget, så att
    // ett svar som påverkade beräkningen hade synts här.
    expect(JSON.stringify(utan.vy.underlag.indata.projekt)).toContain('"atgardstyp":"utbytt"');
    expect(med.tabeller.projekt_bostadsdel).toHaveLength(2);
    expect(med.vy).toEqual(utan.vy);
  });

  it("namnet kommer ur kvittonas Vad gällde det?", async () => {
    await lagg(formular({ byggde_nytt: "ja" }, [ROR, KAKEL]));
    expect(h.db.tabell("projekt")[0]!.namn).toBe("Badrummet");
  });

  // Testrundan 2026-12-21: namnet bytte skepnad mellan sorteringen och
  // arbetets sida (Kristoffer 2026-12-23).
  it("ett namn hon skrev under Byt namn sparas, och ett tomt ger förslaget", async () => {
    await lagg(formular({ byggde_nytt: "ja", namn: "  Nytt   badrum " }, [ROR, KAKEL]));
    expect(h.db.tabell("projekt")[0]!.namn).toBe("Nytt badrum");
    await seeda();
    await lagg(formular({ byggde_nytt: "ja", namn: "   " }, [ROR, KAKEL]));
    expect(h.db.tabell("projekt")[0]!.namn).toBe("Badrummet");
  });

  it("flödet får det namn som sparas om hon inte byter det", async () => {
    // Olika anteckningar, så att ordningen avgör förslaget: det äldsta kvittot.
    h.db.tabell("kostnad").find((k) => k.id === KAKEL)!.anteckning = "Kakel i duschen";
    const vy = (await SvaraForHogSida({ searchParams: Promise.resolve({ k: [KAKEL, ROR] }) })) as {
      props: { children: { props: { namnForslag: string } } };
    };
    const forslag = vy.props.children.props.namnForslag;
    await lagg(formular({ byggde_nytt: "ja" }, [KAKEL, ROR]));
    expect(forslag).toBe(h.db.tabell("projekt")[0]!.namn);
    expect(forslag).toBe("Badrummet");
  });

  it("utan anteckning: leverantoren", async () => {
    await lagg(formular({ byggde_nytt: "ja" }, [BLANDAT]));
    expect(h.db.tabell("projekt")[0]!.namn).toBe("Bauhaus");
  });

  it("ett kvitto fran en annan bostad avvisas och ingenting skapas", async () => {
    const fore = h.db.ogonblick();
    const r = await lagg(formular({ byggde_nytt: "ja" }, [ROR, FRAMMANDE]));
    expect(r.omdirigerad).toBeUndefined();
    expect(r.fel).toBe("Ett av kvittona hittades inte. Ladda om sidan och välj igen.");
    expect(h.db.ogonblick()).toEqual(fore);
  });

  it("ett kvitto som redan ligger i en hog avvisas och ingenting skapas", async () => {
    await lagg(formular({ byggde_nytt: "ja" }, [KAKEL]));
    const fore = h.db.ogonblick();
    const r = await lagg(formular({ byggde_nytt: "ja" }, [ROR, KAKEL]));
    expect(r.fel).toBe("Ett av kvittona hann ändras. Ladda om sidan och välj igen.");
    expect(h.db.ogonblick()).toEqual(fore);
  });

  // Fran kvittots sida (+ Ett nytt projekt) leder svaret tillbaka dit, som
  // projektflodet gjorde (beslutat av Kristoffer 2026-12-16). Bara appens
  // egna adresser godtas, eftersom vardet styr en omdirigering.
  it("fran kvittots sida leder svaret dit, och en frammande adress till hogarna", async () => {
    const kvittot = `/kostnad/${ROR}`;
    expect((await lagg(formular({ byggde_nytt: "ja", hogarna: kvittot }, [ROR]))).nasta).toBe(kvittot);
    for (const frammande of ["https://exempel.se", "//exempel.se", `${kvittot}/../../projekt`, "/kostnad/inte-ett-id", "/projekt"]) {
      await seeda();
      expect((await lagg(formular({ byggde_nytt: "ja", hogarna: frammande }, [ROR]))).nasta, frammande).toBe("/hogar");
    }
  });

  it("utan valda kvitton skapas ingenting", async () => {
    const fore = h.db.ogonblick();
    expect(await lagg(formular({ byggde_nytt: "ja" }, []))).toEqual({ fel: "Välj minst ett kvitto." });
    expect(h.db.ogonblick()).toEqual(fore);
  });
});

describe("det hör inte till bostaden", () => {
  const svaret = (id: string) => h.db.tabell("kostnad").find((k) => k.id === id)!.raknas_inte_med;

  it("satter Räkna inte med pa varje valt kvitto och inget annat", async () => {
    const r = await raknaInteMedKvittona({}, formular({}, [ROR, BLANDAT]));
    expect(r).toEqual({ klar: true });
    expect(svaret(ROR)).toBe(true);
    expect(svaret(BLANDAT)).toBe(true);
    expect(svaret(KAKEL) ?? null).toBeNull();
  });

  it("ett kvitto i en annan bostad avvisas, och inget av de valda andras", async () => {
    const fore = h.db.ogonblick();
    const r = await raknaInteMedKvittona({}, formular({}, [ROR, FRAMMANDE]));
    expect(r.fel).toBe("Ett av kvittona hann ändras. Ladda om sidan och välj igen.");
    expect(h.db.ogonblick()).toEqual(fore);
  });

  it("ett kvitto som redan ligger i en hog avvisas", async () => {
    await lagg(formular({ byggde_nytt: "ja" }, [KAKEL]));
    const fore = h.db.ogonblick();
    const r = await raknaInteMedKvittona({}, formular({}, [ROR, KAKEL]));
    expect(r.fel).toBe("Ett av kvittona hann ändras. Ladda om sidan och välj igen.");
    expect(h.db.ogonblick()).toEqual(fore);
  });
});

describe("listan Kvittona i högar", () => {
  const ren = (html: string) =>
    html.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/\|+/g, "|");
  async function listan() {
    const html = renderToStaticMarkup(await HogarSida());
    if (process.env.HOGAR_HTML) writeFileSync(process.env.HOGAR_HTML, html);
    return { html, text: ren(html) };
  }
  async function valet() {
    const html = renderToStaticMarkup(await ValjKvittonSida());
    return { html, text: ren(html) };
  }

  it("osorterade kvitton att valja, hogarna och Räknas inte, var for sig", async () => {
    await lagg(formular({ byggde_nytt: "ja" }, [ROR]));
    await raknaInteMedKvittona({}, formular({}, [BLANDAT]));
    const { html, text } = await listan();
    // Raden overst: ett kvitto utan hog, och knappen till valet.
    expect(text).toContain("|1 kvitto är inte sorterat.|Det räknas inte med förrän det är sorterat.|Sortera|");
    expect(html).toMatch(/<a[^>]*href="\/hogar\/valj"[^>]*>Sortera<\/a>/);
    // Valet: bara kakelkvittot.
    const v = await valet();
    expect(v.text).toContain("|Att sortera · 1|");
    expect(v.text).toContain("|Badrummet|");
    expect(v.text).not.toContain("Bauhaus");
    // Listan: hogen med vad den raknas som, och Räknas inte med det
    // blandade kvittot och dess belopp.
    expect(text).toMatch(/\|Förbättring\|Badrummet\|[0-9–]+\|/);
    expect(text).toContain("|Räknas inte|Bauhaus|10 000 kr|");
    // Ocksa efter forsaljningen hor hogarna till fliken Kvitton (fliken
    // Högar togs bort 2026-12-21), inte ett steg med Stäng tillbaka till
    // deklarationen.
    expect(html).toMatch(/<a[^>]*href="\/kostnad"[^>]*aria-current="page"|<a[^>]*aria-current="page"[^>]*href="\/kostnad"/);
  });

  it("utan nagot kvar: alla kvitton ligger i en hög", async () => {
    await lagg(formular({ byggde_nytt: "ja" }, [ROR, KAKEL]));
    await raknaInteMedKvittona({}, formular({}, [BLANDAT]));
    const { text } = await listan();
    // Bara listan: ingen rad om kvitton utan hog, och ingen knapp.
    expect(text).toMatch(/\|Förbättring\|Badrummet\|[0-9–]+\|/);
    expect(text).not.toContain("är inte sorter");
    expect(text).not.toContain("|Sortera|");
  });

  // Alternativ C (2026-12-21): sidan ar en lista over hogarna. Raden overst
  // med den orange knappen finns bara nar kvitton saknar hog, och valet av
  // kvitton ar en egen skarm.
  it("en orange knapp när kvitton saknar hög, ingen när alla ligger i en", async () => {
    const orange = (html: string) => (html.match(/class="[^"]*\bbg-accent\b[^"]*"[^>]*>Sortera</g) ?? []).length;
    const fore = await listan();
    expect(fore.text).toContain("|3 kvitton är inte sorterade.|");
    expect(orange(fore.html)).toBe(1);
    await lagg(formular({ byggde_nytt: "ja" }, [ROR, KAKEL, BLANDAT]));
    const efter = await listan();
    expect(efter.text).not.toContain("är inte sorter");
    expect(orange(efter.html)).toBe(0);
  });

  it("valet av kvitton leder till högarna när inget kvitto är kvar att välja", async () => {
    await lagg(formular({ byggde_nytt: "ja" }, [ROR, KAKEL, BLANDAT]));
    await expect(ValjKvittonSida()).rejects.toThrow("NEXT_REDIRECT /hogar");
  });

  it("utan högar och utan kvitton att välja säger sidan var högarna kommer att stå", async () => {
    await raknaInteMedKvittona({}, formular({}, [ROR, KAKEL, BLANDAT]));
    const { text } = await listan();
    expect(text).toContain("|Här står kvittona när du sorterat dem.|");
    expect(text).toContain("|Räknas inte|");
    expect(text).not.toContain("är inte sorter");
  });

  // Hogarna ersatte fliken Projekt 2026-12-21 (beslutat av Kristoffer,
  // alternativ A): de gar att anvanda fore forsaljningen.
  it("en osald bostad har sina hogar i fliken: att sortera, i en hög och Räknas inte", async () => {
    h.db.tabell("bostad").find((b) => b.id === X)!.forsaljningsdatum = null;
    await lagg(formular({ byggde_nytt: "ja" }, [ROR]));
    await raknaInteMedKvittona({}, formular({}, [BLANDAT]));
    const { html, text } = await listan();
    expect(text).toContain("|1 kvitto är inte sorterat.|");
    const v = await valet();
    expect(v.text).toContain("|Att sortera · 1|");
    expect(v.text).toContain("|Badrummet|");
    expect(v.text).not.toContain("Bauhaus");
    expect(text).toMatch(/\|Förbättring\|Badrummet\|[0-9–]+\|/);
    expect(text).toContain("|Räknas inte|Bauhaus|10 000 kr|");
    // Fliken, inte ett steg i deklarationen: flikraden med Kvitton aktiv,
    // och ingen Stäng tillbaka till en deklaration som inte finns.
    expect(html).toMatch(/<a[^>]*href="\/kostnad"[^>]*aria-current="page"|<a[^>]*aria-current="page"[^>]*href="\/kostnad"/);
    expect(text).not.toContain("|Stäng|");
  });
});
