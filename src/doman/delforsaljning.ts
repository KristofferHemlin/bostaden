// Delforsaljningen: den som salt en del av bostaden till en delagare har en
// egen forsaljning att deklarera, for det ar hon salde den (CLAUDE.md,
// "Delägare som fick sina andelar vid olika tillfällen", "Delförsäljningen").
//
// Talen ar den salda andelens:
//   forsaljningspris  = vad kopet kostade delagaren
//   inkopspris        = hennes inkopspris for den salda andelen
//   forbattringar     = kvittona fore delforsaljningen, med den salda andelen
//   resultat          = forsaljningspris - inkopspris - forbattringar,
//                       fore forsaljningsutgifter
//
// Forbattringarna raknas med samma berakning som underlaget (byggK6aExport),
// pa en kopia dar forsaljningen ar delforsaljningen: femarsfonstret utgar fran
// dess ar och troskeln provas per kalenderar for hela bostaden, pa kvittona
// fore delforsaljningen. Varje kvitto raknas med den del av det som salde –
// min(andelen hon agde pa kvittots datum, andelen fore forsaljningen) minus
// andelen efter. Resten av kvittot ar hennes kvar, och raknas med den del hon
// ager vid slutforsaljningen, sa att de tva tillsammans aldrig overstiger
// andelen hon agde da.
//
// Skicket vid delforsaljningen fragar appen inte efter. Skicket vid
// slutforsaljningen ar ett annat tal, sa en forbattrande reparation fore
// delforsaljningen raknas inte med har, och sags (reparationer_utan_skick).
//
// Ren: ingen databas.

import { avrundaUppatTillKronor } from "./berakningar";
import { andelPaDatum, type Agarperiod } from "./agarperioder";
import { byggK6aExport, type K6aIndata } from "./export-k6a";

export interface Delforsaljning {
  /** "YYYY-MM-DD" */
  datum: string;
  ar: number;
  /** Procent av bostaden som salde. */
  sald_andel: number;
  /** Oren. Null nar priset inte finns. */
  forsaljningspris: number | null;
  /** Oren. Null nar inkopspriset inte gar att rakna ut. */
  inkopspris: number | null;
  /** Oren, avrundat uppat till hela kronor. Null nar underlaget vantar (t.ex.
   *  pa bostadsfragorna). */
  grundforbattringar: number | null;
  /** Oren, avrundat uppat till hela kronor. */
  reparationer: number | null;
  /** Minst en forbattrande reparation fore delforsaljningen raknas inte med,
   *  eftersom skicket vid delforsaljningen inte ar kant. */
  reparationer_utan_skick: boolean;
  /** forsaljningspris - inkopspris - forbattringar, i oren. Negativt ar en
   *  forlust. Null nar nagot av talen saknas. */
  resultat: number | null;
}

function sorterade(perioder: readonly Agarperiod[]): Agarperiod[] {
  return [...perioder].sort((a, b) => (a.fran < b.fran ? -1 : a.fran > b.fran ? 1 : 0));
}

/** Kvittots datum: dokumentdatum, annars betaldatum – samma som andelen provas pa. */
function kvittodatum(k: K6aIndata["kostnader"][number]): string | null {
  return k.dokumentdatum ?? k.betaldatum;
}

/**
 * Indatan for en delforsaljning: kvittona fore den, forsaljningen flyttad
 * till den, och perioder som ger varje kvitto den salda delen av det.
 */
export function indataForDelforsaljning(
  indata: K6aIndata,
  forsaljning: { datum: string; fore: number; efter: number },
): K6aIndata {
  const perioder = indata.agarperioder ?? [];
  const sald = forsaljning.fore - forsaljning.efter;
  return {
    ...indata,
    bostad: { ...indata.bostad, forsaljningsdatum: forsaljning.datum },
    medlemskap: { agarandel: sald },
    // Skicket vid slutforsaljningen ar inte skicket vid delforsaljningen.
    projekt: indata.projekt.map((p) => ({ ...p, skick_forsaljning: null })),
    kostnader: indata.kostnader.filter((k) => {
      const d = kvittodatum(k);
      return d !== null && d < forsaljning.datum;
    }),
    agarperioder: sorterade(perioder)
      .filter((p) => p.fran < forsaljning.datum)
      .map((p) => ({ ...p, andel: Math.max(0, Math.min(p.andel, forsaljning.fore) - forsaljning.efter) })),
  };
}

/** Lasarens delforsaljningar, aldst forst. Tom for den som aldrig salt en andel. */
export function delforsaljningar(
  indata: K6aIndata,
  kopeskilling: number | null,
): Delforsaljning[] {
  const perioder = sorterade(indata.agarperioder ?? []);
  const forsta = perioder[0];
  const ut: Delforsaljning[] = [];
  for (let i = 1; i < perioder.length; i++) {
    const p = perioder[i];
    const fore = andelPaDatum(perioder.slice(0, i), p.fran);
    if (p.forvarvssatt !== "salde_del" || !(p.andel < fore)) continue;
    const sald = fore - p.andel;
    const ar = Number(p.fran.slice(0, 4));

    // Inkopspriset for den salda delen: hennes eget kop om hon kopt in sig,
    // annars bostadens kopeskilling.
    const inkopspris =
      forsta.forvarvssatt === "kop"
        ? forsta.inkopspris === null
          ? null
          : Math.round((forsta.inkopspris * sald) / forsta.andel)
        : kopeskilling === null
          ? null
          : Math.round((kopeskilling * sald) / 100);

    let grund: number | null = null;
    let rep: number | null = null;
    let utanSkick = false;
    try {
      const ex = byggK6aExport(indataForDelforsaljning(indata, { datum: p.fran, fore, efter: p.andel }));
      grund = avrundaUppatTillKronor(ex.ruta4_individuellt);
      rep = avrundaUppatTillKronor(ex.ruta5_individuellt);
      utanSkick = ex.sida2.rader.some((r) => r.belopp_individuellt > 0);
    } catch {
      // Underlaget vantar (bostadsfragorna) – talen visas inte, och resultatet
      // med dem.
    }

    const forsaljningspris = p.forsaljningspris ?? null;
    const resultat =
      forsaljningspris === null || inkopspris === null || grund === null || rep === null
        ? null
        : forsaljningspris - inkopspris - grund - rep;
    ut.push({
      datum: p.fran,
      ar,
      sald_andel: sald,
      forsaljningspris,
      inkopspris,
      grundforbattringar: grund,
      reparationer: rep,
      reparationer_utan_skick: utanSkick,
      resultat,
    });
  }
  return ut;
}
