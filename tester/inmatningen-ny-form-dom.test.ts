// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

// Inmatningen i ny form (beslutat 2026-12-13): Ja/Nej med Nej forvalt for ROT
// och den privata delen, "Avläst" vid de falt avlasningen fyllde i – borta
// sa snart hon andrar faltet – och Spara som leder tillbaka dit hon kom
// ifran, med kvittots id for bekraftelseraden.
//
// Markeringen "Avläst" lases ur docs/design.md, "Kvittosidorna, ny form",
// inne i provet (tester/_kvittosidorna-design.ts).

const h = vi.hoisted(() => ({
  push: vi.fn(),
  sparaKostnad: vi.fn(),
  sparaUtkastfalten: vi.fn(async () => ({})),
  falt: null as Record<string, unknown> | null,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: h.push, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/app/kostnad/[id]/actions", () => ({
  taBortKostnad: vi.fn(async () => ({})),
  taBortBilagaAction: vi.fn(async () => ({})),
  revalideraKostnadssida: vi.fn(async () => {}),
  taBortUtkastRad: vi.fn(async () => ({})),
}));
vi.mock("@/lib/lagring/bilaga-klient", () => ({ laddaUppKostnadsbilaga: vi.fn() }));
vi.mock("@/app/kostnad/bilaga-actions", () => ({
  analyseraBilaga: vi.fn(async () => (h.falt ? { kord: true, falt: h.falt } : {})),
  taBortBilaga: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/app/kostnad/nytt/actions", () => ({
  skapaUtkast: vi.fn(async () => ({})),
  sparaKostnad: h.sparaKostnad,
  sparaUtkastfalten: h.sparaUtkastfalten,
}));

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NyKostnadForm, type Utkast } from "@/app/kostnad/nytt/form";
import { avlastMarkering, leverantorExempel } from "./_kvittosidorna-design";
import { jaNejFraga, jaNejValt, svara } from "./_ja-nej";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BOSTAD = { id: "b0000000-0000-4000-8000-0000000000d1", namn: null };
const INNEHAV = { inkopsdatum: "2019-06-01", forsaljningsdatum: null };
const PROJEKT = "/projekt/a0000000-0000-4000-8000-0000000000d1";
const KOSTNAD = "c0000000-0000-4000-8000-0000000000d1";
const ROT_FRAGA = "Drogs ROT eller grön teknik av på fakturan?";
const PRIVAT_FRAGA = "Var något på kvittot privat?";

let behallare: HTMLDivElement;
let rot: Root;

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
  h.falt = null;
  h.push.mockReset();
  h.sparaKostnad.mockReset();
  h.sparaUtkastfalten.mockClear();
});

async function rendera(props: { utkast?: Utkast; fran?: string | null }) {
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
  await act(async () =>
    rot.render(
      createElement(NyKostnadForm, {
        fran: props.fran ?? null,
        avbrytTill: props.fran ?? "/",
        bostad: BOSTAD,
        kopeskilling: null, innehav: INNEHAV,
        utkast: props.utkast,
      }),
    ),
  );
  // Avlasningen ar asynkron; lat den bli klar.
  for (let i = 0; i < 5; i++) await act(async () => {});
}

/** Faltets etikett och dess markering, om den har nagon. */
function markering(etikett: string): string | null {
  const span = [...behallare.querySelectorAll("label > span:first-child")].find(
    (s) => s.firstChild?.textContent === etikett,
  );
  if (!span) throw new Error(`hittade ingen etikett "${etikett}"`);
  return span.querySelector("[data-markering]")?.textContent ?? null;
}

function falt(selektor: string): HTMLInputElement {
  const f = behallare.querySelector<HTMLInputElement>(selektor);
  if (!f) throw new Error(`hittade inget falt ${selektor}`);
  return f;
}

