// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { act, createElement, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { BeloppFalt } from "@/components/belopp-falt";
import { oreFranKronor } from "@/lib/format";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// docs/design.md, Typografi: punkten är ett decimaltecken också när hon
// skriver den. Funnet 2027-01-01 på kvittobo.com: 1020.95 skrivet tecken för
// tecken sparades som 102 095 kr, eftersom markören hamnade före kommat. Ett
// inklistrat belopp var rätt, så provet måste skriva ett tecken i taget där
// markören står – som ett tangentbord gör.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let behallare: HTMLDivElement;
let rot: Root;
let skickat = 0;

function Falt() {
  const [v, satt] = useState("");
  return createElement(
    "form",
    { onSubmit: (e: { preventDefault(): void }) => (e.preventDefault(), void (skickat += 1)) },
    createElement(BeloppFalt, { value: v, onValueChange: satt }),
  );
}

beforeEach(async () => {
  skickat = 0;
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
    ["4.000", 400000],
  ] as const) {
    it(`${text} blir ${ore} öre`, async () => {
      expect(oreFranKronor(await skriv(text))).toBe(ore);
    });
  }

  // Det hon skrev står kvar, rött, och formuläret skickas inte.
  for (const text of ["10.20,95", "1,020.95", "1,020", "1020,95,"]) {
    it(`${text} blir rött och skickas inte`, async () => {
      const visat = await skriv(text);
      expect(visat).toBe(text);
      const f = behallare.querySelector("input")!;
      expect(f.getAttribute("aria-invalid")).toBe("true");
      const mening = behallare.querySelector('[role="alert"]')!;
      expect(f.getAttribute("aria-describedby")).toBe(mening.id);
      const mall = lydelseITabellrad(lasDesign(), "Under ett otydligt belopp").replace(/^\*"|"\*$/g, "");
      expect(mening.textContent!.replace(/\u00a0/g, " ")).toBe(mall);
      await act(async () => behallare.querySelector("form")!.requestSubmit());
      expect(skickat).toBe(0);
    });
  }

  it("rättat går det att skicka", async () => {
    await skriv("1,020");
    const f = behallare.querySelector("input")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(f, "1,02");
      f.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(f.getAttribute("aria-invalid")).toBeNull();
    await act(async () => behallare.querySelector("form")!.requestSubmit());
    expect(skickat).toBe(1);
  });

  it("mitt i 1.000.000 sägs inget förrän hon sparar", async () => {
    await skriv("1.000.0");
    expect(behallare.querySelector('[role="alert"]')).toBeNull();
    await act(async () => behallare.querySelector("form")!.requestSubmit());
    expect(skickat).toBe(0);
    expect(behallare.querySelector('[role="alert"]')).not.toBeNull();
  });

  it("en punkt som sätts in mitt i talet ger decimaler där", async () => {
    await skriv("102095");
    const f = behallare.querySelector("input")!;
    f.setSelectionRange(f.value.length - 2, f.value.length - 2);
    expect(await skriv(".")).toBe("1\u00a0020,95");
    expect(f.value.slice(0, f.selectionStart!)).toBe("1\u00a0020,");
  });
});
