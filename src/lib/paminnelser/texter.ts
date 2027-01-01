// Texterna kring paminnelserna, ordagrant ur designforslaget som Kristoffer
// godkande 2026-12-27. Det hon laser nar hon sager ja ar hennes samtycke:
// andras en av FRAGANS eller INSTALLNINGARNAS texter ska TEXTVERSION andras
// med den, sa att det gar att se vilken text var och en sa ja till. Provat i
// tester/paminnelser-flodet.test.ts.

export const TEXTVERSION = "2026-12-27b";

export const FRAGA_RUBRIK = "Får vi mejla dig?";
export const FRAGA_RAD = "Så att du inte missar avdrag den dag du säljer.";
/** Allt ett ja galler, synligt ovanfor knappen och inte bara i det finstilta. */
export const FRAGA_INNEHALL = [
  { rubrik: "Påminnelser och råd", rad: "Fyra gånger om året" },
  { rubrik: "Nyheter och erbjudanden", rad: "Från Kvittobo, när det händer något nytt" },
] as const;
export const FRAGA_JA = "Ja, mejla mig";
export const FRAGA_NEJ = "Nej tack";
export const FRAGA_FINSTILT = "Vi hör också av oss när bostaden är såld och ska deklareras. Stäng av när du vill.";
export const SVARET_SPARADES_INTE = "Svaret sparades inte. Försök igen om en stund.";

export const INSTALLNING_TITEL = "Mejl från Kvittobo";
export const INSTALLNING_UNDER = "Påminnelser, råd, nyheter och erbjudanden";
export const INSTALLNING_RAD = "Mejl om lösenord och inbjudningar kommer alltid.";

export const AVSTANGT_RUBRIK = "Mejlen är avstängda";
export const AVSTANGT_RAD =
  "Du får inga fler påminnelser, råd, nyheter eller erbjudanden från oss. Mejl om lösenord och inbjudningar kommer ändå.";
export const AVSTANGT_ANGRA = "Ångrar du dig slår du på dem under Inställningar.";
export const AVSTANGT_KNAPP = "Till Kvittobo";
export const STANGER_AV = "Stänger av…";
export const AVSTANGNING_FEL_RUBRIK = "Mejlen är inte avstängda";
export const AVSTANGNING_FEL_RAD =
  "Något gick fel hos oss. Försök igen, eller stäng av dem under Inställningar när du är inloggad.";
export const AVSTANGNING_FORSOK_IGEN = "Försök igen";

export const DEKLARERA_RUBRIK = "Dags att deklarera bostaden du sålde";
export const DEKLARERA_RAD =
  "Försäljningen ska med i årets deklaration. Det du har sparat finns samlat i Kvittobo.";
export const DEKLARERA_TVA_VAGAR =
  "Deklarerar du själv laddar du ner underlaget. Vill du ha ett deklarationsförslag kan du få det också.";
export const DEKLARERA_OPPNA = "Öppna underlaget";

// Kortet pa oversikten star fran forsaljningen tills hon valt (beslutat av
// Kristoffer 2027-01-01), inte mellan tva datum. Darfor sager det nar
// forsaljningen deklareras i stallet for "Dags att".
export const DEKLARERAKORT_RUBRIK = "Bostaden du sålde ska deklareras";
/** adress: bara nar det inte ar bostaden hon har oppen. */
export function deklarerakortetsRad(adress: string | null, saldAr: number): string {
  return `${adress ?? "Försäljningen"} deklareras våren ${saldAr + 1}. Allt du har sparat finns samlat i Kvittobo.`;
}
