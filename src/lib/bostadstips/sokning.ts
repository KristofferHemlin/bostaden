// Bostadstipsens svar, lydelser och sammanfattning (docs/design.md,
// "Bostadstips efter försäljningen", beslutat 2026-12-16). Ren modul utan
// databas: svaren gar mellan sidorna i adressen, och bade sidan och
// formularet laser dem harifran. Det som sparas ligger i lagring.ts.

import { formateraAntal, formateraKronor } from "@/lib/format";
import { KOMMUNER, kommunForKod, type Kommun } from "@/lib/bostadstips/kommuner";
import { HOGST_KOMMUNER, RUM_MAX, RUM_MIN, TYPORDNING, type Bostadstyp, type Sokning } from "@/lib/bostadstips/lankar";

export const LETAR_FRAGA = "Letar du efter nästa bostad?";
export const LETAR_FRAGA_RAD = "Få en sökning förifylld hos Hemnet, Booli och Boneo.";
export const FRAGOR_SIDTITEL = "Nästa bostad";
export const FRAGOR_RUBRIK = "Vad letar du efter?";
export const FRAGOR_UNDERRAD = "Vi fyller i sökningen åt dig och sparar svaren till nästa gång.";
export const FRAGA_KOMMUN = "Var vill du bo?";
export const KOMMUN_SOKFALT = "Lägg till kommun";
export const KOMMUN_HJALP = "Du kan välja upp till tre kommuner.";
export const KOMMUN_SAKNAS = "Välj minst en kommun.";
export const FRAGA_TYP = "Vad vill du köpa?";
export const FRAGA_RUM = "Antal rum";
export const RUM_HJALP = "Välj det minsta, det högsta eller båda.";
export const RUM_MINST = "Minst";
export const RUM_HOGST = "Högst";
export const RUM_VALFRITT = "Valfritt";
export const TYP_HJALP = "Välj en eller flera. Ingen vald betyder alla.";
export const FRAGA_PRIS = "Ungefärligt pris";
export const PRIS_FRAN = "Från";
export const PRIS_TILL = "Till";
export const VISA_SOKNINGEN = "Visa sökningen";
export const FORSLAG_RUBRIK = "Din sökning";
export const KNAPP_HEMNET = "Sök på Hemnet";
export const KNAPP_BOOLI = "Sök på Booli";
export const KNAPP_BONEO = "Sök på Boneo";
export const KNAPPARNAS_RAD = "Öppnas hos sajten.";
export const ANDRA_SVAREN = "Ändra svaren";
export const ALLA_TILL_SALU = "Alla bostäder till salu";
export const SPARADE_FRAGA = "Dina sökförslag";
export const SPARADE_FRAGA_RAD = "Din sökning hos Hemnet, Booli och Boneo.";
export const RADERA_TITEL = "Radera mina bostadstips";
export const RADERA_UNDERRAD = "Dina svar, vilka sökningar du har öppnat och när du har tittat på tipsen.";
export const RADERA_FRAGA = "Radera dina svar och klick? Det går inte att ångra.";
export const RADERA_JA = "Radera";
export const RADERA_AVBRYT = "Avbryt";
export const RADERAT = "Dina bostadstips är raderade.";
export const SPARFEL = "Svaren kunde inte sparas. Försök igen.";
export const RADERAFEL = "Det gick inte att radera. Försök igen.";

/** Sajterna, i knapparnas ordning. Namnet ar ocksa vagen till klicket. */
export const SAJTER = ["hemnet", "booli", "boneo"] as const;
export type Sajt = (typeof SAJTER)[number];

export function arSajt(text: string): text is Sajt {
  return (SAJTER as readonly string[]).includes(text);
}

/**
 * Knappens adress: en vag i appen som sparar klicket och skickar vidare till
 * sajten (docs/design.md, "Bostadstips efter försäljningen").
 */
export function klickLank(sajt: Sajt, sokning: Sokning): string {
  return `/bostadstips/till/${sajt}?${tillParametrar(sokning)}`;
}

export const TYPER: readonly { varde: Bostadstyp; text: string }[] = [
  { varde: "bostadsratt", text: "Bostadsrätt" },
  { varde: "villa", text: "Villa" },
  { varde: "radhus", text: "Radhus" },
];

/** "{adress} såldes för {pris}." – hjalp, aldrig ett forval. */
export function prisHjalp(adress: string, forsaljningsprisOren: number): string {
  return `${adress} såldes för ${formateraKronor(forsaljningsprisOren)}.`;
}

/** "minst 2 rum", "högst 3 rum", "2–3 rum", "3 rum". */
export function rumText(min: number | null, max: number | null): string | null {
  if (min !== null && max !== null) return min === max ? `${min} rum` : `${min}–${max} rum`;
  if (min !== null) return `minst ${min} rum`;
  if (max !== null) return `högst ${max} rum`;
  return null;
}

/** "Villa", "Villa eller radhus", "Bostadsrätt, villa eller radhus". */
export function typerText(typer: readonly Bostadstyp[]): string | null {
  const ord = typer.map((t, i) => {
    const text = TYPER.find((x) => x.varde === t)?.text ?? t;
    return i === 0 ? text : text.toLowerCase();
  });
  if (ord.length === 0) return null;
  if (ord.length === 1) return ord[0];
  return `${ord.slice(0, -1).join(", ")} eller ${ord[ord.length - 1]}`;
}

export function prisText(fran: number | null, till: number | null): string | null {
  if (fran !== null && till !== null) return `${formateraAntal(fran)}–${formateraKronor(till * 100)}`;
  if (fran !== null) return `från ${formateraKronor(fran * 100)}`;
  if (till !== null) return `upp till ${formateraKronor(till * 100)}`;
  return null;
}

