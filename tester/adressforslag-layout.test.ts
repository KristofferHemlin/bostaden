import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import tailwindKonfig from "../tailwind.config";
import {
  CHROME,
  kastaOmSidanKastade,
  startaWebblasare,
  TYPSNITT_LANK,
  VANTA_PA_TYPSNITT,
  type Webblasare,
} from "./_webblasare";

// docs/design.md, Adressfaltet: "Ett flytande lager får täcka fälten i samma
// steg. Det får aldrig täcka kontrollen som avslutar eller lämnar steget."
// Uppmatt 2026-10-20 i produktionen: listan slutade vid 723 px och "Spara
// bostad" borjade vid 797 px – 74 px fritt. Adressen flyttade ut ur
// registreringen 2026-10-28 och tillbaka 2026-10-30, och marginalen ska
// matas om, inte raknas fram ur klasserna.
//
// Sedan 2026-12-13 ar orten inte ett falt under adressen i registreringen,
// och listan nadde da 76 px ned over "Spara bostad" vid 390 × 844 (det har
// provet, fore andringen nedan). Listan oppnas darfor UPPAT i registreringen,
// over tilltradesdatum och upplatelseform. Provet mater nu att den varken nar
// knappen under eller rubriken over – och over rubriken ligger "← Bakåt" och
// toppradens lank till startsidan, kontrollerna som lamnar steget. Att
// registreringen visar just den listan provas i tester/adressfalt-dom.test.ts.
//
// Det gar inte i jsdom, som inte raknar ut layout. Testet renderar
// bostadssteget som det ar, lagger in den riktiga forslagslistan
// (Forslagslista) med fem forslag pa tva rader – den hogsta listan kan bli,
// eftersom raderna ar `truncate` – under adressfaltet, bygger appens CSS med
// Tailwind och mater i Chrome med appens typsnitt. Saknas Chrome eller laddas
// inte typsnitten FALLER testet, som i tester/landningssida-layout.test.ts.

vi.mock("@/lib/supabase/server", () => ({ skapaServerklient: async () => ({}) }));
vi.mock("@/lib/session", () => ({ hamtaAnvandare: async () => null, sakerstallAnvandarrad: async () => {} }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("next/navigation", () => ({
  redirect: () => {},
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));

const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { RegistreraFlode } = await import("@/app/registrera/flode");
const { Forslagslista } = await import("@/app/registrera/adress-falt");

const ROT = process.cwd();

const FORSLAG = [
  ["Kvarnvägen 12 B", "Enköping, Sverige"],
  ["Kvarnvägen 12", "Söderhamn, Sverige"],
  ["Kvarnvägen 1", "Älta, Sverige"],
  ["Kvarngatan 12", "Uppsala, Sverige"],
  ["Kvarnbacken 12", "Västerås, Sverige"],
].map(([primar, sekundar], i) => ({ placeId: `p${i}`, primar, sekundar }));

let webblasare: Webblasare;
let adress: string;
const cdp: Webblasare["cdp"] = (method, params) => webblasare.cdp(method, params);

const vanta = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs för att mäta layouten – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);

  const css = (
    await postcss([tailwindcss(tailwindKonfig)]).process(readFileSync(join(ROT, "src/app/globals.css"), "utf-8"), {
      from: join(ROT, "src/app/globals.css"),
    })
  ).css;
  const steg = renderToStaticMarkup(createElement(RegistreraFlode, { endastBostad: true }));
  const lista = renderToStaticMarkup(
    createElement(Forslagslista, { uppat: true, forslag: FORSLAG, aktiv: -1, onValj: () => {}, onPeka: () => {} }),
  );
  // Listan pa sin plats: direkt efter adressfaltet, i samma relativa ruta.
  const falt = steg.match(/<input[^>]*id="adress-falt"[^>]*>/)![0];
  const medLista = steg.replace(falt, falt + lista);
  expect(medLista).not.toBe(steg);
  const html = `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${TYPSNITT_LANK}<style>${css}</style></head>
<body class="font-granssnitt">${medLista}</body></html>`;

  // Samma sida for varje matning; storleken star i fragan efter "?".
  webblasare = await startaWebblasare({ "": html }, "kvittobo-adresslista-");
  adress = webblasare.adress;
}, 60_000);

