// Skarmens lydelser kring inbjudningsmejlet (docs/design.md,
// "Inbjudningsmejlet"). Har och inte i src/lib/inbjudningsmejl.ts, som laser
// databasen: de har behovs i klientkomponenter.
// tester/inbjudningsmejl-lydelser.test.ts laser dem ur designfilen.

export const INBJUDAN_SKAPAD = "Inbjudan är skapad";

export function mejlatTill(epost: string): string {
  return `Vi har mejlat länken till ${epost}.`;
}
export const SKRAPPOSTEN = "Hamnar mejlet inte i inkorgen kan det ligga i skräpposten.";
export const VISA_KODEN_FORTARE = "Sitter ni bredvid varandra går det fortare att visa koden.";

export const MEJLET_GICK_INTE = "Mejlet kunde inte skickas.";
export const SPARREN = "Inget mejl skickades den här gången.";
export const SPARREN_SKAL = "Bostaden har skickat fem inbjudningsmejl i dag.";
export const INBJUDAN_FINNS_ANDA = "Inbjudan finns ändå – visa koden eller skicka länken själv.";

/** Nar lanken visas igen. */
export function visasIgenMejlad(epost: string): string {
  return `Vi har mejlat länken till ${epost}. Du kan också visa koden eller skicka länken själv.`;
}
export function visasIgenInteMejlad(epost: string): string {
  return `Visa koden för ${epost}, eller skicka länken själv.`;
}

/** Oversiktens rad under "Inbjudan till x väntar på svar". */
export const OVERSIKT_MEJLAD = "Vi har mejlat länken – du kan också visa koden eller skicka den själv.";
export const OVERSIKT_INTE_MEJLAD = "Inget mejl har gått fram – visa koden eller skicka länken själv.";
