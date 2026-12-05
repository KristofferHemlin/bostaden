// Delforsaljningens datum och pris, andrade av den som salde (docs/design.md,
// "Delförsäljningens datum och pris"; CLAUDE.md, "Datum och pris för en
// delförsäljning är ett tal i två deklarationer", 2026-12-05). Ren modul:
// texterna och provningen anvands pa servern och i webblasaren.
//
// Texterna ar ordagrant ur tabellen i design.md, och provas mot den
// (tester/delforsaljning-datum-pris.test.ts).

export const DATUM_PRIS_RUBRIK = "Datum och försäljningspris";
export const DATUM_PRIS_FALT_DATUM = "Datum för försäljningen";
export const DATUM_PRIS_FALT_PRIS = "Pris för andelen";
export const DATUM_PRIS_SPARA = "Spara";

export function datumPrisIngress(kopare: string | null): string {
  return kopare
    ? `Det du ändrar här gäller också ${kopare}, som köpte andelen.`
    : "Det du ändrar här gäller också den som köpte andelen.";
}

export function bekraftelsensRubrik(kopare: string | null): string {
  return `Ändringen gäller också ${kopare ?? "den som köpte andelen"}`;
}

export const BEKRAFTELSE_DATUM =
  "Kvitton från tiden mellan det gamla och det nya datumet byter deklaration, för er båda.";
export const BEKRAFTELSE_PRIS = "Priset är också inköpspriset i köparens deklaration.";

export const FEL_DATUM_SAKNAS = "Ange datumet för försäljningen.";
export const FEL_DATUM_FORE_TILLTRADET = "Datumet måste ligga efter tillträdet.";
export const FEL_DATUM_I_FRAMTIDEN = "Datumet kan inte ligga i framtiden.";
export const FEL_DATUM_EFTER_FORSALJNINGEN = "Datumet måste ligga före försäljningen av bostaden.";
export const FEL_DATUM_ANDRA_ANDRINGAR = "Datumet måste ligga mellan de andra ändringarna av ägandet.";
export const FEL_PRIS_SAKNAS = "Ange priset för andelen.";
export const FEL_INTE_SALJAREN = "Det här kan bara den som sålde andelen ändra.";

/** Meningen under kopet i Forvarvet, for den som kopt in sig. */
export function baraSaljarenAndrar(saljare: string | null): string {
  return saljare
    ? `Datumet och priset kan bara ${saljare} ändra, eftersom det var den som sålde andelen.`
    : "Datumet och priset kan bara den som sålde andelen ändra.";
}

/** Meningen under bostadens tilltrade och kopeskilling, for den som kopt in sig. */
export const BARA_FORSTA_AGARNA_ANDRAR =
  "Tillträdet och köpeskillingen kan bara ändras av den som ägde bostaden från tillträdet.";

/**
 * Provar ett nytt datum. `ovriga` ar de andra periodernas startdatum, for
 * bade saljaren och kopet: ordningen mellan agandets andringar ska sta kvar,
 * sa det nya datumet ligger mellan den narmast fore och den narmast efter det
 * gamla. Null nar datumet gar.
 */
export function datumFel(p: {
  datum: string;
  gammalt: string;
  tilltrade: string;
  idag: string;
  forsaljningsdatum: string | null;
  ovriga: readonly string[];
}): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.datum)) return FEL_DATUM_SAKNAS;
  if (p.datum <= p.tilltrade) return FEL_DATUM_FORE_TILLTRADET;
  if (p.datum > p.idag) return FEL_DATUM_I_FRAMTIDEN;
  if (p.forsaljningsdatum !== null && p.datum >= p.forsaljningsdatum) return FEL_DATUM_EFTER_FORSALJNINGEN;
  const fore = p.ovriga.filter((d) => d < p.gammalt);
  const efter = p.ovriga.filter((d) => d > p.gammalt);
  const golv = fore.length ? fore.reduce((a, b) => (a > b ? a : b)) : null;
  const tak = efter.length ? efter.reduce((a, b) => (a < b ? a : b)) : null;
  if ((golv !== null && p.datum <= golv) || (tak !== null && p.datum >= tak)) return FEL_DATUM_ANDRA_ANDRINGAR;
  return null;
}
