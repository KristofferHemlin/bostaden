// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Återkallelsen av en inbjudan fragar forst (docs/design.md, "Återkallelsen
// frågar först", beslutat av Kristoffer 2026-12-08). Lydelserna lases ur
// designfilen inne i provet, aldrig ur koden.

const h = vi.hoisted(() => ({ aterkalla: vi.fn(async (_f: unknown, _fd: FormData) => ({})) }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  usePathname: () => "/",
}));
vi.mock("@/app/inbjudan/actions", () => ({
  skapaInbjudanAction: vi.fn(async () => ({})),
  aterkallaInbjudanAction: h.aterkalla,
  visaInbjudanAction: vi.fn(async () => ({})),
}));

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { TillgangKort } from "@/app/installningar/dela-bostaden";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const EXEMPELADRESS = "anna@exempel.se";
const ADRESS = "bertil@exempel.se";

/** Fragan och ja-svaret ur design.md. Kastar med namn om de inte hittas. */
function lydelserna(): { fraga: (epost: string) => string; ja: string } {
  const design = readFileSync(path.join(process.cwd(), "docs", "design.md"), "utf-8");
  const start = design.indexOf("**Återkallelsen frågar först**");
  if (start < 0) throw new Error('design.md saknar stycket "Återkallelsen frågar först"');
  const del = design.slice(start, start + 1500);
  const fraga = del.match(/\n> (Återkalla inbjudan till .+)\n/)?.[1];
  const ja = del.match(/\n> \*\*(.+?)\*\* · Avbryt\n/)?.[1];
  if (!fraga || !fraga.includes(EXEMPELADRESS)) throw new Error("design.md saknar fragan med exempeladressen");
  if (!ja) throw new Error("design.md saknar ja-svaret");
  return { fraga: (epost) => fraga.replace(EXEMPELADRESS, epost), ja };
}

let behallare: HTMLDivElement;
let rot: Root;

beforeEach(() => {
  vi.clearAllMocks();
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
});

function knapp(text: string): HTMLButtonElement {
  const k = [...behallare.querySelectorAll("button")].find((b) => b.textContent === text);
  if (!k) throw new Error(`hittade ingen knapp "${text}"`);
  return k;
}

async function rendera() {
  await act(async () =>
    rot.render(
      createElement(TillgangKort, {
        data: {
          medlemmar: [{ epost: "anna@exempel.se", du: true, andel: 50 }],
          inbjudningar: [{ id: "i1", epost: ADRESS, andel: 50, franDig: true }],
        },
      }),
    ),
  );
}

async function vantaPaAnrop() {
  for (let i = 0; i < 20 && h.aterkalla.mock.calls.length === 0; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
}

describe("återkalla en inbjudan", () => {
  it("ett tryck pa Återkalla fragar, och skickar ingenting", async () => {
    const { fraga } = lydelserna();
    await rendera();
    await act(async () => knapp("Återkalla").click());
    await vantaPaAnrop();

    expect(h.aterkalla).not.toHaveBeenCalled();
    const dialog = behallare.querySelector('[role="dialog"]');
    expect(dialog?.querySelector("p")?.textContent).toBe(fraga(ADRESS));
  });

  it("ja-svaret aterkallar just den inbjudan", async () => {
    const { ja } = lydelserna();
    await rendera();
    await act(async () => knapp("Återkalla").click());
    await act(async () => knapp(ja).click());
    await vantaPaAnrop();

    expect(h.aterkalla).toHaveBeenCalledTimes(1);
    expect(h.aterkalla.mock.calls[0][1].get("inbjudan_id")).toBe("i1");
  });

  it("Avbryt stanger fragan utan att aterkalla", async () => {
    await rendera();
    await act(async () => knapp("Återkalla").click());
    await act(async () => knapp("Avbryt").click());
    await vantaPaAnrop();

    expect(h.aterkalla).not.toHaveBeenCalled();
    expect(behallare.querySelector('[role="dialog"]')).toBeNull();
    expect(knapp("Återkalla")).toBeTruthy();
  });
});

describe("medan fragan star", () => {
  it("lankarna pa raden ar dolda, som vid Bostaden är inte såld", async () => {
    await rendera();
    await act(async () => knapp("Återkalla").click());
    const texter = [...behallare.querySelectorAll("button")].map((b) => b.textContent);
    expect(texter).not.toContain("Återkalla");
    expect(texter).not.toContain("Visa länken igen");
  });
});