afterAll(async () => {
  await webblasare?.stang();
});


interface Matning {
  typsnittLaddade: boolean;
  listaOverkant: number;
  listaUnderkant: number;
  listaHojd: number;
  listaSkrollar: boolean;
  knappOverkant: number;
  rubrikUnderkant: number;
  datumUnderkant: number;
}

async function mat(bredd: number, hojd: number): Promise<Matning> {
  const telefon = bredd < 500;
  await cdp("Emulation.setDeviceMetricsOverride", {
    width: bredd,
    height: hojd,
    deviceScaleFactor: telefon ? 3 : 1,
    mobile: telefon,
  });
  await cdp("Page.navigate", { url: `${adress}?${bredd}x${hojd}` });
  await vanta(500);
  const svar = await cdp<{ result: { value: Matning } }>("Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      ${VANTA_PA_TYPSNITT}
      const lista = document.getElementById('adress-forslag');
      const l = lista.getBoundingClientRect();
      const knapp = [...document.querySelectorAll('button[type="submit"]')].find(b => b.textContent.trim() === 'Spara bostad');
      const rubrik = document.querySelector('h1');
      const datum = document.querySelector('input[placeholder="DD"]');
      return {
        typsnittLaddade: ['Fraunces', 'Instrument Sans'].every(namn =>
          [...document.fonts].some(f => f.family.replace(/["']/g, '') === namn && f.status === 'loaded')),
        listaOverkant: l.top + window.scrollY,
        listaUnderkant: l.bottom + window.scrollY,
        listaHojd: l.height,
        listaSkrollar: lista.scrollHeight > lista.clientHeight,
        knappOverkant: knapp.getBoundingClientRect().top + window.scrollY,
        rubrikUnderkant: rubrik.getBoundingClientRect().bottom + window.scrollY,
        datumUnderkant: datum.getBoundingClientRect().bottom + window.scrollY,
      };
    })()`,
  });
  // Sidans eget besked – "typsnitten laddades inte" – i stallet for ett
  // tomt varde langre fram (tester/_webblasare.ts, VANTA_PA_TYPSNITT).
  kastaOmSidanKastade(svar);
  const m = svar.result.value;
  expect(m.typsnittLaddade, "Fraunces och Instrument Sans måste laddas – med reservtypsnitt mäts fel").toBe(true);
  return m;
}

describe("adressförslagen täcker aldrig Spara bostad eller vägen ut i registreringen", () => {
  it.each([
    [390, 844],
    [1280, 800],
  ])("vid %i × %i", async (bredd, hojd) => {
    const m = await mat(bredd, hojd);
    console.log(
      `${bredd} × ${hojd}: listan ${m.listaHojd.toFixed(1)} px hög, ${m.listaOverkant.toFixed(1)}–${m.listaUnderkant.toFixed(1)} px; ` +
        `rubriken slutar vid ${m.rubrikUnderkant.toFixed(1)} px – ${(m.listaOverkant - m.rubrikUnderkant).toFixed(1)} px fritt; ` +
        `Spara bostad börjar vid ${m.knappOverkant.toFixed(1)} px`,
    );
    // Fem forslag ryms inte – listan har natt sin hojdgrans och skrollar.
    expect(m.listaSkrollar).toBe(true);
    // Den far tacka tilltradesdatumet, och gor det – annars mater testet inte
    // en oppen lista over faltet.
    expect(m.listaOverkant).toBeLessThan(m.datumUnderkant);
    // Men aldrig rubriken, och darmed inte det som star ovanfor den.
    expect(m.listaOverkant).toBeGreaterThan(m.rubrikUnderkant);
    // Och aldrig knappen.
    expect(m.listaUnderkant).toBeLessThan(m.knappOverkant);
  }, 60_000);
});
