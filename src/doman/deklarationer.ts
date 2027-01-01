// Deklarationerna: en per forsaljning, med obligatoriska fragor (CLAUDE.md,
// "Deklarationerna", beslutat 2026-12-03). Har avgors vilka deklarationer
// lasaren har, vilka fragor var och en staller och vilket lage den ar i.
// Inga belopp: en deklaration med obesvarade fragor visar inga, och
// beloppen raknas av samma berakningar som forut (export-k6a, delforsaljning).
//
//   * Slutforsaljningen finns nar bostaden ar sald.
//   * En delforsaljning finns for varje andel lasaren salt till en delagare.
//   * Kvitton och projekt ar aldrig ett krav, men efter forsaljningen maste
//     varje kvitto som kan andra talen ha ett svar (CLAUDE.md, "Kvittona
//     efter försäljningen").
//   * En redan deklarerad delforsaljning har inga fragor.
//
// Ren: fakta hamtas av src/lib/deklarationer.ts.

import type { Blankettnamn } from "./blankett";

/** Hur delagarna fick sina andelar. */
export type Agarsatt = "ensam" | "samma_dag" | "olika";

export type Fragegrupp = "bostaden" | "forsaljningen" | "kvittona" | "skicket" | "bidraget";

export type Fragenyckel =
  | "tilltrade"
  | "kopkostnader"
  | "forsta_agaren"
  | "andelar"
  | "datum_pris"
  | "utgifter"
  | "samma_del"
  | "redan_deklarerad"
  | "arbete_fore_forsaljning"
  | "kvitto"
  | "skick"
  | "bidrag";

export interface Deklarationsfraga {
  nyckel: Fragenyckel;
  grupp: Fragegrupp;
  besvarad: boolean;
  /** Bara for skicket: projektet fragan galler. */
  projekt?: { id: string; namn: string };
  /** Bara for "arbete_fore_forsaljning": kvittot fragan galler, och svaret. */
  kvitto?: { id: string; namn: string; belopp: number; datum: string; svar: boolean | null; anteckning?: string };
  /** Bara for "kvitto": kvittot eller projektet fragan galler. */
  kvittofraga?: Kvittofraga;
  /** Bara for "bidrag": arbetena fragan galler. */
  bidragsprojekt?: Bidragsprojekt[];
}

/** Ett arbete som fragan om bidrag galler (CLAUDE.md, "Bidraget hör till
 *  projektet"), med svaret. */
export interface Bidragsprojekt {
  id: string;
  namn: string;
  /** Kvittonas ar, "2023" eller "2023–2024". Null utan datum. */
  ar: string | null;
  /** Oren. Vad hon betalade efter ROT och forsakringen: gransen. */
  betalt: number;
  /** Oren. Null ar obesvarat, 0 inget bidrag. */
  bidrag: number | null;
  /** Oren. `betalt` nar svaret gavs. Null for nej och obesvarat. */
  bas: number | null;
}

/** Ett belopp galler sa lange det hon betalade ar detsamma som nar hon
 *  svarade; ett nej beror inte pa beloppet. */
export function bidragetBesvarat(p: Pick<Bidragsprojekt, "betalt" | "bidrag" | "bas">): boolean {
  return p.bidrag !== null && (p.bidrag <= 0 || p.bas === p.betalt);
}

/** Varfor ett kvitto inte raknas an (CLAUDE.md, "Kvittona efter
 *  försäljningen"): samma skal som under Återstår som kan andra talen. */
export type Kvittoskal = "utan_hog" | "utan_datum" | "utan_belopp" | "vantar_pa_fragor" | "svara_igen";

/** Fragan galler ett projekt och inte ett kvitto: den besvaras i projektets
 *  fragor och har inget "Räkna inte med det". */
export function gallerProjektet(skal: Kvittoskal): boolean {
  return skal === "vantar_pa_fragor" || skal === "svara_igen";
}

/** Ett kvitto, eller ett projekt som vantar pa sina fragor, som maste ha ett
 *  svar innan deklarationen ar klar. */
