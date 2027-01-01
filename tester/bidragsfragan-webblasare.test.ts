import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import tailwindKonfig from "../tailwind.config";
import { paketera } from "./_paketera";
import { CHROME, startaWebblasare, TYPSNITT_LANK, type Webblasare } from "./_webblasare";

// Frågan om bidrag (docs/design.md, "Frågan om bidrag") med riktiga klick och
// tangenttryck i Chrome (CLAUDE.md, "Ett simulerat klick är inte ett tryck"):
// stegen byter knappar på samma plats, och sparandet får inte ske för tidigt.
// Serverns action är utbytt mot en som noterar formuläret.

const ROT = process.cwd();
// Namnen räknas upp ur den riktiga filen, så att en ny action inte fäller paketeringen.
const stubben = () =>
  [...readFileSync(join(ROT, "src/app/export/deklaration-actions.ts"), "utf-8").matchAll(/export async function (\w+)/g)]
    .map(([, namn]) => `export const ${namn} = async (_f, fd) => { window.__inskickat.push(${namn === "sparaBidrag" ? "" : `{ fel_action: "${namn}" }, `}Object.fromEntries(fd.entries())); return { sparat: true }; };`)
    .join("\n");
const ISO = { id: "iso", namn: "Tilläggsisolering", ar: 2025, betalt: 8_000_000, bidrag: null, bas: null };
const ALTAN = { id: "altan", namn: "Ny altan med räcke och trappa ned mot trädgården", ar: 2024, betalt: 4_000_000, bidrag: null, bas: null };
const ingang = (projekt: object[]) => `
import { createRoot } from "react-dom/client";
import { BidragSvar } from "@/app/export/bidrag-svar";
import { BostadsvalProvider } from "@/components/bostadsval-kontext";
window.__inskickat = [];
createRoot(document.getElementById("rot")!).render(
  <BostadsvalProvider varde={{ aktivId: "b1", bostader: [] }}><div className="p-4"><BidragSvar deklaration="d1" projekt={${JSON.stringify(projekt)}} fraga="FRÅGAN" hjalp="Hjälpen" ni={false}
    vidare={{ efter: { nasta: "/nasta" }, knapp: "Visa beloppen" }} /></div></BostadsvalProvider>,
);
`;

let w: Webblasare;

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);
  const css = (
    await postcss([tailwindcss(tailwindKonfig)]).process(readFileSync(join(ROT, "src/app/globals.css"), "utf-8"), {
      from: join(ROT, "src/app/globals.css"),
    })
  ).css;
  const sidor: Record<string, string> = {};
  for (const [namn, projekt] of [
    ["ett", [ISO]],
    ["tva", [ISO, ALTAN]],
    ["andrat", [{ ...ISO, bidrag: 2_000_000, bas: 9_000_000 }]],
  ] as const) {
    const skript = await paketera(ingang([...projekt]), { "app/export/deklaration-actions.ts": stubben() });
    sidor[namn] = `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">${TYPSNITT_LANK}<style>${css}</style></head>
<body class="font-granssnitt"><div id="rot"></div><script>window.process = { env: {} };</script>
<script>${skript.replace(/<\/script/g, "<\\/script")}</script></body></html>`;
  }
  w = await startaWebblasare(sidor, "kvittobo-bidrag-");
}, 120_000);

afterAll(async () => {
  await w?.stang();
});

const vanta = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Väntar tills villkoret gäller, och faller med vad det väntade på. */
async function tills(villkor: string, vad: string) {
  for (let i = 0; i < 60; i++) {
    if (await w.utvardera<boolean>(villkor)) return;
    await vanta(50);
  }
  throw new Error(`väntade förgäves på ${vad}`);
}
const steget = (s: string) => tills(`document.querySelector('[data-steg="${s}"]') !== null`, `steget ${s}`);

async function oppna(sida: string, bredd = 360) {
  await w.cdp("Emulation.setDeviceMetricsOverride", { width: bredd, height: 844, deviceScaleFactor: 1, mobile: false });
  await w.cdp("Page.navigate", { url: `${w.adress}${sida}` });
  await steget("fraga");
}

async function tryck(text: string) {
  const punkt = await w.utvardera<{ x: number; y: number } | null>(`(() => {
    const k = [...document.querySelectorAll('button, label')].find((b) => b.textContent.startsWith(${JSON.stringify(text)}));
    if (!k) return null;
    const r = k.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  })()`);
  if (!punkt) throw new Error(`ingen knapp "${text}"`);
  for (const type of ["mousePressed", "mouseReleased"]) {
    await w.cdp("Input.dispatchMouseEvent", { type, x: punkt.x, y: punkt.y, button: "left", clickCount: 1 });
  }
}

async function skriv(text: string) {
  await w.utvardera("(() => { const i = document.querySelector('input[type=text], input:not([type])'); i.focus(); i.select(); return true; })()");
  await w.cdp("Input.insertText", { text });
  await vanta(50);
}

const inskickat = () => w.utvardera<Record<string, string>[]>("window.__inskickat");
const raderna = () =>
  w.utvardera<string[]>("[...document.querySelectorAll('[data-bidragets-rader] > div')].map((r) => [...r.children].map((c) => c.textContent.replace(/[\\u00a0\\u202f]/g, ' ')).join(': '))");
