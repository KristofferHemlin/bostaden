// Vad en andring av ett bostadsvarde gor med underlaget (CLAUDE.md, "Ett fält
// som ändrar vilka kvitton som räknas ska säga vad det kostar"; docs/design.md,
// "Beskedet när ett värde ändrar vilka kvitton som räknas").
//
// Talet ar DET SOM SLUTAR ELLER BORJAR RAKNAS MED: radernas belopp efter
// avrakningarna, tidsgranserna och troskeln (belopp_brutto, steg 1–4), fore
// skickfaktorn och agarandelen. Inget avdragsbelopp – beslutat av Kristoffer
// 2026-12-04 – och darfor samma tal fore och efter forsaljningen. Aldrig bara
// de flyttade kvittonas summa: ett tilltrade tva manader fram tog ett kvitto
// pa 2 000 kr ur underlaget, aret foll under troskeln, och 6 000 kr slutade
// raknas med (uppmatt 2026-11-24).
//
// Hela berakningen kors tva ganger, en gang pa bostaden som den ar och en
// gang pa en kopia med det nya vardet, och raderna jamfors en for en.
//
// Ren: ingen databas, inga sidoeffekter. Det nya vardet sparas aldrig for att
// raknas – berakningen tar bostaden som ett varde, och kopian lever bara har.

import {
  byggK6aExport,
  OgiltigAgarandel,
  VantarPaBostadsfragor,
  type K6aExport,
  type K6aIndata,
} from "./export-k6a";
import { raknasInteMedIder } from "./genomgang";
import { medSvar } from "./vantande-underlag";

export interface Underlagsandring {
  /** Oren som slutar raknas med: summan av varje rad som sjunker. Null nar
   *  det inte gar att saga utan svaret pa bostadsfragorna. */
  slutarRaknas: number | null;
  /** Oren som borjar raknas med: summan av varje rad som vaxer – den farliga
   *  riktningen. Null som ovan. */
  borjarRaknas: number | null;
  /** Kvitton som hamnar fore tilltradet med det nya vardet men inte gjorde
   *  det forut. */
  kvittonUtanforInnehavet: number;
  /** Kvitton som lag fore tilltradet och inte gor det med det nya vardet. */
  kvittonInnanforInnehavet: number;
  /** Ar som klarade troskeln och faller under den med det nya vardet, med
   *  troskelbeloppet for det forsta av dem. */
  arUnderTroskeln: Arsvandning | null;
  /** Ar som lag under troskeln och nar over den med det nya vardet – den
   *  farliga riktningen (docs/design.md, "Och orsaksraden finns också när
   *  underlaget växer"). */
  arOverTroskeln: Arsvandning | null;
}

export interface Arsvandning {
  antal: number;
  troskelbelopp: number;
}

/**
 * Exporten for indatan: en, eller tva – en per svar – nar bostadsfragorna
 * vantar. Null nar andelen ar ogiltig och inget underlag visas alls.
 */
function exporterna(indata: K6aIndata): K6aExport[] | null {
  try {
    return [byggK6aExport(indata)];
  } catch (fel) {
    if (fel instanceof OgiltigAgarandel) return null;
    if (!(fel instanceof VantarPaBostadsfragor)) throw fel;
  }
  try {
    return [medSvar(indata, false), medSvar(indata, true)];
  } catch (fel) {
    if (fel instanceof OgiltigAgarandel) return null;
    throw fel;
  }
}

/** Det som raknas med, rad for rad: sida, atgard och ar -> belopp_brutto. */
function raderna(ex: K6aExport): Map<string, number> {
  const ut = new Map<string, number>();
  for (const r of [...ex.sida1.rader, ...ex.sida2.rader]) {
    const nyckel = `${r.sida}|${r.projekt_id ?? r.atgard}|${r.ar}`;
    ut.set(nyckel, (ut.get(nyckel) ?? 0) + r.belopp_brutto);
  }
  return ut;
}

/** Det som sjunker och det som vaxer, rad for rad, fran fore till efter. */
function flytt(fore: K6aExport, efter: K6aExport): { ut: number; in: number } {
  const f = raderna(fore);
  const e = raderna(efter);
  let ut = 0;
  let inn = 0;
  for (const nyckel of new Set([...f.keys(), ...e.keys()])) {
    const d = (e.get(nyckel) ?? 0) - (f.get(nyckel) ?? 0);
    if (d < 0) ut -= d;
    else inn += d;
  }
  return { ut, in: inn };
}

type Orsaker = Pick<
  Underlagsandring,
  "kvittonUtanforInnehavet" | "kvittonInnanforInnehavet" | "arUnderTroskeln" | "arOverTroskeln"
>;

/** Kvitton utanfor innehavet: fore tilltradet, eller efter forsaljningen
 *  utan ett ja (CLAUDE.md, "Försäljningsgränsen"). */
const UTANFOR_INNEHAVET = new Set<K6aExport["aterstaende_kvitton"][number]["orsak"]>([
  "fore_tilltradet",
  "efter_forsaljningen",
  "efter_forsaljningen_obesvarad",
]);

