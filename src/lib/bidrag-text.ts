// Fragan om bidrag fran stat eller kommun (docs/design.md, "Frågan om
// bidrag"; CLAUDE.md, "Bidraget hör till projektet", beslutat av Kristoffer
// 2027-01-01). Lydelserna och granen delas av fragan i webblasaren och av
// sparandet pa servern, sa att de inte kan glida isar. `ni` nar bostaden delas.

import type { Upplatelseform } from "@/doman/typer";
import { formateraKronor } from "@/lib/format";

export function bidragsFraga(ni: boolean): string {
  return `Har ${ni ? "ni" : "du"} fått bidrag för något av arbetena?`;
}
export const BIDRAG_HJALP =
  "Till exempel statligt bidrag för energieffektivisering, radon eller solceller, eller kommunens bostadsanpassningsbidrag. Räkna också med bidrag som är beviljat men inte utbetalt än. ROT och grön teknik räknas inte hit.";
export const BIDRAG_HJALP_FORENINGEN = "Bidrag till föreningen räknas inte hit.";
export function bidragsHjalp(upplatelseform: Upplatelseform): string {
  return upplatelseform === "bostadsratt" ? `${BIDRAG_HJALP} ${BIDRAG_HJALP_FORENINGEN}` : BIDRAG_HJALP;
}
export const BIDRAG_ANDRAT = "Arbetet har ändrats sedan du svarade. Stämmer bidraget fortfarande?";

export const VILKET_ARBETE = "Vilket arbete gällde bidraget?";
export const VILKET_ARBETE_FLERA = "Du kan välja flera.";
export const VALJ_ETT_ARBETE = "Välj minst ett arbete.";

export function hurMycketBidrag(ni: boolean): string {
  return `Hur mycket fick ${ni ? "ni" : "du"} i bidrag?`;
}
export const BIDRAG_FALT = "Belopp i kronor";
export const BIDRAG_FALT_HJALP =
  "Står i beslutet om utbetalning. Gällde bidraget flera arbeten, skriv den del som gäller det här.";
export function bidragBetalade(ni: boolean): string {
  return ni ? "Ni betalade" : "Du betalade";
}
export const BIDRAG_RAD = "Bidrag";
export const KVAR_EFTER_BIDRAGET = "Kvar efter bidraget";

export function bidragMasteAnges(ni: boolean): string {
  return ni
    ? "Skriv hur mycket ni fick, mer än 0 kr. Fick ni inget är svaret Nej."
    : "Skriv hur mycket du fick, mer än 0 kr. Fick du inget är svaret Nej.";
}
export function bidragOverBetaltFel(betalt: number, ni: boolean): string {
  return `Det är mer än ${ni ? "ni" : "du"} betalade för arbetet, ${formateraKronor(betalt)}. Gällde bidraget flera arbeten, skriv den del som gäller det här.`;
}

/** Gransen 0 < bidrag ≤ betalt (CLAUDE.md). Null nar beloppet gar bra. */
export function bidragetsFel(bidrag: number | null, betalt: number, ni: boolean): string | null {
  if (bidrag === null || bidrag <= 0) return bidragMasteAnges(ni);
  return bidrag > betalt ? bidragOverBetaltFel(betalt, ni) : null;
}
