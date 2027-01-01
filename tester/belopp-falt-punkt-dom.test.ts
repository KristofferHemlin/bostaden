// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { BeloppFalt } from "@/components/belopp-falt";
import { oreFranKronor } from "@/lib/format";

// docs/design.md, Typografi: punkten är ett decimaltecken också när hon
// skriver den. Funnet 2027-01-01 på kvittobo.com: 1020.95 skrivet tecken för
// tecken sparades som 102 095 kr, eftersom markören hamnade före kommat. Ett
// inklistrat belopp var rätt, så provet måste skriva ett tecken i taget där
// markören står – som ett tangentbord gör.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let behallare: HTMLDivElement;
let rot: Root;

function Falt() {
  const [v, satt] = useState("");
  return createElement(BeloppFalt, { value: v, onValueChange: satt });
}

beforeEach(async () => {
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
  await act(async () => rot.render(createElement(Falt)));
});
afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
});

async function skriv(text: string): Promise<string> {
  const f = behallare.querySelector("input")!;
  const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  for (const tecken of text) {
    await act(async () => {
      const m = f.selectionStart ?? f.value.length;
      const ny = f.value.slice(0, m) + tecken + f.value.slice(f.selectionEnd ?? m);
      satt.call(f, ny);
      f.setSelectionRange(m + 1, m + 1);
      f.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  return f.value;
}

describe("ett belopp skrivet tecken för tecken", () => {
  for (const [text, ore] of [
    ["1020.95", 102095],
    ["12.50", 1250],
    ["18500.50", 1850050],
    ["1020,95", 102095],
    [".50", 50],
    [",50", 50],
    ["4000000", 400000000],
    ["1234567.89", 123456789],
    // Punkt som tusental, som priser ofta skrivs: 1.020,95 blev 102,95 kr och
    // 1.000.000 blev 1 kr (genomtestningen 2027-01-01).
    ["1.020,95", 102095],
    ["18.500,50", 1850050],
    ["1.000.000", 100000000],
    ["1.020.95", 102095],
    ["4.000", 400000],
    ["1020.955", 102095],
    ["1020,95,", 102095],
  ] as const) {
    it(`${text} blir ${ore} öre`, async () => {
      expect(oreFranKronor(await skriv(text))).toBe(ore);
    });
  }

  it("en punkt som sätts in mitt i talet ger decimaler där", async () => {
    await skriv("102095");
    const f = behallare.querySelector("input")!;
    f.setSelectionRange(f.value.length - 2, f.value.length - 2);
    expect(await skriv(".")).toBe("1\u00a0020,95");
    expect(f.value.slice(0, f.selectionStart!)).toBe("1\u00a0020,");
  });
});
