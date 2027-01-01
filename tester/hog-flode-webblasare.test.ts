import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { raknaInteMedText } from "@/lib/deklaration-text";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import tailwindKonfig from "../tailwind.config";
import { CHROME, startaWebblasare, type Webblasare } from "./_webblasare";
import { paketera } from "./_paketera";
import { BOSTADSDEL_FRAGA, BOSTADSDEL_STEG_HJALP } from "@/doman/bostadsdel";

// Fragorna for en hog (src/app/hogar/svara/hog-flode.tsx), klickade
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
  // Som nar sidan skickar vidare medan sparandet pagar: svaret nar aldrig
  // flodet.
  if (localStorage.getItem("ledBort")) {
    location.href = location.pathname + "?bort=1";
    return new Promise(() => {});
  }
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
import { HogFlode } from "@/app/hogar/svara/hog-flode";
(window as unknown as { __inskickat: unknown[] }).__inskickat = [];
(window as unknown as { __inteMed: unknown[] }).__inteMed = [];
createRoot(document.getElementById("rot")!).render(<HogFlode kvitton={${JSON.stringify(KVITTON)}} flerAgare={false} namnForslag="Badrummet" upplatelseform="fastighet" />);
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
  const skript = await paketera(INGANG, { "app/hogar/actions.ts": STUB });
  const sida = `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head>
<body class="font-granssnitt"><div id="rot"></div><script>${skript.replace(/<\/script/g, "<\\/script")}</script></body></html>`;
  webblasare = await startaWebblasare({ hog: sida }, "kvittobo-hog-");
}, 60_000);

afterAll(async () => {
  await webblasare?.stang();
});

/** Oppnar flodet. Utan behallUtkast toms webblasarens lagring forst, sa att
 *  ett utkast fran ett tidigare prov inte foljer med. */
async function oppna({ behallUtkast = false } = {}) {
  await webblasare.cdp("Emulation.setDeviceMetricsOverride", { width: 393, height: 852, deviceScaleFactor: 2, mobile: true });
  await webblasare.cdp("Emulation.setTouchEmulationEnabled", { enabled: true });
  if (!behallUtkast) {
    await webblasare.cdp("Page.navigate", { url: `${webblasare.adress}hog` });
    await vanta(300);
    await webblasare.utvardera("localStorage.clear()");
  }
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
    // Namnet som sparas och beloppet frågorna räknar med (2026-12-23).
    expect(await text("[data-arbetets-namn]")).toBe("Badrummet");
    expect(await text("[data-valda-antal]")).toBe("2 kvitton · 120 000 kr");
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
    expect(await fragan()).toBe("Hur var skicket när du köpte bostaden?");
    await bild("skicket");
    await svara("1 – Dåligt skick");
    // Steget om vad arbetet rorde, frivilligt: Nästa utan svar.
    expect(await text("[data-delsteg] legend")).toBe(BOSTADSDEL_FRAGA);
    await tryck("Nästa");
    // Sista skarmen: inget fragekort, merkostnaden och hogen.
    expect(await fragan()).toBeNull();
    expect(await text("[data-hamnar-i]")).toBe("Sorteras under Förbättring och reparation");
    await webblasare.utvardera(`(() => { const f = document.querySelector('input[inputmode="decimal"], input[name="likvardigt_text"], input[type="text"]'); f.focus(); })()`);
    await webblasare.cdp("Input.insertText", { text: "30 000" });
    await bild("sista");
    await tryck("Spara");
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
    // Steget visades och lamnades tomt: fragan ar besvarad med inget.
    expect(skickat[0].bostadsdel_fragad).toEqual(["1"]);
    expect(skickat[0].bostadsdel).toBeUndefined();
  }, 60_000);

  it("byggt nytt: en fraga, sedan sista skarmen med hogen Förbättring", async () => {
    await oppna();
    await svara("Ja, det är helt nytt");
    expect(await fragan()).toBeNull();
    expect(await text("[data-hamnar-i]")).toBe("Sorteras under Förbättring");
    // Inget byte: steget om vad arbetet rorde finns inte, och inget svar skickas.
    expect(await text("[data-delsteg]")).toBeNull();
    await tryck("Spara");
    await vanta(300);
    const skickat = await webblasare.utvardera<Record<string, string[]>[]>("window.__inskickat");
    expect(skickat, "förutsättningen föll: inget skickades").toHaveLength(1);
    expect(skickat[0].bostadsdel_fragad).toBeUndefined();
    expect(skickat[0].bostadsdel).toBeUndefined();
  }, 60_000);

  it("nytt tillagg: inget steg om vad arbetet rorde", async () => {
    await oppna();
    await svara("Nej");
    await svara("Nej");
    await svara("Jag satte in något som inte fanns");
    expect(await fragan()).toBeNull();
    expect(await text("[data-hamnar-i]")).toBe("Sorteras under Förbättring");
    expect(await text("[data-delsteg]")).toBeNull();
  }, 60_000);
});

