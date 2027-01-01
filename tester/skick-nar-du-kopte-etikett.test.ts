// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Etiketten för svaret på skicket när läsaren köpte (docs/design.md,
// "Skickfrågan frågar om läsarens eget köp", beslutat av Kristoffer
// 2026-12-29). Tre köptillfällen: bostaden, flera samma dag och den som köpt
// in sig. Två ställen: skickflödet och projektsidan. Den som köpt in sig ser
// sitt eget svar (skick_vid_kop), aldrig bostadens. Lydelsen läses ur
// docs/design.md, inne i testet.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  class Omdirigering extends Error {
    constructor(public url: string) {
      super(`NEXT_REDIRECT ${url}`);
    }
  }
  return { db: skapaFalskDatabas({ forslagForAlla: true }), Omdirigering, inloggad: null as { id: string; email: string } | null };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new h.Omdirigering(url);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/projekt",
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
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({ createSignedUrls: vi.fn(async () => ({ data: [], error: null })) }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));

import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ProjektSida from "@/app/projekt/[id]/page";
import SkickSida from "@/app/forsaljning/skick/page";
import { REGELPARAMETRAR } from "./_hjalp";

const ANNA = "a0000000-0000-4000-8000-0000000000d1";
const ALI = "a0000000-0000-4000-8000-0000000000d2";
const X = "b0000000-0000-4000-8000-0000000000d1";
const P = "c0000000-0000-4000-8000-0000000000d1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const ETIKETT = {
  bostaden: "Etiketten, när bostaden köptes",
  ni: "Etiketten, flera samma dag",
  andelen: "Etiketten, köpte in sig",
} as const;
type Fall = keyof typeof ETIKETT;
function lydelse(rad: string): string {
  const cell = lydelseITabellrad(lasDesign(), rad);
  const m = cell.match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat: ${cell}`);
  return m[1];
}

const INBJUDAN = "e0000000-0000-4000-8000-0000000000d1";

/** Anna köpte 2018 (skick 3 vid köpet). Ali är med samma dag ("ni") eller
 *  köpte halva av Anna 2023 ("andelen", hans svar 1, eller inget). Läsaren är
 *  Anna utom i "andelen". */
function seeda(fall: Fall, { alisSvar = 1 as number | null } = {}) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2018-06-01"),
    nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: false, forsaljningsdatum: datum("2026-09-15"),
  });
  const delad = fall !== "bostaden";
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: delad ? 50 : 100, bekraftad_andel: delad ? 50 : 100 });
  if (delad) {
    db.lagg("anvandare", { id: ALI, epost: "ali@exempel.se" });
    db.lagg("medlemskap", { anvandare_id: ALI, bostad_id: X, agarandel: 50, bekraftad_andel: 50 });
  }
  if (fall === "andelen") {
    db.lagg("inbjudan", { id: INBJUDAN, bostad_id: X, epost: "ali@exempel.se", inbjuden_av: ANNA, agarandel: 50, status: "accepterad" });
    db.lagg("agarperiod", { bostad_id: X, anvandare_id: ANNA, fran: datum("2018-06-01"), andel: 100, forvarvssatt: "samma_dag" });
    db.lagg("agarperiod", {
      bostad_id: X, anvandare_id: ANNA, inbjudan_id: INBJUDAN, fran: datum("2023-01-01"), andel: 50, forvarvssatt: "salde_del",
    });
    db.lagg("agarperiod", {
      bostad_id: X, anvandare_id: ALI, inbjudan_id: INBJUDAN, fran: datum("2023-01-01"), andel: 50, forvarvssatt: "kop",
      inkopspris: 100_000_000n,
    });
  }
  db.lagg("projekt", {
    id: P, bostad_id: X, namn: "Nya fönster", ar: 2024, atgardstyp: "utbytt", battre_kvalitet: false,
    skick_forvarv: fall === "andelen" ? 3 : 1,
  });
  if (fall === "andelen" && alisSvar !== null) db.lagg("skick_vid_kop", { projekt_id: P, anvandare_id: ALI, skick: alisSvar });
  const k = db.lagg("kostnad", {
    bostad_id: X, leverantor: "Fönsterfabriken", totalbelopp: 2_000_000,
    dokumentdatum: datum("2024-05-01"), betaldatum: datum("2024-05-01"),
  });
  const rad = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Fönster", belopp: 2_000_000 });
  db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: P, andel: 1 });
  h.inloggad = fall === "andelen" ? { id: ALI, email: "ali@exempel.se" } : { id: ANNA, email: "anna@exempel.se" };
}

const text = (html: string) => html.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/\|+/g, "|");

const FALL: Fall[] = ["bostaden", "ni", "andelen"];

describe.each(FALL)("etiketten för skicket när läsaren köpte, %s", (fall) => {
  const andra = FALL.filter((f) => f !== fall);
  it("skickflödet", async () => {
    seeda(fall);
    const t = text(renderToStaticMarkup((await SkickSida({ searchParams: Promise.resolve({}) })) as ReactElement));
    expect(t).toContain(`|Nya fönster · 2024|${lydelse(ETIKETT[fall])}: 1 – Dåligt skick|`);
    for (const f of andra) expect(t).not.toContain(`${lydelse(ETIKETT[f])}:`);
  });

  it("projektsidan", async () => {
    seeda(fall);
    const t = text(renderToStaticMarkup((await ProjektSida({ params: Promise.resolve({ id: P }), searchParams: Promise.resolve({}) })) as ReactElement));
    expect(t).toContain(`|${lydelse(ETIKETT[fall])}|1 – Dåligt skick|`);
    for (const f of andra) expect(t).not.toContain(`|${lydelse(ETIKETT[f])}|`);
  });
});

describe("den som köpt in sig utan eget svar", () => {
  it("projektsidan säger Inte besvarat, aldrig Annas svar", async () => {
    seeda("andelen", { alisSvar: null });
    const t = text(renderToStaticMarkup((await ProjektSida({ params: Promise.resolve({ id: P }), searchParams: Promise.resolve({}) })) as ReactElement));
    expect(t).toContain(`|${lydelse(ETIKETT.andelen)}|Inte besvarat|`);
    expect(t).not.toContain("3 – Bra skick");
  });

  it("skickflödet frågar efter hans köp först, på en egen sida", async () => {
    seeda("andelen", { alisSvar: null });
    const t = text(renderToStaticMarkup((await SkickSida({ searchParams: Promise.resolve({}) })) as ReactElement));
    expect(t).toContain(`|${lydelse("Frågan, köpte in sig")}|`);
    expect(t).not.toContain(": 3 – Bra skick");
    expect(t, "frågan om försäljningen är nästa sida").not.toContain("när du sålde bostaden?");
  });
});
