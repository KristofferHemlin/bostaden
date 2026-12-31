// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

// Frågan om första ägaren efter det första bytet (CLAUDE.md, Skickskalan,
// beslutat 2026-12-03; docs/design.md, "Frågorna ligger på en egen sida").
//
//   * Ett projekt som sparas med svaret att något byttes ut leder till Frågor
//     om bostaden när bostadens frågor är obesvarade – när det skapas och när
//     det ändras till ett byte.
//   * Är frågorna besvarade, eller är projektet inget byte, leder sparandet
//     dit det alltid lett.
//   * Projektet är sparat innan frågan ställs.
//   * Efter svaret leder sidan dit sparandet annars hade lett, och ett okänt
//     värde eller en annan bostads projekt styr ingen omdirigering.
//
// Provat mot en falsk databas som tolkar `where` på riktigt.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  class Omdirigering extends Error {
    constructor(public url: string) {
      super(`NEXT_REDIRECT ${url}`);
    }
  }
  return { db: skapaFalskDatabas({ forslagForAlla: true }), Omdirigering, bostadId: "", anvandareId: "" };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("@/lib/session", () => ({
  kravBostad: vi.fn(async () => ({ anvandareId: h.anvandareId, bostadId: h.bostadId, agarandel: 100 })),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new h.Omdirigering(url);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/bostaden/fragor",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));

import { renderToStaticMarkup } from "react-dom/server";
import { redigeraProjekt, skapaProjekt } from "@/app/projekt/actions";
import { sparaFragorOmBostaden } from "@/app/bostaden/fragor/actions";
import FragorSida from "@/app/bostaden/fragor/page";

const ANNA = "a0000000-0000-4000-8000-0000000000f1";
const BOSTAD = "b0000000-0000-4000-8000-0000000000f1";
const ANNAN_BOSTAD = "b0000000-0000-4000-8000-0000000000f2";
const ANNANS_PROJEKT = "c0000000-0000-4000-8000-0000000000f2";
const GOLVET = "c0000000-0000-4000-8000-0000000000f1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const FRAGORNA = "/bostaden/fragor?fran=projekt";

function seeda(bostad: {
  upplatelseform?: "bostadsratt" | "fastighet";
  nybyggd?: boolean | null;
  ombildning?: boolean | null;
} = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: BOSTAD, adress: "Kvarnvägen 3", upplatelseform: bostad.upplatelseform ?? "bostadsratt",
    inkopsdatum: datum("2021-03-01"),
    nybyggd_vid_forvarv: bostad.nybyggd === undefined ? null : bostad.nybyggd,
    ombildning_fran_hyresratt: bostad.ombildning ?? null,
  });
  db.lagg("bostad", {
    id: ANNAN_BOSTAD, adress: "Lillgatan 2", upplatelseform: "fastighet",
    inkopsdatum: datum("2020-01-01"), nybyggd_vid_forvarv: null,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: BOSTAD, agarandel: 100 });
  // Ett nytt golv, en grundförbättring – ändras till ett byte i proven nedan.
  db.lagg("projekt", { id: GOLVET, bostad_id: BOSTAD, namn: "Nytt golv", ar: 2024, atgardstyp: "nytt_tillagg", klassificerad_av: ANNA });
  db.lagg("projekt", { id: ANNANS_PROJEKT, bostad_id: ANNAN_BOSTAD, namn: "Taket", ar: 2024, atgardstyp: "utbytt", battre_kvalitet: false, skick_forvarv: 2 });
  h.bostadId = BOSTAD;
  h.anvandareId = ANNA;
}

function formular(f: Record<string, string>): FormData {
  const data = new FormData();
  for (const [k, v] of Object.entries(f)) data.set(k, v);
  data.set("bostadsdel_fragad", "1");
  return data;
}

const BYTE = {
  namn: "Måla sovrummet",
  byggde_nytt: "nej",
  andrade_planlosning: "nej",
  nytt_eller_bytt: "bytt",
  battre_eller_liknande: "liknande",
  skick_forvarv: "1",
};
const NYTT = { namn: "Ny altan", byggde_nytt: "ja" };

const nyaProjekt = () => h.db.tabell("projekt").filter((p) => p.id !== GOLVET && p.id !== ANNANS_PROJEKT);

beforeEach(() => seeda());

describe("att skapa ett projekt", () => {
  it("ett byte med obesvarade frågor leder till Frågor om bostaden – projektet är sparat redan", async () => {
    const svar = await skapaProjekt({}, formular(BYTE));
    const [p] = nyaProjekt();
    expect(p).toMatchObject({ namn: "Måla sovrummet", atgardstyp: "utbytt" });
    expect(svar).toEqual({ skapat: p.id, nasta: FRAGORNA });
  });

  it("ett byte när frågorna är besvarade leder till högarna – de ställs inte igen", async () => {
    seeda({ nybyggd: false });
    const svar = await skapaProjekt({}, formular(BYTE));
    expect(svar).toEqual({ skapat: nyaProjekt()[0].id, nasta: "/hogar" });
  });

  it("något nytt leder till högarna, också med obesvarade frågor", async () => {
    const svar = await skapaProjekt({}, formular(NYTT));
    expect(svar).toEqual({ skapat: nyaProjekt()[0].id, nasta: "/hogar" });
  });

  it("en bostadsrätt med första ägaren ja men ombildningen obesvarad är inte besvarad", async () => {
    seeda({ nybyggd: true, ombildning: null });
    expect((await skapaProjekt({}, formular(BYTE))).nasta).toBe(FRAGORNA);
    seeda({ nybyggd: true, ombildning: false });
    expect((await skapaProjekt({}, formular(BYTE))).nasta).toBe("/hogar");
  });

  it("en fastighet med första ägaren ja är besvarad – ombildningen ställs inte där", async () => {
    seeda({ upplatelseform: "fastighet", nybyggd: true, ombildning: null });
    expect((await skapaProjekt({}, formular(BYTE))).nasta).toBe("/hogar");
  });

  it("ett avvisat svar sparar inget och leder ingenstans", async () => {
    const svar = await skapaProjekt({}, formular({ ...BYTE, skick_forvarv: "" }));
    expect(svar.skapat).toBeUndefined();
    expect(svar.nasta).toBeUndefined();
    expect(nyaProjekt()).toEqual([]);
  });
});

describe("att ändra ett projekt till ett byte", () => {
  const andring = () => formular({ ...BYTE, projekt_id: GOLVET });

  it("med obesvarade frågor leder sparandet till frågorna, med projektet – ändringen är sparad", async () => {
    await expect(redigeraProjekt({}, andring())).rejects.toThrow(
      `NEXT_REDIRECT /bostaden/fragor?fran=projekt&projekt=${GOLVET}`,
    );
    expect(h.db.tabell("projekt").find((p) => p.id === GOLVET)).toMatchObject({ atgardstyp: "utbytt", skick_forvarv: 1 });
  });

  it("med besvarade frågor leder det till projektets sida, som förut", async () => {
    seeda({ nybyggd: false });
    await expect(redigeraProjekt({}, andring())).rejects.toThrow(`NEXT_REDIRECT /projekt/${GOLVET}`);
  });

  it("en ändring som inte är ett byte leder till projektets sida", async () => {
    await expect(redigeraProjekt({}, formular({ ...NYTT, projekt_id: GOLVET }))).rejects.toThrow(
      `NEXT_REDIRECT /projekt/${GOLVET}`,
    );
  });
});

describe("efter svaret", () => {
  function svara(nasta: string): FormData {
    const f = new FormData();
    f.set("forsta_agare", "nej");
    f.set("nasta", nasta);
    return f;
  }

  it("efter ett skapat projekt: högarna, och svaret är sparat", async () => {
    await expect(sparaFragorOmBostaden({}, svara("projekt"))).rejects.toThrow("NEXT_REDIRECT /hogar");
    expect(h.db.tabell("bostad").find((b) => b.id === BOSTAD)!.nybyggd_vid_forvarv).toBe(false);
  });

  it("efter ett ändrat projekt: projektets sida", async () => {
    await expect(sparaFragorOmBostaden({}, svara(`projekt/${GOLVET}`))).rejects.toThrow(
      `NEXT_REDIRECT /projekt/${GOLVET}`,
    );
  });

  it("en annan bostads projekt ger högarna, aldrig dess sida", async () => {
    await expect(sparaFragorOmBostaden({}, svara(`projekt/${ANNANS_PROJEKT}`))).rejects.toThrow(
      /^NEXT_REDIRECT \/hogar$/,
    );
  });

  it("ett okänt värde efter projekt/ styr ingenting – en osåld bostad går till underlaget", async () => {
    await expect(sparaFragorOmBostaden({}, svara("projekt/../../export"))).rejects.toThrow(
      /^NEXT_REDIRECT \/export$/,
    );
  });
});

describe("sidan efter ett projekt", () => {
  const sida = async (sok: Record<string, string>) => {
    const div = document.createElement("div");
    div.innerHTML = renderToStaticMarkup(await FragorSida({ searchParams: Promise.resolve(sok) }));
    return div;
  };
  const nastaI = (div: HTMLElement) =>
    div.querySelector<HTMLInputElement>('input[name="nasta"]')?.value ?? null;
  const bakLank = (div: HTMLElement) => [...div.querySelectorAll("a")].find((a) => a.textContent?.includes("Kvitton"));

  // Frågan hör till deklarationsförslaget (CLAUDE.md, 2026-12-31): bostaden är såld.
  const salj = () => {
    h.db.tabell("bostad").find((b) => b.id === BOSTAD)!.forsaljningsdatum = datum("2026-05-04");
  };

  it("på en osåld bostad ställs frågan inte: sidan leder till arbetet eller kvittolistan", async () => {
    await expect(sida({ fran: "projekt", projekt: GOLVET })).rejects.toThrow(`NEXT_REDIRECT /projekt/${GOLVET}`);
    await expect(sida({ fran: "projekt" })).rejects.toThrow("NEXT_REDIRECT /kostnad");
  });

  it("bakåtlänken heter Kvitton och leder till kvittolistan (fliken Högar togs bort 2026-12-21)", async () => {
    salj();
    const div = await sida({ fran: "projekt" });
    expect(bakLank(div)?.getAttribute("href")).toBe("/kostnad");
    expect(nastaI(div)).toBe("projekt");
  });

  it("med bostadens projekt leder svaret till det, med en annan bostads till listan", async () => {
    salj();
    expect(nastaI(await sida({ fran: "projekt", projekt: GOLVET }))).toBe(`projekt/${GOLVET}`);
    expect(nastaI(await sida({ fran: "projekt", projekt: ANNANS_PROJEKT }))).toBe("projekt");
    expect(nastaI(await sida({ fran: "projekt", projekt: "inte-ett-id" }))).toBe("projekt");
  });
});

// Vägen tillbaka efter sparandet (CLAUDE.md, "Kvittona efter försäljningen";
// beslutat av Kristoffer 2026-12-16: "vi måste hålla detta enkelt för
// användaren"). Ett nytt projekt från kvittots sida leder tillbaka till
// kvittot, och från deklarationens fråga tillbaka till frågan – både ett nytt
// projekt och ett som väntade på sina frågor. Värdet kommer ur adressfältet
// och styr en omdirigering, så bara appens egna sidor godtas
// (src/lib/tillbaka.ts).
describe("vägen tillbaka efter sparandet", () => {
  const KVITTOT = "/kostnad/d0000000-0000-4000-8000-0000000000f1";
  const FRAGAN = "/export/svara/forsaljning?av=3";
  const FRAMMANDE = [
    "https://exempel.se/kostnad/d0000000-0000-4000-8000-0000000000f1",
    "//exempel.se",
    "/kostnad/d0000000-0000-4000-8000-0000000000f1/../../projekt",
    "/kostnad/inte-ett-id",
    "/kostnad/d0000000-0000-4000-8000-0000000000f1?x=1",
    "/projekt",
    "javascript:alert(1)",
  ];

  it("ett nytt projekt från kvittots sida eller från frågan leder tillbaka dit", async () => {
    seeda({ nybyggd: false });
    for (const tillbaka of [KVITTOT, FRAGAN, "/export/forsaljning"]) {
      expect((await skapaProjekt({}, formular({ ...NYTT, tillbaka }))).nasta, tillbaka).toBe(tillbaka);
    }
  });

  it("en främmande adress styr ingenting – sparandet leder till högarna", async () => {
    seeda({ nybyggd: false });
    for (const tillbaka of FRAMMANDE) {
      expect((await skapaProjekt({}, formular({ ...NYTT, tillbaka }))).nasta, tillbaka).toBe("/hogar");
    }
  });

  it("bostadsfrågorna går före vägen tillbaka", async () => {
    expect((await skapaProjekt({}, formular({ ...BYTE, tillbaka: KVITTOT }))).nasta).toBe(FRAGORNA);
  });

  it("ett projekt som väntade, sparat från deklarationens fråga, leder tillbaka till frågan", async () => {
    seeda({ nybyggd: false });
    await expect(redigeraProjekt({}, formular({ ...NYTT, projekt_id: GOLVET, tillbaka: FRAGAN }))).rejects.toThrow(
      `NEXT_REDIRECT ${FRAGAN}`,
    );
  });

  it("redigeringen godtar bara en deklarations adress – kvittots sida och främmande adresser leder till projektet", async () => {
    seeda({ nybyggd: false });
    for (const tillbaka of [KVITTOT, ...FRAMMANDE]) {
      await expect(
        redigeraProjekt({}, formular({ ...NYTT, projekt_id: GOLVET, tillbaka })),
        tillbaka,
      ).rejects.toThrow(new RegExp(`^NEXT_REDIRECT /projekt/${GOLVET}$`));
    }
  });
});
