// @vitest-environment jsdom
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

// docs/design.md, "Anteckningen får två rader där den är radens huvudtext":
// kryssrutelistan dar kvitton valjs till ett projekt, Senaste kvitton pa
// oversikten, kvittolistan pa /kostnad och projektets egen kvittolista (fran
// 2026-11-16 – den visade leverantoren som huvudtext, och fanns inte med har). Genomgangens listor (fas 1 och
// fas 2) mattes har tills den revs 2026-11-13. Fore 2026-11-04 var raden `truncate` – en
// rad oavsett bredd, och pa en telefon syntes en tredjedel av anteckningen.
//
// Det gar inte i jsdom, som inte raknar ut layout: ett test dar skulle bara
// kunna lasa klassnamnen, alltsa prova att koden ar lika med sig sjalv. Har
// renderas de riktiga sidorna mot en falsk databas, appens CSS byggs med
// Tailwind, och raderna mats i Chrome med appens typsnitt vid telefonbredd.
// Saknas Chrome eller laddas inte typsnitten FALLER testet, som i
// tester/adressforslag-layout.test.ts.
//
// Tva anteckningar per sida. Den korta ar for lang for en rad men ryms pa
// tva, den langa ryms inte pa tva. Att de faktiskt ar det mats ocksa – med
// klippningen avslagen pa en kopia – annars kunde testet passera for att
// texten rakade rymmas pa en rad.
//
// Kryssrutelistan dar kvitton valjs till ett nytt projekt (src/app/projekt/
// nytt) ar den viktigaste av listorna (docs/design.md) och syns forst i
// flodets sista steg. Den renderas darfor i en DOM med ett utkast som star pa
// det steget – samma vag som nar hon kommer tillbaka till flodet – och det
// som da star skickas till Chrome. Samma sidor mats for att bara en sak ar
// orange per steg (docs/design.md, "Orange betyder handling").
// jsdom raknar ingenting – den bar bara tillstandet fram till webblasaren
// som mater.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return {
    db: skapaFalskDatabas(),
    inloggad: null as { id: string; email: string } | null,
  };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  },
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/",
  useRouter: () => ({ push: () => {}, refresh: () => {}, replace: () => {} }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "bostad.test" }),
  cookies: async () => ({ get: () => undefined, getAll: () => [], set: () => {} }),
}));
vi.mock("@sentry/nextjs", () => ({ setUser: vi.fn(), captureException: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  supabaseKonfigurerad: () => true,
  skapaServerklient: async () => ({
    auth: { getUser: async () => ({ data: { user: h.inloggad } }) },
  }),
}));
vi.mock("@/lib/lagring/klient", () => ({
  BILAGOR_BUCKET: "bilagor",
  bilagelager: () => ({
    createSignedUrl: vi.fn(),
    createSignedUrls: vi.fn(async () => ({ data: [], error: null })),
    remove: vi.fn(),
    list: vi.fn(),
  }),
  lagringsklient: () => ({ auth: { admin: { deleteUser: vi.fn() } } }),
}));
vi.mock("@/lib/dokumentavlasning/analysera", () => ({ analyseraDokumentbuffert: vi.fn() }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// Projektflodet borjar varje steg overst; jsdom har ingen rullning.
window.scrollTo = () => {};

const { act } = await import("react");
const { createRoot } = await import("react-dom/client");
const { renderToStaticMarkup } = await import("react-dom/server");
const { default: Oversikt } = await import("@/app/page");
const { default: KvittolistaSida } = await import("@/app/kostnad/page");
const { default: NyttProjektSida } = await import("@/app/projekt/nytt/page");
const { default: ProjektSida } = await import("@/app/projekt/[id]/page");
const { default: KvittonaSida } = await import("@/app/projekt/[id]/kvitton/andra/page");
const { Avdelningsrubrik } = await import("@/components/skarm");
const { createElement } = await import("react");
const { utkastNyckel } = await import("@/app/projekt/nytt/flode");

const ROT = process.cwd();

// Riktiga anteckningar ur testkontot (2026-11-04).
const KORT = "Nytt ekgolv i vardagsrum och hall, det gamla var uppsvallat";
const LANG =
  "Bytte tre fönster mot gatan till treglas, de gamla var tvåglas från 70-talet och drog kallt hela vintern";
// Fler kvitton i testdatan: ett i ett projekt utan svar, tva utan projekt och
// tva som inte hor till bostaden. De mattes i genomgangens listor, som ar
// rivna; de star kvar for att oversiktens sex senaste beror av hur manga
// kvitton som finns (se tidsstampeln pa paret nedan).
const HOG_KORT = "Nytt ekgolv i hallen och i köket";
const OK_KORT = "Nytt ekgolv i sovrummet och hall, det gamla var uppsvallat";
const OK_LANG =
  "Bytte tre fönster mot gården till treglas, de gamla var tvåglas från 70-talet och drog kallt hela vintern";
const AV_KORT = "Ny kaffebryggare, den gamla läckte vatten";
// Projektflodets kryssrutelista har sin egen kolumnbredd. Den korta texten
// ovan behover tre rader dar redan utan klippning (uppmatt 2026-11-13), sa
// listan far ett eget par.
const NY_KORT = "Slipade parketten i hallen, den var full av repor";
const NY_LANG =
  "Lade nytt klinkergolv i tvättstugan eftersom det gamla hade spruckit på flera ställen och släppte in fukt";
const AV_LANG =
  "Bytte två fönster mot gatan till treglas, de gamla var tvåglas från 70-talet och drog kallt hela vintern";

const ANNA = "a0000000-0000-4000-8000-000000000001";
const X = "b0000000-0000-4000-8000-00000000000a";
const HOG = "c0000000-0000-4000-8000-00000000000a";
// Ett besvarat projekt utan kvitton: projektsidan visar Frågorna bara nar
// fragorna ar besvarade (docs/design.md, "Projektsidorna, ny form").
const BESVARAT = "c0000000-0000-4000-8000-00000000000b";
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function seeda() {
  const { db } = h;
  db.nollstall();
  db.lagg("anvandare", { id: ANNA, epost: "anna@exempel.se" });
  db.lagg("bostad", {
    id: X,
    adress: "Storgatan 1",
    upplatelseform: "fastighet",
    tilltradesdatum: datum("2019-06-01"),
    nybyggd_vid_forvarv: false,
  });
  db.lagg("medlemskap", { anvandare_id: ANNA, bostad_id: X, agarandel: 100 });
  // Ett projekt utan svar, som de som skapades fore omlaggningen.
  db.lagg("projekt", { id: HOG, bostad_id: X, namn: "", ar: 2025, atgardstyp: null });
  db.lagg("projekt", { id: BESVARAT, bostad_id: X, namn: "Ny altan", ar: 2025, atgardstyp: "nybyggnad", klassificerad_av: ANNA });
  for (const [anteckning, dag] of [
    [KORT, "2025-03-14"],
    [LANG, "2025-04-02"],
    [HOG_KORT, "2025-04-10"],
  ] as const) {
    const k = db.lagg("kostnad", {
      bostad_id: X,
      leverantor: "Byggmax",
      anteckning,
      totalbelopp: 2_400_000,
      dokumentdatum: datum(dag),
      betaldatum: datum(dag),
      skapad_av: ANNA,
    });
    db.lagg("bilaga", { kostnad_id: k.id, sokvag: `x/${k.id}.jpg`, filtyp: "image/jpeg" });
    const rad = db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp: 2_400_000 });
    db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: HOG, andel: 1 });
  }
  // Ej ihoplagda: samma leverantor tio dagar isar, sa att de foreslas ihop.
  // Utan fordelning ar de okopplade.
  for (const [anteckning, dag, arkiverad] of [
    [OK_KORT, "2025-05-02", false],
    [OK_LANG, "2025-05-12", false],
    [AV_KORT, "2025-06-02", true],
    [AV_LANG, "2025-06-20", true],
  ] as const) {
    const k = db.lagg("kostnad", {
      bostad_id: X,
      leverantor: arkiverad ? "ICA Maxi" : "Beijer Bygg",
      anteckning,
      totalbelopp: 1_250_000,
      dokumentdatum: datum(dag),
      betaldatum: datum(dag),
      arkiverad,
      skapad_av: ANNA,
    });
    db.lagg("bilaga", { kostnad_id: k.id, sokvag: `x/${k.id}.jpg`, filtyp: "image/jpeg" });
    db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp: 1_250_000 });
  }
  for (const [anteckning, dag, leverantor] of [
    [NY_KORT, "2022-02-03", "Golvpoolen"],
    [NY_LANG, "2022-09-20", "Kakelhuset"],
  ] as const) {
    // Tillagda långt före de andra: översikten visar de sex senast tillagda,
    // och med det här paret är kvittona sju. Utan en egen tidsstämpel skapas
    // alla i samma ögonblick och vilka sex som visas avgörs av slumpen – den
    // korta anteckningen föll bort i en körning av flera, 2026-11-13.
    const k = db.lagg("kostnad", {
      bostad_id: X, leverantor, anteckning, totalbelopp: 860_000,
      dokumentdatum: datum(dag), betaldatum: datum(dag), skapad_av: ANNA,
      skapad_at: datum(dag),
    });
    db.lagg("bilaga", { kostnad_id: k.id, sokvag: `x/${k.id}.jpg`, filtyp: "image/jpeg" });
    db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Material", belopp: 860_000 });
  }
  h.inloggad = { id: ANNA, email: "anna@exempel.se" };
}

