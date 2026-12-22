// @vitest-environment jsdom
// Besoksmatningen pa de publika sidorna (src/lib/besoksmatning.ts), beslutat
// av Kristoffer 2026-12-22. Provet kor filtrets text sa som den hamnar i
// sidan, inte en kopia, och ser att layouten bara lagger ut skriptet for den
// som inte ar inloggad.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SKRIPTETS_ADRESS, filtretsKallkod, koOchFilter } from "@/lib/besoksmatning";
import { SOKBARA_SIDOR } from "@/lib/publika-sidor";

const session = vi.hoisted(() => ({ anvandare: null as null | { id: string } }));
vi.mock("@/lib/session", () => ({
  hamtaAnvandare: async () => session.anvandare,
  hamtaAktivBostad: async () => null,
}));

type Handelse = { type: string; url: string };
const filter = new Function(`return (${filtretsKallkod(SOKBARA_SIDOR)});`)() as (h: Handelse) => Handelse | null;
const ORIGO = "https://kvittobo.com";

describe("filtret", () => {
  it("släpper igenom varje sökbar sida, med samma sida", () => {
    for (const s of SOKBARA_SIDOR) {
      expect(filter({ type: "pageview", url: ORIGO + s })?.url, s).toBe(ORIGO + s);
    }
  });

  it("stoppar varje annan sida, också en påhittad guide och inbjudan", () => {
    for (const s of ["/oversikt", "/kvitto/123", "/installningar", "/export", "/inbjudan/abc", "/guider/finns-inte", "/losenord/nytt", "/auth/callback"]) {
      expect(filter({ type: "pageview", url: ORIGO + s }), s).toBeNull();
    }
  });

  it("tar bort sökparametrar och ankare, men behåller utm_ och resten av händelsen", () => {
    const ut = filter({ type: "pageview", url: `${ORIGO}/login?epost=a%40b.se&next=%2Foversikt&utm_source=facebook&utm_campaign=jul#x` });
    expect(ut).toEqual({ type: "pageview", url: `${ORIGO}/login?utm_source=facebook&utm_campaign=jul` });
  });

  it("stoppar en adress som inte går att läsa", () => {
    expect(filter({ type: "pageview", url: "inte en adress" })).toBeNull();
  });

  it("kön skapas och filtret registreras som beforeSend", () => {
    const w = {} as { va?: (...a: unknown[]) => void; vaq?: unknown[][] };
    new Function("window", koOchFilter(SOKBARA_SIDOR))(w);
    expect(w.vaq?.[0]?.[0]).toBe("beforeSend");
    expect(typeof w.vaq?.[0]?.[1]).toBe("function");
  });
});

describe("layouten", () => {
  beforeEach(() => {
    session.anvandare = null;
  });
  const rendera = async () => {
    const { default: RootLayout } = await import("@/app/layout");
    return renderToStaticMarkup(await RootLayout({ children: null }));
  };

  it("lägger ut skriptet och filtret för den som inte är inloggad", async () => {
    const html = await rendera();
    expect(html).toContain(`src="${SKRIPTETS_ADRESS}"`);
    expect(html).toContain("data-besoksmatning");
  });

  it("lägger inte ut något för den som är inloggad", async () => {
    session.anvandare = { id: "u1" };
    const html = await rendera();
    expect(html).not.toContain(SKRIPTETS_ADRESS);
    expect(html).not.toContain("data-besoksmatning");
  });
});
