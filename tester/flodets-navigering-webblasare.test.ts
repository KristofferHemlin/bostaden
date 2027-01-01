import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import tailwindKonfig from "../tailwind.config";
import { CHROME, startaWebblasare, type Webblasare } from "./_webblasare";
import { paketera } from "./_paketera";

// docs/design.md, "Ett flöde har två sorters kontroller, inte tre": att röra
// sig i flödet är Nästa, med Tillbaka under, och att lämna det är
// tillbakalänken i huvudet. "Regeln gäller varje flöde" – försäljningens
// skickfråga har Spara med Svara senare, som går vidare utan att
// svara och alltså hör till Nästa.
//
// Provet är positivt: varje steg har exakt de navigeringskontroller regeln
// tillåter, i ordning. Det faller när en försvinner och när en tillkommer –
// en Fortsätt senare eller en Avbryt bredvid Tillbaka fäller det utan att
// provet behöver veta vad den heter.
//
// Hur kontrollerna räknas: varje <a href> och <button> i flödet som syns
// enligt checkVisibility() med appens byggda Tailwind-CSS – i Tailwind 3
// vinner .flex över [hidden] (CLAUDE.md, "Ett dolt element är dolt först när
// appens riktiga CSS mäter det"), så attributet räcker inte. Utanför räkningen
// står det som hör till en fråga och inte flyttar henne: svarsalternativen
// (aria-pressed), allt inne i en fieldset, som hjälprutans länk, fältet som
// öppnar arket med delarna av bostaden och Ändra i rutan med det hon svarat.
// Och Börja om, som river utkastet i stället för att flytta henne
// (docs/design.md, "Och undantaget som inte är ett"). Huvudet – i
// projektflödet toppraden med Avbryt (docs/design.md, "Projektsidorna, ny
// form") – prövas inte här.
//
// Stegen nås med riktiga klick via CDP. Projektflödet mättes här till
// 2026-12-21, då högarna ersatte Nytt projekt (beslutat av Kristoffer).

const ROT = process.cwd();
const BORJA_OM = "Börja om";
const BOSTAD_ID = "b0000000-0000-4000-8000-000000000001";

const SKICK_INGANG = `
import { createRoot } from "react-dom/client";
import { SkickForsaljningFlode } from "@/app/forsaljning/skick/skick-forsaljning-flode";
(window as unknown as { __inskickat: unknown[] }).__inskickat = [];
createRoot(document.getElementById("rot")!).render(
  <SkickForsaljningFlode
    atgarder={[
      { id: "p1", namn: "Nya fönster", arText: "2023", skickForvarv: 1 },
      { id: "p2", namn: "Nytt golv i hallen", arText: "2024", skickForvarv: 2 },
    ]}
    antal={2}
    besvarade={0}
    tillbaka={null}
    kop="bostaden"
    nummer={{ nr: 1, av: 2 }}
    bak={{ href: "/export", text: "Underlag" }}
    nasta={{ href: "/export", text: "Till deklarationsförslaget" }}
  />,
);
`;

// Den som kopt in sig och inte svarat om skicket nar hon kopte: tva sidor.
const KOP_INGANG = SKICK_INGANG.replace("skickForvarv: 1", "skickForvarv: null").replace('kop="bostaden"', 'kop="andelen"');

let webblasare: Webblasare;

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs för att klicka som en användare – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);
  const css = (
    await postcss([tailwindcss(tailwindKonfig)]).process(readFileSync(join(ROT, "src/app/globals.css"), "utf-8"), {
      from: join(ROT, "src/app/globals.css"),
    })
  ).css;
  const sida = (skript: string) => `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head>
<body class="font-granssnitt"><main class="mx-auto max-w-md"><div id="rot"></div></main><script>${skript.replace(/<\/script/g, "<\\/script")}</script></body></html>`;
  webblasare = await startaWebblasare(
    { skick: sida(await paketera(SKICK_INGANG)), kop: sida(await paketera(KOP_INGANG)) },
    "kvittobo-navigering-",
  );
}, 60_000);

afterAll(async () => {
  await webblasare?.stang();
});

const vanta = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function oppna(namn: string) {
  await webblasare.cdp("Emulation.setDeviceMetricsOverride", { width: 393, height: 852, deviceScaleFactor: 3, mobile: true });
  await webblasare.cdp("Emulation.setTouchEmulationEnabled", { enabled: true });
  await webblasare.cdp("Page.navigate", { url: `${webblasare.adress}${namn}` });
  await vanta(500);
}