const SIDOR: Record<string, string> = {};

let webblasare: Webblasare;
let adress: string;
const cdp: Webblasare["cdp"] = (method, params) => webblasare.cdp(method, params);

const vanta = (ms: number) => new Promise((r) => setTimeout(r, ms));

beforeAll(async () => {
  expect(existsSync(CHROME), `Chrome behövs för att mäta layouten – sätt CHROME_SOKVAG (${CHROME})`).toBe(true);

  seeda();
  const css = (
    await postcss([tailwindcss(tailwindKonfig)]).process(readFileSync(join(ROT, "src/app/globals.css"), "utf-8"), {
      from: join(ROT, "src/app/globals.css"),
    })
  ).css;
  const sidor = {
    oversikt: await Oversikt({ searchParams: Promise.resolve({}) } as Parameters<typeof Oversikt>[0]),
    kostnad: await KvittolistaSida({ searchParams: Promise.resolve({}) }),
    projekt: await ProjektSida({ params: Promise.resolve({ id: HOG }), searchParams: Promise.resolve({}) }),
    // Det femte stället (docs/design.md, "Anteckningen får två rader"):
    // samma rad som projektsidan, en skärm bort.
    kvittona: await KvittonaSida({ params: Promise.resolve({ id: HOG }) }),
    "projekt-besvarat": await ProjektSida({ params: Promise.resolve({ id: BESVARAT }), searchParams: Promise.resolve({}) }),
  };
  const kroppar: Record<string, string> = Object.fromEntries(
    Object.entries(sidor).map(([namn, vy]) => [namn, renderToStaticMarkup(vy)]),
  );
  for (const steg of [1, 2, 3] as const) kroppar[`nytt-${steg}`] = await nyttProjektVidSteg(steg);
  for (const [namn, kropp] of Object.entries(kroppar)) {
    // Bada anteckningarna maste finnas pa sidan – annars mats ingenting.
    // Det besvarade projektet har inga kvitton; det finns for delarnas rubriker.
    const vantade =
      namn === "projekt-besvarat"
        ? []
        : namn.startsWith("nytt-")
          ? [NY_KORT, NY_LANG]
          : [KORT, LANG];
    for (const t of vantade) expect(kropp, `${namn}: "${t}" renderades inte`).toContain(t);
    SIDOR[namn] = `<!doctype html><html lang="sv"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${TYPSNITT_LANK}<style>${css}</style></head>
<body class="font-granssnitt">${kropp}</body></html>`;
  }

  webblasare = await startaWebblasare(SIDOR, "kvittobo-anteckning-");
  adress = webblasare.adress;
}, 60_000);

