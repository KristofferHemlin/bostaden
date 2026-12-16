// Sokningslankar till Hemnet, Booli och Boneo, raknade ur hennes svar och
// kommuntabellen – aldrig genom att fraga sajterna. Ren modul utan databas,
// sa att servern och klienten bygger samma lank.
//
// Formaten ar inte dokumenterade av sajterna. De ar uppmatta for hand
// 2026-12-16, och proven i tester/bostadstips-lankar.test.ts kraver exakt de
// adresser som oppnades och hamnade ratt.

import { kommunForKod, type Kommun } from "@/lib/bostadstips/kommuner";

export type Bostadstyp = "bostadsratt" | "villa" | "radhus";

export const HOGST_KOMMUNER = 3;
export const RUM_MIN = 1;
/** "5+" i fragan ar 5 som minsta antal rum. */
export const RUM_MAX = 5;

/** Typerna i den ordning de star i fragan och i lankarna. */
export const TYPORDNING: readonly Bostadstyp[] = ["bostadsratt", "villa", "radhus"];

export interface Sokning {
  /** SCB-koder, en till tre, i den ordning hon valde dem. */
  kommunkoder: readonly string[];
  /** Noll till tre typer i TYPORDNING. Tom betyder alla typer. Flera betyder
   *  nagon av dem, hos alla tre sajterna (uppmatt 2026-12-16). */
  typer: readonly Bostadstyp[];
  /** Minsta antal rum, 1–5, eller null. */
  rumMin: number | null;
  /** Hogsta antal rum, 1–5, eller null. Aldrig mindre an rumMin. */
  rumMax: number | null;
  /** Hela kronor, eller null. */
  prisFran: number | null;
  prisTill: number | null;
}

const HEMNET_TYP: Record<Bostadstyp, string> = {
  bostadsratt: "bostadsratt",
  villa: "villa",
  radhus: "radhus",
};

// Booli har ingen typ for bostadsratt; Lägenhet ar den narmaste. Radhus heter
// hos dem Kedjehus-Parhus-Radhus, som i deras egen sitemap.
const BOOLI_TYP: Record<Bostadstyp, string> = {
  bostadsratt: "Lägenhet",
  villa: "Villa",
  radhus: "Kedjehus-Parhus-Radhus",
};

// Boneos Radhus omfattar ocksa par- och kedjehus ("48 par/kedje/radhus").
const BONEO_TYP: Record<Bostadstyp, string> = {
  bostadsratt: "Bostadsrätt",
  villa: "Villa",
  radhus: "Radhus",
};

function heltal(varde: number, namn: string): void {
  if (!Number.isInteger(varde) || varde < 0) throw new Error(`${namn} måste vara ett heltal, minst 0: ${varde}`);
}

/** Kommunerna i sokningen, provade. Kastar vid allt som inte gar att lanka till. */
function prova(sokning: Sokning): Kommun[] {
  const { kommunkoder, typer, rumMin, rumMax, prisFran, prisTill } = sokning;
  if (kommunkoder.length < 1 || kommunkoder.length > HOGST_KOMMUNER) {
    throw new Error(`En till ${HOGST_KOMMUNER} kommuner, inte ${kommunkoder.length}.`);
  }
  if (new Set(kommunkoder).size !== kommunkoder.length) throw new Error("Samma kommun två gånger.");
  const kommuner = kommunkoder.map((kod) => {
    const kommun = kommunForKod(kod);
    if (!kommun) throw new Error(`Okänd kommunkod: ${kod}`);
    return kommun;
  });
  for (const rum of [rumMin, rumMax]) {
    if (rum !== null && (!Number.isInteger(rum) || rum < RUM_MIN || rum > RUM_MAX)) {
      throw new Error(`Rum måste vara ${RUM_MIN}–${RUM_MAX}: ${rum}`);
    }
  }
  if (rumMin !== null && rumMax !== null && rumMin > rumMax) {
    throw new Error(`Minst ${rumMin} rum är fler än högst ${rumMax}.`);
  }
  const ordnade = TYPORDNING.filter((t) => typer.includes(t));
  if (ordnade.length !== typer.length || ordnade.some((t, i) => t !== typer[i])) {
    throw new Error(`Typerna ska vara unika och i ordningen ${TYPORDNING.join(", ")}: ${typer.join(", ")}`);
  }
  if (prisFran !== null) heltal(prisFran, "Pris från");
  if (prisTill !== null) heltal(prisTill, "Pris till");
  if (prisFran !== null && prisTill !== null && prisFran > prisTill) {
    throw new Error(`Pris från (${prisFran}) är större än pris till (${prisTill}).`);
  }
  return kommuner;
}

