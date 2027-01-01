// Lydelserna for fliken Underlag och valet av deklarationsforslag
// (docs/design.md, "Fliken Underlag" och "Deklarationsförslaget", beslutade av
// Kristoffer 2026-12-31). En kalla i koden; tester/underlag-lydelser.test.ts
// haller dem lika med designfilen. Ren modul: bade klient och server laser den.

import type { Blankettnamn } from "@/doman/blankett";
import { formateraKronor } from "@/lib/format";

export const UNDERLAG = "Underlag";

// Oversiktens rad medan bostaden ar osald, och "Markera som såld".
export const HAR_DU_SALT = "Har du sålt bostaden?";
export const HAR_DU_SALT_RAD = "Markera den som såld, så samlar vi underlaget.";
export const KONTRAKTSDATUM_FALT = "Försäljningsdatum enligt köpekontraktet";
export const OVERSIKT = "Översikt";

// Underlagets sida.
export const SALD_RAD = "Bostaden är markerad som såld. Allt du har sparat finns kvar.";
export function saltTill(kopare: string): string {
  return `Till ${kopare}`;
}
export const KOPT = "Köpt";
export const SALT = "Såld";
export const ANDELEN_SALD = "Andelen såld";
export const LAGG_TILL_PRISET = "Lägg till priset";
export const KVITTON_OCH_FAKTUROR = "Kvitton och fakturor";
export const VISA_ALLA_KVITTON = "Visa alla";
export const TOTALT = "Totalt";
export const UTAN_DATUM = "Utan datum";
export const INGA_KVITTON_RAD = "Inga kvitton. Då finns bara köpet och försäljningen i underlaget.";
export function antalKvitton(n: number): string {
  return `${n} ${n === 1 ? "kvitto" : "kvitton"}`;
}
/** Kvitton som ar sparade men inte ingar i summan. */
export function inteMedRad(antal: number): string {
  return `${antalKvitton(antal)} räknas inte med`;
}
export function utanBeloppRad(antal: number): string {
  return `${antalKvitton(antal)} saknar belopp och är inte med i summan.`;
}
export const FYLL_I = "Fyll i";
/** Kvitton daterade efter forsaljningen dar fragan om arbetet ar obesvarad. */
export function dateratEfterRad(antal: number): string {
  return `${dateradeEfter(antal)}. ${avdragOmFore(antal)}`;
}
/** Raden att trycka pa nar de ar flera. */
export function dateradeEfter(antal: number): string {
  return antal === 1 ? "1 kvitto är daterat efter försäljningen" : `${antal} kvitton är daterade efter försäljningen`;
}
export function avdragOmFore(antal: number): string {
  return `${antal === 1 ? "Det" : "De"} är med i summan, men ger bara avdrag om arbetet gjordes före försäljningen.`;
}
/** Efter kvittots namn och belopp, som ar lanken till det. */
export function efterNamnet(): string {
  return `, är daterat efter försäljningen. ${avdragOmFore(1)}`;
}
export const GALLER_HELA_BOSTADEN = "Kostnaderna gäller hela bostaden, inte bara din andel.";
export function koptInSigRad(datum: string): string {
  return `Kvitton från före ditt köp ${datum} är inte med.`;
}
export const LADDA_NER = "Ladda ner underlaget";
export const FORBEREDER = "Förbereder…";
export function hamtarFil(klara: number, totalt: number): string {
  return `Hämtar fil ${klara} av ${totalt}…`;
}
export const PACKAR = "Packar filen…";
export const FORSOK_IGEN = "Försök igen";
export function filerSaknas(saknade: number, totalt: number): string {
  if (totalt === 1) return "Filen kunde inte hämtas, så ingenting laddades ner.";
  return `${saknade} av ${totalt} filer kunde inte hämtas, så ingenting laddades ner.`;
}
export const BYTT_BOSTAD = "Du har bytt bostad i en annan flik. Ladda om sidan.";
export const KUNDE_INTE_LADDAS_NER = "Underlaget kunde inte laddas ner. Försök igen om en liten stund.";
export const NADDE_INTE_SERVERN = "Det gick inte att nå servern. Försök igen.";

