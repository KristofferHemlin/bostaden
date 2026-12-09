import { beforeEach, describe, expect, it, vi } from "vitest";

// Återkallelsen tar med den egna andelen (docs/design.md, "Och frågan tar med
// din andel", beslutat av Kristoffer 2026-12-09). När inbjudan skapades skrevs
// den egna andelen in direkt; utan det här låg den kvar sänkt efter en
// återkallelse. Ett tomt fält ändrar ingenting, ett ifyllt följer andelens
// vanliga gränser, och ett fel stoppar hela återkallelsen.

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

import { aterkallaInbjudanAction } from "@/app/inbjudan/actions";

const ANNA = "a0000000-0000-4000-8000-000000000081";
const CECILIA = "a0000000-0000-4000-8000-000000000082";
const X = "b0000000-0000-4000-8000-000000000081";
const INBJUDAN = "e0000000-0000-4000-8000-000000000081";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda({ cecilia }: { cecilia?: number } = {}) {
  const { db } = h;
  db.nollstall();
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", { id: X, adress: "Storgatan 1", upplatelseform: "fastighet", tilltradesdatum: datum("2019-06-01") });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 50 });
  if (cecilia !== undefined) {
    db.lagg("anvandare", { id: CECILIA, epost: "cecilia@exempel.se" });
    db.lagg("medlemskap", { anvandare_id: CECILIA, bostad_id: X, agarandel: cecilia });
  }
  db.lagg("inbjudan", { id: INBJUDAN, bostad_id: X, epost: "bertil@exempel.se", inbjuden_av: ANNA, agarandel: 50, status: "utestaende" });
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

function formular(andel?: string): FormData {
  const f = new FormData();
  f.set("inbjudan_id", INBJUDAN);
  if (andel !== undefined) f.set("egen_andel", andel);
  return f;
}

const annasAndel = () => Number(h.db.tabell("medlemskap").find((m) => m.anvandare_id === ANNA)!.agarandel);
const status = () => h.db.tabell("inbjudan").find((i) => i.id === INBJUDAN)!.status;

beforeEach(() => seeda());

describe("andelen vid återkallelsen", () => {
  it("ett ifyllt fält sparar andelen, och inbjudan återkallas", async () => {
    expect(await aterkallaInbjudanAction({}, formular("100"))).toEqual({});
    expect(status()).toBe("aterkallad");
    expect(annasAndel()).toBe(100);
  });

  it("decimaler med komma går igenom", async () => {
    expect(await aterkallaInbjudanAction({}, formular("62,5"))).toEqual({});
    expect(annasAndel()).toBe(62.5);
  });

  it("ett tomt fält lämnar andelen orörd", async () => {
    expect(await aterkallaInbjudanAction({}, formular(""))).toEqual({});
    expect(status()).toBe("aterkallad");
    expect(annasAndel()).toBe(50);
  });

  it("utan fältet alls, som förut, lämnas andelen orörd", async () => {
    expect(await aterkallaInbjudanAction({}, formular())).toEqual({});
    expect(status()).toBe("aterkallad");
    expect(annasAndel()).toBe(50);
  });

  it("över 100 avvisas, och inbjudan ligger kvar", async () => {
    const svar = await aterkallaInbjudanAction({}, formular("120"));
    expect(svar.fel).toBeTruthy();
    expect(status()).toBe("utestaende");
    expect(annasAndel()).toBe(50);
  });

  it("noll avvisas, och inbjudan ligger kvar", async () => {
    const svar = await aterkallaInbjudanAction({}, formular("0"));
    expect(svar.fel).toBeTruthy();
    expect(status()).toBe("utestaende");
    expect(annasAndel()).toBe(50);
  });

  it("en andel som gör summan större än 100 % avvisas, och ingenting sparas", async () => {
    seeda({ cecilia: 40 });
    const fore = h.db.ogonblick();
    const svar = await aterkallaInbjudanAction({}, formular("70"));
    expect(svar.fel).toBeTruthy();
    expect(h.db.ogonblick()).toEqual(fore);
  });

  it("det som ryms bredvid en annan delägare går igenom", async () => {
    seeda({ cecilia: 40 });
    expect(await aterkallaInbjudanAction({}, formular("60"))).toEqual({});
    expect(annasAndel()).toBe(60);
  });
});