// Steget "Vad rörde arbetet?" (forslag A, valt av Kristoffer 2026-12-26):
// efter skicket, bara nar nagot byttes ut, frivilligt.
const VALDA = `[...document.querySelectorAll('[data-delsteg] [aria-pressed="true"]')].map(e => e.textContent.trim())`;

async function tillDelsteget() {
  await svara("Nej");
  await svara("Nej");
  await svara("Jag bytte ut något som fanns");
  await svara("Liknande som tidigare");
  await svara("2 – Ganska bra skick");
}

describe("steget om vad arbetet rorde, i Chrome", () => {
  it("efter skicket, med hjalptexten, Nästa utan svar och Tillbaka till skicket", async () => {
    await oppna();
    await tillDelsteget();
    expect(await fragan(), "frågekortet syns på steget").toBeNull();
    expect(await text("[data-delsteg] legend")).toBe(BOSTADSDEL_FRAGA);
    // Lydelsen vaktas mot docs/design.md i sortering-delsteg-lydelser.test.ts.
    expect(await text("[data-bostadsdel-hjalp]")).toBe(BOSTADSDEL_STEG_HJALP);
    // Fastighetens knappar, med husets delar.
    expect(await text("[data-delsteg]")).toContain("Fasad");
    expect(await text("[data-hamnar-i]")).toBeNull();
    const l = await lage();
    expect(l.navigering).toEqual(["Tillbaka", "Nästa"]);
    expect(l.orange).toEqual(["BUTTON: Nästa"]);
    await tryck("Tillbaka");
    expect(await fragan()).toBe("Hur var skicket när du köpte bostaden?");
    expect(await text("[data-delsteg]")).toBeNull();
  }, 60_000);

  it("valen skickas med, och ligger kvar nar hon gar tillbaka fran sista skarmen", async () => {
    await oppna();
    await tillDelsteget();
    await tryck("Kök");
    await tryck("Fönster");
    expect(await webblasare.utvardera<string[]>(VALDA)).toEqual(["Kök", "Fönster"]);
    await tryck("Nästa");
    expect(await text("[data-delsteg]"), "steget syns på sista skärmen").toBeNull();
    expect(await text("[data-hamnar-i]")).toBe("Sorteras under Reparation och underhåll");
    await tryck("Tillbaka");
    expect(await webblasare.utvardera<string[]>(VALDA)).toEqual(["Kök", "Fönster"]);
    await tryck("Nästa");
    await tryck("Nej");
    await tryck("Spara");
    await vanta(300);
    const skickat = await webblasare.utvardera<Record<string, string[]>[]>("window.__inskickat");
    expect(skickat).toHaveLength(1);
    expect(skickat[0].bostadsdel_fragad).toEqual(["1"]);
    expect(skickat[0].bostadsdel).toEqual(["KOK", "FONSTER"]);
  }, 60_000);

  it("valen ligger kvar i utkastet", async () => {
    await oppna();
    await tillDelsteget();
    await tryck("Badrum");
    await oppna({ behallUtkast: true });
    expect(await text("[data-utkast]")).toBe(UTKASTET);
    expect(await text("[data-delsteg] legend")).toBe(BOSTADSDEL_FRAGA);
    expect(await webblasare.utvardera<string[]>(VALDA)).toEqual(["Badrum"]);
  }, 60_000);
});

describe("Räkna inte med det i hogflodet, i Chrome", () => {

  it("Räkna inte med det skickar de valda kvittona och inget av svaren", async () => {
    await oppna();
    await tryck(raknaInteMedText(KVITTON.length));
    await vanta(300);
    expect(await webblasare.utvardera("window.__inteMed")).toEqual([KVITTON.map((k) => k.id)]);
    expect(await webblasare.utvardera("window.__inskickat")).toEqual([]);
  }, 60_000);
});

// Utkastet (src/lib/hogens-utkast.ts): det hon besvarat ligger kvar om hon
// lamnar mitt i, och ett utkast gar alltid att kasta (docs/design.md, "Och
// ett utkast går alltid att kasta"). Att lamna ar har att ladda sidan pa
// nytt, som nar hon stanger fliken eller trycker Stäng och kommer tillbaka.
const UTKASTET = "Det här är ett utkast du började på tidigare.";
const NYCKEL = `kvittobo:hog:${KVITTON.map((k) => k.id).sort().join(",")}`;

