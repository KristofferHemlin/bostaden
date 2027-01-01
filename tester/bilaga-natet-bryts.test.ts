// Genomtestningen 2027-01-01, fynd 2: brots natet mitt i en uppladdning stod
// "Sparar kvittot" kvar utan besked. Uppladdningen tar alltid slut med ett svar.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ begar: vi.fn(), bekrafta: vi.fn(), upp: vi.fn() }));
vi.mock("@/app/kostnad/bilaga-actions", () => ({
  begarBilagauppladdning: h.begar,
  bekraftaBilagauppladdning: h.bekrafta,
}));
vi.mock("@/lib/supabase/client", () => ({
  skapaWebbklient: () => ({ storage: { from: () => ({ uploadToSignedUrl: h.upp }) } }),
}));

import { TIDSGRANS_ANROP, TIDSGRANS_FIL } from "../src/lib/inom-tid";
import { laddaUppKostnadsbilaga } from "../src/lib/lagring/bilaga-klient";

const fil = new File([new Uint8Array([0xff, 0xd8, 0xff])], "kvitto.jpg", { type: "image/jpeg" });
const aldrig = () => new Promise(() => {});
const FEL = { ok: false, fel: "Ingen kontakt med servern. Försök igen." };

beforeEach(() => {
  vi.useFakeTimers();
  h.begar.mockReset().mockResolvedValue({ ok: true, nyckel: "n", token: "t", mimetyp: "image/jpeg" });
  h.upp.mockReset().mockResolvedValue({ error: null });
  h.bekrafta.mockReset().mockResolvedValue({ ok: true, bilagaId: "b1" });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("nätet bryts mitt i en uppladdning", () => {
  it("utan avbrott kommer bilagans id", async () => {
    expect(await laddaUppKostnadsbilaga("k", fil)).toEqual({ ok: true, bilagaId: "b1" });
    expect(vi.getTimerCount(), "ingen timer ligger kvar").toBe(0);
  });

  it.each(["begar", "upp", "bekrafta"] as const)("%s avvisas: ett fel, inget kast", async (steg) => {
    h[steg].mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await laddaUppKostnadsbilaga("k", fil)).toEqual(FEL);
  });

  it.each([
    ["begar", TIDSGRANS_ANROP],
    ["upp", TIDSGRANS_FIL],
    ["bekrafta", TIDSGRANS_ANROP],
  ] as const)("%s svarar aldrig: ett fel när tiden är ute, inte före", async (steg, grans) => {
    h[steg].mockImplementation(aldrig);
    let svar: unknown = null;
    void laddaUppKostnadsbilaga("k", fil).then((s) => (svar = s));
    await vi.advanceTimersByTimeAsync(grans - 1);
    expect(svar).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(svar).toEqual(FEL);
  });
});