afterAll(async () => {
  await webblasare?.stang();
});


/** Projektflodet renderat i en DOM, med ett utkast som star pa `steg`: namnet
 *  skrivet, fragetradet besvarat (utbytt mot liknande) och ett kvitto valt. */
async function nyttProjektVidSteg(steg: 1 | 2 | 3): Promise<string> {
  const valt = h.db.tabell("kostnad").find((k) => k.anteckning === OK_KORT)!.id;
  window.localStorage.setItem(
    utkastNyckel(X),
    JSON.stringify({
      // Utkast i tre steg (2026-11-19): 3 ar kvittosteget.
      version: 2,
      steg,
      namn: "Nytt golv",
      bostadsdelar: [],
      svar: {
        byggdeNytt: "nej", andradePlanlosning: "nej", nyttEllerBytt: "bytt",
        battreEllerLiknande: "liknande", merkostnad: null, likvardigtText: "",
        skickForvarv: "1", motivering: "",
      },
      valda: [valt],
    }),
  );
  const vy = await NyttProjektSida({ searchParams: Promise.resolve({}) });
  const behallare = document.createElement("div");
  document.body.appendChild(behallare);
  const rot = createRoot(behallare);
  await act(async () => rot.render(vy));
  // Stegindikatorns aktuella steg (docs/design.md, "Projektsidorna, ny form").
  const stegen = [...behallare.querySelectorAll("[data-stegindikator] li")];
  const aktuellt = stegen.findIndex((li) => li.getAttribute("aria-current") === "step");
  expect(stegen, "stegindikatorn med tre steg").toHaveLength(3);
  expect(aktuellt + 1, "utkastet ska ha ställt flödet på steget").toBe(steg);
  // React satter en kontrollerad rutas `checked` som egenskap, inte som
  // attribut, och innerHTML bar bara attribut – utan det har ser Chrome
  // aldrig en ikryssad ruta, och orangemätningen nedan provar ingenting.
  const ikryssade = [...behallare.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].filter((i) => i.checked);
  expect(ikryssade, "det valda kvittot ska vara ikryssat").toHaveLength(1);
  for (const i of ikryssade) i.setAttribute("checked", "");
  const html = behallare.innerHTML;
  act(() => rot.unmount());
  behallare.remove();
  window.localStorage.clear();
  return html;
}

