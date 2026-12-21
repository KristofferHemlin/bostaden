// Kvittona i hogar (designforslaget "Hela resan", 2026-12-21, beslutat av
// Kristoffer samma dag): vid forsaljningen lagger hon kvittona i hogar i
// stallet for att skapa projekt. Projektet ligger kvar i databasen som den
// dolda ladan svaren sparas i – ett per kvitto eller per grupp hon svarar
// for pa en gang – och hogen lagras inte, den harleds ur svaren.
//
// Ren: ingenting har raknar ett belopp. Talen kommer ur samma berakning som
// forut, eftersom ett projekt skapat fran en hog ar ett projekt som vilket
// annat.

import type { Atgardstyp } from "@/doman/typer";

/** Slutforsaljningens hogar, dit sorteringen leder tillbaka. */
export const HOGARNAS_ADRESS = "/export/hogar";

export type Hog = "forbattring" | "delvis" | "reparation" | "vantar";

/** Hogen ett projekt ligger i, harledd ur fragetradets svar. "vantar" ar ett
 *  projekt utan svar – det finns inte i produktionen, men kan uppsta. */
export function hogFor(p: { atgardstyp: Atgardstyp | null; battre_kvalitet: boolean | null }): Hog {
  if (p.atgardstyp === null) return "vantar";
  if (p.atgardstyp !== "utbytt") return "forbattring";
  return p.battre_kvalitet === true ? "delvis" : "reparation";
}

export const HOGENS_NAMN: Record<Hog, string> = {
  forbattring: "Förbättring",
  delvis: "Förbättring och reparation",
  reparation: "Reparation",
  vantar: "Väntar på svar",
};

/** Hur hogarna listas: forbattringar forst, som ruta 4 fore ruta 5. */
export const HOGARNAS_ORDNING: Hog[] = ["forbattring", "delvis", "reparation", "vantar"];

/** Rubrikens langsta langd, sa att en lang anteckning inte blir ett namn som
 *  bryter listan. */
const MAX_NAMN = 80;

/**
 * Det dolda projektets namn, ur kvittona hon valde (designforslaget, avsnittet
 * Datamodellen): kvittonas gemensamma "Vad gällde det?", annars det forsta
 * kvittots, annars leverantoren, annars "Kvitton". Namnet visas bara som
 * rubrik dar en hog listas; det avgor inget tal.
 */
export function namnForHog(kvitton: readonly { anteckning: string | null; leverantor: string | null }[]): string {
  const rensa = (s: string | null) => (s ?? "").trim().replace(/\s+/g, " ");
  const anteckningar = kvitton.map((k) => rensa(k.anteckning)).filter((s) => s !== "");
  const gemensam =
    anteckningar.length === kvitton.length && anteckningar.length > 0 && anteckningar.every((a) => a === anteckningar[0])
      ? anteckningar[0]
      : null;
  const namn =
    gemensam ??
    anteckningar[0] ??
    kvitton.map((k) => rensa(k.leverantor)).find((s) => s !== "") ??
    "Kvitton";
  return namn.length > MAX_NAMN ? `${namn.slice(0, MAX_NAMN - 1).trimEnd()}…` : namn;
}
