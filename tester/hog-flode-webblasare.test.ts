import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import tailwindKonfig from "../tailwind.config";
import { CHROME, startaWebblasare, type Webblasare } from "./_webblasare";
import { paketera } from "./_paketera";

// Fragorna for en hog (src/app/export/hogar/svara/hog-flode.tsx), klickade
// med riktiga tryck i Chrome och appens byggda CSS: en fraga per skarm,
// Tillbaka en fraga bakat, sista skarmen med merkostnaden och hogen svaren
// leder till, och att det som skickas ar fragetradets falt och de valda
// kvittona – samma falt som projektflodet skickar, utan namn.
//
// SKARMBILDER=katalog sparar en bild per steg, for granskning.

const ROT = process.cwd();
const KVITTON = [
  {
    id: "d0000000-0000-4000-8000-000000000001",
    rubrik: "Badrummet",
    anteckning: true,
    underrad: "Rörfirman · 2025-05-02",
    belopp: 7_200_000,
    bidrag: 7_200_000,
    rot: true,
    betalt: 6_000_000,
    avgar: ["varav ROT 12 000 kr, avgår", "60 000 kr räknas med"],
  },
  {
    id: "d0000000-0000-4000-8000-000000000002",
    rubrik: "Kakel till badrummet",
    anteckning: true,
    underrad: "Bauhaus · 2025-05-10",
    belopp: 4_800_000,
    bidrag: 4_800_000,
    rot: false,
    betalt: 4_800_000,
    avgar: [],
  },
];

const STUB = `
export async function laggIHog(_foreg, formData) {
  const falt = {};
  for (const [k, v] of formData.entries()) (falt[k] ??= []).push(String(v));
  window.__inskickat.push(falt);
  return {};
}
export async function raknaInteMedKvittona(_foreg, formData) {
  window.__inteMed.push(formData.getAll("kostnad_ider").map(String));
  return {};
}
`;

const INGANG = `
import { createRoot } from "react-dom/client";
import { HogFlode } from "@/app/export/hogar/svara/hog-flode";
(window as unknown as { __inskickat: unknown[] }).__inskickat = [];
(window as unknown as { __inteMed: unknown[] }).__inteMed = [];
createRoot(document.getElementById("rot")!).render(<HogFlode kvitton={${JSON.stringify(KVITTON)}} flerAgare={false} />);
`;

let webblasare: Webblasare;
const vanta = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs (${CHROME})`).toBe(true);
  const css = (
    await postcss([tailwindcss(tailwindKonfig)]).process(readFileSync(join(ROT, "src/app/globals.css"), "utf-8"), {
      from: join(ROT, "src/app/globals.css"),
    })
  ).css;
  const skript = await paketera(INGANG, { "app/export/hogar/actions.ts": STUB });
  const sida = `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head>