interface Rad {
  /** Rader som visas. */
  visade: number;
  /** Rader texten skulle ta utan klippning. */
  naturliga: number;
  /** Texten ryms helt i det som visas. */
  hel: boolean;
}

/**
 * Mater raden vars text ar exakt `text`: det yttersta elementet med den
 * texten, inte en klass – testet vet inte vilka klasser koden anvander.
 */
async function mat(sida: string, text: string, plats = 0, antal = 1): Promise<Rad> {
  await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
  await cdp("Page.navigate", { url: `${adress}${sida}` });
  await vanta(500);
  const svar = await cdp<{ result: { value: Rad & { typsnittLaddade: boolean; antal: number } } }>("Runtime.evaluate", {
    awaitPromise: true,
    returnByValue: true,
    expression: `(async () => {
      ${VANTA_PA_TYPSNITT}
      const text = ${JSON.stringify(text)};
      const traffar = [...document.body.querySelectorAll('*')].filter(
        el => el.textContent === text && el.parentElement.textContent !== text);
      const el = traffar[${plats}];
      const radhojd = parseFloat(getComputedStyle(el).lineHeight);
      const visade = Math.round(el.getBoundingClientRect().height / radhojd);
      // Samma element utan klippning, i samma forfader och samma bredd – utanfor
      // flodet, sa att det inte delar en flexrad med beloppet och krymper.
      const kopia = el.cloneNode(true);
      Object.assign(kopia.style, { display: 'block', webkitLineClamp: 'unset', overflow: 'visible',
        whiteSpace: 'normal', textOverflow: 'clip', width: el.getBoundingClientRect().width + 'px',
        position: 'absolute', visibility: 'hidden', left: '0', top: '0' });
      el.parentElement.appendChild(kopia);
      const naturliga = Math.round(kopia.getBoundingClientRect().height / radhojd);
      kopia.remove();
      return {
        typsnittLaddade: ['Fraunces', 'Instrument Sans'].every(namn =>
          [...document.fonts].some(f => f.family.replace(/["']/g, '') === namn && f.status === 'loaded')),
        antal: traffar.length,
        visade,
        naturliga,
        hel: el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1,
      };
    })()`,
  });
  // Sidans eget besked – "typsnitten laddades inte" – i stallet for ett
  // tomt varde langre fram (tester/_webblasare.ts, VANTA_PA_TYPSNITT).
  kastaOmSidanKastade(svar);
  const m = svar.result.value;
  expect(m.typsnittLaddade, "Fraunces och Instrument Sans måste laddas – med reservtypsnitt mäts fel").toBe(true);
  expect(m.antal, `${sida}: "${text}" ska stå på ${antal} rad(er)`).toBe(antal);
  return m;
}

