// Texterna for en sald bostad (docs/design.md, "En såld bostad" under
// "Översikten, ny form", och "Utan kvitton säger den klara deklarationen att
// 0 kr är rätt", beslutade 2026-12-15). Proven laser dem ur design.md.

/** Primarknappen i slutforsaljningens deklarationskort, med fragor kvar. */
export const SVARA_PA_FRAGORNA = "Svara på frågorna";

/** Kortet i forstaskarmens stalle, for en sald bostad utan kvitton. */
export function ingaKvittonRubrik(adress: string): string {
  return `Inga kvitton på ${adress}`;
}
export const INGA_KVITTON_RAD =
  "Har du inte gjort något med bostaden är 0 kr i förbättringar rätt, och deklarationen kan bli klar ändå.";

/** Under forbattringstalen i en klar deklaration, nar bostaden saknar kvitton. */
export const INGA_FORBATTRINGAR = "Inga förbättringar registrerade, så 0 kr är rätt.";