// Efter nedladdningen.
export const NEDLADDAT = "Underlaget är nedladdat.";
export const I_FILEN = "Det här finns i filen";
export const SAMMANSTALLNING = "Sammanställning";
export const SAMMANSTALLNING_RAD = "En pdf med köp, försäljning och alla kostnader";
export function filernaRad(antal: number): string {
  return antal === 1 ? "1 fil" : `${antal} filer, sorterade per år`;
}
export const INTE_RAKNAT = "Vi har inte räknat ut vad du får dra av.";
export const SPARA_FILEN = "Spara filen. Du kan behöva visa kvittona om Skatteverket frågar.";
export const LADDA_NER_IGEN = "Ladda ner igen";

// Deklarationsforslaget.
/** Knappen fran en fragesida till fragorna och beloppen. */
export const TILL_FORSLAGET = "Till deklarationsförslaget";
export const DEKLARATIONSFORSLAG = "Deklarationsförslag";
export const BETA = "Beta";
export const FA_ETT_FORSLAG = "Få ett deklarationsförslag";
export const FA_ETT_FORSLAG_RAD =
  "Sortera kvittona och svara på några frågor, så räknar vi fram beloppen. Du kan börja när du vill.";
export const FA_ETT_FORSLAG_RAD_UTAN_KVITTON =
  "Svara på några frågor, så räknar vi fram beloppen. Du kan börja när du vill.";
export const KOM_IGANG = "Kom igång";
export const DITT_FORSLAG = "Ditt deklarationsförslag";
export const SVAREN_SPARADE = "Dina svar är sparade.";
export const SVAREN_SPARADE_AVSLUTAT = "Dina svar är sparade. Du kan fortsätta när du vill.";
export const REDAN_DEKLARERAD_RAD = "Du har svarat att försäljningen redan är deklarerad.";
export const ANDRA_SVARET = "Ändra svaret";
export const FORTSATT = "Fortsätt";
export const FORSLAGET_KLART_RAD = "Alla frågor är besvarade.";
export const VISA_BELOPPEN = "Visa beloppen";
export const PA_ANNAT_SATT = "Jag deklarerar på annat sätt";
export const FORTSATT_MED_FORSLAGET = "Fortsätt med deklarationsförslaget";
/** Raden under forsaljningens namn, nar hon har flera. */
export const FORTSATT_SPARADE = `Fortsätt med förslaget. ${SVAREN_SPARADE}`;

// Sidan fore forslaget.
export const SA_GAR_DET_TILL = "Så går det till";
export function saGarDetTill(blankett: Blankettnamn, harKvitton = true): string[] {
  return [
    ...(harKvitton ? ["Du sorterar kvittona och svarar på vad som gjordes."] : []),
    "Du svarar på frågor om köpet och försäljningen.",
    `Du får beloppen för köpet, försäljningen och förbättringarna på ${blankett}.`,
  ];
}
export const BYGGER_PA_DINA_SVAR =
  "Beloppen bygger på dina svar. Kontrollera dem mot Skatteverket innan du deklarerar.";
export const BORJA = "Börja";
export const KAN_AVBRYTA = "Du kan avbryta när du vill. Svaren sparas.";
export const KONTROLLERA_BELOPPEN = "Kontrollera beloppen mot Skatteverket innan du deklarerar.";

// Sorteringen och fragorna.
export const VILKA_HOR_IHOP = "Vilka hör ihop?";
export const VILKA_HOR_IHOP_RAD = "Välj kvitton från samma arbete, så svarar du bara en gång.";
export function svaraForKvitton(n: number): string {
  return `Svara för ${antalKvitton(n)}`;
}
export const VALJ_KVITTON = "Välj kvitton";
export function vadSaldesDenFor(ar: number | null): string {
  return ar === null ? "Vad såldes bostaden för?" : `Vad såldes bostaden för ${ar}?`;
}
export const SEDAN_FRAGAR_VI_OM = "Sedan frågar vi om";
