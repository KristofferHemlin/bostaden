// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Steget "Bjud in en delägare" och inbjudan i inställningarna, beslutat av
// Kristoffer 2026-12-18 (docs/design.md, "Steget Bjud in en delägare",
// "Informationsknappen vid en fråga" och "Delägare som fick sina andelar vid
// olika tillfällen"). Lydelserna läses ur design.md, inne i proven.

const h = vi.hoisted(() => ({ skapa: vi.fn(async (_f: unknown, _fd: FormData) => ({})) }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));
vi.mock("@/app/inbjudan/actions", () => ({
  skapaInbjudanAction: h.skapa,
  aterkallaInbjudanAction: vi.fn(async () => ({})),
  visaInbjudanAction: vi.fn(async () => ({})),
}));

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { Inbjudningserbjudande } from "@/app/bostaden/formular";
import { SkapaInbjudan } from "@/app/installningar/dela-bostaden";
import { prisPlatshallare } from "@/lib/agarperioder-text";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// ---------------------------------------------------------------------------
// Lydelserna ur design.md

function design(): string {
  return readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
}

function avsnitt(rubrik: string): string {
  const d = design();
  const start = d.indexOf(rubrik);
  if (start < 0) throw new Error(`design.md saknar avsnittet ${rubrik}`);
  const slut = d.indexOf("\n#", start + rubrik.length);
  return d.slice(start, slut < 0 ? undefined : slut);
}

function tabellrad(rubrik: string, var_: string): string {
  const rad = avsnitt(rubrik)
    .split("\n")
    .find((r) => r.startsWith(`| ${var_} |`));
  if (!rad) throw new Error(`design.md saknar raden "${var_}" i ${rubrik}`);
  const m = rad.match(/\| \*"([^"]+)"\* \|$/);
  if (!m) throw new Error(`raden "${var_}" i design.md har ingen citerad text`);
  return m[1];
}

const STEGET = "#### Steget Bjud in en delägare";
const DELAGARE = "#### Delägare som fick sina andelar vid olika tillfällen";
const steget = (var_: string) => tabellrad(STEGET, var_);
const delagare = (var_: string) => tabellrad(DELAGARE, var_);

function overSummaMening(): string {
  const m = avsnitt(STEGET).match(/meningen \*"(Tillsammans blir andelarna 110 %\.[^"]+)"\*/);
  if (!m) throw new Error("design.md saknar meningen om andelar över 100 % i steget");
  return m[1];
}

// ---------------------------------------------------------------------------
// Rigg

let behallare: HTMLDivElement;
let rot: Root;

beforeEach(() => {
  h.skapa.mockClear();
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
});

const mellanslag = (t: string | null | undefined) => (t ?? "").replace(/ | /g, " ");

/** Bostadens tillträde i proven. Köpen ligger efter det, utom där provet
 *  gäller ett datum på eller före tillträdet. */
const TILLTRADET = "2020-01-15";

async function stegetFor({
  egenAndel = 50,
  kopeskillingOren = 100_000_000 as number | null,
}: { egenAndel?: number; kopeskillingOren?: number | null } = {}) {
  await act(async () =>
    rot.render(
      createElement(Inbjudningserbjudande, { egenAndel, dit: "/", kopeskillingOren, tilltradesdatum: TILLTRADET }),
    ),
  );
}

async function installningarna({ kopeskillingOren = 100_000_000 as number | null } = {}) {
  await act(async () =>
    rot.render(
      createElement(SkapaInbjudan, {
        egenAndel: 50,
        ovriga: [],
        egenAndelFalt: true,
        kopeskillingOren,
        tilltradesdatum: TILLTRADET,
        onKlar: () => {},
      }),
    ),
  );
}

function input(namn: string): HTMLInputElement {
  const f = behallare.querySelector<HTMLInputElement>(`input[name="${namn}"]`);
  if (!f) throw new Error(`fältet ${namn} finns inte`);
  return f;
}

function knapp(text: string): HTMLButtonElement {
  const k = [...behallare.querySelectorAll("button")].find((b) => mellanslag(b.textContent) === text);
  if (!k) throw new Error(`knappen "${text}" finns inte`);
  return k;
}

