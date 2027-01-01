// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";
import { REGELPARAMETRAR } from "./_hjalp";

// Ett delvis kopplat kvitto i "Välj bland dina kvitton" (docs/design.md, "Ett
// delvis kopplat kvitto", beslutat av Kristoffer 2026-12-09). Till dess visade
// listan bara helt okopplade kvitton, och den del som inte hörde till något
// projekt gick inte att lägga till därifrån.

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
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }) },
  }),
}));

import { act } from "react";
import { createRoot } from "react-dom/client";
import { laggTillKvitton } from "@/app/projekt/[id]/kvitton/actions";
import LaggTillSida from "@/app/projekt/[id]/kvitton/page";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
window.scrollTo = () => {};

const ANNA = "a0000000-0000-4000-8000-000000000071";
const X = "b0000000-0000-4000-8000-000000000071";
const KOK = "c0000000-0000-4000-8000-000000000071";
const BADRUM = "c0000000-0000-4000-8000-000000000072";
const ALTAN = "c0000000-0000-4000-8000-000000000073";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/** Raden ur design.md, med exemplets tal. Läses i provet, aldrig ur koden. */
function lydelsen(): { en: string; tva: string } {
  const design = readFileSync(path.join(process.cwd(), "docs", "design.md"), "utf-8");
  const start = design.indexOf("##### Ett delvis kopplat kvitto");
  if (start < 0) throw new Error('design.md saknar avsnittet "Ett delvis kopplat kvitto"');
  const del = design.slice(start, start + 4000);
  const en = del.match(/\n> (\d[\d ]* kr hör redan till Badrum · [\d ]+ kr läggs till)\n/)?.[1];
  const tva = del.match(/\*"(\d[\d ]* kr hör redan till Badrum och Altan · [\d ]+ kr läggs till)"\*/)?.[1];
  if (!en) throw new Error("design.md saknar raden för ett projekt");
  if (!tva) throw new Error("design.md saknar raden för två projekt");
  return { en, tva };
}

/** Texten ovanför listan, ur design.md. Läses i provet, aldrig ur koden. */
function textenOvanforListan(): string {
  const design = readFileSync(path.join(process.cwd(), "docs", "design.md"), "utf-8");
  const start = design.indexOf("**Texten ovanför listan säger vad urvalet är**");
  if (start < 0) throw new Error('design.md saknar stycket "Texten ovanför listan säger vad urvalet är"');
  const text = design.slice(start, start + 1500).match(/\n> (.+)\n/)?.[1];
  if (!text) throw new Error("design.md saknar texten ovanför listan");
  return text;
}

const normalisera = (t: string) => t.replace(/ /g, " ");

const ids: Record<string, string> = {};
const rader: Record<string, string> = {};

function seeda() {
  const { db } = h;
  db.nollstall();
  for (const r of REGELPARAMETRAR) {
    db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  }
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", { id: X, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2019-06-01"), nybyggd_vid_forvarv: false });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  for (const [id, namn] of [[KOK, "Kök"], [BADRUM, "Badrum"], [ALTAN, "Altan"]]) {
    db.lagg("projekt", { id, bostad_id: X, namn, ar: 2026, atgardstyp: "utbytt", battre_kvalitet: false, skick_forvarv: 2 });
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

/** Ett kvitto med rader: [artikel, belopp i öre, fördelningar]. */
function kvitto(namn: string, radlista: [string, number, { projekt_id: string | null; privat?: boolean; andel: number }[]][]) {
  const total = radlista.reduce((s, [, b]) => s + b, 0);
  const k = h.db.lagg("kostnad", {
    bostad_id: X, leverantor: "Bauhaus", anteckning: `Kvitto för ${namn}`, totalbelopp: total,
    dokumentdatum: datum("2026-03-12"), betaldatum: datum("2026-03-12"),
  });
  ids[namn] = k.id as string;
  for (const [artikel, belopp, fordelningar] of radlista) {
    const rad = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel, belopp });
    rader[`${namn}/${artikel}`] = rad.id as string;
    for (const f of fordelningar) h.db.lagg("radfordelning", { kostnadsrad_id: rad.id, privat: false, ...f });
  }
}

function formular(projekt: string, kvitton: string[]): FormData {
  const f = new FormData();
  f.set("projekt_id", projekt);
  for (const k of kvitton) f.append("kostnad_ider", ids[k]);
  return f;
}

const fordelningar = (rad: string) =>
  h.db
    .tabell("radfordelning")
    .filter((f) => f.kostnadsrad_id === rader[rad])
    .map((f) => ({ projekt_id: f.projekt_id, privat: f.privat, andel: Number(f.andel) }))
    .sort((a, b) => String(a.projekt_id).localeCompare(String(b.projekt_id)));

