// Bostadsrattens foreningstal: kapitaltillskotten och den inre
// reparationsfonden (CLAUDE.md, "Bostadsrättens föreningstal", beslutat av
// Kristoffer 2026-12-10). Regeln star dar; har aterges den bara.
//
//   resultat = (forsaljningspris - fonden vid forsaljningen)
//              - forsaljningsutgifter
//              - (inkopspris - fonden vid kopet)
//              - kapitaltillskott - ruta 4 - ruta 5
//
// Varje tillskott raknas for lasaren som ett kvitto: med min(andelen hon agde
// pa betaldagen, andelen vid forsaljningen), och 0 % fore hennes tilltrade.
// Tillskott ar inte forbattringsutgifter – troskeln och femarsfonstret
// galler dem inte. Ett tillskott fore bostadens tilltrade, efter
// forsaljningen eller fore 1974 raknas inte.
//
// Ren: ingen databas.

import { andelPaDatum, raknadAndel, type Agarperiod } from "./agarperioder";

export interface Kapitaltillskott {
  id?: string;
  /** Oren, storre an noll. */
  belopp: number;
  /** "YYYY-MM-DD" */
  betaldag: string;
}

/** Skatteverket: "Tillskott gjorda före den 1 januari 1974 får inte räknas med." */
export const TILLSKOTT_FORSTA_DAG = "1974-01-01";

export type TillskottSkal = "fore_tilltradet" | "efter_forsaljningen" | "fore_1974";

/** Varfor ett tillskott inte raknas, eller null nar det raknas. */
export function tillskottetsSkal(
  t: Kapitaltillskott,
  bostad: { tilltradesdatum: string; forsaljningsdatum: string | null },
): TillskottSkal | null {
  if (t.betaldag < TILLSKOTT_FORSTA_DAG) return "fore_1974";
  if (t.betaldag < bostad.tilltradesdatum) return "fore_tilltradet";
  if (bostad.forsaljningsdatum !== null && t.betaldag > bostad.forsaljningsdatum) return "efter_forsaljningen";
  return null;
}

/**
 * Tillskotten vid slutforsaljningen, i oren: `hela` for hela bostaden
 * (gemensamma belopp) och `egen` for lasaren. Med agarperioder raknas varje
 * tillskott med sin andel; utan dem ar `egen` hela summan ganger andelen.
 * `egen` ar null nar andelen inte ar kand.
 */
export function tillskottForLasaren(p: {
  tillskott: readonly Kapitaltillskott[];
  tilltradesdatum: string;
  forsaljningsdatum: string | null;
  perioder: readonly Agarperiod[];
  andelNu: number | null;
}): { hela: number; egen: number | null } {
  const raknas = p.tillskott.filter(
    (t) => tillskottetsSkal(t, { tilltradesdatum: p.tilltradesdatum, forsaljningsdatum: p.forsaljningsdatum }) === null,
  );
  const hela = raknas.reduce((s, t) => s + t.belopp, 0);
  if (p.andelNu === null) return { hela, egen: null };
  const andelNu = p.andelNu;
  const egen =
    p.perioder.length > 0
      ? raknas.reduce((s, t) => s + Math.round((t.belopp * raknadAndel(p.perioder, t.betaldag, andelNu)) / 100), 0)
      : Math.round((hela * andelNu) / 100);
  return { hela, egen };
}

/**
 * Tillskotten i en delforsaljning, i oren: de som betalats fore den, med
 * min(andelen pa betaldagen, andelen fore) - andelen efter, aldrig under noll.
 * Summan med slutforsaljningens del ar hogst andelen hon agde pa betaldagen.
 */
export function tillskottForDelforsaljning(p: {
  tillskott: readonly Kapitaltillskott[];
  tilltradesdatum: string;
  perioder: readonly Agarperiod[];
  /** Delforsaljningens datum, "YYYY-MM-DD". */
  datum: string;
  fore: number;
  efter: number;
}): number {
  const tidigare = p.perioder.filter((x) => x.fran < p.datum);
  return p.tillskott
    .filter((t) => t.betaldag < p.datum && tillskottetsSkal(t, { tilltradesdatum: p.tilltradesdatum, forsaljningsdatum: null }) === null)
    .reduce((s, t) => {
      const andel = Math.max(0, Math.min(andelPaDatum(tidigare, t.betaldag), p.fore) - p.efter);
      return s + Math.round((t.belopp * andel) / 100);
    }, 0);
}

/** Fragan om tillskotten ar besvarad for en deklaration med datumet `datum`:
 *  listan ar komplett fram till minst den dagen. */
export function kapitaltillskottBesvarat(komplettTill: string | null, datum: string): boolean {
  return komplettTill !== null && komplettTill >= datum;
}

/** Foreningens tal i ett resultat, i oren. Null nar ett saknas. */
export interface Foreningstal {
  fondForsaljning: number | null;
  fondKop: number | null;
  tillskott: number | null;
}

/**
 * Resultatet som Skatteverket raknar det, i oren. Negativt ar en forlust.
 * Null nar nagot av talen saknas. Utan `forening` – en fastighet, eller en
 * delforsaljning utan fonden – raknas det som forut.
 */
export function resultatet(p: {
  pris: number | null;
  utgifter: number | null;
  inkopspris: number | null;
  rutor: readonly (number | null)[];
  forening?: Foreningstal;
}): number | null {
  const f = p.forening;
  const delar = [p.pris, p.utgifter, p.inkopspris, ...p.rutor, ...(f ? [f.fondForsaljning, f.fondKop, f.tillskott] : [])];
  if (delar.some((d) => d === null)) return null;
  const tal = (x: number | null) => x as number;
  const avdrag = p.rutor.reduce<number>((s, r) => s + tal(r), 0);
  return (
    tal(p.pris) -
    (f ? tal(f.fondForsaljning) : 0) -
    tal(p.utgifter) -
    (tal(p.inkopspris) - (f ? tal(f.fondKop) : 0)) -
    (f ? tal(f.tillskott) : 0) -
    avdrag
  );
}