function provaParet(etikett: string, kort: Rad, lang: Rad) {
  console.log(
    `${etikett}: kort ${kort.visade} av ${kort.naturliga} rader${kort.hel ? ", hel" : ""}; ` +
      `lång ${lang.visade} av ${lang.naturliga} rader${lang.hel ? ", hel" : ""}`,
  );
  // Forutsattningarna: den korta ryms inte pa en rad men pa tva, den langa
  // inte ens pa tva. Annars provar testet inte det det sager.
  expect(kort.naturliga, "den korta anteckningen ska vara för lång för en rad").toBe(2);
  expect(lang.naturliga, "den långa anteckningen ska vara för lång för två rader").toBeGreaterThan(2);
  // Den korta syns hel, pa tva rader.
  expect(kort.visade).toBe(2);
  expect(kort.hel).toBe(true);
  // Den langa klipps – efter tva rader, inte efter en, och inte obegransat.
  expect(lang.visade).toBe(2);
  expect(lang.hel).toBe(false);
}

describe("anteckningen får två rader där den är radens huvudtext, vid 390 px", () => {
  it.each([
    ["oversikt", "Senaste kvitton"],
    ["kostnad", "kvittolistan"],
    ["projekt", "projektets egen kvittolista"],
    ["kvittona", "skärmen Kvittona"],
  ])("%s (%s)", async (sida) => {
    // Översiktens mittspalt är smalare sedan 2026-12-13 (ikonruta till
    // vänster, belopp och "räknas med" till höger; docs/design.md,
    // "Översikten, ny form"): den korta texten behöver tre rader där redan
    // utan klippning, så översikten mäts med en kortare text (mätt i Chrome
    // 2026-12-13: två rader av två utan klippning vid 390 px).
    // Sedan 2026-12-13 har alla fyra listorna samma rad, med ikonrutan
    // (docs/design.md, "Kvittosidorna, ny form"), och samma kortare text.
    const kort = HOG_KORT;
    provaParet(sida, await mat(sida, kort), await mat(sida, LANG));
  }, 60_000);

  // Och raden under anteckningen är leverantör och datum, som i kvittolistan
  // – samma kvitto, samma rad (docs/design.md, Kvittolistan). Raden läses i
  // Chrome, hela texten: elementet efter anteckningens.
  it.each(["oversikt", "kostnad", "projekt", "kvittona"])("%s: leverantör och datum under anteckningen", async (sida) => {
    await cdp("Page.navigate", { url: `${adress}${sida}` });
    await vanta(300);
    const svar = await cdp<{ result: { value: (string | null)[] } }>("Runtime.evaluate", {
      returnByValue: true,
      expression: `(() => {
        const texter = ${JSON.stringify([KORT, LANG])};
        return texter.map((text) => {
          const el = [...document.body.querySelectorAll('p')].find((p) => p.textContent === text);
          return el ? (el.nextElementSibling ? el.nextElementSibling.textContent : "") : null;
        });
      })()`,
    });
    const tabell = h.db.tabell("kostnad");
    const vantat = [KORT, LANG].map((t) => {
      const k = tabell.find((x) => x.anteckning === t)!;
      return `${k.leverantor} · ${(k.betaldatum as Date).toISOString().slice(0, 10)}`;
    });
    expect(svar.result.value).toEqual(vantat);
  }, 60_000);

  it("projektflödet, kryssrutelistan där kvitton väljs till projektet", async () => {
    provaParet("nytt projekt, kryssrutelistan", await mat("nytt-3", NY_KORT), await mat("nytt-3", NY_LANG));
  }, 60_000);
});