async function listan(projekt: string): Promise<{ rader: Map<string, string[]>; stang: () => void }> {
  const div = document.createElement("div");
  document.body.appendChild(div);
  const rot = createRoot(div);
  await act(async () =>
    rot.render(
      (await LaggTillSida({ params: Promise.resolve({ id: projekt }), searchParams: Promise.resolve({}) })) as Parameters<typeof rot.render>[0],
    ),
  );
  const karta = new Map(
    [...div.querySelectorAll("label")]
      .filter((l) => l.querySelector('input[type="checkbox"]'))
      .map((l) => {
        const delar = [...l.querySelectorAll("span")]
          // Radernas egna element; datumet inuti en rad är ett element för sig.
          .filter((s) => !s.querySelector(".block") && s.parentElement?.closest("span.block") == null && !s.className.includes("flex-1")).map((s) => normalisera(s.textContent ?? ""));
        return [delar[0], delar.slice(1)] as const;
      }),
  );
  return { rader: karta, stang: () => { act(() => rot.unmount()); div.remove(); } };
}

beforeEach(seeda);

describe("urvalet", () => {
  it("ett kvitto där en del hör till Badrum visas i Köks lista, med raden ur design.md", async () => {
    kvitto("golv", [["Klinker", 1_000_000, [{ projekt_id: BADRUM, andel: 0.6 }]]]);
    const { en } = lydelsen();
    const l = await listan(KOK);
    expect(l.rader.get("Kvitto för golv"), "kvittot står i listan").toEqual(["Bauhaus", en, "10 000 kr"]);
    l.stang();
  });

  it("två projekt står med och, och ett gemensamt belopp", async () => {
    kvitto("golv", [["Klinker", 1_000_000, [{ projekt_id: BADRUM, andel: 0.4 }, { projekt_id: ALTAN, andel: 0.2 }]]]);
    const { tva } = lydelsen();
    const l = await listan(KOK);
    expect(l.rader.get("Kvitto för golv")?.[1]).toBe(tva);
    l.stang();
  });

  // docs/design.md, "En faktura för flera arbeten" (2027-01-01).
  it("ett uppdelat kvitto är en rad per del som är kvar, med delens belopp efter dess ROT", async () => {
    kvitto("golv", [["Klinker", 600_000, [{ projekt_id: BADRUM, andel: 1 }]], ["Lim", 300_000, []], ["Fog", 100_000, []]]);
    h.db.tabell("kostnad").find((k) => k.id === ids.golv)!.rot_utnyttjat = 200_000;
    const delAv = lydelseITabellrad(lasDesign(), "En dels rad i listan, exempel").replace(/^\*"|"\*$/g, "").replace("Blandad faktura", "Kvitto för golv");
    for (const projekt of [KOK, BADRUM]) {
      const l = await listan(projekt);
      expect(l.rader.has("Kvitto för golv")).toBe(false);
      expect(l.rader.has("Klinker")).toBe(false);
      expect(l.rader.get("Lim")).toEqual([delAv, "2 400 kr räknas med", "3 000 kr"]);
      expect(l.rader.get("Fog")).toEqual([delAv, "800 kr räknas med", "1 000 kr"]);
      l.stang();
    }
  });

  it("en rad kopplad till 60 % visar resten som det som läggs till", async () => {
    kvitto("golv", [["Klinker", 1_000_000, [{ projekt_id: BADRUM, andel: 0.6 }]]]);
    const l = await listan(KOK);
    expect(l.rader.get("Kvitto för golv")?.[1]).toBe("6 000 kr hör redan till Badrum · 4 000 kr läggs till");
    l.stang();
  });

  it("ett helt okopplat kvitto säger vad som räknas med", async () => {
    kvitto("lim", [["Lim", 400_000, []]]);
    const l = await listan(KOK);
    expect(l.rader.get("Kvitto för lim")).toEqual(["Bauhaus", "4 000 kr räknas med", "4 000 kr"]);
    l.stang();
  });

  it("ett kvitto som redan hör till projektet visas inte i dess lista, men i ett annat projekts", async () => {
    kvitto("golv", [["Klinker", 1_000_000, [{ projekt_id: BADRUM, andel: 0.6 }]]]);
    const badrum = await listan(BADRUM);
    expect(badrum.rader.has("Kvitto för golv")).toBe(false);
    badrum.stang();
    const kok = await listan(KOK);
    expect(kok.rader.has("Kvitto för golv")).toBe(true);
    kok.stang();
  });

  it("en privat del är aldrig fri: ett kvitto som bara är kopplat och privat visas inte", async () => {
    kvitto("golv", [
      ["Klinker", 600_000, [{ projekt_id: BADRUM, andel: 1 }]],
      ["Godis", 400_000, [{ projekt_id: null, privat: true, andel: 1 }]],
    ]);
    kvitto("lim", [["Lim", 400_000, []]]);
    const l = await listan(KOK);
    // Förutsättningen: listan har rader.
    expect(l.rader.has("Kvitto för lim")).toBe(true);
    expect(l.rader.has("Kvitto för golv")).toBe(false);
    l.stang();
  });

  it("den privata delen ingår i ingetdera av talen", async () => {
    kvitto("golv", [
      ["Klinker", 900_000, [{ projekt_id: BADRUM, andel: 0.5 }]],
      ["Godis", 100_000, [{ projekt_id: null, privat: true, andel: 1 }]],
    ]);
    const l = await listan(KOK);
    expect(l.rader.get("Kvitto för golv")?.[1]).toBe("4 500 kr hör redan till Badrum · 4 500 kr läggs till");
    l.stang();
  });
});

