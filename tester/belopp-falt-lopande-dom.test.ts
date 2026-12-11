// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// docs/design.md, Typografi: "Det gäller även medan man skriver. Ett
// beloppsfält formaterar löpande: 4000000 blir 4 000 000 under inmatningen."
//
// Funnet av Kristoffer 2026-12-11 i produktionen: tillskottets belopp stod
// som 40000 medan han skrev, och listan visade sedan 40 000 kr. Samma sak
// gällde fonderna, köpkostnaderna och försäljningsutgifterna i checklistan –
// alla var vanliga <input> i stället för BeloppFalt.
//
// Provet skriver 40000 i varje fält och läser fältets värde: det ska vara
// 40 000 med hårt mellanslag. Det prövar dessutom att ett belopp som servern
// avvisar står kvar i fältet. Formulären skickas via action-propen, och React
// nollställer okontrollerade fält när actionen är klar, så det hon skrev
// försvann (sett i produktionen samma dag, på fonden vid försäljningen).
//
// Serverfunktionerna är attrapper som svarar med ett fel.

const h = vi.hoisted(() => ({ fel: { fel: "Avvisat i provet." } }));

vi.mock("@/app/forsaljning/foreningen/actions", () => ({
  sparaFond: vi.fn(async () => h.fel),
  laggTillTillskott: vi.fn(async () => ({ ...h.fel, falt: "belopp" })),
  sparaTillskottSvar: vi.fn(async () => ({})),
  taBortTillskott: vi.fn(async () => ({})),
}));
vi.mock("@/app/export/deklaration-actions", () => ({
  sparaKopkostnader: vi.fn(async () => h.fel),
  sparaForsaljningsutgifter: vi.fn(async () => h.fel),
  sparaArbeteForeForsaljningen: vi.fn(async () => ({})),
  sparaRedanDeklarerad: vi.fn(async () => ({})),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  usePathname: () => "/export/forsaljning",
  useSearchParams: () => new URLSearchParams(),
}));

import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { FondSvar } from "@/app/forsaljning/foreningen/fond-svar";
import { TillskottLista } from "@/app/forsaljning/foreningen/tillskott-lista";
import { KopkostnaderSvar, UtgifterSvar } from "@/app/export/deklaration-svar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const HÅRT = "\u00a0";

let behallare: HTMLDivElement;
let rot: Root;

beforeEach(() => {
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
  document.body.innerHTML = "";
});

async function rendera(el: ReactElement) {
  await act(async () => rot.render(el));
}

function knapp(text: string): HTMLButtonElement {
  const k = [...behallare.querySelectorAll("button")].find((b) => b.textContent === text);
  if (!k) throw new Error(`knappen ${text} finns inte`);
  return k as HTMLButtonElement;
}

function falt(namn: string): HTMLInputElement {
  const f = behallare.querySelector<HTMLInputElement>(`input[name="${namn}"]`);
  if (!f) throw new Error(`fältet ${namn} finns inte`);
  return f;
}

