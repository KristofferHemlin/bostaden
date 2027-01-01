// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// En bilaga som inte kom fram: vilken, och att försöka igen.

const h = vi.hoisted(() => ({ laddaUpp: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/app/kostnad/[id]/actions", () => ({
  revalideraKostnadssida: vi.fn(async () => {}),
  taBortBilagaAction: vi.fn(async () => ({})),
  taBortKostnad: vi.fn(async () => ({})),
  taBortUtkastRad: vi.fn(async () => ({})),
}));
vi.mock("@/lib/lagring/bilaga-klient", () => ({ laddaUppKostnadsbilaga: h.laddaUpp }));
vi.mock("@/app/kostnad/bilaga-actions", () => ({
  analyseraBilaga: vi.fn(async () => ({ kord: false, falt: {} })),
  taBortBilaga: vi.fn(async () => ({ ok: true })),
  begarBilagauppladdning: vi.fn(async () => ({})),
  bekraftaBilagauppladdning: vi.fn(async () => ({})),
}));
vi.mock("@/app/kostnad/nytt/actions", () => ({
  skapaUtkast: vi.fn(async () => ({})),
  sparaKostnad: vi.fn(async () => ({})),
}));

import { lasDesign, lydelseITabellrad } from "./_designtabell";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NyKostnadForm } from "@/app/kostnad/nytt/form";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let behallare: HTMLDivElement;
let rot: Root;

beforeEach(() => {
  h.laddaUpp.mockReset();
  globalThis.URL.createObjectURL ??= () => "blob:x";
  globalThis.URL.revokeObjectURL ??= () => {};
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
});

const larm = () => [...document.querySelectorAll('[role="alert"]')].map((e) => e.textContent ?? "");

async function vantaPa(vad: string, finns: () => boolean) {
  for (let i = 0; i < 40 && !finns(); i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
  if (!finns()) throw new Error(`${vad} visades aldrig`);
}

async function valj(filer: File[]) {
  await act(async () =>
    rot.render(
      createElement(NyKostnadForm, {
        fran: null,
        avbrytTill: "/",
        utkast: { id: "d0000000-0000-4000-8000-000000000001", anteckning: null, bilagor: [] },
        bostad: { id: "b0000000-0000-4000-8000-00000000000a", namn: null },
        kopeskilling: null, innehav: { inkopsdatum: "2019-06-01", forsaljningsdatum: null },
      }),
    ),
  );
  const input = behallare.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error("hittade inget filfält");
  Object.defineProperty(input, "files", { value: filer, configurable: true });
  await act(async () => input.dispatchEvent(new Event("change", { bubbles: true })));
}

// Beskedet star vid bilagan sedan 2027-01-01 (docs/design.md, "När något inte
// kom med"): filens egen rad sager vilken det galler, och "Försök igen" tar
// samma fil igen.
function lydelse(rad: string): string {
  const m = lydelseITabellrad(lasDesign(), rad).match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat`);
  return m[1];
}

const fil = (namn: string, typ = "image/jpeg") => new File([new Uint8Array([0xff, 0xd8, 0xff])], namn, { type: typ });
const rutan = () => {
  const r = document.querySelector("[data-varningsruta]");
  return r ? [...r.querySelectorAll("p, button")].map((e) => e.textContent) : null;
};
const rader = () => [...document.querySelectorAll("[data-bilagerad]")].map((r) => [...r.querySelectorAll("p")].map((p) => p.textContent));

describe("en bilaga som inte kom fram", () => {
  it("två filer, den andra misslyckas: bara dess rad säger Inte sparad", async () => {
    h.laddaUpp.mockImplementation(async (_id: string, f: File) =>
      f.name === "faktura-sida-2.jpg" ? { ok: false, fel: "nätverket svarade inte." } : { ok: true, bilagaId: "e1" },
    );
    await valj([fil("faktura-sida-1.jpg"), fil("faktura-sida-2.jpg")]);
    await vantaPa("beskedet", () => rutan() !== null);
    expect(h.laddaUpp, "förutsättningen: båda laddades upp").toHaveBeenCalledTimes(2);
    expect(rutan()).toEqual([lydelse("Rubriken, en bild"), lydelse("Raden under"), lydelse("Knappen")]);
    const [ett, tva] = rader();
    expect(ett[1]).not.toBe(lydelse("Filens rad"));
    expect(tva).toEqual(["faktura-sida-2.jpg", lydelse("Filens rad")]);
    expect(larm().join(" ")).toContain(lydelse("Rubriken, en bild"));
  });

  it("båda misslyckas: rubriken räknar dem, och båda raderna säger det", async () => {
    h.laddaUpp.mockResolvedValue({ ok: false, fel: "nätverket svarade inte." });
    await valj([fil("a.jpg"), fil("b.jpg")]);
    await vantaPa("beskedet", () => rutan() !== null);
    expect(rutan()![0]).toBe(lydelse("Rubriken, flera filer"));
    expect(rader().map((r) => r[1])).toEqual([lydelse("Filens rad"), lydelse("Filens rad")]);
  });

  it("en PDF är en fil, inte en bild", async () => {
    h.laddaUpp.mockResolvedValue({ ok: false, fel: "nätverket svarade inte." });
    await valj([fil("faktura.pdf", "application/pdf")]);
    await vantaPa("beskedet", () => rutan() !== null);
    expect(rutan()![0]).toBe(lydelse("Rubriken, en annan fil"));
  });

  it("Försök igen laddar upp samma fil, och rutan försvinner när det gick", async () => {
    h.laddaUpp.mockResolvedValueOnce({ ok: false, fel: "x" }).mockResolvedValue({ ok: true, bilagaId: "e2" });
    const f = fil("a.jpg");
    await valj([f]);
    await vantaPa("beskedet", () => rutan() !== null);
    await act(async () => document.querySelector<HTMLButtonElement>("[data-varningsruta] button")!.click());
    await vantaPa("att rutan försvann", () => rutan() === null);
    expect(h.laddaUpp).toHaveBeenCalledTimes(2);
    expect(h.laddaUpp.mock.calls[1][1]).toBe(f);
    expect(rader()[0][1]).not.toBe(lydelse("Filens rad"));
  });
});