describe("texten ovanför listan", () => {
  it("är den ur design.md, också när listan har ett delvis kopplat kvitto", async () => {
    kvitto("golv", [["Klinker", 600_000, [{ projekt_id: BADRUM, andel: 1 }]], ["Lim", 400_000, []]]);
    const vantad = textenOvanforListan();
    const div = document.createElement("div");
    document.body.appendChild(div);
    const rot = createRoot(div);
    await act(async () =>
      rot.render(
        (await LaggTillSida({ params: Promise.resolve({ id: KOK }), searchParams: Promise.resolve({}) })) as Parameters<typeof rot.render>[0],
      ),
    );
    const legender = [...div.querySelectorAll("legend")].map((l) => normalisera(l.textContent ?? ""));
    expect(legender).toEqual([vantad]);
    act(() => rot.unmount());
    div.remove();
  });
});

describe("kopplingen", () => {
  it("bara den valda delen kopplas, den andra ligger kvar", async () => {
    kvitto("golv", [["Lim", 300_000, []], ["Fog", 100_000, []]]);
    const f = formular(KOK, []);
    f.append("kostnad_ider", `${ids.golv}.${rader["golv/Fog"]}`);
    await expect(laggTillKvitton({}, f)).rejects.toThrow(`NEXT_REDIRECT /projekt/${KOK}`);
    expect(fordelningar("golv/Fog")).toEqual([{ projekt_id: KOK, privat: false, andel: 1 }]);
    expect(fordelningar("golv/Lim")).toEqual([]);
  });

  it("bara det som är kvar kopplas; Badrums del rörs inte", async () => {
    kvitto("golv", [["Klinker", 600_000, [{ projekt_id: BADRUM, andel: 1 }]], ["Lim", 400_000, []]]);
    await expect(laggTillKvitton({}, formular(KOK, ["golv"]))).rejects.toThrow(`NEXT_REDIRECT /projekt/${KOK}`);
    expect(fordelningar("golv/Klinker")).toEqual([{ projekt_id: BADRUM, privat: false, andel: 1 }]);
    expect(fordelningar("golv/Lim")).toEqual([{ projekt_id: KOK, privat: false, andel: 1 }]);
  });

  it("en rad kopplad till 60 % får sina återstående 40 %", async () => {
    kvitto("golv", [["Klinker", 1_000_000, [{ projekt_id: BADRUM, andel: 0.6 }]]]);
    await expect(laggTillKvitton({}, formular(KOK, ["golv"]))).rejects.toThrow(`NEXT_REDIRECT /projekt/${KOK}`);
    // Sorterade på projektets id: Kök före Badrum.
    expect(fordelningar("golv/Klinker")).toEqual([
      { projekt_id: KOK, privat: false, andel: 0.4 },
      { projekt_id: BADRUM, privat: false, andel: 0.6 },
    ]);
  });

  it("en privat rad rörs inte", async () => {
    kvitto("golv", [
      ["Klinker", 600_000, [{ projekt_id: BADRUM, andel: 1 }]],
      ["Godis", 100_000, [{ projekt_id: null, privat: true, andel: 1 }]],
      ["Lim", 300_000, []],
    ]);
    await expect(laggTillKvitton({}, formular(KOK, ["golv"]))).rejects.toThrow(`NEXT_REDIRECT /projekt/${KOK}`);
    expect(fordelningar("golv/Godis")).toEqual([{ projekt_id: null, privat: true, andel: 1 }]);
    expect(fordelningar("golv/Lim")).toEqual([{ projekt_id: KOK, privat: false, andel: 1 }]);
  });

  it("ett kvitto som redan hör till projektet kopplas inte en gång till", async () => {
    kvitto("golv", [["Klinker", 600_000, [{ projekt_id: KOK, andel: 1 }]], ["Lim", 400_000, []]]);
    const svar = await laggTillKvitton({}, formular(KOK, ["golv"]));
    expect(svar.fel).toBeTruthy();
    expect(fordelningar("golv/Lim")).toEqual([]);
  });

  it("merkostnadens bas är bara det som läggs till", async () => {
    h.db.tabell("projekt").find((p) => p.id === KOK)!.battre_kvalitet = true;
    kvitto("golv", [["Klinker", 600_000, [{ projekt_id: BADRUM, andel: 1 }]], ["Lim", 400_000, []]]);
    const f = formular(KOK, ["golv"]);
    f.set("likvardigt_byte", "3 000");
    await expect(laggTillKvitton({}, f)).rejects.toThrow(`NEXT_REDIRECT /projekt/${KOK}`);
    const kok = h.db.tabell("projekt").find((p) => p.id === KOK)!;
    expect(kok.merkostnad_bas).toBe(400_000);
    expect(kok.merkostnad).toBe(100_000);
  });
});