const knappFinns = (text: string) =>
  [...behallare.querySelectorAll("button")].some((b) => mellanslag(b.textContent) === text);

/** Synlig text: element inne i ett dolt steg räknas inte. */
function synligText(): string {
  const delar: string[] = [];
  const gå = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) delar.push(n.textContent ?? "");
    if (n instanceof HTMLElement && n.hidden) return;
    n.childNodes.forEach(gå);
    if (n instanceof HTMLElement) delar.push("|");
  };
  gå(behallare);
  return mellanslag(delar.join(""));
}

async function skriv(f: HTMLInputElement, varde: string) {
  const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    satt.call(f, varde);
    f.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

async function tryck(text: string) {
  await act(async () => knapp(text).click());
}

/** Datumfältets tre rutor (src/components/datum-falt.tsx), hittade på sina
 *  platshållare. Det dolda fältet kopdatum bär det färdiga datumet. */
async function skrivDatum(iso: string) {
  const ruta = (ph: string) => {
    const r = behallare.querySelector<HTMLInputElement>(`input[placeholder="${ph}"]`);
    if (!r) throw new Error(`datumfältets ruta ${ph} finns inte`);
    return r;
  };
  const [ar, man, dag] = iso.split("-");
  await skriv(ruta("ÅÅÅÅ"), ar);
  await skriv(ruta("MM"), man);
  await skriv(ruta("DD"), dag);
  if (input("kopdatum").value !== iso) throw new Error(`datumet blev ${input("kopdatum").value}, inte ${iso}`);
}

const skapaAvstangd = () => knapp("Skapa inbjudan").disabled;

// ---------------------------------------------------------------------------
// Steget: överst

describe("steget visar andelen, rubriken och vad som delas", () => {
  it("kortet säger andelen och design.md:s mening, och sidans enda h1 är rubriken", async () => {
    await stegetFor();
    const kort = behallare.querySelector("[data-sparad-andel]");
    if (!kort) throw new Error("kortet med den sparade andelen renderades inte");
    expect(mellanslag(kort.querySelector("[data-andelstal]")?.textContent)).toBe("50 %");
    expect(mellanslag(kort.querySelector("p")?.textContent)).toBe(steget("Meningen under andelen"));
    expect([...behallare.querySelectorAll("h1")].map((e) => e.textContent)).toEqual([steget("Inbjudningssidans rubrik")]);
    expect(synligText()).toContain(`|${steget("Raden om vad som delas")}|`);
  });

  it("cirkeln följer talet och döljs för uppläsare", async () => {
    await stegetFor({ egenAndel: 90 });
    const cirkel = behallare.querySelector<HTMLElement>("[data-andelscirkel]");
    if (!cirkel) throw new Error("cirkeln renderades inte");
    expect(cirkel.getAttribute("aria-hidden")).toBe("true");
    expect(cirkel.style.background).toContain("90%");
  });
});

// ---------------------------------------------------------------------------
// Steget: fälten

describe("fälten i steget", () => {
  it("delägarens e-post och andel, utan hjälptext och utan informationsknapp", async () => {
    await stegetFor();
    const text = synligText();
    expect(text).toContain(`|${steget("Fältet e-post")}|`);
    expect(text).toContain(`|${steget("Fältet andel")}|`);
    expect(text).not.toContain("Adressen personen loggar in med");
    expect(text).not.toContain("Din ägarandel");
    expect(text).not.toContain("Andelen avgör vad som står i ditt deklarationsunderlag");
  });

  it("den egna andelen är inget fält, men skickas med som den sparades", async () => {
    await stegetFor({ egenAndel: 33.33 });
    const egen = input("egen_andel");
    expect(egen.type).toBe("hidden");
    expect(egen.value).toBe("33,33");
  });

  it("märket Resten står under det tomma andelsfältet och försvinner när hon skriver", async () => {
    await stegetFor();
    expect(synligText()).toContain(`|${steget("Märket under andelen, 50 %")}|`);
    await skriv(input("inbjuden_andel"), "50");
    expect(synligText()).not.toContain("Resten:");
  });

  it("Resten räknas ur den egna andelen", async () => {
    await stegetFor({ egenAndel: 90 });
    expect(synligText()).toContain(`|${steget("Märket under andelen, 50 %").replace("50", "10")}|`);
  });

  it("Inte nu finns, Hoppa över gör det inte", async () => {
    await stegetFor();
    expect(knappFinns(steget("Textknappen"))).toBe(true);
    expect(knappFinns("Hoppa över")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Nyckelfrågan utan förval, och den avstängda knappen

describe("Skapa inbjudan är avstängd tills varje fråga som syns är besvarad", () => {
  it("nyckelfrågan har inget förval", async () => {
    await stegetFor();
    const grupp = behallare.querySelector(`[role="group"][aria-label="${delagare("Frågan om nycklarna")}"]`);
    if (!grupp) throw new Error("nyckelfrågan renderades inte");
    const tryckta = [...grupp.querySelectorAll("button")].filter((b) => b.getAttribute("aria-pressed") === "true");
    expect(tryckta).toEqual([]);
  });

  it("e-post, andel och Ja, samma dag: knappen tänds först när alla tre är besvarade", async () => {
    await stegetFor();
    expect(skapaAvstangd()).toBe(true);
    await skriv(input("epost"), "ali@exempel.se");
    expect(skapaAvstangd()).toBe(true);
    await skriv(input("inbjuden_andel"), "50");
    expect(skapaAvstangd()).toBe(true);
    await tryck(delagare("Svaret samma dag"));
    expect(skapaAvstangd()).toBe(false);
  });

  it("Nej, senare: frågan om hur har inget förval och håller knappen avstängd", async () => {
    await stegetFor();
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("inbjuden_andel"), "50");
    await tryck(delagare("Svaret senare"));
    const grupp = behallare.querySelector(`[role="group"][aria-label="${delagare("Frågan om hur")}"]`);
    if (!grupp) throw new Error("frågan om hur renderades inte");
    expect([...grupp.querySelectorAll('[aria-pressed="true"]')]).toEqual([]);
    expect(skapaAvstangd()).toBe(true);
  });

  it("På annat sätt: meningen syns alltid, och knappen tänds", async () => {
    await stegetFor();
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("inbjuden_andel"), "50");
    await tryck(delagare("Svaret senare"));
    await tryck(delagare("Svaret annat"));
    expect(synligText()).toContain(`|${delagare("Meningen vid annat")}|`);
    expect(skapaAvstangd()).toBe(false);
  });

  it("Köpte av mig: avstängd tills både datum och pris är ifyllda", async () => {
    await stegetFor();
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("inbjuden_andel"), "50");
    await tryck(delagare("Svaret senare"));
    await tryck(delagare("Svaret köp"));
    expect(skapaAvstangd()).toBe(true);
    await skrivDatum("2024-01-01");
    expect(skapaAvstangd()).toBe(true);
    await skriv(input("kop_pris"), "500000");
    expect(skapaAvstangd()).toBe(false);
  });

  it("ett ogiltigt e-postformat håller knappen avstängd", async () => {
    await stegetFor();
    await skriv(input("epost"), "ali@exempelse");
    await skriv(input("inbjuden_andel"), "50");
    await tryck(delagare("Svaret samma dag"));
    expect(skapaAvstangd()).toBe(true);
  });

  it("allt besvarat: inskicket bär den egna andelen och svaret om nycklarna", async () => {
    await stegetFor();
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("inbjuden_andel"), "50");
    await tryck(delagare("Svaret samma dag"));
    await act(async () => {
      input("epost").form!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(h.skapa).toHaveBeenCalledOnce();
    const fd = h.skapa.mock.calls[0][1] as FormData;
    expect([fd.get("epost"), fd.get("egen_andel"), fd.get("inbjuden_andel"), fd.get("nycklar")]).toEqual([
      "ali@exempel.se",
      "50",
      "50",
      "samma",
    ]);
  });

  // Steget ber servern att inte uppdatera sidorna, så att skärmen "Inbjudan
  // är skapad" står kvar (tester/inbjudan.test.ts, "efter en skapad
  // inbjudan"). Inställningarna ber inte om det.
  it("steget skickar med att sidorna inte ska uppdateras, inställningarna gör det inte", async () => {
    await stegetFor();
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("inbjuden_andel"), "50");
    await tryck(delagare("Svaret samma dag"));
    await act(async () => {
      input("epost").form!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect((h.skapa.mock.calls[0][1] as FormData).get("uppdatera_sidorna")).toBe("nej");

    act(() => rot.unmount());
    rot = createRoot(behallare);
    h.skapa.mockClear();
    await installningarna();
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("inbjuden_andel"), "50");
    await tryck(delagare("Svaret samma dag"));
    await act(async () => {
      input("epost").form!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(h.skapa).toHaveBeenCalledOnce();
    expect((h.skapa.mock.calls[0][1] as FormData).get("uppdatera_sidorna")).toBeNull();
  });

  it("obesvarat: ett inskick med Enter når inte servern", async () => {
    await stegetFor();
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("inbjuden_andel"), "50");
    await act(async () => {
      input("epost").form!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(h.skapa).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Andelar över 100 %

describe("andelar över 100 % i steget", () => {
  it("50 + 60: rutan under andelen säger summan, fältet är ogiltigt och knappen avstängd", async () => {
    await stegetFor();
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("inbjuden_andel"), "60");
    await tryck(delagare("Svaret samma dag"));
    const f = input("inbjuden_andel");
    expect(f.getAttribute("aria-invalid")).toBe("true");
    const id = f.getAttribute("aria-describedby");
    if (!id) throw new Error("andelsfältet pekar inte på någon mening");
    const ruta = document.getElementById(id);
    if (!ruta) throw new Error(`aria-describedby pekar på ${id}, som inte finns`);
    expect(ruta.getAttribute("role")).toBe("alert");
    expect(ruta.closest("[data-andelar-gar-inte-ihop]")).not.toBeNull();
    expect(mellanslag(ruta.textContent)).toBe(overSummaMening());
    expect(skapaAvstangd()).toBe(true);
  });

  it("motprov, 50 + 50: ingen ruta och knappen tänd", async () => {
    await stegetFor();
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("inbjuden_andel"), "50");
    await tryck(delagare("Svaret samma dag"));
    expect(behallare.querySelector("[data-andelar-gar-inte-ihop]")).toBeNull();
    expect(skapaAvstangd()).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Informationsknappen

describe("informationsknappen står bara vid nycklarna och hur", () => {
  const infoKnappar = () => [...behallare.querySelectorAll<HTMLButtonElement>("button[aria-expanded]")];

  it("en knapp vid nyckelfrågan, ingen vid e-post och andel", async () => {
    await stegetFor();
    expect(infoKnappar().map((k) => k.getAttribute("aria-label"))).toEqual([
      delagare("Informationsknappens namn vid nycklarna"),
    ]);
  });

  it("vid Köpte av mig: två knappar, inga vid datum och pris", async () => {
    await stegetFor();
    await tryck(delagare("Svaret senare"));
    await tryck(delagare("Svaret köp"));
    expect(infoKnappar().map((k) => k.getAttribute("aria-label"))).toEqual([
      delagare("Informationsknappens namn vid nycklarna"),
      delagare("Informationsknappens namn vid hur"),
    ]);
  });

  it("ett tryck fäller ut förklaringen, ett nytt fäller ihop den", async () => {
    await stegetFor();
    const k = infoKnappar()[0];
    const forklaring = delagare("Förklaringen bakom informationsknappen vid nycklarna");
    expect(k.getAttribute("aria-expanded")).toBe("false");
    expect(synligText()).not.toContain(forklaring);
    await act(async () => k.click());
    expect(k.getAttribute("aria-expanded")).toBe("true");
    expect(synligText()).toContain(`|${forklaring}|`);
    await act(async () => k.click());
    expect(synligText()).not.toContain(forklaring);
  });

  it("förklaringen vid hur är design.md:s", async () => {
    await stegetFor();
    await tryck(delagare("Svaret senare"));
    await act(async () => infoKnappar()[1].click());
    expect(synligText()).toContain(`|${delagare("Förklaringen bakom informationsknappen vid hur")}|`);
  });

  it("ett tryck på informationsknappen svarar inte på frågan", async () => {
    await stegetFor();
    await act(async () => infoKnappar()[0].click());
    expect([...behallare.querySelectorAll('[aria-pressed="true"]')]).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Priset

describe("priset: platshållaren räknas ur köpet, och ingen mening står under", () => {
  async function tillPriset(andel: string, kopeskillingOren: number | null = 100_000_000) {
    await stegetFor({ kopeskillingOren });
    if (andel) await skriv(input("inbjuden_andel"), andel);
    await tryck(delagare("Svaret senare"));
    await tryck(delagare("Svaret köp"));
  }

  it("1 000 000 kr och 50 %: t.ex. 500 000", async () => {
    await tillPriset("50");
    expect(input("kop_pris").placeholder).toBe("t.ex. 500 000");
  });

  it("1 000 000 kr och 10 %: t.ex. 100 000", async () => {
    await tillPriset("10");
    expect(input("kop_pris").placeholder).toBe("t.ex. 100 000");
  });

  it("platshållaren följer andelsfältet", async () => {
    await tillPriset("10");
    await skriv(input("inbjuden_andel"), "25");
    expect(input("kop_pris").placeholder).toBe("t.ex. 250 000");
  });

  it("utan andel: dagens t.ex. 500 000", async () => {
    await tillPriset("", 300_000_000);
    expect(input("kop_pris").placeholder).toBe("t.ex. 500 000");
  });

  it("utan köpeskilling: dagens t.ex. 500 000", async () => {
    await tillPriset("10", null);
    expect(input("kop_pris").placeholder).toBe("t.ex. 500 000");
  });

  it("platshållaren är inget värde", async () => {
    await tillPriset("50");
    expect(input("kop_pris").value).toBe("");
  });

  it("ingen mening om delförsäljningen under priset", async () => {
    await tillPriset("50");
    await skrivDatum("2024-01-01");
    await skriv(input("kop_pris"), "500000");
    expect(synligText()).not.toContain("Då sålde du");
  });
});

describe("prisPlatshallare", () => {
  it.each([
    [100_000_000, 50, "t.ex. 500 000"],
    [100_000_000, 10, "t.ex. 100 000"],
    [100_000_000, 33.33, "t.ex. 333 000"],
    [325_000_000, 50, "t.ex. 1 625 000"],
    [100_000_000, 0.01, "t.ex. 500 000"],
    [null, 50, "t.ex. 500 000"],
    [100_000_000, undefined, "t.ex. 500 000"],
  ] as const)("köpeskilling %s öre, andel %s: %s", (oren, andel, vantat) => {
    expect(prisPlatshallare(oren, andel)).toBe(vantat);
  });
});

// ---------------------------------------------------------------------------
// Inställningarna: samma frågor på samma sida (docs/design.md, "Bjud in från
// Inställningar")

describe("inbjudan i inställningarna följer med", () => {
  async function tillSteg2(andel = "50") {
    await installningarna();
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("inbjuden_andel"), andel);
  }

  it("nyckelfrågan har inget förval, och Skapa inbjudan är avstängd tills den besvarats", async () => {
    await tillSteg2();
    expect([...behallare.querySelectorAll('[aria-pressed="true"]')]).toEqual([]);
    expect(skapaAvstangd()).toBe(true);
    await tryck(delagare("Svaret samma dag"));
    expect(skapaAvstangd()).toBe(false);
  });

  it("informationsknappen vid nyckelfrågan finns också här", async () => {
    await tillSteg2();
    expect([...behallare.querySelectorAll("button[aria-expanded]")].map((k) => k.getAttribute("aria-label"))).toEqual([
      delagare("Informationsknappens namn vid nycklarna"),
    ]);
  });

  it("priset har platshållaren ur köpet och ingen mening under", async () => {
    await tillSteg2("10");
    await tryck(delagare("Svaret senare"));
    await tryck(delagare("Svaret köp"));
    expect(input("kop_pris").placeholder).toBe("t.ex. 100 000");
    await skrivDatum("2024-01-01");
    await skriv(input("kop_pris"), "100000");
    expect(synligText()).not.toContain("Då sålde du");
    expect(skapaAvstangd()).toBe(false);
  });
});

// Buggen i produktionen 2026-12-18: ett datum före tillträdet sa ingenting
// förrän servern avvisade efter trycket. Felet ska stå vid fältet så snart
// datumet är ifyllt, och Skapa inbjudan vara avstängd så länge (docs/design.md,
// "Delägare som fick sina andelar vid olika tillfällen").
describe("ett köp på eller före tillträdet sägs vid fältet", () => {
  /** Meningen datumfälten pekar på, eller null. Alla tre rutorna ska peka på
   *  samma mening och vara märkta ogiltiga. */
  function datumetsFel(): string | null {
    const rutor = ["ÅÅÅÅ", "MM", "DD"].map((ph) => behallare.querySelector<HTMLInputElement>(`input[placeholder="${ph}"]`)!);
    const id = rutor[0].getAttribute("aria-describedby");
    if (!id) {
      expect(rutor.map((r) => r.getAttribute("aria-invalid"))).toEqual([null, null, null]);
      return null;
    }
    expect(rutor.map((r) => r.getAttribute("aria-describedby"))).toEqual([id, id, id]);
    expect(rutor.map((r) => r.getAttribute("aria-invalid"))).toEqual(["true", "true", "true"]);
    const p = document.getElementById(id);
    if (!p) throw new Error("rutorna pekar på en mening som inte finns");
    expect(p.getAttribute("role")).toBe("alert");
    return mellanslag(p.textContent);
  }

  async function tillDatumet(rendera: () => Promise<void>, _installningar: boolean) {
    await rendera();
    await skriv(input("epost"), "ali@exempel.se");
    await skriv(input("inbjuden_andel"), "50");
    await tryck(delagare("Svaret senare"));
    await tryck(delagare("Svaret köp"));
    await skriv(input("kop_pris"), "500000");
  }

  describe.each([
    ["i steget", () => stegetFor(), false],
    ["i inställningarna", () => installningarna(), true],
  ] as const)("%s", (_namn, rendera, installningar) => {
    it.each([
      ["före tillträdet", "2019-06-01"],
      ["samma dag som tillträdet", TILLTRADET],
    ])("%s: meningen ur design.md vid fältet, och Skapa inbjudan avstängd", async (_fall, datum) => {
      await tillDatumet(rendera, installningar);
      expect(datumetsFel(), "förutsättningen: inget fel innan datumet är ifyllt").toBeNull();
      await skrivDatum(datum);
      expect(datumetsFel()).toBe(delagare("Felet när datumet inte ligger efter tillträdet"));
      expect(skapaAvstangd()).toBe(true);
    });

    it("dagen efter tillträdet: inget fel, och Skapa inbjudan tänds", async () => {
      await tillDatumet(rendera, installningar);
      await skrivDatum("2020-01-16");
      expect(datumetsFel()).toBeNull();
      expect(skapaAvstangd()).toBe(false);
    });

    it("ett rättat datum tar bort felet", async () => {
      await tillDatumet(rendera, installningar);
      await skrivDatum("2019-06-01");
      expect(datumetsFel()).not.toBeNull();
      await skrivDatum("2021-03-01");
      expect(datumetsFel()).toBeNull();
      expect(skapaAvstangd()).toBe(false);
    });
  });

  it("Enter med ett datum före tillträdet når aldrig servern", async () => {
    await tillDatumet(() => stegetFor(), false);
    await skrivDatum("2019-06-01");
    const form = behallare.querySelector("form")!;
    await act(async () => form.requestSubmit());
    expect(h.skapa).not.toHaveBeenCalled();
  });
});