describe("utkastet for en hog, i Chrome", () => {
  it("svaren ligger kvar efter att hon lamnat, med fragan hon stod pa, och Börja om kastar dem", async () => {
    await oppna();
    expect(await text("[data-utkast]"), "ett utkast låg kvar fast lagringen tömts").toBeNull();
    await svara("Nej");
    await svara("Nej");
    expect(await fragan()).toBe("Satte du in något nytt, eller bytte du ut något som fanns?");
    // Forutsattningen: nagot sparades i webblasaren.
    expect(await webblasare.utvardera<boolean>(`localStorage.getItem(${JSON.stringify(NYCKEL)}) !== null`)).toBe(true);

    await oppna({ behallUtkast: true });
    expect(await text("[data-utkast]")).toBe(UTKASTET);
    expect(await fragan()).toBe("Satte du in något nytt, eller bytte du ut något som fanns?");
    // De tidigare svaren ar kvar: Tillbaka visar dem valda.
    await tryck("Tillbaka");
    expect(await fragan()).toBe("Ändrade du planlösningen?");
    expect(await webblasare.utvardera<string[]>(`[...document.querySelectorAll('[aria-pressed="true"]')].map(e => e.textContent.trim())`)).toEqual(["Nej"]);

    await tryck("Börja om");
    expect(await text("[data-utkast]")).toBeNull();
    expect(await fragan()).toBe("Byggde du något nytt som inte fanns tidigare?");
    expect(await webblasare.utvardera<string[]>(`[...document.querySelectorAll('[aria-pressed="true"]')].map(e => e.textContent.trim())`)).toEqual([]);
    expect(await webblasare.utvardera<boolean>(`localStorage.getItem(${JSON.stringify(NYCKEL)}) !== null`)).toBe(false);
  }, 60_000);

  it("utkastet ar borta efter Spara, aven nar sidan leder bort innan svaret kommer", async () => {
    // Uppmatt i genomklickningen 2026-12-21: sparandet lyckades, sidan
    // skickade vidare till hogarna, och utkastet lag kvar i webblasaren.
    await oppna();
    await webblasare.utvardera(`localStorage.setItem("ledBort", "1")`);
    await svara("Ja, det är helt nytt");
    expect(await webblasare.utvardera<boolean>(`localStorage.getItem(${JSON.stringify(NYCKEL)}) !== null`), "förutsättningen föll: inget utkast sparades").toBe(true);
    await tryck("Spara");
    await vanta(800);
    expect(await webblasare.utvardera<string>("location.search"), "förutsättningen föll: sidan ledde inte bort").toBe("?bort=1");
    expect(await webblasare.utvardera<boolean>(`localStorage.getItem(${JSON.stringify(NYCKEL)}) !== null`)).toBe(false);
  }, 60_000);

  it("gar sparandet inte igenom finns utkastet kvar", async () => {
    // Provets laggIHog svarar utan skapat, som ett sparande som inte gick
    // igenom: det hon svarat ska ligga kvar.
    await oppna();
    await svara("Ja, det är helt nytt");
    await tryck("Spara");
    await vanta(800);
    expect(await webblasare.utvardera<number>("window.__inskickat.length"), "förutsättningen föll: inget skickades").toBe(1);
    expect(await webblasare.utvardera<boolean>(`localStorage.getItem(${JSON.stringify(NYCKEL)}) !== null`)).toBe(true);
  }, 60_000);

  it("ett utkast for andra kvitton laddas inte", async () => {
    await oppna();
    await webblasare.utvardera(`localStorage.setItem("kvittobo:hog:ett-annat-kvitto", JSON.stringify({ svar: { byggdeNytt: "nej" }, fragaNr: 1, sista: false }))`);
    await oppna({ behallUtkast: true });
    expect(await text("[data-utkast]")).toBeNull();
    expect(await fragan()).toBe("Byggde du något nytt som inte fanns tidigare?");
  }, 60_000);
});

// docs/design.md, "Ett flöde har två sorters kontroller, inte tre": att röra
// sig i flodet ar Nästa med Tillbaka, och att lamna det ar Stäng i huvudet.
// Och "Orange markerar att man går framåt": hogst ett orange element per
// steg, och det ar knappen vidare.
//
// Hur kontrollerna raknas: varje synlig <a href> och <button> utanfor
// toppraden, enligt checkVisibility() med appens byggda CSS. Utanfor
// rakningen star det som hor till fragan och inte flyttar henne:
// svarsalternativen (aria-pressed) och allt i en fieldset, som hjalprutans
// lank. "Räkna inte med det" raknas ocksa till fragan: det ar ett
// svar pa om kvittona hor hit, inte ett steg i flodet. "Byt namn" vid
// arbetets namn (2026-12-23) andrar namnet pa plats och flyttar henne inte,
// sa det som star i raden om de valda kvittona raknas inte heller. Toppraden provas for
// sig: den har Stäng och ingenting annat.
//
// Orange: varje synligt element vars bakgrund, text eller kant ar nagon av de
// tre orange tonerna, lasta ur sidans egna tokens.
const DET_HOR_INTE = raknaInteMedText(KVITTON.length);