export interface Kvittofraga {
  /** Kvittots id, eller projektets (gallerProjektet). */
  id: string;
  skal: Kvittoskal;
  /** Det hon skrev om kvittot, annars leverantoren, eller projektets namn. */
  namn: string;
  /** Oren, kvittots totalbelopp, eller projektets belopp. Null for ett
   *  utkast. */
  belopp: number | null;
  /** Kvittots datum, "YYYY-MM-DD", eller null. */
  datum: string | null;
  /** Svaret "Räkna inte med det". Alltid falskt for ett projekt. */
  raknasInte: boolean;
}

/** En kvittofraga ar besvarad bara av "Räkna inte med det": ett kvitto som
 *  kompletteras eller laggs i ett projekt har ingen fraga langre. */
export function kvittofraganBesvarad(k: Kvittofraga): boolean {
  return !gallerProjektet(k.skal) && k.raknasInte;
}

/** Ett kvitto daterat efter forsaljningsdatumet (CLAUDE.md,
 *  "Försäljningsgränsen"), med svaret pa om arbetet gjordes fore den. */
export interface EfterForsaljningenFakta {
  kostnad_id: string;
  /** Leverantoren, eller kvittots namn nar den saknas. */
  namn: string;
  /** Kvittots totalbelopp i oren. */
  belopp: number;
  /** Kvittots datum, "YYYY-MM-DD". */
  datum: string;
  svar: boolean | null;
  /** Kvittots anteckning, nar namnet ar leverantoren: visas under fragan. */
  anteckning?: string;
}

export type Deklarationslage = "fragor_kvar" | "klar" | "redan_deklarerad";

export interface Deklaration {
  slag: "slut" | "del";
  /** "slut", eller delforsaljningens agarperiod-id. */
  id: string;
  /** "YYYY-MM-DD" */
  datum: string;
  /** Forsaljningsaret, alltsa inkomstaret. */
  ar: number;
  blankett: Blankettnamn;
  lage: Deklarationslage;
  /** Tom for en redan deklarerad delforsaljning. */
  fragor: Deklarationsfraga[];
  /** Antalet obesvarade fragor. */
  kvar: number;
}

export interface Skickfraga {
  projekt_id: string;
  namn: string;
  skick: number | null;
  /** Skicket vid lasarens eget forvarv (CLAUDE.md, "Skicket när var och en
   *  köpte"). Saknas det ar fragan obesvarad, ocksa nar skicket vid
   *  forsaljningen finns. Utelamnat: inte en del av fragan (delforsaljningen). */
  skickKop?: number | null;
}

export interface DelforsaljningsFakta {
  /** Agarperiodens id for forsaljningen. */
  id: string;
  /** "YYYY-MM-DD" */
  datum: string;
  /** Oren. Null nar priset saknas. */
  forsaljningspris: number | null;
  /** Oren. Null ar obesvarat, 0 ett svar. */
  forsaljningsutgifter: number | null;
  /** Null ar obesvarat. */
  redan_deklarerad: boolean | null;
  /** Svaret om forsta agaren kan andra ett tal i delforsaljningen, provat
   *  pa dess egna kvitton (src/doman/forsta-agaren-fragan.ts). */
  bostadsfragorKanAndra: boolean;
  /** Atgarderna med en reparation fore delforsaljningen och skicket den dag
   *  andelen salde (src/doman/delforsaljning.ts, skickfragor). */
  skick: Skickfraga[];
  /** Arbetena fragan om bidrag galler i delforsaljningen. */
  bidrag: Bidragsprojekt[];
  /** Kvittona fram till och med delforsaljningen som saknar ett svar
   *  (CLAUDE.md, "Kvittona efter försäljningen"). */
  kvittofragor: Kvittofraga[];
}

