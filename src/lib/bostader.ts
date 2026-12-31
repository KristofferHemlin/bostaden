// Hennes bostader som en lista (docs/design.md, "Att lägga till en bostad",
// beslutat 2026-12-14): ordningen i vaxlaren och kortet "Dina bostäder",
// jamforelsen som sager att en adress redan ar hennes, och vagen tillbaka fran
// formularet for en ny bostad. Ren modul utan "use client" och utan
// databasen, sa att bade servern och klienten laser samma regler.

import { flikForSokvag, FLIKAR_TILLBAKA, type FlikTillbaka } from "@/lib/installningar-fran";

/** En rad i vaxlaren: adress och upplatelseform, och datumet om den ar sald. */
export interface Bostadsval {
  id: string;
  namn: string;
  upplatelseform: "bostadsratt" | "fastighet";
  /** "YYYY-MM-DD" nar bostaden ar sald, annars null. */
  saldDatum: string | null;
  /** Har lasaren nagot att deklarera har: bostaden ar sald, eller hon har salt
   *  en andel av den. Avgor om fliken Underlag finns (docs/design.md,
   *  "Fliken Underlag"). */
  harForsaljning: boolean;
}

/**
 * De osalda i den ordning de kom (aldsta medlemskapet forst), och de salda
 * sist i samma ordning. Sorterar inte om i ovrigt – listan kommer ordnad fran
 * hamtaAktivBostad.
 */
export function ordnaBostader<B extends { saldDatum: string | null }>(bostader: readonly B[]): B[] {
  return [...bostader.filter((b) => b.saldDatum === null), ...bostader.filter((b) => b.saldDatum !== null)];
}

/** Har hon en bostad, utover `utom`, som inte ar sald? */
export function harOsaldBostadUtom(bostader: readonly { id: string; saldDatum: string | null }[], utom: string): boolean {
  return bostader.some((b) => b.id !== utom && b.saldDatum === null);
}

/**
 * Adressens jamforbara form: delen fore forsta kommatecknet, utan versaler och
 * mellanslag. "Storgatan 4 B, Uppsala" och "storgatan 4b" ar alltsa samma.
 * Bara for att kanna igen hennes egna bostader – aldrig nagon annans.
 */
export function jamforbarAdress(adress: string): string {
  return adress.normalize("NFC").split(",")[0].toLowerCase().replace(/\s+/g, "");
}

export interface EgenBostad {
  id: string;
  /** Namnet hon ser i toppraden. */
  namn: string;
  adress: string;
  /** Googles id for platsen, eller tom strang. */
  platsId: string;
}

/** Den av hennes bostader som adressen redan ar, eller null. */
export function redanEgenBostad<B extends EgenBostad>(
  ny: { adress: string; platsId: string },
  egna: readonly B[],
): B | null {
  const adress = jamforbarAdress(ny.adress);
  const platsId = ny.platsId.trim();
  return (
    egna.find(
      (b) =>
        (platsId !== "" && b.platsId.trim() === platsId) ||
        (adress !== "" && jamforbarAdress(b.adress) === adress),
    ) ?? null
  );
}

/** Varifran hon kom till formularet: en flik, eller installningarna. */
export type NyBostadFran = FlikTillbaka | "installningar";

/** Adressen till formularet fran en sokvag, med ?fran= nar den har en vag tillbaka. */
export function nyBostadHref(sokvag: string): string {
  if (sokvag === "/installningar" || sokvag.startsWith("/installningar/")) return "/bostader/ny?fran=installningar";
  const flik = flikForSokvag(sokvag);
  return flik ? `/bostader/ny?fran=${flik}` : "/bostader/ny";
}

/** Dit Avbryt leder. Bara kanda varden – allt annat ar oversikten. */
export function avbrytFranNyBostad(fran: string | undefined): string {
  if (fran === "installningar") return "/installningar";
  if (fran && Object.hasOwn(FLIKAR_TILLBAKA, fran)) return FLIKAR_TILLBAKA[fran as FlikTillbaka].href;
  return "/";
}

/** Rubriken i rutan nar adressen redan ar en av hennes bostader – och
 *  serverns mening vid adressfaltet nar den anda skickas. */
export function redanDinText(namn: string): string {
  return `Du har redan ${namn}`;
}

/** Nar servern vagrar ta bort en bostad (docs/design.md, "Att lägga till en bostad"). */
export const TA_BORT_VAGRAR =
  "Bostaden går inte att ta bort: den har kvitton, någon annan har tillgång eller den är din enda bostad.";

// Ovriga lydelser (docs/design.md, "Att lägga till en bostad"). Proven laser
// den vantade texten ur design.md, aldrig harifran.

export const NY_BOSTAD_RUBRIK = "Lägg upp din nya bostad";
export const NY_BOSTAD_SIDTITEL = "Ny bostad";
export const NY_BOSTAD_HJALP =
  "Bor du med någon som redan lagt upp bostaden? Be dem bjuda in dig i stället, så delar ni samma arkiv.";

/** Raden under rubriken, med den bostad som ar aktiv nar formularet oppnas. */
export function nyBostadUnderrad(adress: string): string {
  return `Den får egna kvitton och ett eget underlag. ${adress} ligger kvar, och du byter mellan dem genom att trycka på adressen högst upp.`;
}

export const REDAN_DIN_RAD = "Den finns i dina bostäder. Vill du byta till den i stället?";
export function bytTillText(namn: string): string {
  return `Byt till ${namn} →`;
}

/** Den grona raden pa oversikten efter sparandet. */
export function tillagdText(ny: string, tidigare: string): string {
  return `${ny} är tillagd. ${tidigare} når du genom att trycka på adressen högst upp.`;
}

export const TA_BORT_RAD = "Ta bort bostaden för alltid";
export const TA_BORT_UNDERRAD = "Går bara medan den saknar kvitton och ingen annan har tillgång.";
export function taBortRubrik(adress: string): string {
  return `Ta bort ${adress} för alltid?`;
}
export function taBortText(annan: string): string {
  return `Det går inte att ångra. Bostaden och allt du fyllt i om den försvinner för alltid, och den går inte att få tillbaka. Du kommer tillbaka till ${annan}.`;
}
export const TA_BORT_SVAR = "Ta bort för alltid";

export const NY_BOSTAD_FRAGA = "Har du köpt en ny bostad?";
export const NY_BOSTAD_FRAGA_RAD = "Lägg till den, så får den ett eget arkiv.";

export const DINA_BOSTADER = "Dina bostäder";
export const VISAS_NU = "visas nu";