function orsakerFor(fe: K6aExport, ee: K6aExport, bortvalda: ReadonlySet<string>): Orsaker {
  // Ett kvitto med svaret "Räkna inte med det" raknades inte fore andringen
  // heller. Namndes det har sa beskedet tva kvitton nar bara ett andrar nagot.
  const utanfor = (ex: K6aExport) =>
    new Set(
      ex.aterstaende_kvitton
        .filter((k) => UTANFOR_INNEHAVET.has(k.orsak) && !bortvalda.has(k.kostnad_id))
        .map((k) => k.kostnad_id),
    );
  const foreUtanfor = utanfor(fe);
  const efterUtanfor = utanfor(ee);
  // Ett ar har vant nar det byter lista: klarade forut och faller nu, eller
  // fall forut och klarar nu. Ett ar som uppstar eller forsvinner har inte
  // vant – det fanns inte att prova pa ena sidan. Troskelbeloppet tas fran
  // sidan dar aret lag under: dar provades det.
  const vande = (under: { ar: number; troskelbelopp: number }[], over: number[]): Arsvandning | null => {
    const ar = under.filter((a) => over.includes(a.ar));
    return ar.length > 0 ? { antal: ar.length, troskelbelopp: ar[0].troskelbelopp } : null;
  };
  return {
    kvittonUtanforInnehavet: [...efterUtanfor].filter((id) => !foreUtanfor.has(id)).length,
    kvittonInnanforInnehavet: [...foreUtanfor].filter((id) => !efterUtanfor.has(id)).length,
    arUnderTroskeln: vande(ee.ar_under_troskeln, fe.ar_over_troskeln),
    arOverTroskeln: vande(fe.ar_under_troskeln, ee.ar_over_troskeln),
  };
}

/**
 * Underlaget fore mot underlaget efter. Null nar ingenting slutar eller
 * borjar raknas med – ett andrat varde som inte flyttar nagot har inget pris
 * att visa.
 *
 * Vantar bostadsfragorna pa svar raknas flytten for bada svaren. Ar den lika
 * i bada star talet; skiljer den sig ar talet null – ett tal som beror av ett
 * svar hon inte gett visas inte (CLAUDE.md, "Ett okänt svar döljer bara det
 * det ändrar"). Beskedet kommer anda, om nagot av svaren flyttar nagot, och
 * orsakerna star nar de ar lika for bada svaren.
 */
export function jamforUnderlag(fore: K6aIndata, efter: K6aIndata): Underlagsandring | null {
  const fe = exporterna(fore);
  const ee = exporterna(efter);
  if (!fe || !ee) return null;
  // Ett forsta svar pa bostadsfragorna ar ingen andring av ett tal: fore
  // vantade underlaget, och det finns inget att jamfora med.
  if (fe.length !== ee.length && fore.bostad.nybyggd_vid_forvarv !== efter.bostad.nybyggd_vid_forvarv) return null;
  // Annars kan ena sidan vanta och den andra inte – flyttas tilltradet forbi
  // den enda reparationen beror inget tal langre av svaret. Den sidan har en
  // korning, och den galler for bada svaren.
  const n = Math.max(fe.length, ee.length);
  const f = Array.from({ length: n }, (_, i) => fe[Math.min(i, fe.length - 1)]);
  const e = Array.from({ length: n }, (_, i) => ee[Math.min(i, ee.length - 1)]);

  const flyttar = f.map((ex, i) => flytt(ex, e[i]));
  if (flyttar.every((x) => x.ut === 0 && x.in === 0)) return null;
  const lika = (v: (x: { ut: number; in: number }) => number) =>
    flyttar.every((x) => v(x) === v(flyttar[0])) ? v(flyttar[0]) : null;

  // Orsakerna for varje svar, och de som ar lika i bada: att ett kvitto
  // hamnar utanfor innehavet beror inte av svaret, men om ett ar vander kan
  // gora det.
  const bortvalda = raknasInteMedIder(fore.kostnader);
  const orsaker = f.map((fe, i) => orsakerFor(fe, e[i], bortvalda));
  const likaOrsak = <K extends keyof Orsaker>(k: K): Orsaker[K] | null =>
    orsaker.every((o) => JSON.stringify(o[k]) === JSON.stringify(orsaker[0][k])) ? orsaker[0][k] : null;
  const kvittonUtanforInnehavet = likaOrsak("kvittonUtanforInnehavet") ?? 0;
  const kvittonInnanforInnehavet = likaOrsak("kvittonInnanforInnehavet") ?? 0;
  const arUnderTroskeln = likaOrsak("arUnderTroskeln");
  const arOverTroskeln = likaOrsak("arOverTroskeln");
  return {
    slutarRaknas: lika((x) => x.ut),
    borjarRaknas: lika((x) => x.in),
    kvittonUtanforInnehavet,
    kvittonInnanforInnehavet,
    arUnderTroskeln,
    arOverTroskeln,
  };
}
