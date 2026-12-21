// Arket "Det här ändras om du sparar" (designforslaget "Hela resan", F7–F8,
// beslutat av Kristoffer 2026-12-21): nar hon andrar svaren for en hog som
// redan ar besvarad sager appen, innan hon sparar, vad som foljer – vilken hog
// kvittona hamnar i och vilka svar som tas bort eller inte langre anvands.
//
// Varje rad beskriver vad redigeraProjekt (src/app/projekt/actions.ts) gor
// med svaret, inget annat: arket far aldrig lova nagot sparandet inte haller.
// Det namner inga avdragsbelopp, bara kvittonas kronor (CLAUDE.md, "Beskedet
// säger vad kvittona är värda, inte vad avdraget blir").

import type { Atgardstyp } from "@/doman/typer";
import { formateraKronor } from "@/lib/format";
import { HOGENS_NAMN, hogFor } from "@/lib/hogar";

export const ARKETS_RUBRIK = "Det här ändras om du sparar";
export const SPARA_ANDRINGEN = "Spara ändringen";
export const BEHALL_SOM_DET_VAR = "Behåll som det var";

export interface Svarslage {
  atgardstyp: Atgardstyp | null;
  battre_kvalitet: boolean | null;
  /** Oren. */
  merkostnad: number | null;
  skick_forvarv: number | null;
}

/**
 * Raderna i arket, tomma nar ingenting foljer av andringen – da sparas den
 * utan ark.
 *
 * - Byter kvittona hog: projektets belopp, i kronor fore ROT, och fran vilken
 *   hog till vilken.
 * - Ett sparat svar om merkostnaden eller skicket vid kopet som de nya svaren
 *   inte har plats for: det tas bort, som redigeraProjekt gor. Utan belopp
 *   lamnas merkostnaden orord, och da sags inget om den.
 * - Skicket vid forsaljningen for en atgard som inte langre ar ett byte: det
 *   star kvar men anvands inte, eftersom redigeraProjekt bara skriver det for
 *   ett byte.
 */
export function andringarVidSparande({
  fore,
  efter,
  belopp,
  skickForsaljning,
}: {
  fore: Svarslage;
  efter: Svarslage;
  /** Projektets belopp i oren, fore ROT. */
  belopp: number;
  /** Det sparade skicket vid forsaljningen, null utan svar eller fore
   *  forsaljningen. */
  skickForsaljning: number | null;
}): string[] {
  // Ett projekt utan svar far sitt forsta svar, inte en andring.
  if (fore.atgardstyp === null) return [];
  const rader: string[] = [];
  const hogFore = hogFor(fore);
  const hogEfter = hogFor(efter);
  if (hogFore !== hogEfter && hogEfter !== "vantar") {
    rader.push(`Projektets kvitton, ${formateraKronor(belopp)}, flyttar från ${HOGENS_NAMN[hogFore]} till ${HOGENS_NAMN[hogEfter]}.`);
  }
  const merkostnadOrord = belopp === 0 && efter.battre_kvalitet === true;
  if (fore.merkostnad !== null && efter.merkostnad === null && !merkostnadOrord) {
    rader.push(`Merkostnaden: ditt svar ${formateraKronor(fore.merkostnad)} tas bort.`);
  }
  if (fore.skick_forvarv !== null && efter.skick_forvarv === null) {
    rader.push(`Skicket vid köpet: ditt svar ${fore.skick_forvarv} tas bort.`);
  }
  if (skickForsaljning !== null && fore.atgardstyp === "utbytt" && efter.atgardstyp !== "utbytt") {
    rader.push(
      `Skicket när du sålde används inte längre. Ditt svar ${skickForsaljning} står kvar ifall du ändrar tillbaka.`,
    );
  }
  return rader;
}
