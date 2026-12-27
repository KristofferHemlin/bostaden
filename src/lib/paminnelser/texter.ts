// Texterna kring paminnelserna, ordagrant ur designforslaget som Kristoffer
// godkande 2026-12-27. Det hon laser nar hon sager ja ar hennes samtycke:
// andras en av FRAGANS eller INSTALLNINGARNAS texter ska TEXTVERSION andras
// med den, sa att det gar att se vilken text var och en sa ja till. Provat i
// tester/paminnelser-flodet.test.ts.

export const TEXTVERSION = "2026-12-27";

export const FRAGA_RUBRIK = "Ska vi påminna dig?";
export const FRAGA_RUBRIK_EFTER_KVITTO = "Ska vi påminna dig om nästa?";
export const FRAGA_RUBRIK_FRAN_MEJLET = "Vill du ha påminnelser framöver?";
export const FRAGA_RAD = "Så att du inte missar avdrag den dag du säljer. Välj när det passar dig.";
export const FRAGA_JA = "Ja, påminn mig";
export const FRAGA_INGEN_VALD = "Välj minst en årstid";
export const FRAGA_HOPPA_OVER = "Hoppa över";
export const FRAGA_NEJ = "Nej tack";
export const FRAGA_FINSTILT =
  "Du får påminnelser, råd om bostaden och nyheter från Kvittobo via mejl. Vi hör också av oss vid annat som rör din bostad, till exempel när den är såld och ska deklareras. Stäng av när du vill.";

export const KLAR_KNAPP = "Klar";
export const NEJ_RUBRIK = "Då mejlar vi inte";
export const NEJ_RAD = "Ändrar du dig finns påminnelserna under Inställningar.";
export const SVARET_SPARADES_INTE = "Svaret sparades inte. Försök igen om en stund.";

/** "April" -> "Då hörs vi i april". */
export function jaRubrik(manad: string): string {
  return `Då hörs vi i ${manad.toLowerCase()}`;
}
export function jaRad(manad: string): string {
  return `Första påminnelsen kommer i ${manad.toLowerCase()}. Du ändrar när som helst under Inställningar.`;
}
export function valkomstRadMedPaminnelse(manad: string): string {
  return `Bostaden är sparad, och första påminnelsen kommer i ${manad.toLowerCase()}. Börja med kvittot du har närmast till hands.`;
}

/** Raden under villkoren dar kontot skapas. Utan den skickas inget Kom igång. */
export const KOM_IGANG_UPPLYSNING = "Vi kan mejla dig hjälp att komma igång.";

export const INSTALLNING_TITEL = "Påminnelser, råd och nyheter";
export const INSTALLNING_UNDER = "Via mejl";
export const INSTALLNING_PA =
  "Vi hör också av oss vid annat som rör din bostad, till exempel när den är såld och ska deklareras.";
export const INSTALLNING_AV = "Avstängt. Mejl om lösenord och inbjudningar kommer ändå.";

export const AVSTANGT_RUBRIK = "Påminnelserna är avstängda";
export const AVSTANGT_RAD =
  "Du får inga fler påminnelser, råd eller nyheter från oss. Mejl om lösenord och inbjudningar kommer ändå.";
export const AVSTANGT_ANGRA = "Ångrar du dig slår du på dem under Inställningar.";
export const AVSTANGT_KNAPP = "Till Kvittobo";
export const STANGER_AV = "Stänger av…";
export const AVSTANGNING_FEL_RUBRIK = "Påminnelserna är inte avstängda";
export const AVSTANGNING_FEL_RAD =
  "Något gick fel hos oss. Försök igen, eller stäng av dem under Inställningar när du är inloggad.";
export const AVSTANGNING_FORSOK_IGEN = "Försök igen";

export const DEKLARERA_RUBRIK = "Dags att deklarera bostaden du sålde";
export const DEKLARERA_RAD =
  "Försäljningen ska med i årets deklaration. Svara på några frågor, så får du fram talen du för in hos Skatteverket.";
export const DEKLARERA_OPPNA = "Öppna deklarationen";
export const DEKLARERA_REDAN_GJORT = "Det är redan gjort";
