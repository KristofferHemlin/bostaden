// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Återkallelsen i ett ark (docs/design.md, "Återkallelsen frågar först" och
// "Och frågan tar med din andel"; arket beslutat av Kristoffer 2026-12-18).
// Ett tryck på Återkalla öppnar arket och skickar ingenting. Arket har
// frågan som rubrik, meningen om länken, listan med andelarna efter
// återkallelsen, fältet för den egna andelen med sin hjälptext, och
// Återkalla inbjudan med Avbryt under. Efteråt står en grön rad i kortet.
//
// Lydelserna läses ur tabellen i design.md inne i proven, aldrig ur koden.
// Exempeladressen där är anna@exempel.se; proven byter den mot sin egen.
// Fallen från de två äldre filerna (aterkalla-inbjudan-fragar och
// aterkalla-inbjudan-andel-dom) står kvar här med samma tal.

const h = vi.hoisted(() => ({
  aterkalla: vi.fn(async (_f: unknown, _fd: FormData): Promise<Record<string, string>> => ({})),
}));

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

const EXEMPEL = "anna@exempel.se";
const DU = "du@exempel.se";
const BERTIL = "bertil@exempel.se";
const CECILIA = "cecilia@exempel.se";

/** En lydelse ur tabellen, med exempeladressen utbytt. */
function lydelse(rad: string, epost = BERTIL): string {
  const m = lydelseITabellrad(lasDesign(), rad).match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`raden "${rad}" i design.md har ingen citerad text`);
  return m[1].replaceAll(EXEMPEL, epost);
}

let behallare: HTMLDivElement;
let rot: Root;

beforeEach(() => {
  h.aterkalla.mockReset();
  h.aterkalla.mockImplementation(async () => ({}));
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
});

const mellanslag = (t: string | null | undefined) => (t ?? "").replace(/[  ]/g, " ").replace(/\s+/g, " ").trim();

const du = (andel: number | null) => ({ epost: DU, du: true, andel });
const tva = (andel: number | null = 50, franDig = true): TillgangData => ({
  medlemmar: [du(50)],
  inbjudningar: [{ id: "i1", epost: BERTIL, andel, franDig }],
});

async function rendera(data: TillgangData) {
  await act(async () => rot.render(createElement(TillgangKort, { data })));
}

/** Arket – det ligger i body, inte i kortet. */
function ark(): HTMLElement {
  const d = document.querySelector<HTMLElement>('[role="dialog"]');
  if (!d) throw new Error("inget ark öppet");
  return d;
}
const arkFinns = () => document.querySelector('[role="dialog"]') !== null;

function knappI(rot: ParentNode, text: string): HTMLButtonElement {
  const k = [...rot.querySelectorAll("button")].find((b) => mellanslag(b.textContent) === text);
  if (!k) throw new Error(`hittade ingen knapp "${text}"`);
  return k;
}

async function oppna(data: TillgangData) {
  await rendera(data);
  await act(async () => knappI(behallare, "Återkalla").click());
}

function faltet(): HTMLInputElement {
  const f = ark().querySelector<HTMLInputElement>('input[name="egen_andel"]');
  if (!f) throw new Error("arket saknar fältet för den egna andelen");
  return f;
}
const etikettFor = (f: HTMLInputElement) => mellanslag(f.closest("label")?.querySelector("span, div")?.textContent);
const hjalpFor = (f: HTMLInputElement) => mellanslag(f.closest("label")?.textContent);

