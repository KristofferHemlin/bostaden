// Vilka sokvagar som far visas utan session (src/lib/supabase/middleware.ts).
//
// "/" ar oskyddad men bara EXAKT – som prefix skulle den slappa igenom varenda
// sida. Pa "/" avgor sidan sjalv vad som visas: landningssidan utan session,
// startskarmen med (docs/design.md, Landningssidan).

// "/inbjudan" – sidan bakom QR-koden ska ga att oppna utan konto; den visar
// vem inbjudan kommer fran innan den ber om nagot (docs/design.md, "Att bjuda
// in en delagare"). Att losa in kraver anda inloggning med ratt adress.
// "/losenord" – den som glomt sitt losenord har per definition ingen session.
// "/guider" – de publika guiderna (src/innehall/guider.ts), skrivna for sokmotorer.
// "/avstangning" – den som vill sluta fa paminnelser ska inte behova logga in;
// nyckeln i lanken stanger bara av dem (src/app/avstangning).
// "/till" – lankarna i paminnelsemejlen: raknar klicket och leder vidare till en
// sida som sjalv kraver inloggning (src/app/till).
const OSKYDDADE_PREFIX = ["/avstangning", "/login", "/auth", "/registrera", "/integritetspolicy", "/villkor", "/inbjudan", "/losenord", "/guider", "/till"];
// "/paminnelser" – lanken "Välj när" i mejlet Kom igång: den leder sjalv till
// inloggningen och minns arendet (src/app/paminnelser/route.ts).
// "/mejl/…" – anropas av Vercels schema och av Resend, aldrig av en anvandare.
// Var och en provar sin egen hemlighet.
const OSKYDDADE_EXAKTA = ["/", "/paminnelser", "/mejl/utskick", "/mejl/resend"];

export function arOskyddadSokvag(sokvag: string): boolean {
  if (OSKYDDADE_EXAKTA.includes(sokvag)) return true;
  return OSKYDDADE_PREFIX.some(
    (p) => sokvag === p || sokvag.startsWith(`${p}/`),
  );
}

/**
 * Sidor som bara har en uppgift for den som INTE ar inloggad. En inloggad
 * anvandare som nar dem skickas till oversikten (docs/design.md, "Sidan finns
 * inte, och när något gick fel"): uppmatt 2026-10-02 renderade /login en helt
 * tom sida for en inloggad anvandare, och en vit skarm sager varken vad som
 * hant eller vad man kan gora.
 */
export function arBaraForUtloggade(sokvag: string): boolean {
  return sokvag === "/login" || sokvag.startsWith("/login/");
}
