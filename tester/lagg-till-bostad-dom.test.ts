// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Att lägga till en bostad, provat i en DOM – det hon ser (docs/design.md,
// "Att lägga till en bostad", beslutat 2026-12-14). Varje lydelse lases ur
// design.md inne i provet, aldrig ur koden.
//
// Atkomsten – att ingen vag skapar, andrar eller tar bort nagot i en bostad
// hon inte ar medlem i, och att borttagningen vagras – provas mot databasen i
// tester/samagande-atkomst.test.ts.

const h = vi.hoisted(() => ({
  sokvag: "/projekt",
  bytBostad: vi.fn(async () => ({})),
  laggTillBostad: vi.fn(async () => ({})),
  taBortBostad: vi.fn(async () => ({})),
  ersatt: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => h.sokvag,
  useRouter: () => ({ push: () => {}, refresh: () => {}, prefetch: () => {}, replace: h.ersatt }),
  useSearchParams: () => new URLSearchParams(),
  redirect: () => {},
}));
vi.mock("@/app/bostadsval/actions", () => ({ bytBostad: h.bytBostad, hamtaBostadsval: vi.fn(async () => null) }));
vi.mock("@/app/bostader/actions", () => ({
  laggTillBostad: h.laggTillBostad,
  taBortBostad: h.taBortBostad,
}));
vi.mock("@/app/registrera/actions", () => ({ slutforRegistrering: vi.fn() }));