async function skriv(f: HTMLInputElement, text: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(f, text);
    f.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

/** Listans rader, var och en som "namn | andel". */
function listan(): string[] {
  return [...ark().querySelectorAll("[data-andel-efter] li")].map(
    (li) => `${mellanslag(li.querySelector("[data-namn]")?.textContent)} | ${mellanslag(li.querySelector("[data-andel]")?.textContent)}`,
  );
}

async function vantaPaAnrop() {
  for (let i = 0; i < 20 && h.aterkalla.mock.calls.length === 0; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  }
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

describe("arket öppnas av Återkalla", () => {
  it("ett tryck öppnar arket med frågan som rubrik och meningen om länken, och skickar ingenting", async () => {
    await oppna(tva());
    await vantaPaAnrop();
    expect(h.aterkalla).not.toHaveBeenCalled();
    expect(ark().getAttribute("aria-modal")).toBe("true");
    const rubrik = ark().querySelector("h2");
    expect(mellanslag(rubrik?.textContent)).toBe(lydelse("Återkallelsens rubrik"));
    expect(ark().getAttribute("aria-labelledby")).toBe(rubrik?.id);
    const stycken = [...ark().querySelectorAll("p")].map((p) => mellanslag(p.textContent));
    expect(stycken).toContain(lydelse("Återkallelsens mening om länken"));
  });

  it("arket ligger i body, utanför kortet", async () => {
    await oppna(tva());
    expect(behallare.contains(ark())).toBe(false);
  });

  it("Avbryt, krysset och Esc stänger utan att återkalla", async () => {
    await oppna(tva());
    await act(async () => knappI(ark(), lydelse("Återkallelsens textknapp")).click());
    expect(arkFinns()).toBe(false);

    await act(async () => knappI(behallare, "Återkalla").click());
    await act(async () => ark().querySelector<HTMLButtonElement>('button[aria-label="Stäng"]')!.click());
    expect(arkFinns()).toBe(false);

    await act(async () => knappI(behallare, "Återkalla").click());
    await act(async () => {
      ark().dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(arkFinns()).toBe(false);

    await vantaPaAnrop();
    expect(h.aterkalla).not.toHaveBeenCalled();
  });

  it("Avbryt står efter Återkalla inbjudan, i samma kolumn", async () => {
    await oppna(tva());
    const knapp = knappI(ark(), lydelse("Återkallelsens knapp"));
    const avbryt = knappI(ark(), lydelse("Återkallelsens textknapp"));
    expect(knapp.compareDocumentPosition(avbryt) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(knapp.parentElement).toBe(avbryt.parentElement);
  });
});

describe("fältet för den egna andelen", () => {
  it("har sin etikett, och förifylls med din andel plus inbjudans när du bjöd in: 50 och 50 ger 100", async () => {
    await oppna(tva());
    expect(etikettFor(faltet())).toBe(lydelse("Återkallelsens fält"));
    expect(faltet().value).toBe("100");
  });

  it("hjälptexten säger vad inbjudan skulle ha gett när den läggs tillbaka", async () => {
    await oppna(tva());
    // Tabellens exempel har 50 %; provet har också 50 %, så bara adressen byts.
    expect(hjalpFor(faltet())).toContain(lydelse("Återkallelsens hjälptext, med andelen tillbaka"));
  });

  it("hjälptexten bär inbjudans egen andel, inte exemplets", async () => {
    await oppna({ medlemmar: [du(70)], inbjudningar: [{ id: "i1", epost: BERTIL, andel: 30, franDig: true }] });
    const vantad = lydelse("Återkallelsens hjälptext, med andelen tillbaka").replace("50 %", "30 %");
    expect(vantad).not.toBe(lydelse("Återkallelsens hjälptext, med andelen tillbaka"));
    expect(hjalpFor(faltet())).toContain(vantad);
  });

  it("bjöd någon annan in förifylls din nuvarande andel, med den korta hjälptexten", async () => {
    await oppna(tva(50, false));
    expect(faltet().value).toBe("50");
    expect(hjalpFor(faltet())).toContain(lydelse("Återkallelsens hjälptext, utan"));
    expect(hjalpFor(faltet())).not.toContain("skulle ha fått");
  });

  it("en inbjudan utan andel förifyller din nuvarande andel", async () => {
    await oppna(tva(null));
    expect(faltet().value).toBe("50");
  });

  it("decimaler skrivs med komma", async () => {
    await oppna({ medlemmar: [du(37.5)], inbjudningar: [{ id: "i1", epost: BERTIL, andel: 25, franDig: true }] });
    expect(faltet().value).toBe("62,5");
  });

  it("en andel som inte är angiven ger ett tomt fält, och knappen är avstängd", async () => {
    await oppna({ medlemmar: [du(null)], inbjudningar: [{ id: "i1", epost: BERTIL, andel: 50, franDig: true }] });
    expect(faltet().value).toBe("");
    expect(knappI(ark(), lydelse("Återkallelsens knapp")).disabled).toBe(true);
  });

  it("förslaget gör aldrig summan större än 100 %: det som ryms bredvid de andra", async () => {
    await oppna({
      medlemmar: [du(40), { epost: CECILIA, du: false, andel: 30 }],
      inbjudningar: [{ id: "i1", epost: BERTIL, andel: 50, franDig: true }],
    });
    // 40 + 50 vore 90; bredvid Cecilias 30 ryms 70.
    expect(faltet().value).toBe("70");
  });
});

describe("listan Andelarna efter återkallelsen", () => {
  it("har sin rubrik, du först med pilen, och inbjudan överstruken med ingen andel", async () => {
    await oppna(tva());
    expect(mellanslag(ark().querySelector("[data-andel-efter] h3")?.textContent)).toBe(
      lydelse("Återkallelsens lista"),
    );
    const ingen = lydelse("Återkallelsens rad för inbjudan");
    expect(listan()).toEqual([`${lydelse("Återkallelsens rad för dig")} | 50 % → 100 %`, `${BERTIL} | 50 % ${ingen}`]);
    expect(mellanslag(ark().querySelector("[data-andel-efter] li:last-child s")?.textContent)).toBe("50 %");
  });

  it("följer fältet medan hon skriver, och visar ingen pil när andelen inte ändras", async () => {
    await oppna(tva());
    await skriv(faltet(), "80");
    expect(listan()[0]).toBe(`${lydelse("Återkallelsens rad för dig")} | 50 % → 80 %`);
    await skriv(faltet(), "50");
    expect(listan()[0]).toBe(`${lydelse("Återkallelsens rad för dig")} | 50 %`);
  });

  it("med tre delägare står de andra med sina andelar som de är", async () => {
    await oppna({
      medlemmar: [du(40), { epost: CECILIA, du: false, andel: 30 }],
      inbjudningar: [
        { id: "i0", epost: "doris@exempel.se", andel: null, franDig: false },
        { id: "i1", epost: BERTIL, andel: 30, franDig: true },
      ],
    });
    // Återkalla på den andra inbjudan: knapparna står i samma ordning som raderna.
    await act(async () => knappI(document.body, lydelse("Återkallelsens textknapp")).click());
    const aterkalla = [...behallare.querySelectorAll("button")].filter((b) => mellanslag(b.textContent) === "Återkalla");
    await act(async () => aterkalla[1]!.click());
    expect(listan()).toEqual([
      `${lydelse("Återkallelsens rad för dig")} | 40 % → 70 %`,
      `${CECILIA} | 30 %`,
      "doris@exempel.se | Inte angiven",
      `${BERTIL} | 30 % ${lydelse("Återkallelsens rad för inbjudan")}`,
    ]);
  });
});

describe("spärrarna i arket", () => {
  it("ett tomt fält är ett fel här, och knappen är avstängd", async () => {
    await oppna(tva());
    await skriv(faltet(), "");
    expect(faltet().getAttribute("aria-invalid")).toBe("true");
    expect(knappI(ark(), lydelse("Återkallelsens knapp")).disabled).toBe(true);
  });

  it("ett ogiltigt tal stänger av knappen, och ingenting skickas", async () => {
    await oppna(tva());
    await skriv(faltet(), "120");
    expect(ark().querySelector('[role="alert"]')?.textContent).toBeTruthy();
    const knapp = knappI(ark(), lydelse("Återkallelsens knapp"));
    expect(knapp.disabled).toBe(true);
    await act(async () => knapp.closest("form")!.requestSubmit());
    await vantaPaAnrop();
    expect(h.aterkalla).not.toHaveBeenCalled();
  });

  it("en summa över 100 % står i rutan som i inbjudan, och knappen är avstängd", async () => {
    await oppna({
      medlemmar: [du(40), { epost: CECILIA, du: false, andel: 30 }],
      inbjudningar: [{ id: "i1", epost: BERTIL, andel: 30, franDig: true }],
    });
    await skriv(faltet(), "80");
    const ruta = ark().querySelector("[data-andelar-gar-inte-ihop]");
    expect(mellanslag(ruta?.textContent)).toContain("Tillsammans blir andelarna 110 %.");
    expect(knappI(ark(), lydelse("Återkallelsens knapp")).disabled).toBe(true);
    await skriv(faltet(), "70");
    expect(ark().querySelector("[data-andelar-gar-inte-ihop]")).toBeNull();
    expect(knappI(ark(), lydelse("Återkallelsens knapp")).disabled).toBe(false);
  });
});

describe("svaret", () => {
  it("Återkalla inbjudan skickar inbjudans id och fältets värde", async () => {
    await oppna(tva());
    await act(async () => knappI(ark(), lydelse("Återkallelsens knapp")).click());
    await vantaPaAnrop();
    expect(h.aterkalla).toHaveBeenCalledTimes(1);
    const fd = h.aterkalla.mock.calls[0]![1];
    expect(fd.get("inbjudan_id")).toBe("i1");
    expect(fd.get("egen_andel")).toBe("100");
  });

  it("efteråt stängs arket, och den gröna raden står i kortet också när raden är borta", async () => {
    await oppna(tva());
    await skriv(faltet(), "90");
    await act(async () => knappI(ark(), lydelse("Återkallelsens knapp")).click());
    await vantaPaAnrop();
    expect(arkFinns()).toBe(false);
    // Servern revaliderar sidan: inbjudan ar borta ur datan.
    await rendera({ medlemmar: [du(90)], inbjudningar: [] });
    const rad = behallare.querySelector('[role="status"][data-aterkallad]');
    // Bocken ar aria-hidden och inte en del av meningen.
    expect(mellanslag(rad?.querySelector("span:not([aria-hidden])")?.textContent)).toBe(
      lydelse("Den gröna raden efter återkallelsen").replace("100 %", "90 %"),
    );
  });

  it("ett fel från servern står i arket, och inbjudan ligger kvar", async () => {
    h.aterkalla.mockImplementation(async () => ({ fel: "Inbjudan gick inte att återkalla. Försök igen." }));
    await oppna(tva());
    await act(async () => knappI(ark(), lydelse("Återkallelsens knapp")).click());
    await vantaPaAnrop();
    expect(arkFinns()).toBe(true);
    expect([...ark().querySelectorAll('[role="alert"]')].map((p) => mellanslag(p.textContent))).toContain(
      "Inbjudan gick inte att återkalla. Försök igen.",
    );
    expect(behallare.querySelector("[data-aterkallad]")).toBeNull();
  });
});
