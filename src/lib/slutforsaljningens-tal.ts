// Talen i en klar slutforsaljning, pa ett stalle: deklarationens kort
// (src/app/export/forsaljning/page.tsx) och oversiktens deklarationskort
// (docs/design.md, "Översikten, ny form": "När deklarationen är klar visar
// deklarationskortet talen att föra in") laser samma funktion, sa att de tva
// skarmarna aldrig kan saga olika om samma tal (CLAUDE.md, "Talet hämtas från
// beräkningen, inte räknat som en differens på sidan").
//
// Resultatet raknas som Skatteverket raknar (CLAUDE.md, "Slutförsäljningens
// kort har resultatet sist"): forsaljningspris − forsaljningsutgifter −
// inkopspris − ruta 4 − ruta 5, med de tal kortet visar pa det valda sattet.

import { bostadensAnskaffning } from "@/doman/agarperioder";
import { andelForTvaSatt, rutaPaTvaSatt, rutorForLasaren, type Blankettnamn, type RutaPaTvaSatt } from "@/doman/blankett";
import { byggK6aExport } from "@/doman/export-k6a";
import { arPreliminart, aterstaendeForLasaren, paminnelser, type Paminnelse } from "@/lib/aterstar";
import type { Deklarationsvy } from "@/lib/deklarationer";

/** Ett tal pa bada satten, i oren. Null nar det saknas. */
export interface TvaTal {
  gemensamt: number | null;
  minAndel: number | null;
}

export type Satt = "gemensamt" | "minAndel";

export interface Forsaljningstal {
  pris: TvaTal;
  utgifter: TvaTal;
  inkopspris: TvaTal;
}

export interface Slutforsaljningstal {
  blankett: Blankettnamn;
  /** Andelen nar bada satten visas, annars null (andelForTvaSatt). */
  andel: number | null;
  /** Delagarna fick sina andelar vid olika tillfallen: bara egna belopp. */
  olika: boolean;
  /** Inkopspriset for den som fick sin andel vid ett annat tillfalle. */
  inkopsprisOlika: number | null;
  ruta4: RutaPaTvaSatt;
  ruta5: RutaPaTvaSatt;
  preliminart: boolean;
  /** Varfor talen ar preliminara, ett skal i taget – tom nar de inte ar det. */
  paminnelser: Paminnelse[];
  forsaljning: Forsaljningstal;
  bostadsratt: boolean;
}

/** En del av ett tal i oren, eller null. */
const delAv = (oren: number | null, andel: number) => (oren === null ? null : Math.round((oren * andel) / 100));

/** Kastar som byggK6aExport nar underlaget inte gar att rakna. */
export function slutforsaljningensTal(vy: Deklarationsvy): Slutforsaljningstal {
  const { underlag, fakta, satt } = vy;
  const ex = byggK6aExport(underlag.indata);
  const kvar = aterstaendeForLasaren(ex, vy.lasarenFran, underlag.indata.kostnader);
  const rutor = rutorForLasaren(ex, underlag.bostad.upplatelseform, underlag.andelarnaGarIhop);
  const procent = ex.agarandel_procent ?? 100;
  const olika = satt === "olika";
  const anskaffning = bostadensAnskaffning(
    fakta.kopeskilling,
    fakta.kopkostnaderGaller === "bostaden" ? fakta.kopkostnader : null,
  );
  const tal = (hela: number | null, egen: number | null = delAv(hela, procent)): TvaTal => ({
    gemensamt: hela,
    minAndel: egen,
  });
  return {
    blankett: fakta.blankett,
    andel: olika ? null : andelForTvaSatt(ex.agarandel_procent, underlag.andelarnaGarIhop),
    olika,
    inkopsprisOlika: olika ? underlag.inkopspris : null,
    ruta4: rutaPaTvaSatt(rutor.ruta4, ex.ruta4_brutto),
    ruta5: rutaPaTvaSatt(rutor.ruta5, ex.ruta5_brutto),
    // Samma regel som underlaget bakom (kvittona): ett kvitto som kan andra
    // talen gor dem preliminara – utom ett med svaret "Räkna inte med det".
    preliminart: arPreliminart(kvar, vy.raknasInteMed),
    paminnelser: paminnelser(kvar, vy.raknasInteMed),
    forsaljning: {
      pris: tal(fakta.forsaljningspris),
      utgifter: tal(fakta.forsaljningsutgifter),
      // Kopkostnaderna inraknade (CLAUDE.md, "Köpkostnaderna"). Hela
      // bostadens visas bara nar alla kopte samma dag, och da ar
      // kopkostnaderna bostadens.
      inkopspris: tal(anskaffning, olika ? underlag.inkopspris : delAv(anskaffning, procent)),
    },
    bostadsratt: underlag.bostad.upplatelseform === "bostadsratt",
  };
}

/** Det satt som ar forvalt (CLAUDE.md, "Två sätt att redovisa"): gemensamma
 *  belopp nar bada satten visas, annars ett enda – egna belopp. */
export function forvaltSatt(t: Pick<Slutforsaljningstal, "andel" | "olika">): Satt {
  return t.olika || t.andel === null ? "minAndel" : "gemensamt";
}

/** Resultatet pa ett satt. Null nar nagot av talen saknas. */
export function resultatet(
  f: Forsaljningstal,
  rutor: (RutaPaTvaSatt | null | undefined)[],
  satt: Satt,
): number | null {
  const delar = [f.pris[satt], f.utgifter[satt], f.inkopspris[satt], ...rutor.map((r) => (r ? r[satt].belopp : null))];
  if (delar.some((d) => d === null)) return null;
  const [pris, ...avdrag] = delar as number[];
  return avdrag.reduce((s, d) => s - d, pris);
}
