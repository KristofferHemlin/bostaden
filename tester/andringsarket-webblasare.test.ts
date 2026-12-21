import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import tailwindKonfig from "../tailwind.config";
import { CHROME, startaWebblasare, type Webblasare } from "./_webblasare";
import { paketera } from "./_paketera";

// Arket "Det här ändras om du sparar" i projektets Frågorna
// (src/app/projekt/[id]/redigera/form.tsx), klickat med riktiga tryck i
// Chrome: en andring med foljder sparas forst efter Spara ändringen, och en
// utan foljder sparas direkt. SKARMBILDER=katalog sparar en bild av arket.

const ROT = process.cwd();
const STUB = `
export async function redigeraProjekt(_foreg, formData) {
  const falt = {};
  for (const [k, v] of formData.entries()) (falt[k] ??= []).push(String(v));
  window.__inskickat.push(falt);
  return {};
}
`;
const INGANG = `
import { createRoot } from "react-dom/client";
import { RedigeraProjektForm } from "@/app/projekt/[id]/redigera/form";
(window as unknown as { __inskickat: unknown[] }).__inskickat = [];
createRoot(document.getElementById("rot")!).render(
  <RedigeraProjektForm
    titel="Frågorna"
    projektId="e0000000-0000-4000-8000-000000000001"
    tillbaka="/projekt/e0000000-0000-4000-8000-000000000001"
    medNamn={false}
    projektetsBelopp={11157000}
    projektetHarRot={false}
    projektetsSumma={11157000}
    merkostnadAndrad={null}
    flerAgare={false}
    skickForsaljning="4"
    sparat={{ atgardstyp: "utbytt", battre_kvalitet: false, merkostnad: null, skick_forvarv: 1 }}
    sparatSkickForsaljning={4}
    varden={{ namn: "Badrummet", byggdeNytt: "nej", andradePlanlosning: "nej", nyttEllerBytt: "bytt", battreEllerLiknande: "liknande", merkostnad: null, likvardigtText: "", skickForvarv: "1", motivering: "" }}
  />,
);
`;

let w: Webblasare;
const vanta = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs (${CHROME})`).toBe(true);
  const css = (
    await postcss([tailwindcss(tailwindKonfig)]).process(readFileSync(join(ROT, "src/app/globals.css"), "utf-8"), {
      from: join(ROT, "src/app/globals.css"),
    })
  ).css;
  const skript = await paketera(INGANG, { "app/projekt/actions.ts": STUB });
  w = await startaWebblasare(
    {
      ark: `<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${css}</style></head><body class="font-granssnitt"><div id="rot"></div><script>${skript.replace(/<\/script/g, "<\\/script")}</script></body></html>`,
    },
    "kvittobo-ark-",
  );
}, 60_000);

afterAll(async () => {
  await w?.stang();
});

async function oppna() {
  await w.cdp("Emulation.setDeviceMetricsOverride", { width: 393, height: 852, deviceScaleFactor: 2, mobile: true });
  await w.cdp("Emulation.setTouchEmulationEnabled", { enabled: true });
  await w.cdp("Page.navigate", { url: `${w.adress}ark` });
  await vanta(500);
}

async function tryck(text: string) {
  const punkt = await w.utvardera<{ x: number; y: number } | null>(`(() => {
    const el = [...document.querySelectorAll("#rot button, #rot a")].find(
      (e) => e.checkVisibility() && e.textContent.trim() === ${JSON.stringify(text)});
    if (!el) return null;
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  expect(punkt, `ingen synlig knapp "${text}"`).not.toBeNull();
  for (const type of ["mousePressed", "mouseReleased"]) {
    await w.cdp("Input.dispatchMouseEvent", { type, x: punkt!.x, y: punkt!.y, button: "left", clickCount: 1 });
  }
  await vanta(250);
}

const arket = () =>
  w.utvardera<string[] | null>(`(() => {
    const a = document.querySelector("[data-andringsark]");
    if (!a || !a.checkVisibility()) return null;
    return [...a.querySelectorAll("li")].map((li) => li.textContent.replace(/[\\u00a0\\u202f]/g, " ").trim());
  })()`);
const inskickat = () => w.utvardera<Record<string, string[]>[]>("window.__inskickat");

describe("arket i Frågorna, i Chrome", () => {
  it("F8: reparation till nybyggt visar arket, och sparar forst efter Spara ändringen", async () => {
    await oppna();
    await tryck("Ja, det är helt nytt");
    await tryck("Spara ändringar");
    expect(await arket()).toEqual([
      "Arbetets kvitton, 111 570 kr, flyttar från Reparation och underhåll till Förbättring.",
      "Skicket vid köpet: ditt svar 1 tas bort.",
      "Skicket när du sålde används inte längre. Ditt svar 4 står kvar ifall du ändrar tillbaka.",
    ]);
    expect(await inskickat(), "ingenting skickat innan hon bekräftat").toEqual([]);
    const katalog = process.env.SKARMBILDER;
    if (katalog) {
      mkdirSync(katalog, { recursive: true });
      const { data } = await w.cdp<{ data: string }>("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(katalog, "04-andringsarket.png"), Buffer.from(data, "base64"));
    }
    await tryck("Spara ändringen");
    await vanta(300);
    const skickat = await inskickat();
    expect(skickat).toHaveLength(1);
    expect(skickat[0].byggde_nytt).toEqual(["ja"]);
  }, 60_000);

  it("utan andring sparas formularet direkt, utan ark", async () => {
    await oppna();
    await tryck("Spara ändringar");
    await vanta(300);
    expect(await arket()).toBeNull();
    expect(await inskickat()).toHaveLength(1);
  }, 60_000);

  it("ett nytt svar efter arket gor det inaktuellt: arket stangs", async () => {
    await oppna();
    await tryck("Ja, det är helt nytt");
    await tryck("Spara ändringar");
    expect(await arket()).not.toBeNull();
    await tryck("Nej");
    expect(await arket()).toBeNull();
    expect(await inskickat()).toEqual([]);
  }, 60_000);
});