async function skriv(selektor: string, text: string) {
  const f = falt(selektor);
  const sattare = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    sattare.call(f, text);
    f.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function knapp(text: string): HTMLButtonElement {
  // Fragan om bilagan ligger utanfor formularets behallare.
  const k = [...document.querySelectorAll("button")].find((b) => b.textContent === text);
  if (!k) throw new Error(`hittade ingen knapp "${text}"`);
  return k;
}

const OAVLAST_UTKAST: Utkast = {
  id: KOSTNAD,
  anteckning: null,
  bilagor: [
    {
      id: "d0000000-0000-4000-8000-0000000000d1",
      filnamn: "faktura.png",
      arPdf: false,
      arBild: false,
      analyserad: false,
      sidantal: null,
      bredd: null,
      hojd: null,
      storlek: 240_000,
    },
  ],
};

describe("Ja/Nej med Nej förvalt", () => {
  it("ett nytt kvitto: båda frågorna står på Nej och inget belopp finns att fylla i", async () => {
    await rendera({});
    expect(jaNejValt(jaNejFraga(behallare, ROT_FRAGA))).toBe("Nej");
    expect(jaNejValt(jaNejFraga(behallare, PRIVAT_FRAGA))).toBe("Nej");
    expect(behallare.querySelector('input[name="rot_utnyttjat"]')).toBeNull();
    expect(behallare.querySelector('input[name="privatbelopp"]')).toBeNull();

    await svara(jaNejFraga(behallare, ROT_FRAGA), "Ja");
    expect(behallare.querySelector('input[name="rot_utnyttjat"]')).not.toBeNull();
  });

  it("ett utkast med ett ROT-belopp öppnar på Ja, och Nej sparar utkastet utan beloppet", async () => {
    await rendera({
      utkast: {
        id: KOSTNAD,
        anteckning: null,
        falt: { belopp: "", datum: "", dokumentdatum: "", leverantor: "", rot: "3 000" },
        bilagor: [],
      },
    });
    const fraga = jaNejFraga(behallare, ROT_FRAGA);
    expect(jaNejValt(fraga)).toBe("Ja");
    expect(falt('input[name="rot_utnyttjat"]').value).toBe("3 000");

    h.sparaUtkastfalten.mockClear();
    await svara(fraga, "Nej");
    // Utkastet sparas efter en kort paus.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1500));
    });
    const anrop = h.sparaUtkastfalten.mock.calls as unknown as [string, { rot: string }][];
    expect(anrop.length, "utkastet sparades inte efter Nej").toBeGreaterThan(0);
    expect(anrop[anrop.length - 1]).toEqual([KOSTNAD, expect.objectContaining({ rot: "" })]);
  });
});

describe("Avläst vid de fält avläsningen fyllde i", () => {
  it("markeras efter avläsningen, ROT blir Ja, och markeringen går när hon ändrar fältet", async () => {
    h.falt = {
      betaldatum: "2026-03-14",
      dokumentdatum: "2026-03-14",
      leverantor: "Badrumsfixarna i Norr AB",
      totalbelopp: 1_250_000,
      rot_utnyttjat: 300_000,
    };
    await rendera({ utkast: OAVLAST_UTKAST });

    expect(markering("Totalbelopp")).toBe(avlastMarkering());
    expect(markering("Datum på kvittot eller fakturan")).toBe(avlastMarkering());
    expect(markering("Leverantör")).toBe(avlastMarkering());
    expect(jaNejValt(jaNejFraga(behallare, ROT_FRAGA))).toBe("Ja");
    expect(markering("ROT eller grön teknik")).toBe(avlastMarkering());

    await skriv('input[name="leverantor"]', "Badrumsfixarna AB");
    expect(markering("Leverantör")).toBeNull();
    // De andra ar fortfarande avlasta.
    expect(markering("Totalbelopp")).toBe(avlastMarkering());
    expect(markering("Datum på kvittot eller fakturan")).toBe(avlastMarkering());
  });

  it("utan avläsning finns ingen markering", async () => {
    await rendera({});
    expect(markering("Totalbelopp")).toBeNull();
    expect(markering("Leverantör")).toBeNull();
  });

  it("leverantörsfältets exempel är det i design.md", async () => {
    await rendera({});
    expect(falt('input[name="leverantor"]').placeholder).toBe(leverantorExempel());
  });
});

describe("Spara leder tillbaka dit hon kom ifrån", () => {
  async function fyllOchSpara() {
    h.sparaKostnad.mockResolvedValue({ kostnadId: KOSTNAD });
    await skriv('input[name="totalbelopp"]', "1250");
    await skriv('input[aria-label="Datum på kvittot eller fakturan, år"]', "2026");
    await skriv('input[aria-label="Datum på kvittot eller fakturan, månad"]', "05");
    await skriv('input[aria-label="Datum på kvittot eller fakturan, dag"]', "01");
    await skriv('input[name="leverantor"]', "Bygghandeln");
    await act(async () => knapp("Spara kvitto").click());
    await act(async () => knapp("Spara ändå").click());
    for (let i = 0; i < 5; i++) await act(async () => {});
  }

  it("från ett projekt: till projektet, med kvittots id", async () => {
    await rendera({ fran: PROJEKT });
    await fyllOchSpara();
    expect(h.push.mock.calls).toEqual([[`${PROJEKT}?sparat=${KOSTNAD}`]]);
  });

  it("utan känt ursprung: till översikten", async () => {
    await rendera({ fran: null });
    await fyllOchSpara();
    expect(h.push.mock.calls).toEqual([[`/?sparat=${KOSTNAD}`]]);
  });
});