interface Lage {
  navigering: string[];
  utanfor: string[];
  topprad: string[];
  orange: string[];
  tonerLasta: number;
}

async function lage(): Promise<Lage> {
  return webblasare.utvardera<Lage>(`(() => {
    const rot = document.getElementById("rot");
    const kontroller = [...rot.querySelectorAll("a[href], button")].filter((e) => e.checkVisibility());
    const namn = (e) => e.getAttribute("aria-label") ?? e.textContent.trim();
    const iTopprad = (e) => e.closest("[data-topprad]") !== null;
    const horTillFragan = (e) =>
      e.hasAttribute("aria-pressed") || e.closest("fieldset") !== null || e.closest("[data-valda]") !== null || namn(e) === ${JSON.stringify(DET_HOR_INTE)};
    const prov = document.createElement("div");
    document.body.appendChild(prov);
    const toner = new Set(["--accent", "--accent-mork", "--accent-ljus"].map((t) => {
      prov.style.color = "var(" + t + ")";
      return getComputedStyle(prov).color;
    }));
    prov.remove();
    const orange = [];
    for (const el of rot.querySelectorAll("*")) {
      if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const st = getComputedStyle(el);
      if ([st.backgroundColor, st.color, st.borderTopColor].some((f) => toner.has(f)))
        orange.push(el.tagName + ": " + el.textContent.trim().slice(0, 30));
    }
    return {
      navigering: kontroller.filter((e) => !iTopprad(e) && !horTillFragan(e)).map(namn),
      utanfor: kontroller.filter((e) => !iTopprad(e) && horTillFragan(e)).map(namn),
      topprad: kontroller.filter(iTopprad).map(namn),
      orange,
      tonerLasta: toner.size,
    };
  })()`);
}

describe("hogflodets kontroller och orange, raknade i Chrome", () => {
  it("Nästa och Tillbaka i flodet, inget Stäng, och bara knappen vidare ar orange", async () => {
    await oppna();
    const steg: [string, Lage][] = [["fraga 1 obesvarad", await lage()]];
    await svara("Nej");
    steg.push(["fraga 2 obesvarad", await lage()]);
    await tryck("Tillbaka");
    steg.push(["fraga 1 besvarad", await lage()]);
    await tryck("Nästa");
    await svara("Ja");
    expect(await fragan(), "förutsättningen föll: flödet kom inte till sista skärmen").toBeNull();
    steg.push(["sista", await lage()]);
    for (const [namn, l] of steg) console.log(`hog ${namn}: ${l.navigering.join(", ")} · orange ${l.orange.join(" | ")}`);

    // Forutsattningarna: tonerna gick att lasa, och urvalet lamnade nagot
    // utanfor rakningen dar det finns svarsalternativ.
    for (const [, l] of steg) expect(l.tonerLasta).toBe(3);
    for (const [namn, l] of steg.slice(0, 3)) expect(l.utanfor.length, `${namn}: inga svarsalternativ utanför räkningen`).toBeGreaterThan(0);
    expect(steg[0][1].utanfor).toContain(DET_HOR_INTE);

    // Till 2026-12-31 stod Stäng i toppraden. Vägen ut är sedan dess
    // sidhuvudets tillbakalänk, som på varje annan sida (docs/design.md).
    expect(steg.map(([, l]) => l.topprad)).toEqual([[], [], [], []]);
    expect(steg.map(([, l]) => l.navigering)).toEqual([[], ["Tillbaka"], ["Nästa"], ["Tillbaka", "Spara"]]);
    expect(steg.map(([, l]) => l.orange)).toEqual([[], [], ["BUTTON: Nästa"], ["BUTTON: Spara"]]);
  }, 60_000);

  it("fran ett utkast: Börja om syns och ar varken navigering eller orange", async () => {
    await oppna();
    await svara("Nej");
    await oppna({ behallUtkast: true });
    const l = await lage();
    expect(l.utanfor.concat(l.navigering), "förutsättningen föll: utkastet laddades inte").toContain("Börja om");
    // Börja om ar ett eget slags handling (docs/design.md, "Och undantaget
    // som inte är ett"): den ska inte ga att forvaxla med Nästa.
    expect(l.navigering.filter((n) => n !== "Börja om")).toEqual(["Tillbaka"]);
    expect(l.orange).toEqual([]);
  }, 60_000);
});
