// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

// Kortet Vad gällde kvittot? på kvittots sida (docs/design.md, "Kvittona
// efter försäljningen"): "+ Ett nytt projekt" leder tillbaka till kvittot
// efter sparandet (beslutat av Kristoffer 2026-12-16). Länken syns först
// efter trycket på Lägg i ett projekt, så kortet renderas och trycks på.

vi.mock("@/app/export/deklaration-actions", () => ({
  kopplaKvittotTillProjektet: vi.fn(async () => ({})),
  sparaRaknasInteMed: vi.fn(async () => ({})),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {}, prefetch: () => {} }),
  usePathname: () => "/kostnad/x",
  useSearchParams: () => new URLSearchParams(),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const { act, createElement } = await import("react");
const { createRoot } = await import("react-dom/client");
const { VadGalldeKvittot } = await import("@/app/kostnad/[id]/vad-gallde-kvittot");
const { LAGG_I_ETT_PROJEKT, ETT_NYTT_PROJEKT } = await import("@/lib/deklaration-text");

const ID = "d0000000-0000-4000-8000-0000000000a1";

describe("Vad gällde kvittot?", () => {
  it("+ Ett nytt projekt väljer kvittot och leder tillbaka till kvittots sida", async () => {
    const rot = document.createElement("div");
    document.body.append(rot);
    const r = createRoot(rot);
    await act(async () => {
      r.render(createElement(VadGalldeKvittot, { kostnadId: ID, raknasInte: false, sorteras: true, sald: false, projekt: [{ id: "p", namn: "Altanen", underrad: null }] }));
    });
    expect(rot.querySelector("[data-nytt-projekt]"), "förutsättningen: länken syns inte före trycket").toBeNull();
    const knapp = [...rot.querySelectorAll("button")].find((b) => b.textContent === LAGG_I_ETT_PROJEKT);
    if (!knapp) throw new Error("Lägg i ett projekt finns inte");
    await act(async () => knapp.click());
    const lank = rot.querySelector("[data-nytt-projekt]");
    if (!lank) throw new Error("+ Ett nytt projekt finns inte");
    expect(lank.textContent).toBe(`+ ${ETT_NYTT_PROJEKT}`);
    const url = new URL(lank.getAttribute("href")!, "https://bostad.test");
    // Hogflodet ersatte Nytt projekt 2026-12-21, med samma vag tillbaka.
    expect(url.pathname).toBe("/hogar/svara");
    expect(url.searchParams.getAll("k")).toEqual([ID]);
    expect(url.searchParams.get("tillbaka")).toBe(`/kostnad/${ID}`);
    await act(async () => r.unmount());
  });
});

// Fynd 10 i testrundan 2026-12-21: "så kommer frågan tillbaka" lovar en fråga
// som bara finns i en deklaration, alltså efter försäljningen.
const T = await import("@/lib/deklaration-text");
describe("Räknas inte med: hjälptexten före och efter försäljningen", () => {
  async function hjalptext(sald: boolean): Promise<string> {
    const rot = document.createElement("div");
    document.body.append(rot);
    const r = createRoot(rot);
    await act(async () => {
      r.render(createElement(VadGalldeKvittot, { kostnadId: ID, raknasInte: true, sorteras: true, sald, projekt: [] }));
    });
    const p = rot.querySelector("[data-vad-gallde-kvittot] h2 + p");
    if (!p) throw new Error("Hjälptexten under rubriken finns inte");
    const text = p.textContent ?? "";
    await act(async () => r.unmount());
    rot.remove();
    return text;
  }

  it("före försäljningen lovar den ingen fråga", async () => {
    expect(await hjalptext(false)).toBe(T.RAKNAS_INTE_MED_HJALP_FORE_FORSALJNINGEN);
  });

  it("efter försäljningen säger den att frågan kommer tillbaka", async () => {
    expect(await hjalptext(true)).toBe(T.RAKNAS_INTE_MED_HJALP);
  });
});

// Sorteringen hör till deklarationsförslaget (docs/design.md, "Fliken Underlag
// och deklarationsförslaget"). Utan ett förslag syns kortet bara för ett
// kvitto hon valt bort, och valet går alltid att ångra.
describe("utan ett deklarationsförslag", () => {
  it("säger valet och går att ångra, men ber inte om sortering", async () => {
    const rot = document.createElement("div");
    document.body.append(rot);
    const r = createRoot(rot);
    await act(async () => {
      r.render(createElement(VadGalldeKvittot, { kostnadId: ID, raknasInte: true, sorteras: false, sald: false, projekt: [{ id: "p", namn: "Altanen", underrad: null }] }));
    });
    expect(rot.querySelector("h2 + p")?.textContent).toBe(T.VALT_ATT_INTE_RAKNA_MED);
    expect([...rot.querySelectorAll("button")].map((b) => b.textContent)).toEqual([T.RAKNA_MED_DET_IGEN]);
    expect(rot.querySelector<HTMLInputElement>('input[name="raknas_inte_med"]')?.value).toBe("angra");
    await act(async () => r.unmount());
    rot.remove();
  });
});
