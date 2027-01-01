// Beskeden i inmatningen nar nagot fattas (docs/design.md, "När något inte
// kom med"): vad avlasningen inte kunde lasa, och en fil som inte kom fram.
// Testerna laser lydelserna ur designfilen.

export type Avlastfalt = "belopp" | "datum" | "leverantor";

const NAMN: Record<Avlastfalt, string> = {
  belopp: "beloppet",
  datum: "datumet",
  leverantor: "leverantören",
};
const ORDNING: Avlastfalt[] = ["belopp", "datum", "leverantor"];

function uppraknat(delar: string[]): string {
  return delar.length <= 1 ? delar.join("") : `${delar.slice(0, -1).join(", ")} och ${delar[delar.length - 1]}`;
}

/** "Datumet saknas", "Beloppet och datumet saknas". */
export function saknasRubrik(falt: ReadonlySet<Avlastfalt>): string {
  const text = uppraknat(ORDNING.filter((f) => falt.has(f)).map((f) => NAMN[f]));
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} saknas`;
}

/** Raden under. `nagotLast` ar falskt nar inget av falten gick att lasa. */
export function saknasRad(antal: number, nagotLast: boolean): string {
  const den = antal === 1 ? "det" : "dem";
  return nagotLast
    ? `Vi kunde inte läsa ${den} på kvittot. Fyll i ${den}, resten är ifyllt.`
    : `Vi kunde inte läsa ${den} på kvittot. Fyll i ${den} för hand.`;
}

/** Meningen vid det tomma faltet. */
export const SAKNAS_VID_FALTET: Record<Avlastfalt, string> = {
  belopp: "Fyll i beloppet som står på kvittot.",
  datum: "Fyll i datumet som står på kvittot.",
  leverantor: "Fyll i leverantören som står på kvittot.",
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