describe("projektflödet har ett orange element per steg, och det är knappen vidare", () => {
  // Varje synligt element i sidans innehall vars bakgrund, text, kant eller
  // accentfarg (en ikryssad ruta) ar nagon av de tre orange tonerna, lasta ur
  // sidans egna tokens. En ikryssad ruta finns i sista steget.
  it.each([
    [1, "Nästa"],
    [2, "Nästa"],
    [3, "Spara projektet"],
  ] as const)("steg %s: bara %s", async (steg, knapp) => {
    await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
    await cdp("Page.navigate", { url: `${adress}nytt-${steg}` });
    await vanta(500);
    const svar = await cdp<{ result: { value: { orange: string[]; tonerLasta: number; ikryssade: number } } }>("Runtime.evaluate", {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        for (let i = 0; i < 100 && document.readyState !== 'complete'; i++) await new Promise(r => setTimeout(r, 100));
        const prov = document.createElement('div');
        document.body.appendChild(prov);
        const toner = new Set(['--accent', '--accent-mork', '--accent-ljus'].map(t => {
          prov.style.color = 'var(' + t + ')';
          return getComputedStyle(prov).color;
        }));
        prov.remove();
        const orange = [];
        for (const el of document.querySelectorAll('body *')) {
          if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const s = getComputedStyle(el);
          const farger = [s.backgroundColor, s.color, s.borderTopColor];
          if (el.matches('input:checked')) farger.push(s.accentColor);
          if (farger.some(f => toner.has(f))) orange.push(el.tagName + ': ' + el.textContent.trim().slice(0, 30));
        }
        return { orange, tonerLasta: toner.size, ikryssade: [...document.querySelectorAll('input:checked')].filter(i => i.checkVisibility()).length };
      })()`,
    });
    const { orange, tonerLasta, ikryssade } = svar.result.value;
    // Sista steget ska ha en synlig ikryssad ruta, annars provas inte rutans farg.
    expect(ikryssade, "synliga ikryssade rutor").toBe(steg === 3 ? 1 : 0);
    console.log(`nytt projekt, steg ${steg}: ${orange.length} orange – ${orange.join(" | ")}`);
    expect(tonerLasta, "tre olika orange toner ska gå att läsa ur sidan").toBe(3);
    expect(orange).toEqual([`BUTTON: ${knapp}`]);
  }, 60_000);
});

// docs/design.md, "De tre delarnas rubriker ser likadana ut": KVITTONA var
// liten spärrad versal medan de andra två var vanliga rubriker. Mätt i Chrome
// med appens CSS, inte ur klassnamn (CLAUDE.md, "En klass är inte en
// layout"): typsnitt, storlek, vikt, versalisering, spärrning och färg ska
// vara desamma för alla tre.
//
// Förutsättningen prövas först: den gamla sektionsetiketten (Avdelningsrubrik),
// insatt på samma sida, ska mätas som annorlunda – annars kan mätningen inte
// skilja formerna åt och likheten betyder ingenting.
describe("projektsidans tre delar har rubriker av samma form", () => {
  it("Vad och var, Frågorna och Kvittona mäts likadant, och sektionsetiketten mäts annorlunda", async () => {
    await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
    // Ett besvarat projekt: utan svar har sidan ingen Frågorna-del, bara
    // rutan som ber om svaren.
    await cdp("Page.navigate", { url: `${adress}projekt-besvarat` });
    await vanta(500);
    const etikett = renderToStaticMarkup(createElement(Avdelningsrubrik, null, "Prov"));
    const svar = await cdp<{ result: { value: Record<string, string[] | null> } }>("Runtime.evaluate", {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        for (let i = 0; i < 100 && document.readyState !== 'complete'; i++) await new Promise(r => setTimeout(r, 100));
        const form = (el) => {
          if (!el) return null;
          const s = getComputedStyle(el);
          return [s.fontFamily, s.fontSize, s.fontWeight, s.textTransform, s.letterSpacing, s.color];
        };
        const rubrik = (t) => [...document.querySelectorAll('section *')].find((e) => e.children.length === 0 && e.textContent === t) || null;
        const prov = document.createElement('div');
        prov.innerHTML = ${JSON.stringify(etikett)};
        document.querySelector('section').appendChild(prov);
        const ut = { vad: form(rubrik('Vad och var')), fragor: form(rubrik('Frågorna')), kvitton: form(rubrik('Kvittona')), etikett: form(prov.firstElementChild) };
        prov.remove();
        return ut;
      })()`,
    });
    const { vad, fragor, kvitton, etikett: gammal } = svar.result.value;
    expect(vad, "rubriken Vad och var").not.toBeNull();
    expect(fragor, "rubriken Frågorna").not.toBeNull();
    expect(kvitton, "rubriken Kvittona").not.toBeNull();
    console.log(`delarnas rubriker: ${JSON.stringify(vad)} · sektionsetiketten: ${JSON.stringify(gammal)}`);
    expect(gammal, "förutsättningen: sektionsetiketten mäts annorlunda").not.toEqual(vad);
    expect(fragor).toEqual(vad);
    expect(kvitton).toEqual(vad);
  }, 60_000);
});

