import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Sparar två delägare i samma ögonblick avbryter databasen den ena (P2034).
// Till 2026-12-31 blev det en felsida; nu körs sparandet om från början.

const h = vi.hoisted(() => ({ transaktion: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ prisma: { $transaction: h.transaktion } }));

import { ANTAL_FORSOK, serialiserbart } from "@/lib/serialiserbar";

const fel = (code: string) => new Prisma.PrismaClientKnownRequestError("krock", { code, clientVersion: "6" });

beforeEach(() => {
  h.transaktion.mockReset();
});

describe("serialiserbart", () => {
  it("kör om hela arbetet när databasen avbröt det för ett samtidigt sparande", async () => {
    h.transaktion.mockRejectedValueOnce(fel("P2034")).mockResolvedValueOnce("sparat");
    const arbete = async () => "sparat";
    await expect(serialiserbart(arbete)).resolves.toBe("sparat");
    expect(h.transaktion.mock.calls).toEqual([
      [arbete, { isolationLevel: "Serializable" }],
      [arbete, { isolationLevel: "Serializable" }],
    ]);
  });

  it("ger upp efter det sista försöket och visar felet", async () => {
    h.transaktion.mockRejectedValue(fel("P2034"));
    await expect(serialiserbart(async () => null)).rejects.toMatchObject({ code: "P2034" });
    expect(h.transaktion).toHaveBeenCalledTimes(ANTAL_FORSOK);
  });

  it("försöker inte igen vid ett annat fel", async () => {
    h.transaktion.mockRejectedValue(fel("P2002"));
    await expect(serialiserbart(async () => null)).rejects.toMatchObject({ code: "P2002" });
    expect(h.transaktion).toHaveBeenCalledTimes(1);
  });
});

it("ingen serialiserbar transaktion i src går förbi omförsöket", () => {
  const filer = (readdirSync("src", { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f));
  expect(filer.length).toBeGreaterThan(100);
  const traffar = filer.filter((f) =>
    readFileSync(join("src", f), "utf8").includes("TransactionIsolationLevel.Serializable"),
  );
  expect(traffar).toEqual([join("lib", "serialiserbar.ts")]);
});
