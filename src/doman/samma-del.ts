// Samma del av bostaden gjord om mer an en gang (CLAUDE.md, "Samma
// byggnadsdel reparerad två gånger"). Bara den senaste utgiften far dras av;
// anvandaren markerar sjalv de tidigare gangerna, i en fraga vid
// forsaljningen. Nollan sjalv ligger i steg 3 (tillampaTidsgranser,
// src/doman/atgardsberakning.ts).
//
// Har avgors bara fragans tillstand. Kandidaterna ar projekten som fortfarande
// har ett reparationsunderlag efter steg 3 – RAKNAT UTAN markeringen sjalv,
// annars skulle varje markering andra kandidaterna och svaret se inaktuellt ut
// i samma ogonblick det gavs. Byggs av byggK6aExport, sa att urvalet ar
// exakt det berakningen gor.
//
// Markeringen ar gemensam, svaret ar var och ens (CLAUDE.md, 2026-12-05).
// Markeringen ligger pa projektet. Svaret sparas per delagare som de
// kandidater hon sag (medlemskap.samma_del_besvarad_for), och jamfors med
// dagens. Id:n, inte antal: det fangar en ny atgard ocksa nar en annan
// samtidigt fallit bort. En atgard som faller bort oppnar inte fragan
// (Kristoffer 2026-12-08). Nagon annans svar besvarar aldrig fragan for henne.
//
// Ett inaktuellt svar ar OFULLSTANDIGT, inte ogiltigt. Till skillnad fran den
// bekraftade andelen fortsatter markeringarna att galla: att en ny atgard
// tillkommit gor inte den gamla markeringen fel. Raderas den senare atgarden
// star den markerade kvar nollad tills fragan besvarats igen – for lagt, det
// ofarliga hallet – och upplysningen bar det.

import { BOSTADSDELAR, BOSTADSDEL_ETIKETT, type Bostadsdel } from "./bostadsdel";

export type SammaDelStatus =
  /** Inget svar kan andra ett tal: farre an tva kandidater och ingen
   *  markering som ligger kvar pa en av dem. Steget visas inte. */
  | "visas_inte"
  | "obesvarad"
  /** Besvarad, och ingen kandidat har tillkommit sedan dess. */
  | "aktuell"
  /** Besvarad, men en ny kandidat har tillkommit – eller bara markerade
   *  finns kvar. */
  | "andrad";

// Lasarens kandidater ar de hon agde nagot av (CLAUDE.md, "Detsamma gäller
// frågan om samma del av bostaden", 2026-12-05). Markeringar pa de andra
// staller inte fragan till henne.
export function sammaDelStatus({
  kandidater,
  markerade,
  besvaradFor,
}: {
  /** Lasarens projekt-id:n med reparationsunderlag kvar efter steg 3. */
  kandidater: readonly string[];
  /** Projekt-id:n som ar markerade som en tidigare gang. */
  markerade: readonly string[];
  /** Hennes kandidater nar hon senast svarade; tom nar hon aldrig svarat. */
  besvaradFor: readonly string[];
}): SammaDelStatus {
  // En markering som ligger kvar pa en kandidat nollar ett tal, och den ska
  // ga att ta bort aven nar bara en kandidat finns kvar – t.ex. nar den
  // senare atgarden raderats. Fragan kan da andra ett tal, och visas.
  const kvarliggandeMarkering = markerade.some((id) => kandidater.includes(id));
  if (kandidater.length < 2 && !kvarliggandeMarkering) return "visas_inte";
  if (besvaradFor.length === 0) return "obesvarad";
  // Beslutat av Kristoffer 2026-12-08: fragan oppnas bara nar en ny
  // reparation tillkommit, inte nar en fallit bort ur urvalet. Till dess
  // jamfordes mangderna exakt, sa ett kvitto som foll ur femarsfonstret
  // oppnade fragan igen.
  const svar = new Set(besvaradFor);
  const nyTillkommen = kandidater.some((id) => !svar.has(id));
  // Undantaget: ar varje kandidat som finns kvar markerad finns ingen
  // senaste gang kvar – ett svar sammaDelSvarsfel vagrar – och fragan maste
  // oppnas sa att markeringen gar att ta bort (CLAUDE.md, "varje tillstånd
  // appen kan hamna i ska ha en väg ut").
  const ingenSenasteKvar = kandidater.every((id) => markerade.includes(id));
  return nyTillkommen || ingenSenasteKvar ? "andrad" : "aktuell";
}

/**
 * De andra delagarnas svar som blir obesvarade av hennes: de som sag en
 * atgard vars markering hon andrade. Ett tal i deras deklaration har da
 * andrats av nagon annans svar (CLAUDE.md, "Markeringen är gemensam, svaret
 * är var och ens"). Returnerar deras id:n.
 */
