// Deklarationerna: en per forsaljning, med obligatoriska fragor (CLAUDE.md,
// "Deklarationerna", beslutat 2026-12-03). Har avgors vilka deklarationer
// lasaren har, vilka fragor var och en staller och vilket lage den ar i.
// Inga belopp: en deklaration med obesvarade fragor visar inga, och
// beloppen raknas av samma berakningar som forut (export-k6a, delforsaljning).
//
//   * Slutforsaljningen finns nar bostaden ar sald.
//   * En delforsaljning finns for varje andel lasaren salt till en delagare.
//   * Kvitton och projekt ar aldrig ett krav.
//   * En redan deklarerad delforsaljning har inga fragor.
//
// Ren: fakta hamtas av src/lib/deklarationer.ts.

import type { Blankettnamn } from "./blankett";
import { kapitaltillskottBesvarat } from "./foreningstal";

/** Hur delagarna fick sina andelar. */
export type Agarsatt = "ensam" | "samma_dag" | "olika";

export type Fragegrupp = "bostaden" | "forsaljningen" | "skicket";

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
  | "skick"
  | "fond_kop"
  | "fond_forsaljning"
  | "kapitaltillskott";

export interface Deklarationsfraga {
  nyckel: Fragenyckel;
  grupp: Fragegrupp;
  besvarad: boolean;
  /** Bara for skicket: projektet fragan galler. */
  projekt?: { id: string; namn: string };
  /** Bara for "arbete_fore_forsaljning": kvittot fragan galler, och svaret. */
  kvitto?: { id: string; namn: string; belopp: number; datum: string; svar: boolean | null };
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
  /** Atgarderna med en reparation fore delforsaljningen och skicket den dag
   *  andelen salde (src/doman/delforsaljning.ts, skickfragor). */
  skick: Skickfraga[];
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
  antalKvitton: number;
  delforsaljningar: DelforsaljningsFakta[];
  /** Kvitton daterade efter forsaljningsdatumet, i datumordning. Tom fore
   *  forsaljningen. */
  efterForsaljningen: EfterForsaljningenFakta[];
  /** Bara for en bostadsratt: foreningens tal (CLAUDE.md, "Bostadsrättens
   *  föreningstal"). Null ar obesvarat, 0 kr ett svar. */
  forening?: {
    /** Fonden vid lasarens kop: bostadens, eller hennes egen om hon kopt in sig. */
    inreFondKop: number | null;
    inreFondForsaljning: number | null;
    /** "YYYY-MM-DD": listan med tillskott ar komplett fram till dagen. */
    kapitaltillskottKomplettTill: string | null;
  };
}

const ar = (datum: string) => Number(datum.slice(0, 4));

function bostadensFragor(f: Deklarationsfakta, slut: boolean): Deklarationsfraga[] {
  return [
    { nyckel: "tilltrade", grupp: "bostaden", besvarad: f.kopeskilling !== null },
    { nyckel: "kopkostnader", grupp: "bostaden", besvarad: f.kopkostnader !== null },
    { nyckel: "forsta_agaren", grupp: "bostaden", besvarad: f.bostadsfragorBesvarade },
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
    besvarad: s.skick !== null,
    projekt: { id: s.projekt_id, namn: s.namn },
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
    ...bostadensFragor(f, true),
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
      grupp: "forsaljningen" as const,
      besvarad: k.svar !== null,
      kvitto: { id: k.kostnad_id, namn: k.namn, belopp: k.belopp, datum: k.datum, svar: k.svar },
    })),
    ...skickfragor(f.skickSlut, f.reparationsgrenenSlackt),
  ];
  if (f.forening) {
    // Fonden vid kopet hor till kopet och star bland bostadens fragor; fonden
    // vid forsaljningen och tillskotten bland forsaljningens.
    const forening = f.forening;
    fragor.splice(fragor.findIndex((q) => q.nyckel === "kopkostnader") + 1, 0, {
      nyckel: "fond_kop",
      grupp: "bostaden",
      besvarad: forening.inreFondKop !== null,
    });
    fragor.splice(fragor.findIndex((q) => q.nyckel === "utgifter") + 1, 0,
      { nyckel: "fond_forsaljning", grupp: "forsaljningen", besvarad: forening.inreFondForsaljning !== null },
      {
        nyckel: "kapitaltillskott",
        grupp: "forsaljningen",
        besvarad: kapitaltillskottBesvarat(forening.kapitaltillskottKomplettTill, f.forsaljningsdatum),
      },
    );
  }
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
    ...bostadensFragor(f, false),
    { nyckel: "datum_pris", grupp: "forsaljningen", besvarad: d.forsaljningspris !== null },
    { nyckel: "utgifter", grupp: "forsaljningen", besvarad: d.forsaljningsutgifter !== null },
    { nyckel: "redan_deklarerad", grupp: "forsaljningen", besvarad: d.redan_deklarerad !== null },
    // Tillskotten men inte fonden, tills vidare (CLAUDE.md, "Bostadsrättens
    // föreningstal").
    ...(f.forening
      ? [
          {
            nyckel: "kapitaltillskott" as const,
            grupp: "forsaljningen" as const,
            besvarad: kapitaltillskottBesvarat(f.forening.kapitaltillskottKomplettTill, d.datum),
          },
        ]
      : []),
    ...skickfragor(d.skick, f.reparationsgrenenSlackt),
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