export interface Deklarationsfakta {
  blankett: Blankettnamn;
  /** "YYYY-MM-DD", null nar bostaden inte ar sald. */
  forsaljningsdatum: string | null;
  /** Oren. */
  forsaljningspris: number | null;
  /** Oren. Null ar obesvarat, 0 ett svar. Hela bostadens. */
  forsaljningsutgifter: number | null;
  /** Oren. */
  kopeskilling: number | null;
  /** Oren. Kopkostnaderna for lasarens forvarv (CLAUDE.md, "Köpkostnaderna"):
   *  hennes egna om hon kopt in sig, annars bostadens. Null ar obesvarat, 0
   *  ett svar. */
  kopkostnader: number | null;
  /** Vems kopkostnaderna ar: hela bostadens fran tilltradet, eller hennes
   *  egna for den andel hon kopte. */
  kopkostnaderGaller: "bostaden" | "kopet";
  /** Fler an en av medlemmarna fick sin andel vid tilltradet. Att bostaden
   *  har flera medlemmar racker inte: den som kopt in sig var inte med pa
   *  kopet, och da var den som salde ensam om det. */
  kopteTillsammans: boolean;
  /** bostadsfragornaBesvarade (src/doman/bostadsfragor.ts). */
  bostadsfragorBesvarade: boolean;
  /** Svaret om forsta agaren kan andra ett tal i slutforsaljningen: en
   *  reparationsdel raknas (src/doman/forsta-agaren-fragan.ts). Annars
   *  stalls fragan inte (Kristoffer 2026-12-22). */
  bostadsfragorKanAndra: boolean;
  /** Var bostaden nybyggd vid forvarvet utan ombildning: inga skickfragor. */
  reparationsgrenenSlackt: boolean;
  /** Bostaden har fler an en medlem. */
  delad: boolean;
  /** Lasarens andel ar angiven. */
  andelAngiven: boolean;
  /** Medlemmarnas andelar ar hogst 100 % tillsammans. */
  andelarnaGarIhop: boolean;
  /** Lasarens andel ar bekraftad vid forsaljningen. */
  andelBekraftad: boolean;
  /** Fragan om samma del av bostaden staller sig och ar obesvarad eller
   *  besvarad for andra projekt an dagens. Null nar den inte staller sig. */
  sammaDel: "besvarad" | "obesvarad" | null;
  /** Projekten med en reparationsdel som lasaren agde nagot av, med skicket
   *  vid forsaljningen. */
  skickSlut: Skickfraga[];
  /** Arbetena fragan om bidrag galler i slutforsaljningen. */
  bidragSlut: Bidragsprojekt[];
  antalKvitton: number;
  delforsaljningar: DelforsaljningsFakta[];
  /** Kvitton daterade efter forsaljningsdatumet, i datumordning. Tom fore
   *  forsaljningen. */
  efterForsaljningen: EfterForsaljningenFakta[];
  /** Slutforsaljningens kvittofragor (CLAUDE.md, "Kvittona efter
   *  försäljningen"). Tom fore forsaljningen. */
  kvittofragor: Kvittofraga[];
}

const ar = (datum: string) => Number(datum.slice(0, 4));

function bostadensFragor(f: Deklarationsfakta, slut: boolean, kanAndra: boolean): Deklarationsfraga[] {
  return [
    { nyckel: "tilltrade", grupp: "bostaden", besvarad: f.kopeskilling !== null },
    { nyckel: "kopkostnader", grupp: "bostaden", besvarad: f.kopkostnader !== null },
    // Bara nar en reparation kan andras av svaret (Kristoffer 2026-12-22).
    ...(kanAndra
      ? [{ nyckel: "forsta_agaren" as const, grupp: "bostaden" as const, besvarad: f.bostadsfragorBesvarade }]
      : []),
    {
      nyckel: "andelar",
      grupp: "bostaden",
      // Efter slutforsaljningen bekraftar delagarna sina andelar; en ensam
      // agare har ingen annan att stamma av mot.
      besvarad: f.andelAngiven && f.andelarnaGarIhop && (!slut || !f.delad || f.andelBekraftad),
    },
  ];
}

function skickfragor(lista: readonly Skickfraga[], slackt: boolean): Deklarationsfraga[] {
  if (slackt) return [];
  return lista.map((s) => ({
    nyckel: "skick" as const,
    grupp: "skicket" as const,
    besvarad: s.skick !== null && s.skickKop !== null,
    projekt: { id: s.projekt_id, namn: s.namn },
  }));
}

