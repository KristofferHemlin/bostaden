// Statistiken over bostadstipsen (beslutat av Kristoffer 2026-12-16): summor
// over alla anvandare, for att se hur manga som gar igenom stegen och vad de
// soker efter. Syftet pa sikt ar att kunna visa partner att datan och
// trafiken ar intressant – darfor finns har bara summor, aldrig en enskild
// anvandare, och ingenting har gar att koppla tillbaka till en person.
//
// Sidan ar bara for de anvandare vars id star i STATISTIK_ANVANDARE (en
// kommaseparerad lista i miljon). Saknas variabeln ser ingen sidan.
//
// Rakningen ar en ren funktion over raderna (sammanstall), sa att den gar att
// prova utan databas; lasStatistik hamtar raderna.

import { idagISverige } from "@/lib/datum";
import { kommunForKod } from "@/lib/bostadstips/kommuner";
import { SAJTER, type Sajt } from "@/lib/bostadstips/sokning";

/** Sant nar anvandaren far se statistiken. */
export function harStatistikatkomst(anvandareId: string, lista: string | undefined = process.env.STATISTIK_ANVANDARE): boolean {
  if (!lista) return false;
  return lista
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .includes(anvandareId);
}

/** Antal dagar bakat, i dag inraknad, som "senaste perioden" galler. */
export const PERIOD_DAGAR = 30;
/** Antal veckor i klicktabellen, denna vecka inraknad. */
export const ANTAL_VECKOR = 8;
/** Antal kommuner i topplistan. */
export const ANTAL_KOMMUNER = 10;

export const TRATTSTEG = [
  { nyckel: "rad_visad", text: "Såg raden på översikten" },
  { nyckel: "fragor_oppnade", text: "Öppnade frågorna" },
  { nyckel: "sparat", text: "Sparade sina svar" },
  { nyckel: "forslag_visade", text: "Såg förslagen" },
  { nyckel: "klickat", text: "Klickade vidare till en sajt" },
] as const;
export type Trattnyckel = (typeof TRATTSTEG)[number]["nyckel"];

export interface Statistikrader {
  steg: { anvandare_id: string; steg: string; dag: Date }[];
  svar: {
    anvandare_id: string;
    kommunkoder: string[];
    typ: string | null;
    typer: string[];
    rum_min: number | null;
    pris_till: bigint | null;
    andrad_at: Date;
  }[];
  klick: { anvandare_id: string; sajt: string; klickad_at: Date }[];
}

export interface Antal {
  etikett: string;
  antal: number;
}

export interface Statistik {
  /** Forsta dagen i perioden, ISO. */
  periodFran: string;
  idag: string;
  /** Antal olika anvandare per steg. */
  tratt: { nyckel: Trattnyckel; text: string; senastePerioden: number; totalt: number }[];
  /** Klick per sajt och vecka, aldsta veckan forst. Veckan anges med sin mandag. */
  klickPerVecka: { mandag: string; antal: Record<Sajt, number> }[];
  /** Hur manga sparade sokningar som har med kommunen, flest forst. */
  kommuner: Antal[];
  typer: Antal[];
  rumMinst: Antal[];
  prisTak: Antal[];
  antalSvar: number;
}

const DAG_MS = 24 * 60 * 60 * 1000;