// docs/design.md, "Namnet och delen av bostaden står på samma skärm": båda
// på första steget, och ingen av dem efter det. Mätt i Chrome med sidans
// riktiga CSS, för det är där det kan gå fel: i Tailwind 3 skriver `.flex`
// över attributet `hidden`, och ett steg med båda syns då på varje skärm.
// jsdom och en sida utan CSS ser bara attributet.
//
// Metoden: två oberoende mått per element – checkVisibility() och en yta
// större än noll – som måste vara överens, annars faller testet (CLAUDE.md,
// "Mät rätt egenskap, och låt två oberoende mått vara överens").
describe("namnet och delen av bostaden syns på första steget och inget annat", () => {
  it.each([
    [1, true],
    [2, false],
    [3, false],
  ] as const)("steg %s: syns %s", async (steg, syns) => {
    await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
    await cdp("Page.navigate", { url: `${adress}nytt-${steg}` });
    await vanta(500);
    const svar = await cdp<{ result: { value: { namn: boolean[] | null; delen: boolean[] | null } } }>("Runtime.evaluate", {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        for (let i = 0; i < 100 && document.readyState !== 'complete'; i++) await new Promise(r => setTimeout(r, 100));
        const matt = (el) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return [el.checkVisibility({ visibilityProperty: true, opacityProperty: true }), r.width > 0 && r.height > 0];
        };
        const etikett = [...document.querySelectorAll('label')].find((l) => l.textContent.startsWith('Vad gjorde du?'));
        return { namn: matt(etikett ? etikett.querySelector('input') : null), delen: matt(document.querySelector('[data-bostadsdel]')) };
      })()`,
    });
    const { namn, delen } = svar.result.value;
    // Ett uteblivet fynd är ett fel: båda ska finnas på varje steg, synliga
    // eller inte.
    expect(namn, "namnfältet finns inte på sidan").not.toBeNull();
    expect(delen, "delfrågan finns inte på sidan").not.toBeNull();
    expect(namn![0], "namnfältet: måtten är oense").toBe(namn![1]);
    expect(delen![0], "delfrågan: måtten är oense").toBe(delen![1]);
    expect([namn![0], delen![0]]).toEqual([syns, syns]);
  }, 60_000);
});

// docs/design.md, "Sammanfattningen ligger på kortets egen yta, inte på
// `--yta-nedsankt`": den nedsänkta ytan är årsrubrikernas band, och
// sammanfattningen ska se ut som projektsidans faktaruta. Faktarutan är
// sedan 2026-12-13 projektsidans huvudkort (docs/design.md, "Projektsidorna,
// ny form"), och det är den ytan som jämförs. Färgen mäts i
// Chrome, inte ur ett klassnamn (CLAUDE.md, "En klass är inte en layout").
//
// Metoden: den yta som syns bakom ett element är dess egen bakgrund om den
// inte är genomskinlig, annars närmaste förälders. Två mått ska stämma: att
// sammanfattningen inte har någon egen bakgrund, och att ytan som syns bakom
// den är densamma som bakom projektsidans faktaruta. Förutsättningen prövas
// först: --yta-nedsankt måste vara en annan färg än kortets yta, annars kan
// mätningen inte skilja dem åt.
describe("sammanfattningen ligger på kortets egen yta, som projektsidans faktaruta", () => {
  async function ytor(sida: string, hitta: string): Promise<{ egen: string; synlig: string; nedsankt: string; hittad: boolean }> {
    await cdp("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 3, mobile: true });
    await cdp("Page.navigate", { url: `${adress}${sida}` });
    await vanta(500);
    const svar = await cdp<{ result: { value: { egen: string; synlig: string; nedsankt: string; hittad: boolean } } }>("Runtime.evaluate", {
      awaitPromise: true,
      returnByValue: true,
      expression: `(async () => {
        for (let i = 0; i < 100 && document.readyState !== 'complete'; i++) await new Promise(r => setTimeout(r, 100));
        const el = (${hitta})();
        const prov = document.createElement('div');
        prov.style.backgroundColor = 'var(--yta-nedsankt)';
        document.body.appendChild(prov);
        const nedsankt = getComputedStyle(prov).backgroundColor;
        prov.remove();
        if (!el) return { egen: '', synlig: '', nedsankt, hittad: false };
        const genomskinlig = (f) => f === 'transparent' || /rgba\\(.*,\\s*0\\)$/.test(f);
        let n = el, synlig = '';
        while (n) {
          const f = getComputedStyle(n).backgroundColor;
          if (!genomskinlig(f)) { synlig = f; break; }
          n = n.parentElement;
        }
        return { egen: getComputedStyle(el).backgroundColor, synlig, nedsankt, hittad: true };
      })()`,
    });
    return svar.result.value;
  }

  it("ingen egen bakgrund, och samma yta bakom som bakom faktarutan", async () => {
    const sammanfattning = await ytor("nytt-3", `() => document.querySelector('[aria-label="Det du svarat"]')`);
    const faktaruta = await ytor(
      "projekt",
      // Huvudkortet, med projektets namn som rubrik – det står alltid där,
      // också för projektet i den här riggen, som saknar svar.
      `() => [...document.querySelectorAll('h1')].find(e => e.textContent.trim() !== '')?.parentElement ?? null`,
    );
    console.log(`sammanfattning: egen ${sammanfattning.egen}, synlig ${sammanfattning.synlig}; faktaruta: synlig ${faktaruta.synlig}; nedsänkt ${sammanfattning.nedsankt}`);
    expect(sammanfattning.hittad, "sammanfattningen på sista steget").toBe(true);
    expect(faktaruta.hittad, "projektsidans faktaruta").toBe(true);
    // Förutsättningen: den nedsänkta ytan går att skilja från kortets.
    expect(faktaruta.synlig).not.toBe("");
    expect(faktaruta.synlig).not.toBe(sammanfattning.nedsankt);
    // Två mått som ska stämma överens.
    expect(sammanfattning.egen).toMatch(/^rgba\(0, 0, 0, 0\)$|^transparent$/);
    expect(sammanfattning.synlig).toBe(faktaruta.synlig);
  }, 60_000);
});
