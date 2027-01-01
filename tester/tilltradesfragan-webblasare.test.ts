import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CHROME, startaWebblasare, type Webblasare } from "./_webblasare";
import { paketera } from "./_paketera";

// Tillträdesfrågans knapp, i en riktig Chrome med riktiga klick
// (docs/design.md, "Ändra datumet måste leda till det datum som prövas").
//
// Gränsen prövar kvittots datum, det enda datumet sedan 2026-12-21
// (CLAUDE.md, "Datumen"). Provet går hela varvet: frågan ställs, knappen
// trycks, året rättas där markören landar, frågan släcks och kvittot sparas
// med rätt datum och utan betaldatum.
//
// Kvittot är ett återupptaget utkast, så att datumet når formuläret utan en
// fil. Fakturan är daterad 2024-12-28 – ett feltypat år för 2025-12-28.
// Köpet var 2025-06-01.
//
// Sparandet byts mot ett som noterar formuläret (window.__inskickat).

const TILLTRADE = "2025-06-01";

function ingang(falt: { datum: string; dokumentdatum: string; belopp?: string }) {
  return `
import { createRoot } from "react-dom/client";
import { NyKostnadForm } from "@/app/kostnad/nytt/form";
window.__inskickat = [];
createRoot(document.getElementById("rot")).render(
  <NyKostnadForm
    fran={null}
    avbrytTill="/"
    bostad={{ id: "b0000000-0000-4000-8000-000000000095", namn: null }}
    kopeskilling={250000000}
    innehav={{ inkopsdatum: "${TILLTRADE}", forsaljningsdatum: null }}
    utkast={{
      id: "k0000000-0000-4000-8000-000000000095",
      anteckning: "Trappan",
      falt: { belopp: "${falt.belopp ?? "8 500,00"}", datum: "${falt.datum}", dokumentdatum: "${falt.dokumentdatum}", leverantor: "Snickeri Nord AB", rot: "1 800,00" },
      bilagor: [],
    }}
  />,
);
`;
}

const ACTIONS = `
export async function skapaUtkast() { return { kostnadId: "k0000000-0000-4000-8000-000000000095" }; }
export async function sparaUtkastfalten() { return { ok: true }; }
export async function sparaKostnad(formData) {
  const falt = {};
  for (const [k, v] of formData.entries()) falt[k] = String(v);
  window.__inskickat.push(falt);
  return { kostnadId: "k0000000-0000-4000-8000-000000000095" };
}
`;

let webblasare: Webblasare;

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs för att klicka som en användare – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);
  const sida = async (falt: { datum: string; dokumentdatum: string; belopp?: string }) => {
    const skript = await paketera(ingang(falt), { "app/kostnad/nytt/actions.ts": ACTIONS });
    return `<!doctype html><html lang="sv"><head><meta charset="utf-8"></head>
<body><div id="rot"></div><script>${skript.replace(/<\/script/g, "<\\/script")}</script></body></html>`;
  };
  webblasare = await startaWebblasare(
    {
      fore: await sida({ datum: "2024-12-28", dokumentdatum: "" }),
      efter: await sida({ datum: "2026-01-08", dokumentdatum: "" }),
      over: await sida({ datum: "2026-01-08", dokumentdatum: "", belopp: "12 000 000" }),
    },
    "kvittobo-tilltrade-",
  );
}, 90_000);

afterAll(async () => {
  await webblasare?.stang();
});

const vanta = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function oppna(namn: string) {
  await webblasare.cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await webblasare.cdp("Page.navigate", { url: `${webblasare.adress}${namn}` });
  await vanta(800);
}

/** Ett klick som användarens: musknappen ner och upp mitt på knappen. */
async function tryck(text: string) {
  const punkt = await webblasare.utvardera<{ x: number; y: number } | null>(`(() => {
    const el = [...document.querySelectorAll("button")].find(
      (e) => e.closest("[hidden]") === null && e.textContent.trim() === ${JSON.stringify(text)});
    if (!el) return null;
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`);
  expect(punkt, `ingen synlig knapp "${text}"`).not.toBeNull();
  for (const type of ["mousePressed", "mouseReleased"]) {
    await webblasare.cdp("Input.dispatchMouseEvent", { type, x: punkt!.x, y: punkt!.y, button: "left", clickCount: 1 });
  }
  await vanta(250);
}

interface Lage {
  /** Datumfältens etiketter och värden, som de syns: "Datum på kvittot eller fakturan 2026-01-08". */
  datumfalt: string[];
  fragan: string | null;
  /** Etiketten på fältet markören står i. */
  markoren: string | null;
  inskickat: Record<string, string>[];
}