export function hemnetLank(sokning: Sokning): string {
  const kommuner = prova(sokning);
  const delar = kommuner.map((k) => `location_ids[]=${k.hemnetId}`);
  for (const typ of sokning.typer) delar.push(`item_types[]=${HEMNET_TYP[typ]}`);
  if (sokning.rumMin !== null) delar.push(`rooms_min=${sokning.rumMin}`);
  if (sokning.rumMax !== null) delar.push(`rooms_max=${sokning.rumMax}`);
  if (sokning.prisFran !== null) delar.push(`price_min=${sokning.prisFran}`);
  if (sokning.prisTill !== null) delar.push(`price_max=${sokning.prisTill}`);
  return `https://www.hemnet.se/bostader?${delar.join("&")}`;
}

export function booliLank(sokning: Sokning): string {
  const kommuner = prova(sokning);
  const delar = [`areaIds=${kommuner.map((k) => k.booliId).join(",")}`];
  // Flera typer med kommatecken emellan: "Villa,Kedjehus-Parhus-Radhus".
  if (sokning.typer.length > 0) {
    delar.push(`objectType=${sokning.typer.map((t) => encodeURIComponent(BOOLI_TYP[t])).join(",")}`);
  }
  if (sokning.rumMin !== null) delar.push(`minRooms=${sokning.rumMin}`);
  if (sokning.rumMax !== null) delar.push(`maxRooms=${sokning.rumMax}`);
  if (sokning.prisFran !== null) delar.push(`minListPrice=${sokning.prisFran}`);
  if (sokning.prisTill !== null) delar.push(`maxListPrice=${sokning.prisTill}`);
  return `https://www.booli.se/sok/till-salu?${delar.join("&")}`;
}

/** Ett intervall i Boneos filterform, med mellanslagen kodade: [2%20TO%20*]. */
function intervall(fran: string, till: string): string {
  return `[${fran}%20TO%20${till}]`;
}

export function boneoLank(sokning: Sokning): string {
  const kommuner = prova(sokning);
  const delar = ["sort=field_property_publish_date", "order=desc"];
  for (const typ of sokning.typer) delar.push(`f[]=field_property_type:${encodeURIComponent(BONEO_TYP[typ])}`);
  if (sokning.rumMin !== null || sokning.rumMax !== null) {
    const fran = String(sokning.rumMin ?? RUM_MIN);
    const till = sokning.rumMax === null ? "*" : String(sokning.rumMax);
    delar.push(`f[]=field_property_rum_filter:${intervall(fran, till)}`);
  }
  if (sokning.prisFran !== null || sokning.prisTill !== null) {
    const fran = String(sokning.prisFran ?? 0);
    const till = sokning.prisTill === null ? "*" : String(sokning.prisTill);
    delar.push(`f[]=field_property_price:${intervall(fran, till)}`);
  }
  // En kommun sokes pa sitt namn, utan id. field_property_lan vore hela lanet.
  const platser = kommuner.map((k) => ({
    locs_field_name: k.boneoNamn,
    locs_field_combination: "field_property_province",
  }));
  delar.push(`locs_field_name=${encodeURIComponent(JSON.stringify(platser))}`);
  return `https://www.boneo.se/bostad?${delar.join("&")}`;
}