/** "Solna", "Solna och Stockholm", "Solna, Danderyd och Stockholm". */
export function kommunerText(namn: readonly string[]): string {
  if (namn.length <= 1) return namn[0] ?? "";
  return `${namn.slice(0, -1).join(", ")} och ${namn[namn.length - 1]}`;
}

/** Kortets tva rader pa forslagssidan. */
export function sammanfattning(sokning: Sokning): { kommuner: string; rad: string } {
  const namn = sokning.kommunkoder.map((kod) => kommunForKod(kod)?.namn ?? kod);
  const delar = [
    typerText(sokning.typer),
    rumText(sokning.rumMin, sokning.rumMax),
    prisText(sokning.prisFran, sokning.prisTill),
  ].filter((d): d is string => Boolean(d));
  return { kommuner: kommunerText(namn), rad: delar.length > 0 ? delar.join(" · ") : ALLA_TILL_SALU };
}

/**
 * Ett prisfalt som hela kronor: siffrorna fore ett eventuellt decimalkomma,
 * med mellanslagen bortplockade. Tomt ar null, aldrig 0.
 */
export function tolkaKronor(text: string | undefined): number | null {
  if (text === undefined) return null;
  const heltalsdel = text.split(",")[0].replace(/[\s  ]/g, "");
  if (heltalsdel === "") return null;
  if (!/^\d+$/.test(heltalsdel)) return null;
  const tal = Number(heltalsdel);
  return Number.isSafeInteger(tal) ? tal : null;
}

export type Parametrar = Record<string, string | string[] | undefined>;

function forsta(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

function alla(v: string | string[] | undefined): string[] {
  if (v === undefined) return [];
  return Array.isArray(v) ? v : [v];
}

/** Ett antal rum ur adressen, 1–5, eller null. */
function tolkaRum(text: string | undefined): number | null {
  if (text === undefined || !/^\d$/.test(text)) return null;
  const rum = Number(text);
  return rum >= RUM_MIN && rum <= RUM_MAX ? rum : null;
}

/** Adressens parametrar som ett objekt, med typ och k som listor. */
export function parametrarUr(q: URLSearchParams): Parametrar {
  return {
    k: q.getAll("k"),
    typ: q.getAll("typ"),
    rum: q.get("rum") ?? undefined,
    rummax: q.get("rummax") ?? undefined,
    fran: q.get("fran") ?? undefined,
    till: q.get("till") ?? undefined,
  };
}

/**
 * Svaren ur adressen, eller null nar de inte ar en sokning som gar att lanka
 * till – da hor hon hemma i fragorna. Ett ogiltigt valfritt svar (rum 9, typ
 * "slott") ar inget svar, inte ett fel: det hoppas over, som ett tomt falt.
 */
export function tolkaParametrar(p: Parametrar): Sokning | null {
  const kommunkoder = [...new Set(alla(p.k))].filter((kod) => kommunForKod(kod) !== null);
  if (kommunkoder.length < 1 || kommunkoder.length > HOGST_KOMMUNER) return null;

  // Flera typ= ar flera typer; okanda hoppas over, och ordningen ar fragans.
  const typer = TYPORDNING.filter((t) => alla(p.typ).includes(t));

  let rumMin = tolkaRum(forsta(p.rum));
  let rumMax = tolkaRum(forsta(p.rummax));
  // Omkastade granser ar samma intervall skrivet baklanges, som priset.
  if (rumMin !== null && rumMax !== null && rumMin > rumMax) [rumMin, rumMax] = [rumMax, rumMin];

  let prisFran = tolkaKronor(forsta(p.fran));
  let prisTill = tolkaKronor(forsta(p.till));
  // Omkastade granser ar samma intervall skrivet baklanges.
  if (prisFran !== null && prisTill !== null && prisFran > prisTill) [prisFran, prisTill] = [prisTill, prisFran];

  return { kommunkoder, typer, rumMin, rumMax, prisFran, prisTill };
}

/** Adressens parametrar for en sokning – till "Ändra svaren" och tillbaka. */
export function tillParametrar(sokning: Sokning): string {
  const q = new URLSearchParams();
  for (const kod of sokning.kommunkoder) q.append("k", kod);
  for (const typ of sokning.typer) q.append("typ", typ);
  if (sokning.rumMin !== null) q.set("rum", String(sokning.rumMin));
  if (sokning.rumMax !== null) q.set("rummax", String(sokning.rumMax));
  if (sokning.prisFran !== null) q.set("fran", String(sokning.prisFran));
  if (sokning.prisTill !== null) q.set("till", String(sokning.prisTill));
  return q.toString();
}

/** Bokstaver utan accenter och versaler: "Lulea" hittar "Luleå". */
function jamforbar(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export const HOGST_TRAFFAR = 8;

/**
 * Kommunerna som passar det hon skrivit, utom de redan valda. De som borjar
 * med texten forst, sedan de som innehaller den, var grupp i bokstavsordning.
 */
export function sokKommuner(text: string, valda: readonly string[]): Kommun[] {
  const s = jamforbar(text);
  if (s === "") return [];
  const kvar = KOMMUNER.filter((k) => !valda.includes(k.kod));
  const borjar = kvar.filter((k) => jamforbar(k.namn).startsWith(s));
  const innehaller = kvar.filter((k) => !jamforbar(k.namn).startsWith(s) && jamforbar(k.namn).includes(s));
  const ordning = (a: Kommun, b: Kommun) => a.namn.localeCompare(b.namn, "sv");
  return [...borjar.sort(ordning), ...innehaller.sort(ordning)].slice(0, HOGST_TRAFFAR);
}