async function lage(): Promise<Lage> {
  return webblasare.utvardera<Lage>(`(() => {
    const syns = (e) => e.closest("[hidden]") === null && e.getClientRects().length > 0;
    const datumfalt = [...document.querySelectorAll("label")].filter((l) => syns(l) && l.querySelector('input[aria-label$=", år"]'))
      .map((l) => {
        const v = [...l.querySelectorAll('input[aria-label$=", år"], input[aria-label$=", månad"], input[aria-label$=", dag"]')].map((i) => i.value).join("-");
        return l.querySelector("span").textContent.replace(/\\*$/, "").trim() + " " + v;
      });
    const rubrik = [...document.querySelectorAll("h2, h3, p")].find((e) => syns(e) && e.textContent.trim() === "Datumet ligger före köpet");
    const fragan = rubrik ? rubrik.parentElement.closest("div").textContent.replace(/\\s+/g, " ").trim() : null;
    const aktiv = document.activeElement;
    const etikett = aktiv && aktiv.closest("label") ? aktiv.closest("label").querySelector("span").textContent.replace(/\\*$/, "").trim() : null;
    return { datumfalt, fragan, markoren: etikett, inskickat: window.__inskickat };
  })()`);
}

/** Skriver över året i fältet markören står i, som hon gör: markera, skriv. */
async function skrivAret(ar: string) {
  await webblasare.utvardera(`document.activeElement.select()`);
  await webblasare.cdp("Input.insertText", { text: ar });
  await vanta(150);
}

describe("tillträdesfrågans knapp, med riktiga klick i Chrome", () => {
  it("fakturadatum före köpet: frågan, knappen, rättelsen, sparat", async () => {
    await oppna("fore");
    const start = await lage();
    console.log("start:", JSON.stringify(start));

    await tryck("Spara kvittot");
    const fragad = await lage();
    console.log("frågan:", JSON.stringify(fragad));
    expect(fragad.fragan, "förutsättningen: tillträdesfrågan ställdes").toContain("kvittot är daterat 2024-12-28");
    expect(fragad.inskickat).toHaveLength(0);

    await tryck("Ändra datumet");
    const andra = await lage();
    console.log("ändra:", JSON.stringify(andra));
    expect(andra.fragan, "frågan stängdes inte").toBeNull();
    expect(andra.markoren, "markören landade inte i det prövade datumet").toBe("Datum på kvittot eller fakturan");

    await skrivAret("2025");
    await tryck("Spara kvittot");
    const igen = await lage();
    console.log("efter rättelsen:", JSON.stringify(igen));
    expect(igen.fragan, "frågan ställdes igen efter rättelsen").toBeNull();
    // Inget kvitto bifogat – utkastet har ingen fil. Den frågan är en annan.
    await tryck("Spara ändå");
    const sparat = await lage();
    console.log("sparat:", JSON.stringify(sparat.inskickat));
    expect(sparat.inskickat).toHaveLength(1);
    expect({ dokumentdatum: sparat.inskickat[0].dokumentdatum, betaldatum: sparat.inskickat[0].betaldatum }).toEqual({
      dokumentdatum: "2025-12-28",
      betaldatum: undefined,
    });
  }, 60_000);

  it("ett enda datumfält, med kvittots datum", async () => {
    await oppna("fore");
    expect((await lage()).datumfalt).toEqual(["Datum på kvittot eller fakturan 2024-12-28"]);
    await oppna("efter");
    expect((await lage()).datumfalt).toEqual(["Datum på kvittot eller fakturan 2026-01-08"]);
  }, 60_000);

  // docs/design.md, "Frågan om ett belopp över köpeskillingen". Köpeskillingen
  // är 2 500 000 kr och kvittot på 12 000 000 kr.
  it("ett belopp över köpeskillingen: frågan, ändra, frågan igen, och Beloppet stämmer sparar", async () => {
    const rutan = () =>
      webblasare.utvardera<string | null>(
        `document.querySelector('[aria-labelledby="kopeskilling-rubrik"] p')?.textContent.replace(/[\\u00a0\\u202f]/g, " ") ?? null`,
      );
    await oppna("over");
    await tryck("Spara kvittot");
    expect(await rutan()).toBe("Kvittot är på 12 000 000 kr, och bostaden köptes för 2 500 000 kr. Stämmer det?");
    expect((await lage()).inskickat).toHaveLength(0);

    await tryck("Ändra beloppet");
    expect(await rutan()).toBeNull();
    expect((await lage()).markoren).toBe("Totalbelopp");

    await tryck("Spara kvittot");
    await tryck("Beloppet stämmer");
    await tryck("Spara ändå");
    const { inskickat } = await lage();
    expect(inskickat).toHaveLength(1);
    expect(inskickat[0].totalbelopp.replace(/\D/g, "")).toMatch(/^12000000(00)?$/);
  }, 60_000);
});
