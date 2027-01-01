/**
 * Dampad upplysning nar ett kvittos dokumentdatum ligger utanfor tiden
 * anvandaren agt bostaden (docs/design.md, "Kvittodatum utanfor innehavet").
 *
 * Provar MEDVETET dokumentdatum, inte betaldatumet – det avviker fran resten
 * av appen, dar betaldatum styr. Skalet ar att den vanligaste legitima
 * avvikelsen ar just en faktura for arbete utfort fore forsaljningen som
 * betalas efter den; en kontroll mot betaldatum skulle tanda notisen pa
 * fallet som ar korrekt.
 *
 * Granserna ar bostadens tva datum. `inkopsdatum` finns alltid.
 * `forsaljningsdatum` ar null fram till forsaljningen – da galler bara den
 * undre gransen.
 */

import { dateratForeTilltradet } from "@/doman/atgardsberakning";
import { idagISverige } from "@/lib/datum";

/** Kvittodatumets namn pa varje skarm (docs/design.md, "Datumen, sedan
 *  2026-12-21"): formularet, lasläget och andringsläget. Samma dag med tva
 *  namn ar tva varden for den som laser skarmen. */
export const KVITTODATUM_ETIKETT = "Datum på kvittot eller fakturan";

/** Hjalptexten under faltet, i formularet och i andringsläget. */
export const KVITTODATUM_HJALPTEXT = "Det avgör vilket år kvittot hör till.";

/** Ett kvitto daterat efter i dag (docs/design.md, "Kvittodatum utanför
 *  innehavet"): oftast ett feltypat ar. En upplysning, aldrig en sparr. */
export const FRAMTID_RUBRIK = "Datumet ligger i framtiden";
export const FRAMTID_RAD = "Kontrollera året.";
export function iFramtiden(datum: string, idag: string = idagISverige()): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(datum) && datum > idag;
}

export interface Innehavsgranser {
  /** ISO-datum ("YYYY-MM-DD"). */
  inkopsdatum: string;
  /** ISO-datum, eller null fram till forsaljningen – da finns ingen ovre grans. */
  forsaljningsdatum: string | null;
}

/**
 * Notistexten for ett dokumentdatum, eller null nar datumet ligger inom
 * innehavet (eller falten annu inte bildar ett komplett datum – `""`).
 */
export function kvittodatumNotis(
  dokumentdatum: string,
  granser: Innehavsgranser,
  /** Svaret pa "gjordes arbetet innan du salde?" (kostnad.arbete_fore_forsaljning).
   *  Besvarat sager notisen svaret (docs/design.md, Kristoffer 2026-12-27, fynd 17).
   *  Bara kvittots sida skickar det: svaret toms nar datumet andras. */
  arbeteForeForsaljning: boolean | null = null,
): string | null {
  if (dokumentdatum === "") return null;

  // Samma grans som berakningen (CLAUDE.md, steg 3). Foljden – att kvittot
  // inte raknas med – star i rutan vid sparandet, som inte gar att ga forbi.
  // Har ryms bara en rad: notisen tands medan anvandaren skriver, och den
  // reserverade ytan ar en rad hog (docs/design.md, "Följden står i rutan,
  // inte i notisen" och "Vad som får plats reserverad").
  if (dateratForeTilltradet(dokumentdatum, granser.inkopsdatum)) {
    return `Före köpet ${granser.inkopsdatum}. Kontrollera året.`;
  }

  if (
    granser.forsaljningsdatum !== null &&
    dokumentdatum > granser.forsaljningsdatum
  ) {
    if (arbeteForeForsaljning !== null) {
      return arbeteForeForsaljning
        ? `Datumet ligger efter försäljningen ${granser.forsaljningsdatum}. Du har svarat att arbetet gjordes innan, så kvittot räknas med.`
        : `Datumet ligger efter försäljningen ${granser.forsaljningsdatum}. Du har svarat att arbetet gjordes efter, så kvittot räknas inte med.`;
    }
    return `Datumet ligger efter försäljningen ${granser.forsaljningsdatum}. Det kan stämma – en faktura för arbete du gjorde innan räknas ändå.`;
  }

  return null;
}