import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { DinaBostaderKort, TaBortBostad } from "@/app/installningar/dina-bostader";
import { RegistreraFlode } from "@/app/registrera/flode";
import { BostadsvalProvider, ToppradAdress } from "@/components/bostadsvaxlare";
import { NyBostadRad, TillagdRad } from "@/components/oversikt/ny-bostad";
import type { Bostadsval } from "@/lib/bostader";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Den citerade lydelsen i en tabellrad, utan *"…"*. Las i provet. */
function lydelse(rad: string): string {
  const m = lydelseITabellrad(lasDesign(), rad).match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat`);
  return m[1];
}

const X = "b0000000-0000-4000-8000-00000000000a";
const Y = "b0000000-0000-4000-8000-00000000000b";
const Z = "b0000000-0000-4000-8000-00000000000c";

const STORGATAN: Bostadsval = { id: X, namn: "Storgatan 1", upplatelseform: "fastighet", saldDatum: null, harForsaljning: false };
const LILLGATAN: Bostadsval = { id: Y, namn: "Lillgatan 2", upplatelseform: "bostadsratt", saldDatum: null, harForsaljning: false };
const SALD: Bostadsval = { id: Z, namn: "Tredje gatan 3", upplatelseform: "fastighet", saldDatum: "2026-09-01", harForsaljning: true };

let behallare: HTMLDivElement;
let rot: Root;
function stoppaNavigering(e: MouseEvent) {
  if ((e.target as Element).closest?.("a")) e.preventDefault();
}

beforeEach(() => {
  vi.clearAllMocks();
  h.sokvag = "/projekt";
  document.addEventListener("click", stoppaNavigering, true);
  behallare = document.createElement("div");
  document.body.appendChild(behallare);
  rot = createRoot(behallare);
});

afterEach(() => {
  act(() => rot.unmount());
  behallare.remove();
  document.body.innerHTML = "";
  document.removeEventListener("click", stoppaNavigering, true);
});

async function rendera(element: ReturnType<typeof createElement>) {
  await act(async () => rot.render(element));
}
async function tryck(el: Element | null | undefined) {
  if (!el) throw new Error("elementet att trycka på finns inte");
  await act(async () => (el as HTMLElement).click());
}
async function skriv(input: HTMLInputElement, text: string) {
  const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    satt.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
/** Text med mellanrum mellan elementen, sa att ord inte fogas ihop. */
function las(el: Element): string {
  const delar: string[] = [];
  const ga = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) delar.push(n.textContent ?? "");
    else n.childNodes.forEach(ga);
    if (n.nodeType === Node.ELEMENT_NODE) delar.push(" ");
  };
  ga(el);
  return delar.join("").replace(/\s+/g, " ").trim();
}
const orangeKnappar = (i: ParentNode) =>
  [...i.querySelectorAll("button, a")].filter((b) => b.className.split(" ").includes("bg-accent"));

describe("växlaren", () => {
  async function oppna(bostader: Bostadsval[], aktiv = X) {
    await rendera(
      createElement(BostadsvalProvider, {
        varde: { aktivId: aktiv, bostader },
        children: createElement(ToppradAdress, { bostadsnamn: bostader.find((b) => b.id === aktiv)!.namn }),
      }),
    );
    const knapp = behallare.querySelector<HTMLButtonElement>('button[aria-haspopup="true"]');
    if (!knapp) throw new Error("växlarens knapp renderas inte");
    await tryck(knapp);
    return knapp;
  }

  it("med en enda bostad är adressen en knapp, och listan slutar med raden för en ny bostad", async () => {
    await oppna([STORGATAN]);
    const rad = document.querySelector<HTMLAnchorElement>("[data-lagg-till-bostad]");
    if (!rad) throw new Error("raden för en ny bostad saknas");
    expect(las(rad)).toBe(`${lydelse("Väljarens rad för en ny bostad")} ${lydelse("Väljarens rad för en ny bostad, underrad")}`);
    // Sidan ar /projekt, som hor till fliken Kvitton sedan fliken Högar
    // togs bort 2026-12-21.
    expect(rad.getAttribute("href")).toBe("/bostader/ny?fran=kvitton");
    expect(orangeKnappar(document.body)).toEqual([]);
  });

  it("från inställningarna leder raden tillbaka dit", async () => {
    h.sokvag = "/installningar";
    await oppna([STORGATAN]);
    expect(document.querySelector("[data-lagg-till-bostad]")?.getAttribute("href")).toBe("/bostader/ny?fran=installningar");
  });

  it("en såld bostad står sist bland bostäderna, med Såld och datumet i stället för upplåtelseformen", async () => {
    await oppna([SALD, STORGATAN, LILLGATAN]);
    const rader = [...document.querySelectorAll('[role="dialog"] li, [role="menu"] li, ul li')].map(las);
    const tre = rader.filter((r) => /Storgatan|Lillgatan|Tredje/.test(r));
    expect(tre[0]).toContain("Storgatan 1");
    expect(tre[1]).toContain("Lillgatan 2");
    expect(tre[2]).toBe(`Tredje gatan 3 ${lydelse("En såld bostad i väljaren och i Dina bostäder").replace("{datum}", "2026-09-01")}`);
    // Raden för en ny bostad kommer efter alla bostäder.
    const allt = las(document.body);
    expect(allt.indexOf("Tredje gatan 3")).toBeLessThan(allt.indexOf(lydelse("Väljarens rad för en ny bostad")));
  });
});

describe("Dina bostäder i inställningarna", () => {
  it("en rad per bostad, den aktiva märkt och ingen knapp, och sist raden för en ny bostad", async () => {
    await rendera(createElement(DinaBostaderKort, { bostader: [SALD, STORGATAN, LILLGATAN], aktivId: X }));
    expect(las(behallare.querySelector("h2")!)).toBe(lydelse("Inställningarnas kort med bostäderna"));

    const rader = [...behallare.querySelectorAll("li[data-bostad]")];
    expect(rader.map((r) => r.getAttribute("data-bostad"))).toEqual([X, Y, Z]);
    expect(las(rader[0].querySelector("[data-underrad]")!)).toBe(
      `Villa eller radhus · ${lydelse("Den aktiva bostaden i Dina bostäder, efter upplåtelseformen")}`,
    );
    expect(las(rader[2].querySelector("[data-underrad]")!)).toBe(
      lydelse("En såld bostad i väljaren och i Dina bostäder").replace("{datum}", "2026-09-01"),
    );
    expect(rader[0].querySelector("button")).toBeNull();
    expect(rader[0].querySelector("[aria-current]")).not.toBeNull();

    const ny = behallare.querySelector("[data-lagg-till-bostad]")!;
    expect(ny.getAttribute("href")).toBe("/bostader/ny?fran=installningar");
    expect(las(ny)).toBe(`${lydelse("Väljarens rad för en ny bostad")} ${lydelse("Väljarens rad för en ny bostad, underrad")}`);
    expect(orangeKnappar(behallare)).toEqual([]);
  });

  it("ett tryck på en annan bostad byter till den", async () => {
    await rendera(createElement(DinaBostaderKort, { bostader: [STORGATAN, LILLGATAN], aktivId: X }));
    const form = behallare.querySelector("form")!;
    form.addEventListener("submit", (e) => e.preventDefault(), { once: true });
    const knapp = behallare.querySelector<HTMLButtonElement>(`li[data-bostad="${Y}"] button`)!;
    expect(knapp.name).toBe("bostad_id");
    expect(knapp.value).toBe(Y);
    expect(knapp.type).toBe("submit");
  });
});

describe("att ta bort en bostad", () => {
  const data = { bostadId: Z, adress: "Tredje gatan 3", annan: "Storgatan 1" };

  it("raden säger vad den gör och när den går, i accent-mork och utan orange", async () => {
    await rendera(createElement(TaBortBostad, { data }));
    const knapp = behallare.querySelector("button")!;
    expect(las(knapp)).toBe(`${lydelse("Raden som tar bort en bostad")} ${lydelse("Raden som tar bort en bostad, underrad")}`);
    expect(knapp.querySelector(".text-accent-mork")).not.toBeNull();
    expect(orangeKnappar(behallare)).toEqual([]);
  });

  it("bekräftelsen namnger bostaden och den hon kommer tillbaka till, och kan avbrytas", async () => {
    await rendera(createElement(TaBortBostad, { data }));
    await tryck(behallare.querySelector("button"));
    const ruta = document.querySelector('[role="dialog"]')!;
    expect(las(ruta.querySelector("h2")!)).toBe(lydelse("Bekräftelsen att ta bort, rubrik").replace("{adress}", "Tredje gatan 3"));
    expect(las(ruta.querySelector("p")!)).toBe(lydelse("Bekräftelsen att ta bort, text").replace("{adress}", "Storgatan 1"));
    const svar = [...ruta.querySelectorAll("button")];
    expect(svar.map(las)).toEqual([lydelse("Bekräftelsen att ta bort, svaret"), "Avbryt"]);
    expect(svar[0].type).toBe("submit");
    expect(svar[0].className).toContain("text-accent-mork");
    expect((ruta.querySelector('input[name="bostad_id"]') as HTMLInputElement).value).toBe(Z);
    expect(orangeKnappar(ruta)).toEqual([]);
    expect(document.activeElement).toBe(ruta);

    await tryck(svar[1]);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(h.taBortBostad).not.toHaveBeenCalled();
  });
});

describe("formuläret för en ny bostad", () => {
  const egna = [
    { id: X, namn: "Storgatan 1", adress: "Storgatan 1", platsId: "" },
    { id: Y, namn: "Lillgatan 2", adress: "Lillgatan 2, Uppsala", platsId: "" },
  ];
  async function visa() {
    await rendera(
      createElement(RegistreraFlode, {
        nyBostad: { egna, avbryt: "/installningar" },
        underrad: lydelse("Den nya bostadens rad under rubriken").replace("{adress}", "Storgatan 1"),
      }),
    );
  }
  const spara = () => [...behallare.querySelectorAll<HTMLButtonElement>("button[type=submit]")].find((b) => las(b) === "Spara bostad")!;

  it("har sin rubrik, sin rad, Avbryt och hjälptexten under adressen", async () => {
    await visa();
    expect(las(behallare.querySelector("h1")!)).toBe(lydelse("Den nya bostadens rubrik"));
    expect(las(behallare)).toContain(lydelse("Den nya bostadens rad under rubriken").replace("{adress}", "Storgatan 1"));
    const avbryt = [...behallare.querySelectorAll("a")].find((a) => las(a) === "Avbryt");
    expect(avbryt?.getAttribute("href")).toBe("/installningar");
    expect(las(behallare.querySelector("[data-ny-bostad-hjalp]")!)).toBe(lydelse("Hjälptexten under adressen för en ny bostad"));
    expect(behallare.querySelector("[data-redan-din]")).toBeNull();
    expect(spara().disabled).toBe(false);
  });

  it("en adress som redan är hennes ger rutan och stänger av Spara bostad", async () => {
    await visa();
    await skriv(behallare.querySelector<HTMLInputElement>("#adress-falt")!, "lillgatan 2");
    const ruta = behallare.querySelector("[data-redan-din]");
    if (!ruta) throw new Error("rutan om en adress som redan är hennes visas inte");
    expect(las(ruta)).toBe(
      [
        lydelse("Rutan när adressen redan är hennes, rubrik").replace("{adress}", "Lillgatan 2"),
        lydelse("Rutan när adressen redan är hennes, text"),
        lydelse("Rutan när adressen redan är hennes, länken").replace("{adress}", "Lillgatan 2"),
      ].join(" "),
    );
    expect(spara().disabled).toBe(true);

    await tryck([...ruta.querySelectorAll("button")].at(-1));
    expect(h.bytBostad).toHaveBeenCalledTimes(1);
    const fd = (h.bytBostad.mock.calls[0] as unknown[])[1] as FormData;
    expect(fd.get("bostad_id")).toBe(Y);

    await skriv(behallare.querySelector<HTMLInputElement>("#adress-falt")!, "Lillgatan 20");
    expect(behallare.querySelector("[data-redan-din]")).toBeNull();
    expect(spara().disabled).toBe(false);
  });
});

describe("raderna på översikten", () => {
  it("bekräftelsen namnger båda bostäderna och går att stänga", async () => {
    h.sokvag = "/";
    await rendera(createElement(TillagdRad, { ny: "Hamngatan 5", tidigare: "Storgatan 1" }));
    const rad = behallare.querySelector("[data-bostad-tillagd]")!;
    expect(las(rad)).toBe(
      lydelse("Bekräftelsen på översikten").replace("{ny adress}", "Hamngatan 5").replace("{adress}", "Storgatan 1"),
    );
    await tryck(rad.querySelector('button[aria-label="Stäng"]'));
    expect(behallare.querySelector("[data-bostad-tillagd]")).toBeNull();
    expect(h.ersatt).toHaveBeenCalledWith("/", { scroll: false });
  });

  // Inget kryss sedan 2026-12-15: hela raden är länken, och ingenting i den
  // är en knapp.
  it("frågan efter försäljningen leder till formuläret, utan kryss och utan orange", async () => {
    await rendera(createElement(NyBostadRad));
    const rad = behallare.querySelector("[data-ny-bostad-rad]");
    if (!rad) throw new Error("raden efter försäljningen renderas inte");
    expect(rad.tagName).toBe("A");
    expect(rad.getAttribute("href")).toBe("/bostader/ny");
    expect(las(rad)).toBe(`${lydelse("Raden efter försäljningen")} ${lydelse("Raden efter försäljningen, underrad")}`);
    expect(behallare.querySelectorAll("button, form, [aria-label='Stäng']")).toHaveLength(0);
    expect(orangeKnappar(behallare)).toEqual([]);
  });
});
