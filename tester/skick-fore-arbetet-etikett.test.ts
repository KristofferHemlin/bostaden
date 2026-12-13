// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Etiketten för svaret på skicket före arbetet (docs/design.md, "Etiketten
// för svaret följer samma villkor", beslutat av Kristoffer 2026-12-07): med
// fler än en medlem heter den "Skick före arbetet", eftersom det inte är
// hennes förvärv för den som köpt in sig senare. Tre ställen: skickflödet,
// projektflödets sammanfattning och projektsidan. Lydelsen läses ur
// docs/design.md, inne i testet.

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
import { Projektsammanfattning } from "@/app/projekt/nytt/sammanfattning";
import { REGELPARAMETRAR } from "./_hjalp";

const ANNA = "a0000000-0000-4000-8000-0000000000d1";
const ALI = "a0000000-0000-4000-8000-0000000000d2";
const X = "b0000000-0000-4000-8000-0000000000d1";
const P = "c0000000-0000-4000-8000-0000000000d1";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const ENSAM = "Etiketten för skicket före arbetet, ensam ägare";
const FLERA = "Etiketten för skicket före arbetet, flera ägare";
function lydelse(rad: string): string {
  const cell = lydelseITabellrad(lasDesign(), rad);
  const m = cell.match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat: ${cell}`);
  return m[1];
}

function seeda(flera: boolean) {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", tilltradesdatum: datum("2018-06-01"),
    nybyggd_vid_forvarv: false, ombildning_fran_hyresratt: false, forsaljningsdatum: datum("2026-09-15"),
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: flera ? 50 : 100, bekraftad_andel: flera ? 50 : 100 });
  if (flera) {
    db.lagg("anvandare", { id: ALI, epost: "ali@exempel.se" });
    db.lagg("medlemskap", { anvandare_id: ALI, bostad_id: X, agarandel: 50, bekraftad_andel: 50 });
  }
  db.lagg("projekt", {
    id: P, bostad_id: X, namn: "Nya fönster", ar: 2024, atgardstyp: "utbytt", battre_kvalitet: false, skick_forvarv: 1,
  });
  const k = db.lagg("kostnad", {
    bostad_id: X, leverantor: "Fönsterfabriken", totalbelopp: 2_000_000,
    dokumentdatum: datum("2024-05-01"), betaldatum: datum("2024-05-01"),
  });
  const rad = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Fönster", belopp: 2_000_000 });
  db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: P, andel: 1 });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

const text = (html: string) => html.replace(/<[^>]+>/g, "|").replace(/&nbsp;/g, " ").replace(/\|+/g, "|");

describe.each([
  { fall: "ensam ägare", flera: false, ska: ENSAM, inte: FLERA },
  { fall: "flera ägare", flera: true, ska: FLERA, inte: ENSAM },
])("etiketten för skicket före arbetet, $fall", ({ flera, ska, inte }) => {
  it("skickflödet", async () => {
    seeda(flera);
    const t = text(renderToStaticMarkup((await SkickSida({ searchParams: Promise.resolve({}) })) as ReactElement));
    expect(t).toContain(`2024 · ${lydelse(ska)}: 1 – Dåligt skick|`);
    expect(t).not.toContain(`${lydelse(inte)}:`);
  });

  it("projektsidan", async () => {
    seeda(flera);
    const t = text(renderToStaticMarkup((await ProjektSida({ params: Promise.resolve({ id: P }), searchParams: Promise.resolve({}) })) as ReactElement));
    expect(t).toContain(`|${lydelse(ska)}|1 – Dåligt skick|`);
    expect(t).not.toContain(`|${lydelse(inte)}|`);
  });

  it("sammanfattningen i projektflödets sista steg", () => {
    const t = text(
      renderToStaticMarkup(
        createElement(Projektsammanfattning, {
          namn: "Nya fönster",
          bostadsdelar: [],
          svar: { byggdeNytt: "nej", andradePlanlosning: "nej", nyttEllerBytt: "bytt", battreEllerLiknande: "liknande", merkostnad: null },
          skickForvarv: "1",
          flerAgare: flera,
        }),
      ),
    );
    expect(t).toContain(`|${lydelse(ska)}|1 – Dåligt skick|`);
    expect(t).not.toContain(`|${lydelse(inte)}|`);
  });
});