export function andraSomBlirObesvarade({
  andra,
  andrade,
}: {
  andra: readonly { id: string; besvaradFor: readonly string[] }[];
  /** Projekt-id:n vars markering hennes svar andrade. */
  andrade: readonly string[];
}): string[] {
  return andra.filter((m) => m.besvaradFor.some((id) => andrade.includes(id))).map((m) => m.id);
}

/**
 * Provar ett svar mot dagens kandidater. Returnerar en mening vid fel, annars
 * null. Bara det som inte kan vara sant sparras:
 *  - ja utan nagon markering – svaret sager inget;
 *  - alla markerade – nagon av dem maste vara den senaste;
 *  - en markering utanfor kandidaterna – den kan inte andra nagot tal, och
 *    ar en begaran ingen sida skickar.
 */
export function sammaDelSvarsfel({
  ja,
  markerade,
  kandidater,
}: {
  ja: boolean;
  markerade: readonly string[];
  kandidater: readonly string[];
}): string | null {
  if (!ja) return null;
  if (markerade.length === 0) {
    return "Markera de tidigare gångerna, eller svara nej.";
  }
  if (markerade.some((id) => !kandidater.includes(id))) {
    return "Ett av arbetena går inte att markera längre. Ladda om sidan och svara igen.";
  }
  if (new Set(markerade).size >= kandidater.length) {
    return "Den senaste gången lämnar du omarkerad.";
  }
  return null;
}

/** Lydelserna, forslag 2 – pa prov sedan 2026-12-26 (Kristoffer: "Vi testar
 *  att kora forslag 2 så kan vi utvardera om det ar tydligt for
 *  anvandaren"). Ordet byggnadsdel anvands med flit inte – det ar
 *  Skatteverkets odefinierade term. */
export const SAMMA_DEL_RUBRIK = "Gjort om något?";
export const SAMMA_DEL_FRAGA = "Har du renoverat samma sak mer än en gång?";
export const SAMMA_DEL_HJALP =
  "Bara den senaste gången räknas. Har du gjort köket 2022 och igen 2025 räknas bara 2025.";
export const SAMMA_DEL_MARKERA = "Bocka för de äldre gångerna. Den senaste ska stå kvar.";
export const SAMMA_DEL_RAKNAS = "Räknas";
export const SAMMA_DEL_RAKNAS_INTE = "Räknas inte, gjordes om senare";
export const SAMMA_DEL_OVRIGA = "Övriga arbeten";
export const SAMMA_DEL_SKAL =
  "Samma del av bostaden gjordes om senare, och bara den senaste gången räknas.";
export const SAMMA_DEL_ANDRAD =
  "Arbetena med en reparationsdel har ändrats sedan du svarade. Stämmer svaret fortfarande?";
export const SAMMA_DEL_OBESVARAD =
  "Frågan om du gjort om samma del av bostaden mer än en gång är inte besvarad. Har du det räknas bara den senaste gången.";

/**
 * Ordnar fragans arbeten efter svaret pa "Vad rörde arbetet?" (docs/design.md,
 * "Det svaret får alltså göra en sak"): arbeten som rorde samma del star
 * tillsammans, overst, och resten under "Övriga arbeten". Appen sorterar,
 * hon avgor – grupperingen tar aldrig bort ett arbete, markerar inget och
 * staller ingen fraga av sig sjalv. Varje arbete star en gang.
 *
 * Ett arbete hamnar i den forsta delen, i delarnas ordning, som minst ett
 * annat ej placerat arbete ocksa rorde. Annat grupperar aldrig: tva svar
 * Annat sager inget om att de ror samma sak. Ett arbete utan svar hamnar
 * bland ovriga. Ordningen inom en grupp ar den givna (aldst forst).
 */
export function grupperaSammaDel<T extends { id: string; delar: readonly Bostadsdel[] }>(
  kandidater: readonly T[],
): { grupper: { del: Bostadsdel; rubrik: string; kandidater: T[] }[]; ovriga: T[] } {
  const placerade = new Set<string>();
  const grupper: { del: Bostadsdel; rubrik: string; kandidater: T[] }[] = [];
  for (const del of BOSTADSDELAR) {
    if (del === "ANNAT") continue;
    const med = kandidater.filter((k) => !placerade.has(k.id) && k.delar.includes(del));
    if (med.length < 2) continue;
    for (const k of med) placerade.add(k.id);
    grupper.push({ del, rubrik: BOSTADSDEL_ETIKETT[del], kandidater: med });
  }
  return { grupper, ovriga: kandidater.filter((k) => !placerade.has(k.id)) };
}
