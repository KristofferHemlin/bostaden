// Lydelserna for bostadsrattens resultat, och startsidans deklarationskort
// (docs/design.md, "Föreningens tal" och "Startsidans kort för deklarationer").
// En kalla i koden; provet tester/foreningstal-lydelser.test.ts haller dem
// lika med designfilen.
//
// Appen fragar inte efter foreningens tal sedan 2026-12-11 (CLAUDE.md,
// "Bostadsrättens föreningstal"): foreningen lamnar dem i KU55 och Skatteverket
// forifyller dem. Resultatraden for en bostadsratt ar darfor fore dem.

export const RESULTAT_VINST_BOSTADSRATT = "Vinst före föreningens tal";
export const RESULTAT_FORLUST_BOSTADSRATT = "Förlust före föreningens tal";
export const UNDER_KORTET_BOSTADSRATT =
  "Skatteverket räknar också med kapitaltillskott och inre reparationsfond. Föreningen lämnar dem i sin kontrolluppgift, och de står förifyllda i e-tjänsten. Därför kan resultatet där skilja sig från den här. Kontrollera att de står där – saknas de, be föreningen om beloppen.";
export const STARTSIDAN_UNDERRAD = "Beloppen räknas fram när frågorna är besvarade.";
export const STARTSIDAN_ALLA = "Alla frågor";