function isoAvDatum(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function plusDagar(iso: string, dagar: number): string {
  return isoAvDatum(new Date(Date.parse(`${iso}T00:00:00.000Z`) + dagar * DAG_MS));
}

/** Mandagen i veckan dagen ligger i, ISO. */
export function veckansMandag(iso: string): string {
  const veckodag = new Date(`${iso}T00:00:00.000Z`).getUTCDay(); // 0 = sondag
  return plusDagar(iso, -((veckodag + 6) % 7));
}

const TYPTEXT: Record<string, string> = { bostadsratt: "Bostadsrätt", villa: "Villa", radhus: "Radhus" };

const PRISTAK: { till: number | null; text: string }[] = [
  { till: 2_000_000, text: "Upp till 2 miljoner" },
  { till: 4_000_000, text: "2–4 miljoner" },
  { till: 6_000_000, text: "4–6 miljoner" },
  { till: 8_000_000, text: "6–8 miljoner" },
  { till: 10_000_000, text: "8–10 miljoner" },
  { till: null, text: "Över 10 miljoner" },
];
const INGET_TAK = "Inget högsta pris";

function prisTakEtikett(oren: bigint | null): string {
  if (oren === null) return INGET_TAK;
  const kronor = Number(oren / BigInt(100));
  for (const steg of PRISTAK) if (steg.till === null || kronor <= steg.till) return steg.text;
  return INGET_TAK;
}

function rakna(etiketter: string[], ordning?: readonly string[]): Antal[] {
  const antal = new Map<string, number>();
  for (const e of etiketter) antal.set(e, (antal.get(e) ?? 0) + 1);
  const lista = [...antal].map(([etikett, n]) => ({ etikett, antal: n }));
  if (ordning) return ordning.filter((e) => antal.has(e)).map((e) => ({ etikett: e, antal: antal.get(e)! }));
  return lista.sort((a, b) => b.antal - a.antal || a.etikett.localeCompare(b.etikett, "sv"));
}

export function sammanstall(rader: Statistikrader, nu: Date = new Date()): Statistik {
  const idag = idagISverige(nu);
  const periodFran = plusDagar(idag, -(PERIOD_DAGAR - 1));
  const iPerioden = (iso: string) => iso >= periodFran && iso <= idag;

  // Varje kalla som en lista av (anvandare, dag) per steg.
  const kallor: Record<Trattnyckel, { anvandare: string; dag: string }[]> = {
    rad_visad: [],
    fragor_oppnade: [],
    sparat: rader.svar.map((s) => ({ anvandare: s.anvandare_id, dag: idagISverige(s.andrad_at) })),
    forslag_visade: [],
    klickat: rader.klick.map((k) => ({ anvandare: k.anvandare_id, dag: idagISverige(k.klickad_at) })),
  };
  for (const s of rader.steg) {
    if (s.steg === "rad_visad" || s.steg === "fragor_oppnade" || s.steg === "forslag_visade") {
      kallor[s.steg].push({ anvandare: s.anvandare_id, dag: isoAvDatum(s.dag) });
    }
  }
  const tratt = TRATTSTEG.map(({ nyckel, text }) => {
    const lista = kallor[nyckel];
    return {
      nyckel,
      text,
      senastePerioden: new Set(lista.filter((x) => iPerioden(x.dag)).map((x) => x.anvandare)).size,
      totalt: new Set(lista.map((x) => x.anvandare)).size,
    };
  });

  const denna = veckansMandag(idag);
  const veckor = Array.from({ length: ANTAL_VECKOR }, (_, i) => plusDagar(denna, -7 * (ANTAL_VECKOR - 1 - i)));
  const klickPerVecka = veckor.map((mandag) => ({
    mandag,
    antal: Object.fromEntries(SAJTER.map((s) => [s, 0])) as Record<Sajt, number>,
  }));
  for (const k of rader.klick) {
    const mandag = veckansMandag(idagISverige(k.klickad_at));
    const vecka = klickPerVecka.find((v) => v.mandag === mandag);
    if (vecka && (SAJTER as readonly string[]).includes(k.sajt)) vecka.antal[k.sajt as Sajt] += 1;
  }

  const kommuner = rakna(
    rader.svar.flatMap((s) => [...new Set(s.kommunkoder)].map((kod) => kommunForKod(kod)?.namn ?? kod)),
  ).slice(0, ANTAL_KOMMUNER);

  const typer = rakna(
    rader.svar.flatMap((s) => {
      const lista = s.typer.length > 0 ? s.typer : s.typ ? [s.typ] : [];
      return lista.length > 0 ? lista.map((t) => TYPTEXT[t] ?? t) : ["Alla typer"];
    }),
    [...Object.values(TYPTEXT), "Alla typer"],
  );

  const rumMinst = rakna(
    rader.svar.map((s) => (s.rum_min === null ? "Valfritt" : s.rum_min >= 5 ? "Minst 5 rum" : `Minst ${s.rum_min} rum`)),
    ["Minst 1 rum", "Minst 2 rum", "Minst 3 rum", "Minst 4 rum", "Minst 5 rum", "Valfritt"],
  );

  const prisTak = rakna(
    rader.svar.map((s) => prisTakEtikett(s.pris_till)),
    [...PRISTAK.map((p) => p.text), INGET_TAK],
  );

  return { periodFran, idag, tratt, klickPerVecka, kommuner, typer, rumMinst, prisTak, antalSvar: rader.svar.length };
}