<body class="font-granssnitt"><div id="rot"></div><script>${skript.replace(/<\/script/g, "<\\/script")}</script></body></html>`;
  webblasare = await startaWebblasare({ hog: sida }, "kvittobo-hog-");
}, 60_000);

afterAll(async () => {
  await webblasare?.stang();
});

async function oppna() {
  await webblasare.cdp("Emulation.setDeviceMetricsOverride", { width: 393, height: 852, deviceScaleFactor: 2, mobile: true });
  await webblasare.cdp("Emulation.setTouchEmulationEnabled", { enabled: true });
  await webblasare.cdp("Page.navigate", { url: `${webblasare.adress}hog` });
  await vanta(500);
}

async function tryck(text: string) {
  const punkt = await webblasare.utvardera<{ x: number; y: number } | null>(`(() => {
    const el = [...document.querySelectorAll("#rot button, #rot a")].find(
      (e) => e.checkVisibility() && e.textContent.trim() === ${JSON.stringify(text)});
    if (!el) return null;
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  expect(punkt, `ingen synlig knapp "${text}"`).not.toBeNull();
  for (const type of ["mousePressed", "mouseReleased"]) {
    await webblasare.cdp("Input.dispatchMouseEvent", { type, x: punkt!.x, y: punkt!.y, button: "left", clickCount: 1 });
  }
  await vanta(150);
}

/** Svarar och vantar ut den automatiska overgangen till nasta fraga. */
async function svara(text: string) {
  await tryck(text);
  await vanta(600);
}

/** Den synliga fragans rubrik, eller null pa sista skarmen. */
async function fragan(): Promise<string | null> {
  return webblasare.utvardera<string | null>(`(() => {
    const kort = document.querySelector("[data-fragekort]");
    if (!kort || !kort.checkVisibility()) return null;
    const r = kort.querySelector("legend, h2, h1, p");
    return r ? r.textContent.trim() : null;
  })()`);
}

async function text(selektor: string): Promise<string | null> {
  return webblasare.utvardera<string | null>(
    `(() => { const e = document.querySelector(${JSON.stringify(selektor)}); return e && e.checkVisibility() ? e.innerText.replace(/\\s+/g, " ").trim() : null; })()`,
  );
}

let nr = 0;
async function bild(namn: string) {
  const katalog = process.env.SKARMBILDER;
  if (!katalog) return;
  mkdirSync(katalog, { recursive: true });
  const { data } = await webblasare.cdp<{ data: string }>("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  writeFileSync(join(katalog, `${String(++nr).padStart(2, "0")}-${namn}.png`), Buffer.from(data, "base64"));
}

describe("fragorna for en hog, i Chrome", () => {
  it("bytt mot battre: en fraga i taget, Tillbaka, merkostnaden, hogen, och faltet som skickas", async () => {
    await oppna();
    expect(await text("[data-valda]")).toBe("Badrummet och 1 till · 2 kvitton · 120 000 kr");
    expect(await fragan()).toBe("Byggde du något nytt som inte fanns tidigare?");
    await bild("fraga-1");
    await svara("Nej");
    expect(await fragan()).toBe("Ändrade du planlösningen?");
    await svara("Nej");
    await svara("Jag bytte ut något som fanns");
    expect(await fragan()).toBe("Är det nya av bättre kvalitet, eller liknande som tidigare?");
    // Tillbaka gar en fraga bakat, med svaret kvar.
    await tryck("Tillbaka");
    expect(await fragan()).toBe("Satte du in något nytt, eller bytte du ut något som fanns?");
    await tryck("Nästa");
    await svara("Bättre kvalitet");
    expect(await fragan()).toBe("Hur var skicket vid förvärvet?");
    await bild("skicket");
    await svara("1 – Dåligt skick");
    // Sista skarmen: inget fragekort, merkostnaden och hogen.
    expect(await fragan()).toBeNull();
    expect(await text("[data-hamnar-i]")).toBe("Hamnar i Förbättring och reparation");
    await webblasare.utvardera(`(() => { const f = document.querySelector('input[inputmode="decimal"], input[name="likvardigt_text"], input[type="text"]'); f.focus(); })()`);
    await webblasare.cdp("Input.insertText", { text: "30 000" });
    await bild("sista");
    await tryck("Lägg i högen");
    await vanta(300);
    const skickat = await webblasare.utvardera<Record<string, string[]>[]>("window.__inskickat");
    expect(skickat).toHaveLength(1);
    expect(skickat[0].kostnad_ider).toEqual(KVITTON.map((k) => k.id));
    expect(skickat[0].byggde_nytt).toEqual(["nej"]);
    expect(skickat[0].andrade_planlosning).toEqual(["nej"]);
    expect(skickat[0].nytt_eller_bytt).toEqual(["bytt"]);
    expect(skickat[0].battre_eller_liknande).toEqual(["battre"]);
    // Faltet formaterar beloppet med hart mellanslag medan hon skriver.
    expect(skickat[0].likvardigt_byte.map((v) => v.replace(/\s/g, " "))).toEqual(["30 000"]);
    expect(skickat[0].skick_forvarv).toEqual(["1"]);
    expect(skickat[0].namn).toBeUndefined();
  }, 60_000);

  it("byggt nytt: en fraga, sedan sista skarmen med hogen Förbättring", async () => {
    await oppna();
    await svara("Ja, det är helt nytt");
    expect(await fragan()).toBeNull();
    expect(await text("[data-hamnar-i]")).toBe("Hamnar i Förbättring");
  }, 60_000);

  it("Det hör inte till bostaden skickar de valda kvittona och inget av svaren", async () => {
    await oppna();
    await tryck("Det hör inte till bostaden");
    await vanta(300);
    expect(await webblasare.utvardera("window.__inteMed")).toEqual([KVITTON.map((k) => k.id)]);
    expect(await webblasare.utvardera("window.__inskickat")).toEqual([]);
  }, 60_000);
});