async function skriv(namn: string, text: string) {
  const f = falt(namn);
  const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    satt.call(f, text);
    f.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function skicka(text: string) {
  await act(async () => knapp(text).click());
  for (let i = 0; i < 10; i++) await act(async () => new Promise((r) => setTimeout(r, 0)));
}

type Fall = { namn: string; falt: string; knapp: string; rendera: () => Promise<void> };

const FALLEN: Fall[] = [
  {
    namn: "fonden vid köpet, på checklistans rad",
    falt: "belopp",
    knapp: "Spara",
    rendera: async () => {
      await rendera(createElement(FondSvar, { vilken: "kop", varde: null, kopteIn: false, paRaden: true }));
      await act(async () => knapp("Ja").click());
    },
  },
  {
    namn: "fonden vid försäljningen, i flödet",
    falt: "belopp",
    knapp: "Nästa",
    rendera: async () => {
      await rendera(createElement(FondSvar, { vilken: "forsaljning", varde: null, kopteIn: false }));
      await act(async () => knapp("Ja").click());
    },
  },
  {
    namn: "ett nytt kapitaltillskott",
    falt: "belopp",
    knapp: "Lägg till ett tillskott",
    rendera: async () => {
      await rendera(
        createElement(TillskottLista, {
          tillskott: [],
          tilltradesdatum: "2020-01-01",
          forsaljningsdatum: "2026-06-01",
          besvarad: false,
          iFlodet: false,
        }),
      );
      await act(async () => knapp("Ja").click());
    },
  },
  {
    namn: "köpkostnaderna",
    falt: "kopkostnader",
    knapp: "Spara",
    rendera: () => rendera(createElement(KopkostnaderSvar, { deklaration: "slut", kopkostnader: null, hjalp: "" })),
  },
  {
    namn: "försäljningsutgifterna",
    falt: "forsaljningsutgifter",
    knapp: "Spara",
    rendera: () => rendera(createElement(UtgifterSvar, { deklaration: "slut", utgifter: null })),
  },
];

describe("beloppsfälten formaterar medan man skriver", () => {
  for (const f of FALLEN) {
    it(`${f.namn}: 40000 blir 40 000 i fältet`, async () => {
      await f.rendera();
      await skriv(f.falt, "40000");
      expect(falt(f.falt).value).toBe(`40${HÅRT}000`);
    });

    it(`${f.namn}: ett avvisat belopp står kvar i fältet`, async () => {
      await f.rendera();
      await skriv(f.falt, "40000");
      await skicka(f.knapp);
      expect(behallare.textContent, "förutsättningen: servern avvisade").toContain("Avvisat i provet.");
      expect(falt(f.falt).value).toBe(`40${HÅRT}000`);
    });
  }
});

describe("ett sparat belopp visas formaterat", () => {
  it("fonden vid köpet med 15 000 kr sparat", async () => {
    await rendera(createElement(FondSvar, { vilken: "kop", varde: 1_500_000, kopteIn: false, paRaden: true }));
    expect(falt("belopp").value).toBe(`15${HÅRT}000`);
  });

  it("köpkostnaderna med 0 kr sparat visar 0", async () => {
    await rendera(createElement(KopkostnaderSvar, { deklaration: "slut", kopkostnader: 0, hjalp: "" }));
    expect(falt("kopkostnader").value).toBe("0");
  });
});

// docs/design.md, "Föreningens tal": utan poster visar Ja formuläret för ett
// nytt tillskott under kortvalen, så att det hon just tryckte på står kvar där
// det stod. Beslutat av Kristoffer 2026-12-11, efter att formuläret i
// produktionen dök upp ovanför och sköt ned valen.
describe("tillskotten: formuläret under kortvalen", () => {
  const fore = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

  async function lista() {
    await rendera(
      createElement(TillskottLista, {
        tillskott: [],
        tilltradesdatum: "2020-01-01",
        forsaljningsdatum: "2026-06-01",
        besvarad: false,
        iFlodet: false,
      }),
    );
  }

  it("Ja, Nej, beloppet, Lägg till ett tillskott och Spara står i den ordningen", async () => {
    await lista();
    await act(async () => knapp("Ja").click());
    const ordning = [knapp("Ja"), knapp("Nej"), falt("belopp"), knapp("Lägg till ett tillskott"), knapp("Spara")];
    for (let i = 1; i < ordning.length; i++) {
      expect(fore(ordning[i - 1], ordning[i]), `plats ${i}`).toBe(true);
    }
  });

  it("Nej och Spara skickar svaret nej", async () => {
    const { sparaTillskottSvar } = await import("@/app/forsaljning/foreningen/actions");
    vi.mocked(sparaTillskottSvar).mockClear();
    await lista();
    await act(async () => knapp("Nej").click());
    await skicka("Spara");
    expect(sparaTillskottSvar).toHaveBeenCalledOnce();
    expect((vi.mocked(sparaTillskottSvar).mock.calls[0][1] as FormData).get("val")).toBe("nej");
  });
});
