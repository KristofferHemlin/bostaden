// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";

// Inställningssidan i ny form (docs/design.md, "Inställningssidan, ny form",
// beslutat av Kristoffer 2026-12-14). Sidan renderas som servern gör den, mot
// den falska databasen, och lydelserna läses ur tabellen i design.md inne i
// varje prov. Formen på det som visas – vad som står, i vilket element och i
// vilken ordning – prövas här; att etikettkolumnen på datorn är en kolumn mäts
// i Chrome (tester/installningar-ny-form-layout.test.ts).

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas(), inloggad: null as { id: string; email: string } | null };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/installningar",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "bostad.test" }) }));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({ auth: { getUser: async () => ({ data: { user: h.inloggad } }) } }),
}));
vi.mock("@/lib/lagring/klient", () => ({ BILAGOR_BUCKET: "bilagor", bilagelager: () => ({}), lagringsklient: () => ({}) }));
vi.mock("@/lib/dokumentavlasning/analysera", () => ({ analyseraDokumentbuffert: vi.fn() }));

import { renderToStaticMarkup } from "react-dom/server";
import InstallningarSida from "@/app/installningar/page";
import { PRIMARKNAPP_KLASS } from "@/components/skarm";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

const ANNA = "a0000000-0000-4000-8000-0000000001a1";
const DORIS = "a0000000-0000-4000-8000-0000000001a2";
const X = "b0000000-0000-4000-8000-0000000001a1";
const INBJUDAN = "c0000000-0000-4000-8000-0000000001a1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** Citatet i tabellraden, med {platshållare} kvar. */
function lydelse(rad: string): string {
  const m = lydelseITabellrad(lasDesign(), rad).match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat`);
  return m[1];
}

function bostad(extra: Record<string, unknown> = {}) {
  h.db.lagg("bostad", {
    id: X, adress: "Kvarnvägen 3", upplatelseform: "fastighet", tilltradesdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false, kopeskilling: 300_000_000n, kopkostnader: 2_000_000n, ...extra,
  });
}

beforeEach(() => {
  h.db.nollstall();
  for (const r of REGELPARAMETRAR) h.db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  h.db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  h.db.lagg("anvandare", { id: DORIS, epost: "doris@exempel.se" });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
});

/** Anna köpte 2019 och sålde hälften till Doris 2024 – samma fall som
 *  tester/installningar-kopet.test.ts. */
function delad(andelar: [number, number] = [50, 50]) {
  bostad();
  h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: andelar[0] });
  h.db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: andelar[1] });
  h.db.lagg("inbjudan", { id: INBJUDAN, bostad_id: X, epost: "doris@exempel.se", inbjuden_av: ANNA, agarandel: 50, status: "accepterad" });
  h.db.lagg("agarperiod", { bostad_id: X, anvandare_id: ANNA, fran: datum("2019-06-01"), andel: 100, forvarvssatt: "samma_dag" });
  h.db.lagg("agarperiod", { bostad_id: X, anvandare_id: ANNA, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "salde_del" });
  h.db.lagg("agarperiod", {
    bostad_id: X, anvandare_id: DORIS, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "kop",
    inkopspris: 150_000_000n, kopkostnader: 750_000n,
  });
}

async function sidan(): Promise<Document> {
  const html = renderToStaticMarkup((await InstallningarSida({ searchParams: Promise.resolve({}) })) as Parameters<typeof renderToStaticMarkup>[0]);
  return new DOMParser().parseFromString(html.replace(/[\u00a0\u202f]/g, " "), "text/html");
}

const text = (e: Element | null | undefined) => e?.textContent?.trim() ?? "";

/** Raden med etiketten, som element. Faller med namn när den inte finns. */
function rad(doc: Document, etikett: string): Element {
  const r = [...doc.querySelectorAll("[data-rad]")].find((d) => text(d.children[0]) === etikett);
  if (!r) throw new Error(`sidan saknar raden ${etikett}`);
  return r;
}

/** Personraden med adressen, och raden under den. */
function person(doc: Document, namn: string): { andel: string; under: string } {
  const p = [...doc.querySelectorAll("[data-person]")].find((d) => text(d.querySelector(":scope > div > div > span")) === namn);
  if (!p) throw new Error(`kortet Tillgång saknar ${namn}`);
  const kolumn = p.querySelector(":scope > div")!;
  return { andel: text(kolumn.children[0]?.children[1]), under: text(kolumn.children[1]) };
}

describe("rubriken säger vilken bostad sidan gäller", () => {
  it("raden under Inställningar är Gäller och adressen", async () => {
    bostad();
    h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
    const doc = await sidan();
    const h1 = [...doc.querySelectorAll("h1")].find((e) => text(e) === "Inställningar");
    expect(h1, "förutsättningen: rubriken finns").toBeTruthy();
    expect(text(doc.querySelector("[data-galler]"))).toBe(lydelse("Raden under rubriken").replace("{adress}", "Kvarnvägen 3"));
    // Under rubriken, före korten.
    expect(h1!.compareDocumentPosition(doc.querySelector("[data-galler]")!) & 4).toBeTruthy();
  });
});

describe("en såld bostad säger det överst", () => {
  it("den gröna raden har datumet i fetstil och meningen, leder till Deklaration och står före korten", async () => {
    bostad({ forsaljningsdatum: datum("2026-05-01"), forsaljningspris: 400_000_000n });
    h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
    const doc = await sidan();
    const gron = doc.querySelector("[data-sald-rad]");
    expect(gron?.tagName).toBe("A");
    expect(gron?.getAttribute("href")).toBe("/export");
    expect(text(gron?.querySelector("b"))).toBe(lydelse("Den gröna raden, fetstil").replace("{datum}", "2026-05-01"));
    expect(text(gron?.querySelector("b")?.parentElement)).toBe(
      `${lydelse("Den gröna raden, fetstil").replace("{datum}", "2026-05-01")} ${lydelse("Den gröna raden, efter datumet")}`,
    );
    expect(gron!.className).toContain("bg-bg-klart");
    expect(gron!.className).toContain("text-text-klart");
    const bostadenRubrik = [...doc.querySelectorAll("h2")].find((e) => text(e) === "Bostaden")!;
    expect(gron!.compareDocumentPosition(bostadenRubrik) & 4, "raden står före korten").toBeTruthy();
    expect(text(rad(doc, "Upplåtelseform").children[2])).toBe(lydelse("Under upplåtelseformen efter försäljningen"));
  });

  it("en osåld bostad har varken raden eller låsningen", async () => {
    bostad();
    h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
    const doc = await sidan();
    expect(doc.querySelector("[data-sald-rad]")).toBeNull();
    expect(rad(doc, "Upplåtelseform").children).toHaveLength(2);
  });
});

describe("Inte angiven har en frågas form, Inte ifyllt är dämpat", () => {
  it("köpeskillingen och ägarandelen väntar, storleken gör det inte", async () => {
    bostad({ kopeskilling: null });
    h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: null });
    const doc = await sidan();
    for (const etikett of ["Köpeskilling", "Ägarandel"]) {
      const r = rad(doc, etikett);
      expect(text(r.children[1]), etikett).toBe("Inte angiven");
      expect(r.hasAttribute("data-vantar"), etikett).toBe(true);
      expect(r.children[1].className, etikett).toContain("text-accent-mork");
      expect(r.children[1].className, etikett).toContain("font-medium");
      expect(r.children[1].className, etikett).toContain("before:bg-accent");
    }
    const storlek = rad(doc, "Storlek");
    expect(text(storlek.children[1])).toBe("Inte ifyllt");
    expect(storlek.hasAttribute("data-vantar")).toBe(false);
    expect(storlek.children[1].className).toContain("text-text-sekundar");
  });

  it("ett angivet värde har ingen prick", async () => {
    bostad();
    h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
    const doc = await sidan();
    expect(rad(doc, "Köpeskilling").hasAttribute("data-vantar")).toBe(false);
    expect(rad(doc, "Ägarandel").hasAttribute("data-vantar")).toBe(false);
  });
});

describe("andelar över 100 %", () => {
  it("står i en ruta med första meningen i fetstil, och Ägarandel får frågans form", async () => {
    delad([60, 70]);
    const doc = await sidan();
    const ruta = doc.querySelector("[data-andelar-gar-inte-ihop]");
    expect(ruta, "rutan finns").toBeTruthy();
    expect(ruta!.className).toContain("bg-andel-yta");
    expect(ruta!.className).toContain("border-andel-kant");
    expect(text(ruta!.querySelector("b"))).toBe("Tillsammans 130 % – andelarna går inte ihop.");
    // Rutan står under Summa.
    const summa = [...doc.querySelectorAll("span")].find((s) => text(s) === "Summa")!;
    expect(summa.compareDocumentPosition(ruta!) & 4).toBeTruthy();
    expect(rad(doc, "Ägarandel").hasAttribute("data-vantar")).toBe(true);
    expect(text(rad(doc, "Ägarandel").children[1])).toBe("60 %");
  });

  it("under 100 % är meningen en dämpad rad, ingen ruta, och Ägarandel har ingen prick", async () => {
    delad([25, 25]);
    const doc = await sidan();
    expect(doc.querySelector("[data-andelar-gar-inte-ihop]")).toBeNull();
    expect([...doc.querySelectorAll("p")].some((p) => text(p).startsWith("Tillsammans 50 %."))).toBe(true);
    expect(rad(doc, "Ägarandel").hasAttribute("data-vantar")).toBe(false);
  });
});

describe("varje person i Tillgång säger hur hon fick sin andel", () => {
  it("den som sålde ser Från tillträdet hos sig och Köpte av dig hos köparen", async () => {
    delad();
    const doc = await sidan();
    expect(person(doc, "anna@exempel.se (du)").under).toBe(lydelse("Personens rad, andelen sedan tillträdet"));
    expect(person(doc, "doris@exempel.se").under).toBe(lydelse("Personens rad, köpt av läsaren").replace("{år}", "2024"));
    expect(person(doc, "doris@exempel.se").andel).toBe("50 %");
  });

  it("köparen ser säljarens adress hos sig", async () => {
    delad();
    h.inloggad = { id: DORIS, email: "doris@exempel.se" };
    const doc = await sidan();
    expect(person(doc, "doris@exempel.se (du)").under).toBe(
      lydelse("Personens rad, köpt av någon annan").replace("{e-postadress}", "anna@exempel.se").replace("{år}", "2024"),
    );
  });

  it("utan inbjudan att läsa säljaren ur står bara året", async () => {
    delad();
    h.db.lagg("agarperiod", {
      bostad_id: X, anvandare_id: DORIS, fran: datum("2023-01-01"), andel: 10, forvarvssatt: "kop", inkopspris: null,
    });
    const doc = await sidan();
    expect(person(doc, "doris@exempel.se").under).toBe(lydelse("Personens rad, köpt av den som inte går att veta").replace("{år}", "2023"));
  });

  it("varje person har en ruta med initialer, och en väntande inbjudan en streckad", async () => {
    delad();
    h.db.lagg("inbjudan", { bostad_id: X, epost: "bertil.berg@exempel.se", inbjuden_av: ANNA, agarandel: 0.5, status: "utestaende" });
    const doc = await sidan();
    const rutor = [...doc.querySelectorAll("[data-avatar]")].map((a) => [text(a), a.getAttribute("data-avatar")]);
    expect(rutor).toEqual([
      ["A", ""],
      ["D", ""],
      ["BB", "streckad"],
    ]);
  });
});

describe("Förvärvets ingress", () => {
  const INGRESS = "Uppgifterna gäller bostaden och delas av alla som har tillgång till den.";
  it("visas inte för en ensam ägare", async () => {
    bostad();
    h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
    const doc = await sidan();
    expect(text(doc.body)).not.toContain(INGRESS);
  });

  it("visas när bostaden har fler medlemmar", async () => {
    delad();
    const doc = await sidan();
    expect(text(doc.body)).toContain(INGRESS);
  });

  it("visas när bostaden har en väntande inbjudan", async () => {
    bostad();
    h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 50 });
    h.db.lagg("inbjudan", { bostad_id: X, epost: "bertil@exempel.se", inbjuden_av: ANNA, agarandel: 50, status: "utestaende" });
    const doc = await sidan();
    expect(text(doc.body)).toContain(INGRESS);
  });
});

describe("Ditt konto och den orange knappen", () => {
  it("zip-raden har sin titel och underrad, och sidan har ingen orange knapp", async () => {
    bostad();
    h.db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
    const doc = await sidan();
    const zip = [...doc.querySelectorAll("button")].find((b) => b.textContent?.startsWith(lydelse("Zip-raden")));
    expect(zip, "zip-raden finns").toBeTruthy();
    expect([...zip!.querySelectorAll("span span")].map(text)).toEqual([
      lydelse("Zip-raden"),
      lydelse("Zip-radens underrad").replace("{adress}", "Kvarnvägen 3"),
    ]);
    const loggaUt = [...doc.querySelectorAll("button")].find((b) => text(b) === "Logga ut");
    expect(loggaUt?.className).toBe(zip!.className);
    // PRIMARKNAPP_KLASS bär orange; ingen knapp eller länk på sidan har den.
    const orange = [...doc.querySelectorAll("button, a")].filter((e) => e.className.split(" ").includes("bg-accent"));
    expect(PRIMARKNAPP_KLASS.split(" "), "förutsättningen: primärknappen är den med bg-accent").toContain("bg-accent");
    expect(orange).toEqual([]);
  });
});