/** En enda fraga, sist, och bara nar nagot arbete raknas. */
function bidragsfragan(lista: readonly Bidragsprojekt[]): Deklarationsfraga[] {
  if (lista.length === 0) return [];
  return [{ nyckel: "bidrag", grupp: "bidraget", besvarad: lista.every(bidragetBesvarat), bidragsprojekt: [...lista] }];
}

function kvittofragorna(lista: readonly Kvittofraga[]): Deklarationsfraga[] {
  return lista.map((k) => ({
    nyckel: "kvitto" as const,
    grupp: "kvittona" as const,
    besvarad: kvittofraganBesvarad(k),
    kvittofraga: k,
  }));
}

function medLage(d: Omit<Deklaration, "lage" | "kvar">, redan = false): Deklaration {
  const kvar = d.fragor.filter((q) => !q.besvarad).length;
  return { ...d, kvar, lage: redan ? "redan_deklarerad" : kvar > 0 ? "fragor_kvar" : "klar" };
}

/** Slutforsaljningens deklaration, eller null nar bostaden inte ar sald. */
export function slutforsaljningen(f: Deklarationsfakta): Deklaration | null {
  if (f.forsaljningsdatum === null) return null;
  const fragor: Deklarationsfraga[] = [
    ...bostadensFragor(f, true, f.bostadsfragorKanAndra),
    { nyckel: "datum_pris", grupp: "forsaljningen", besvarad: f.forsaljningspris !== null },
    { nyckel: "utgifter", grupp: "forsaljningen", besvarad: f.forsaljningsutgifter !== null },
    ...(f.sammaDel === null
      ? []
      : [{ nyckel: "samma_del" as const, grupp: "forsaljningen" as const, besvarad: f.sammaDel === "besvarad" }]),
    // En fraga per kvitto daterat efter forsaljningen (CLAUDE.md,
    // "Försäljningsgränsen"): obesvarat raknas som nej, och inga belopp
    // visas forran den ar besvarad.
    ...f.efterForsaljningen.map((k) => ({
      nyckel: "arbete_fore_forsaljning" as const,
      grupp: "kvittona" as const,
      besvarad: k.svar !== null,
      kvitto: { id: k.kostnad_id, namn: k.namn, belopp: k.belopp, datum: k.datum, svar: k.svar, anteckning: k.anteckning },
    })),
    ...kvittofragorna(f.kvittofragor),
    ...skickfragor(f.skickSlut, f.reparationsgrenenSlackt),
    ...bidragsfragan(f.bidragSlut),
  ];
  return medLage({
    slag: "slut",
    id: "slut",
    datum: f.forsaljningsdatum,
    ar: ar(f.forsaljningsdatum),
    blankett: f.blankett,
    fragor,
  });
}

/** En delforsaljnings deklaration. */
export function delforsaljningen(f: Deklarationsfakta, d: DelforsaljningsFakta): Deklaration {
  const bas = { slag: "del" as const, id: d.id, datum: d.datum, ar: ar(d.datum), blankett: f.blankett };
  // Redan deklarerad: inga fragor och inga belopp, bara raden i listan.
  if (d.redan_deklarerad === true) return medLage({ ...bas, fragor: [] }, true);
  const fragor: Deklarationsfraga[] = [
    ...bostadensFragor(f, false, d.bostadsfragorKanAndra),
    { nyckel: "datum_pris", grupp: "forsaljningen", besvarad: d.forsaljningspris !== null },
    { nyckel: "utgifter", grupp: "forsaljningen", besvarad: d.forsaljningsutgifter !== null },
    { nyckel: "redan_deklarerad", grupp: "forsaljningen", besvarad: d.redan_deklarerad !== null },
    ...kvittofragorna(d.kvittofragor),
    ...skickfragor(d.skick, f.reparationsgrenenSlackt),
    ...bidragsfragan(d.bidrag),
  ];
  return medLage({ ...bas, fragor });
}

/** Lasarens deklarationer, nyast forst. Tom nar ingenting ar salt. */
export function deklarationer(f: Deklarationsfakta): Deklaration[] {
  const ut = f.delforsaljningar.map((d) => delforsaljningen(f, d));
  const slut = slutforsaljningen(f);
  if (slut) ut.push(slut);
  return ut.sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : 0));
}