const felet = () => w.utvardera<string | null>("document.querySelector('[role=alert]')?.textContent.replace(/[\\u00a0\\u202f]/g, ' ') ?? null");

describe("frågan om bidrag", () => {
  it("inget är förvalt, och Nej sparas av sig självt", async () => {
    await oppna("tva");
    expect(await w.utvardera<number>("document.querySelectorAll('[aria-pressed=true], [aria-checked=true]').length")).toBe(0);
    await tryck("Nej");
    await tills("window.__inskickat.length > 0", "sparandet");
    expect(await inskickat()).toEqual([{ deklaration: "d1", svar: "nej", sidans_bostad: "b1" }]);
  }, 20_000);

  it("ett enda arbete: Ja går rakt till beloppet, och inget sparas förrän knappen", async () => {
    await oppna("ett");
    await tryck("Ja");
    await steget("belopp");
    expect(await w.utvardera<string>("document.activeElement.textContent"), "fokus på den nya frågan").toBe("Hur mycket fick du i bidrag?");
    expect(await raderna()).toEqual(["Du betalade: 80 000 kr"]);
    await skriv("20000");
    expect(await raderna()).toEqual(["Du betalade: 80 000 kr", "Bidrag: −20 000 kr", "Kvar efter bidraget: 60 000 kr"]);
    expect(await inskickat(), "före knappen").toEqual([]);
    await tryck("Visa beloppen");
    await tills("window.__inskickat.length > 0", "sparandet");
    await vanta(150);
    expect((await inskickat()).map((x) => ({ ...x, "bidrag-iso": x["bidrag-iso"].replace(/\D/g, "") }))).toEqual([
      { deklaration: "d1", svar: "ja", sidans_bostad: "b1", "bidrag-iso": "20000" },
    ]);
  }, 20_000);

  it("beloppet står kvar när hon går tillbaka till frågan, och inget är sparat", async () => {
    await oppna("ett");
    await tryck("Ja");
    await steget("belopp");
    await skriv("20000");
    await tryck("Tillbaka");
    await steget("fraga");
    await tryck("Ja");
    await steget("belopp");
    expect(await w.utvardera<string>("document.querySelector('form input').value.replace(/\\D/g, '')")).toBe("20000");
    expect(await inskickat()).toEqual([]);
  }, 20_000);

  it("två arbeten: inget val stoppas med besked, sedan ett belopp i taget, och Tillbaka behåller svaren", async () => {
    await oppna("tva");
    await tryck("Ja");
    await steget("arbete");
    await tryck("Nästa");
    await tills("document.querySelector('[role=alert]') !== null", "beskedet");
    expect(await felet()).toBe("Välj minst ett arbete.");
    await tryck("Tilläggsisolering");
    await tryck("Ny altan");
    await vanta(50);
    await tryck("Nästa");
    await steget("belopp");
    await skriv("20000");
    await tryck("Nästa");
    await tills("document.querySelector('form p').textContent.startsWith('Ny altan')", "nästa arbete");
    expect(await inskickat(), "före det sista beloppet").toEqual([]);
    await skriv("50000");
    await tryck("Visa beloppen");
    await vanta(100);
    expect(await felet()).toContain("Det är mer än du betalade för arbetet, 40 000 kr.");
    expect(await inskickat()).toEqual([]);
    await tryck("Tillbaka");
    await tills("document.querySelector('form p').textContent.startsWith('Tilläggsisolering')", "förra arbetet");
    expect(await w.utvardera<string>("document.querySelector('form input').value.replace(/\\D/g, '')")).toBe("20000");
    await tryck("Nästa");
    await tills("document.querySelector('form p').textContent.startsWith('Ny altan')", "nästa arbete igen");
    await skriv("10000");
    await tryck("Visa beloppen");
    await tills("window.__inskickat.length > 0", "sparandet");
    const [s] = await inskickat();
    expect([s.svar, s["bidrag-iso"].replace(/\D/g, ""), s["bidrag-altan"].replace(/\D/g, "")]).toEqual(["ja", "20000", "10000"]);
  }, 30_000);

  it("har arbetet ändrats sägs det, och det gamla svaret är ifyllt", async () => {
    await oppna("andrat");
    expect(await w.utvardera<string>("document.querySelector('[data-bidrag-andrat]')?.textContent ?? ''")).toContain("Arbetet har ändrats");
    await tryck("Ja");
    await steget("belopp");
    expect(await w.utvardera<string>("document.querySelector('form input').value.replace(/\\D/g, '')")).toBe("20000");
  }, 20_000);

  it("ryms vid 320 px, med ett långt namn", async () => {
    await oppna("tva", 320);
    await tryck("Ja");
    await steget("arbete");
    const m = await w.utvardera<{ bredd: number; rullar: boolean; hojd: number }>(
      "({ bredd: innerWidth, rullar: document.documentElement.scrollWidth > document.documentElement.clientWidth, hojd: Math.min(...[...document.querySelectorAll('label, button')].map((e) => e.getBoundingClientRect().height)) })",
    );
    expect(m.bredd).toBe(320);
    expect(m.rullar).toBe(false);
    expect(m.hojd).toBeGreaterThanOrEqual(44);
  }, 20_000);
});
