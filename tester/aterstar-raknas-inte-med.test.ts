// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { gorDeklarationenKlar } from "./_klar-deklaration";

// Kvittona hon valt att inte räkna med står inte under Återstår, utan i en
// egen dämpad rad efter, med antal och summa, och fälls ut på samma ställe
// med "Räkna med det igen" på varje rad (docs/design.md, "Återstår";
// Kristoffer 2026-12-26: "att det bara står summan och man kan klicka in
// sig"). Knappen under Återstår heter Sortera kvitton och visas bara när ett
// kvitto behöver sorteras. Lydelserna läses ur design.md, inne i provet.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas({ forslagForAlla: true }), inloggad: null as { id: string; email: string } | null };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/export",
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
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

import { renderToStaticMarkup } from "react-dom/server";
import KvittoSida from "@/app/export/forsaljning/kvitton/page";
import { sparaRaknasInteMed } from "@/app/export/deklaration-actions";

const ANNA = "a0000000-0000-4000-8000-0000000000f9";
const DORIS = "a0000000-0000-4000-8000-0000000000fa";
const X = "b0000000-0000-4000-8000-0000000000f9";
const INBJUDAN = "d0000000-0000-4000-8000-0000000000f9";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const mellanslag = (t: string) => t.replace(/[\u00a0\u202f]/g, " ").replace(/\s+/g, " ").trim();
const design = () => readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");

function ur(monster: RegExp, vad: string): string {
  const m = design().match(monster);
  if (!m) throw new Error(`design.md saknar ${vad}`);
  return m[1];
}

/** Ett kvitto utan projekt, med anteckning och leverantör som i designen. */
function kvitto(anteckning: string | null, leverantor: string, dag: string, belopp: number): string {
  const k = h.db.lagg("kostnad", {
    bostad_id: X, leverantor, anteckning, totalbelopp: belopp, dokumentdatum: datum(dag), skapad_at: datum(dag),
  });
  h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp });
  return k.id as string;
}

function seeda({ delad = false }: { delad?: boolean } = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: false,
  });
  if (!delad) {
    db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  } else {
    // Doris köpte halva av Anna 2024 (CLAUDE.md, "Delägare som fick sina
    // andelar vid olika tillfällen").
    db.lagg("anvandare", { id: DORIS, epost: "doris@exempel.se" });
    db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 50 });
    db.lagg("medlemskap", { anvandare_id: DORIS, bostad_id: X, agarandel: 50 });
    db.lagg("inbjudan", { id: INBJUDAN, bostad_id: X, epost: "doris@exempel.se", inbjuden_av: ANNA, agarandel: 50, status: "accepterad" });
    db.lagg("agarperiod", { bostad_id: X, anvandare_id: ANNA, fran: datum("2019-06-01"), andel: 100, forvarvssatt: "samma_dag" });
    db.lagg("agarperiod", {
      bostad_id: X, anvandare_id: ANNA, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50,
      forvarvssatt: "salde_del", redan_deklarerad: true, forsaljningsutgifter: 0n,
    });
    db.lagg("agarperiod", {
      bostad_id: X, anvandare_id: DORIS, inbjudan_id: INBJUDAN, fran: datum("2024-03-01"), andel: 50, forvarvssatt: "kop",
      inkopspris: 150_000_000n,
    });
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

async function sidan(): Promise<HTMLDivElement> {
  const d = document.createElement("div");
  d.innerHTML = renderToStaticMarkup(await KvittoSida());
  return d;
}

const NAMN = "Skruv, pluggar och en ny borrmaskin";

