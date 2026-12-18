import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CHROME, startaWebblasare, type Webblasare } from "./_webblasare";
import { paketera } from "./_paketera";

// Andelsskärmen, i en riktig Chrome med riktiga klick. Sedan 2026-12-18 har
// den bara fältet och "Spara ägarandelen" (Kristoffers beslut, före
// docs/design.md); ekot står på inbjudningssteget efter sparandet.
//
// Fram till 2026-12-09 visades ekot och erbjudandet också när fältet tappade
// fokus. Fokus lämnar fältet när musknappen trycks ned på "Spara
// ägarandelen", så ekot sköt ned knappen mellan nedtrycket och släppet –
// klicket landade bredvid, ingenting sparades och sidan stod kvar utan
// besked. Framkallat i produktionen med Fridas konto. Ett simulerat klick i
// jsdom kan inte se det: där finns ingen layout och inget mellan ned och upp.
//
// Klicket här är en användares: ned, en kort stund, upp, på samma punkt.
// Sparandet byts mot ett som noterar formuläret (window.__inskickat).

const INGANG = `
import { createRoot } from "react-dom/client";
import { AndelFormular } from "@/app/bostaden/formular";
window.__inskickat = [];
createRoot(document.getElementById("rot")).render(
  <AndelFormular forval="" franExport={false} />,
);
`;

const ACTIONS = `
export async function sparaKopeskillingen() { return {}; }
export async function sparaAndelen(_foreg, formData) {
  const falt = {};
  for (const [k, v] of formData.entries()) falt[k] = String(v);
  window.__inskickat.push(falt);
  return {};
}
`;

let webblasare: Webblasare;

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs för att klicka som en användare – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);
  const skript = await paketera(INGANG, { "app/bostaden/actions.ts": ACTIONS });
  const sida = `<!doctype html><html lang="sv"><head><meta charset="utf-8"></head>
<body><div id="rot"></div><script>${skript.replace(/<\/script/g, "<\\/script")}</script></body></html>`;
  webblasare = await startaWebblasare({ andel: sida }, "kvittobo-andel-");
}, 90_000);

afterAll(async () => {
  await webblasare?.stang();
});

const vanta = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function oppna() {
  await webblasare.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await webblasare.cdp("Page.navigate", { url: `${webblasare.adress}andel` });
  await vanta(800);
}

/** Skriver i andelsfältet som hon gör: trycker i det och skriver. */
async function skriv(text: string) {
  const ok = await webblasare.utvardera<boolean>(`(() => {
    const f = document.querySelector('input[name="agarandel"]');
    if (!f) return false;
    f.focus();
    return document.activeElement === f;
  })()`);
  expect(ok, "andelsfältet fanns inte eller fick inte fokus").toBe(true);
  await webblasare.cdp("Input.insertText", { text });
  await vanta(50);
}

/** Ett klick som användarens: ned mitt på knappen, en kort stund, upp på
 *  samma punkt. Punkten är där knappen stod när fingret träffade den. */
async function tryck(text: string) {
  const punkt = await webblasare.utvardera<{ x: number; y: number } | null>(`(() => {
    const el = [...document.querySelectorAll("button")].find((e) => e.textContent.trim() === ${JSON.stringify(text)});
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  expect(punkt, `ingen knapp "${text}"`).not.toBeNull();
  await webblasare.cdp("Input.dispatchMouseEvent", { type: "mousePressed", x: punkt!.x, y: punkt!.y, button: "left", clickCount: 1 });
  await vanta(120);
  await webblasare.cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x: punkt!.x, y: punkt!.y, button: "left", clickCount: 1 });
  await vanta(300);
}

const inskickat = () => webblasare.utvardera<Record<string, string>[]>("window.__inskickat");

describe("andelsskärmen, med riktiga klick i Chrome", () => {
  it("ett tryck på Spara direkt efter att talet skrivits sparar talet", async () => {
    await oppna();
    await skriv("30");
    expect(await inskickat()).toHaveLength(0);
    await tryck("Spara ägarandelen");
    const s = await inskickat();
    expect(s, "klicket landade inte på knappen").toHaveLength(1);
    expect(s[0].agarandel).toBe("30");
    expect(s[0]).not.toHaveProperty("bjud_in");
  }, 60_000);

  it("knappen står still under trycket", async () => {
    await oppna();
    await skriv("30");
    const fore = await webblasare.utvardera<number>(
      `document.querySelector('button[type="submit"]').getBoundingClientRect().top`,
    );
    // Fingret ned: fältet tappar fokus.
    await webblasare.utvardera(`document.querySelector('input[name="agarandel"]').blur()`);
    await vanta(150);
    const efter = await webblasare.utvardera<number>(
      `document.querySelector('button[type="submit"]').getBoundingClientRect().top`,
    );
    expect(efter).toBe(fore);
  }, 60_000);

  // Sedan 2026-12-18 visas inget eko alls på skärmen (Kristoffers beslut,
  // förslag a). Väntan är dubbelt så lång som det gamla ekots 800 ms, så att
  // provet fäller ett eko som kommer tillbaka med sin gamla fördröjning.
  it("knappen står still också när talet fått stå stilla", async () => {
    await oppna();
    await skriv("30");
    const fore = await webblasare.utvardera<number>(
      `document.querySelector('button[type="submit"]').getBoundingClientRect().top`,
    );
    await vanta(1600);
    const efter = await webblasare.utvardera<number>(
      `document.querySelector('button[type="submit"]').getBoundingClientRect().top`,
    );
    expect(efter).toBe(fore);
    const knappar = await webblasare.utvardera<string[]>(
      `[...document.querySelectorAll("button")].map((b) => b.textContent.trim())`,
    );
    expect(knappar).toEqual(["Spara ägarandelen"]);
  }, 60_000);
});
