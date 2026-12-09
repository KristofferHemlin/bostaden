// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Fältet "Din ägarandel" i frågan före en återkallelse (docs/design.md, "Och
// frågan tar med din andel", beslutat av Kristoffer 2026-12-09). Etiketten och
// hjälptexten läses ur designfilen inne i provet, aldrig ur koden.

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
import { TillgangKort, type TillgangData } from "@/app/installningar/dela-bostaden";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function lydelserna(): { etikett: string; hjalp: string } {
  const design = readFileSync(path.join(process.cwd(), "docs", "design.md"), "utf-8");
  const start = design.indexOf("**Och frågan tar med din andel.**");
  if (start < 0) throw new Error('design.md saknar stycket "Och frågan tar med din andel"');
  const del = design.slice(start, start + 1500);
  const etikett = del.match(/med etiketten \*\*"(.+?)"\*\*/)?.[1];
  const hjalp = del.match(/hjälptexten:\n\n> (.+)\n/)?.[1];
  if (!etikett) throw new Error("design.md saknar fältets etikett");
  if (!hjalp) throw new Error("design.md saknar fältets hjälptext");
  return { etikett, hjalp };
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

const BERTIL = "bertil@exempel.se";

async function oppnaFragan(data: TillgangData) {
  await act(async () => rot.render(createElement(TillgangKort, { data })));
  await act(async () => knapp("Återkalla").click());
}

/** Fältet i frågan, hittat på etiketten ur design.md. */
function faltet(): { input: HTMLInputElement; hjalp: string } {
  const { etikett } = lydelserna();
  const dialog = behallare.querySelector('[role="dialog"]');
  if (!dialog) throw new Error("ingen fråga öppen");
  const label = [...dialog.querySelectorAll("label")].find((l) => l.textContent?.startsWith(etikett));
  if (!label) throw new Error(`frågan saknar fältet "${etikett}"`);
  const input = label.querySelector("input");
  if (!input) throw new Error("etiketten saknar fält");
  return { input, hjalp: label.textContent ?? "" };
}

const anna = (andel: number | null) => ({ epost: "anna@exempel.se", du: true, andel });

describe("fältet Din ägarandel", () => {
  it("står i frågan med hjälptexten ur design.md", async () => {
    await oppnaFragan({ medlemmar: [anna(50)], inbjudningar: [{ id: "i1", epost: BERTIL, andel: 50, franDig: true }] });
    expect(faltet().hjalp).toContain(lydelserna().hjalp);
  });

  it("förifylls med din andel plus inbjudans när du bjöd in: 50 och 50 ger 100", async () => {
    await oppnaFragan({ medlemmar: [anna(50)], inbjudningar: [{ id: "i1", epost: BERTIL, andel: 50, franDig: true }] });
    expect(faltet().input.value).toBe("100");
  });

  it("decimaler skrivs med komma", async () => {
    await oppnaFragan({ medlemmar: [anna(37.5)], inbjudningar: [{ id: "i1", epost: BERTIL, andel: 25, franDig: true }] });
    expect(faltet().input.value).toBe("62,5");
  });

  it("bjöd någon annan in förifylls din nuvarande andel", async () => {
    await oppnaFragan({ medlemmar: [anna(50)], inbjudningar: [{ id: "i1", epost: BERTIL, andel: 50, franDig: false }] });
    expect(faltet().input.value).toBe("50");
  });

  it("en inbjudan utan andel förifyller din nuvarande andel", async () => {
    await oppnaFragan({ medlemmar: [anna(50)], inbjudningar: [{ id: "i1", epost: BERTIL, andel: null, franDig: true }] });
    expect(faltet().input.value).toBe("50");
  });

  it("en andel som inte är angiven ger ett tomt fält", async () => {
    await oppnaFragan({ medlemmar: [anna(null)], inbjudningar: [{ id: "i1", epost: BERTIL, andel: 50, franDig: true }] });
    expect(faltet().input.value).toBe("");
  });

  it("förslaget gör aldrig summan större än 100 %: det som ryms bredvid de andra", async () => {
    await oppnaFragan({
      medlemmar: [anna(40), { epost: "cecilia@exempel.se", du: false, andel: 30 }],
      inbjudningar: [{ id: "i1", epost: BERTIL, andel: 50, franDig: true }],
    });
    // 40 + 50 vore 90; bredvid Cecilias 30 ryms 70.
    expect(faltet().input.value).toBe("70");
  });

  // Uppmätt i produktionen 2026-12-09: med 120 i fältet stod felet under
  // fältet och Ja var ändå tänt. Ett tryck skickade, servern vägrade, och
  // samma fel stod då två gånger i frågan. En spärr som ska stoppa något
  // stoppar det (CLAUDE.md, "Ett besked som bara bärs av en färg finns inte").
  it("ett ogiltigt värde stänger av ja-svaret, och ingenting skickas", async () => {
    await oppnaFragan({ medlemmar: [anna(50)], inbjudningar: [{ id: "i1", epost: BERTIL, andel: 50, franDig: true }] });
    const input = faltet().input;
    const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    await act(async () => {
      satt.call(input, "120");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    // Förutsättningen: fältet visar sitt fel.
    expect(behallare.querySelector('[role="dialog"] [role="alert"]')?.textContent).toBeTruthy();
    expect(knapp("Ja, återkalla").disabled).toBe(true);
    await act(async () => knapp("Ja, återkalla").click());
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(h.aterkalla).not.toHaveBeenCalled();

    await act(async () => {
      satt.call(input, "");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(knapp("Ja, återkalla").disabled, "ett tomt fält är inget fel här").toBe(false);
  });

  it("ja-svaret skickar fältets värde med", async () => {
    await oppnaFragan({ medlemmar: [anna(50)], inbjudningar: [{ id: "i1", epost: BERTIL, andel: 50, franDig: true }] });
    await act(async () => knapp("Ja, återkalla").click());
    for (let i = 0; i < 20 && h.aterkalla.mock.calls.length === 0; i++) {
      await act(async () => {
        await new Promise((r) => setTimeout(r, 0));
      });
    }
    expect(h.aterkalla).toHaveBeenCalledTimes(1);
    expect(h.aterkalla.mock.calls[0][1].get("egen_andel")).toBe("100");
    expect(h.aterkalla.mock.calls[0][1].get("inbjudan_id")).toBe("i1");
  });
});