describe("Räknas inte med står för sig, hopfällt, efter Återstår", () => {
  it("kvittot står inte under Återstår, och raden har antalet och summan som designen", async () => {
    seeda();
    kvitto(NAMN, "BAUHAUS GÖTEBORG", "2023-03-02", 250_000);
    // Ett kvitto före köpet står kvar under Återstår: det svaret gäller inte.
    kvitto(null, "Virkeshandeln", "2018-04-01", 100_000);
    await gorDeklarationenKlar(h.db);
    const s = await sidan();
    const aterstar = s.querySelector("#aterstar");
    if (!aterstar) throw new Error("förutsättningen: Återstår finns, med kvittot före köpet");
    expect(aterstar.textContent).toContain("Virkeshandeln");
    expect(aterstar.textContent).not.toContain(NAMN);
    const rad = s.querySelector("[data-raknas-inte-med]");
    if (!rad) throw new Error("raden Räknas inte med finns inte");
    expect(rad.tagName, "hopfälld, utan att något skript behövs").toBe("DETAILS");
    expect(rad.hasAttribute("open"), "hopfälld från början").toBe(false);
    const etikett = ur(/I listorna bär ett kvitto med svaret \*Räkna inte med det\* tillståndet \*"([^"]+)"\*/, "tillståndet Räknas inte med");
    const exempel = ur(/till höger står antalet och summan med en pil, till exempel \*"([^"]+)"\*/, "exemplet på raden Räknas inte med");
    const summary = rad.querySelector("summary")!;
    expect(mellanslag(summary.children[0].textContent ?? "")).toBe(etikett);
    expect(mellanslag(summary.querySelector("[data-raknas-inte-med-summa]")?.textContent ?? "")).toBe(exempel);
  });

  it("utfälld: meningen, kvittot med leverantör och datum, Räkna med det igen och beloppet", async () => {
    seeda();
    const id = kvitto(NAMN, "BAUHAUS GÖTEBORG", "2023-03-02", 250_000);
    await gorDeklarationenKlar(h.db);
    const s = await sidan();
    const rad = s.querySelector("[data-raknas-inte-med]")!;
    const mening = ur(/fäller ut kvittona på samma ställe, under meningen \*"([^"]+)"\*/, "meningen i den utfällda raden");
    const lanken = ur(/och sedan länken \*([^*]+)\*\. Beloppet står till höger/, "länken i den utfällda raden");
    expect([...rad.querySelectorAll("p")].map((p) => mellanslag(p.textContent ?? ""))).toContain(mening);
    const li = rad.querySelectorAll("li");
    expect(li).toHaveLength(1);
    const a = li[0].querySelector("a")!;
    expect(a.textContent).toBe(NAMN);
    expect(a.getAttribute("href")).toBe(`/kostnad/${id}`);
    expect(mellanslag(a.nextElementSibling?.textContent ?? "")).toBe("BAUHAUS GÖTEBORG · 2023-03-02");
    const knapp = li[0].querySelector("button")!;
    expect(mellanslag(knapp.childNodes[0].textContent ?? "")).toBe(lanken);
    expect(mellanslag(li[0].lastElementChild?.textContent ?? "")).toBe("2 500 kr");
  });

  it("Räkna med det igen gör kvittot obesvarat, med formulärets egna fält", async () => {
    seeda();
    const id = kvitto(NAMN, "BAUHAUS GÖTEBORG", "2023-03-02", 250_000);
    await gorDeklarationenKlar(h.db);
    const s = await sidan();
    const form = s.querySelector("[data-raknas-inte-med] li form")!;
    const fd = new FormData();
    for (const i of form.querySelectorAll("input[name]")) fd.set((i as HTMLInputElement).name, (i as HTMLInputElement).value);
    expect(h.db.tabell("kostnad").find((k) => k.id === id)!.raknas_inte_med, "förutsättningen").toBe(true);
    const r = await sparaRaknasInteMed({}, fd);
    expect(r.fel).toBeUndefined();
    expect(h.db.tabell("kostnad").find((k) => k.id === id)!.raknas_inte_med).toBeNull();
  });

  it("ett utkast utan belopp: bara antalet, aldrig 0 kr", async () => {
    seeda();
    // Ett utkast med en bilaga – ett tomt utkast räknas inte någonstans.
    const k = h.db.lagg("kostnad", { bostad_id: X, leverantor: null, totalbelopp: null, dokumentdatum: null, skapad_at: datum("2025-01-01") });
    h.db.lagg("bilaga", { kostnad_id: k.id, sokvag: "x/kvitto.jpg", filnamn: "kvitto.jpg", mimetyp: "image/jpeg", storlek: 1 });
    await gorDeklarationenKlar(h.db);
    const s = await sidan();
    const summa = s.querySelector("[data-raknas-inte-med-summa]");
    if (!summa) throw new Error(`förutsättningen: utkastet ${k.id} står under Räknas inte med`);
    expect(mellanslag(summa.textContent ?? "")).toBe("1 kvitto");
  });

  it("två kvitton: antalet och summan av båda", async () => {
    seeda();
    kvitto(NAMN, "BAUHAUS GÖTEBORG", "2023-03-02", 250_000);
    kvitto(null, "Färghandeln", "2024-05-01", 120_050);
    await gorDeklarationenKlar(h.db);
    const s = await sidan();
    expect(mellanslag(s.querySelector("[data-raknas-inte-med-summa]")?.textContent ?? "")).toBe("2 kvitton · 3 700,50 kr");
  });
});

describe("Sortera kvitton under Återstår visas bara när ett kvitto behöver sorteras", () => {
  const knappen = () => ur(/\*\*Knappen under \*Återstår\* heter \*([^*]+)\*/, "knappen under Återstår");

  it("bara bortvalda kvitton: ingen knapp", async () => {
    seeda();
    kvitto(NAMN, "BAUHAUS GÖTEBORG", "2023-03-02", 250_000);
    kvitto(null, "Virkeshandeln", "2018-04-01", 100_000);
    await gorDeklarationenKlar(h.db);
    const s = await sidan();
    expect(s.querySelector("#aterstar"), "förutsättningen: Återstår visas").not.toBeNull();
    expect([...s.querySelectorAll("a")].map((a) => a.textContent)).not.toContain(knappen());
  });

  // Den som köpt in sig får ingen fråga om ett kvitto från före sin andel
  // (CLAUDE.md, "Kvittona efter försäljningen"), så ett sådant kan stå
  // osorterat under Återstår i hennes klara deklaration.
  it("ett osorterat kvitto utan svar: knappen, till sorteringen", async () => {
    seeda({ delad: true });
    const id = kvitto(NAMN, "BAUHAUS GÖTEBORG", "2023-03-02", 250_000);
    await gorDeklarationenKlar(h.db, X);
    h.db.tabell("kostnad").find((k) => k.id === id)!.raknas_inte_med = null;
    h.inloggad = { id: DORIS, email: "doris@exempel.se" };
    const s = await sidan();
    const aterstar = s.querySelector("#aterstar");
    if (!aterstar) throw new Error("förutsättningen: kvittot står under Återstår för Doris");
    expect(aterstar.textContent).toContain(NAMN);
    const lank = [...aterstar.querySelectorAll("a")].find((a) => a.textContent === knappen());
    expect(lank?.getAttribute("href")).toBe("/hogar");
  });
});