/** Ett tryck som användarens, på den synliga knappen med texten. */
async function tryck(text: string) {
  const punkt = await webblasare.utvardera<{ x: number; y: number } | null>(`(() => {
    const el = [...document.querySelectorAll("#rot button")].find(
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

interface Lage {
  framsteg: string;
  /** Navigeringskontrollerna som syns, i dokumentordning. */
  navigering: string[];
  /** Synliga kontroller som räkningen lämnade utanför – förutsättningen att
   *  urvalet träffar något och inte bara råkar vara tomt. */
  utanfor: string[];
}

async function lage(): Promise<Lage> {
  return webblasare.utvardera<Lage>(`(() => {
    const rot = document.getElementById("rot");
    const synliga = [...rot.querySelectorAll("a[href], button")].filter(
      (e) => e.checkVisibility() && e.closest("[data-topprad]") === null);
    const namn = (e) => e.getAttribute("aria-label") ?? e.textContent.trim();
    const horTillFragan = (e) =>
      e.hasAttribute("aria-pressed") || e.closest("fieldset, [data-bostadsdel], [data-besvarade]") !== null;
    // Framsteget: stegindikatorns aktuella steg av alla dess steg, eller den
    // synliga raden "N av M" i flöden som har en sådan.
    const indikator = rot.querySelector("[data-stegindikator]");
    const rad = [...rot.querySelectorAll("*")].find(
      (e) => e.checkVisibility() && /^(Fråga )?\\d+ av \\d+$/.test(e.textContent.trim()));
    const stegen = indikator ? [...indikator.querySelectorAll("li")] : [];
    const aktuellt = stegen.findIndex((li) => li.getAttribute("aria-current") === "step");
    return {
      framsteg: indikator ? (aktuellt < 0 ? "" : (aktuellt + 1) + " av " + stegen.length) : rad ? rad.textContent.trim() : "",
      navigering: synliga.filter((e) => !horTillFragan(e) && namn(e) !== ${JSON.stringify(BORJA_OM)}).map(namn),
      utanfor: synliga.filter((e) => horTillFragan(e) || namn(e) === ${JSON.stringify(BORJA_OM)}).map(namn),
    };
  })()`);
}

function logga(flode: string, steg: Lage[]) {
  for (const s of steg) console.log(`${flode} ${s.framsteg}: ${s.navigering.join(", ")} · utanför ${s.utanfor.length}`);
}

describe("flödenas navigeringskontroller, räknade i Chrome", () => {
  it("skickflödet: tillbakalänken och Nästa med Svara senare, i varje steg – inget mer", async () => {
    await oppna("skick");
    const steg: Lage[] = [await lage()];
    await tryck("Svara senare");
    steg.push(await lage());
    logga("skick", steg);

    expect(steg.map((s) => s.framsteg)).toEqual(["Fråga 1 av 2", "Fråga 2 av 2"]);
    expect(steg[0].utanfor.length, "inga svarsalternativ utanför räkningen – urvalet prövas inte").toBeGreaterThan(0);
    for (const s of steg) expect(s.navigering, s.framsteg).toEqual(["← Underlag", "Nästa", "Svara senare"]);
  }, 60_000);

  // docs/design.md, "Saknas läsarens svar om sitt köp" (Kristoffer
  // 2027-01-01): en fraga per sida, samma nummer, och svaret star kvar.
  it("skicket när hon köpte är en egen sida före den om försäljningen", async () => {
    await oppna("kop");
    const ser = () =>
      webblasare.utvardera<{ fraga: string; svar: string | null; form: Record<string, string>; text: string }>(`(() => ({
        fraga: [...document.querySelectorAll("h1")].map((e) => e.textContent).join("|"),
        svar: document.querySelector("[data-skick-vid-kop]")?.textContent ?? null,
        form: Object.fromEntries(new FormData(document.querySelector("form"))),
        text: document.querySelector("[data-fraga-nr]").textContent,
      }))()`);
    const forst = await ser();
    expect(forst).toMatchObject({ fraga: "Hur var skicket när du köpte din andel?", svar: null, text: "Fråga 1 av 2" });
    // Nästa är släckt utan svar: trycket gör ingenting.
    await tryck("Nästa");
    expect((await ser()).fraga).toBe(forst.fraga);
    await tryck("1 – Dåligt skick");
    await tryck("Nästa");
    const sedan = await ser();
    expect(sedan.fraga).toContain("när du sålde bostaden?");
    expect(sedan).toMatchObject({ svar: "Skick när du köpte din andel: 1 – Dåligt skick", text: "Fråga 1 av 2" });
    expect(sedan.form).toMatchObject({ skick_kop: "1", skick_forsaljning: "" });
    await tryck("4 – Nästan nytt skick");
    expect((await ser()).form).toMatchObject({ skick_kop: "1", skick_forsaljning: "4" });
    // Tillbaka till den första, med svaret kvar.
    await tryck("← Skicket när du köpte");
    const igen = await ser();
    expect(igen.fraga).toBe(forst.fraga);
    expect(igen.form).toMatchObject({ skick_kop: "1", skick_forsaljning: "4" });
  }, 60_000);
});
