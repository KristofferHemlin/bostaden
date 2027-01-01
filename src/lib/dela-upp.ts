// Vagen till "Dela upp kvittot" fran sorteringen, och tillbaka (docs/design.md,
// "En faktura för flera arbeten", Kristoffer 2027-01-01).

import { formateraKronor } from "@/lib/format";
import { HOGARNAS_ADRESS } from "@/lib/hogar";

/** Lanken under den forsta fragan i sorteringen. */
export const DELA_UPP_LANK = "Gällde kvittot flera saker? Dela upp det";

/** `hogarna`: dit hon kommer nar delarna ar sparade – listan "Vilka hör ihop?"
 *  eller fragorna hon kom fran. */
export function delaUppAdress(kostnadId: string, hogarna: string): string {
  return `/kostnad/${kostnadId}/dela?sortera=${encodeURIComponent(hogarna)}`;
}

/** Avbryt: till fragorna for kvittot hon kom fran. */
export function sorteringTillbaka(kostnadId: string, hogarna: string): string {
  return `${HOGARNAS_ADRESS}/svara?k=${kostnadId}&tillbaka=${encodeURIComponent(hogarna)}`;
}

/**
 * Efter delningen: till listan "Vilka hör ihop?", dar delarna ar egna rader.
 * Kom hon fran en fraga om kvittot finns delarna inte i fragan i taget, och
 * da ar det forsaljningens lista som galler.
 */
export function efterDelningen(hogarna: string): string {
  const m = /^\/export\/(?:svara|underlag)\/([^?]+)/.exec(hogarna) ?? /^\/export\/delforsaljning\/([^?]+)/.exec(hogarna);
  if (hogarna.startsWith("/export/")) {
    return m && m[1] !== "forsaljning" ? `${HOGARNAS_ADRESS}/${m[1]}/valj` : `${HOGARNAS_ADRESS}/valj`;
  }
  if (hogarna.startsWith(HOGARNAS_ADRESS) && !hogarna.endsWith("/valj")) return `${hogarna}/valj`;
  return hogarna;
}

/** Raden nar delarna gar ihop. */
export const DELARNA_GAR_IHOP = "Delarna går ihop med totalbeloppet.";
/** Raden nar nagot aterstar. */
export function kvarAttFordela(oren: number): string {
  return oren > 0 ? `${formateraKronor(oren)} kvar att fördela` : `${formateraKronor(-oren)} för mycket`;
}

const ORDNING = ["första", "andra", "tredje", "fjärde", "femte", "sjätte", "sjunde", "åttonde", "nionde", "tionde"];

/** Faltets fraga per del: "Vad gällde den första delen?". */
export function delensFraga(index: number): string {
  return index < ORDNING.length ? `Vad gällde den ${ORDNING[index]} delen?` : `Vad gällde del ${index + 1}?`;
}
