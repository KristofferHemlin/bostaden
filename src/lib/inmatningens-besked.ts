// Beskeden i inmatningen nar nagot fattas (docs/design.md, "När något inte
// kom med"): vad avlasningen inte kunde lasa, och en fil som inte kom fram.
// Testerna laser lydelserna ur designfilen.

export type Avlastfalt = "belopp" | "datum" | "leverantor";

/** Meningen vid det tomma faltet: varfor det ar tomt och vad hon gor. */
export const SAKNAS_VID_FALTET: Record<Avlastfalt, string> = {
  belopp: "Beloppet gick inte att läsa på kvittot. Fyll i det själv.",
  datum: "Datumet gick inte att läsa på kvittot. Fyll i det själv.",
  leverantor: "Leverantören gick inte att läsa på kvittot. Fyll i den själv.",
};

/** Pa bilagans rad i stallet for storleken. */
export const INTE_SPARAD = "Inte sparad";
export const KOM_INTE_FRAM_RAD = "Det du har fyllt i finns kvar.";
export const FORSOK_IGEN = "Försök igen";

/** Rubriken nar filer inte kom fram. Filernas namn star pa sina rader. */
export function komInteFramRubrik(antal: number, arBild: boolean): string {
  if (antal > 1) return `${antal} filer kom inte fram`;
  return arBild ? "Bilden kom inte fram" : "Filen kom inte fram";
}
