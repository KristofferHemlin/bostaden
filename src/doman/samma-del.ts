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

/**
 * Svar som oppnas igen nar ett kvittos datum andras eller ett kvitto flyttas
 * in i eller ut ur ett arbete (CLAUDE.md, beslutat av Kristoffer 2026-12-29):
 * ordningen mellan tva ganger kan ha vant, och markeringen ligga pa den
 * senare. Galler den som svarat for nagot av arbetena, nar minst ett av de
 * arbeten hon svarat for ar markerat. Returnerar hennes nya lista – utan de
 * andrade arbetena, sa att fragan ar oppen igen for dem – per medlemskap.
 */
export function svarSomOppnasIgen({
  medlemmar,
  andrade,
  markerade,
}: {
  medlemmar: readonly { id: string; besvaradFor: readonly string[] }[];
  /** Arbetena vars kvitton andrades. */
  andrade: readonly string[];
  /** Arbetena som ar markerade som en tidigare gang. */
  markerade: readonly string[];
}): { id: string; besvaradFor: string[] }[] {
  const andradeMangd = new Set(andrade);
  const markeradeMangd = new Set(markerade);
  return medlemmar
    .filter((m) => m.besvaradFor.some((id) => andradeMangd.has(id)) && m.besvaradFor.some((id) => markeradeMangd.has(id)))
    .map((m) => ({ id: m.id, besvaradFor: m.besvaradFor.filter((id) => !andradeMangd.has(id)) }));
}

/** Ett arbete i fragan i sorteringen: namnet med aret, och kvittonas
 *  senaste datum, som avgor vilket som gjordes senast. */
export interface SorteringensArbete {
  id: string;
  /** "Köksfirman 2022" */
  namn: string;
  /** Kvittonas senaste datum, "YYYY-MM-DD", null utan datum. */
  senast: string | null;
  /** Arbetet har en merkostnad – den star kvar som grundforbattring. */
  merkostnad: boolean;
}

/** Id for det arbete som sorteras nu, innan det har ett projekt-id. */
export const NYTT_ARBETE = "nytt";

/**
 * Vilka av arbetena som markeras nar hon svarar ja i sorteringen (CLAUDE.md,
 * "I stället frågar appen den enda som kan svara, medan hon minns"): alla
 * utom det senaste, efter kvittonas senaste datum. Gar det inte att avgora –
 * tva har samma senaste datum, eller nagot saknar datum – valjer hon sjalv
 * (`senast`). `lika` ar da sant tills hon valt.
 */
export function markeringarISorteringen({
  nytt,
  valda,
  senast,
}: {
  nytt: SorteringensArbete;
  valda: readonly SorteringensArbete[];
  /** Hennes val nar ordningen inte gar att avgora. */
  senast?: string | null;
}): { markera: string[]; senaste: string | null; lika: boolean; kandidater: SorteringensArbete[] } {
  const alla = [nytt, ...valda];
  if (valda.length === 0) return { markera: [], senaste: null, lika: false, kandidater: [] };
  const daterade = alla.every((a) => a.senast !== null);
  const max = daterade ? alla.reduce((m, a) => ((a.senast as string) > m ? (a.senast as string) : m), "") : null;
  const lika = max === null ? alla : alla.filter((a) => a.senast === max);
  let senaste: string | null;
  if (lika.length === 1) senaste = lika[0].id;
  else senaste = senast && lika.some((a) => a.id === senast) ? senast : null;
  if (senaste === null) return { markera: [], senaste: null, lika: true, kandidater: lika };
  return { markera: alla.filter((a) => a.id !== senaste).map((a) => a.id), senaste, lika: false, kandidater: lika };
}

/** Namnen som en lista: "A", "A och B", "A, B och C". */
function iLista(namn: readonly string[]): string {
  if (namn.length <= 1) return namn.join("");
  return `${namn.slice(0, -1).join(", ")} och ${namn[namn.length - 1]}`;
}

export const SORTERING_FRAGA = "Har du gjort det här förut?";
export const SORTERING_HJALP =
  "Har samma del av bostaden reparerats eller bytts tidigare räknas bara den senaste gången. Vet du inte, kan du svara när du säljer.";
export const SORTERING_VALJ_RUBRIK = "Vilket arbete gällde samma sak?";
export const SORTERING_VALJ_HJALP = "Välj ett eller flera.";
export const SORTERING_LIKA = "Vilket gjordes senast?";
export const SORTERING_DET_HAR = "Det här arbetet";
export const GJORT_FORUT = "Gjort förut";

/**
 * Raden under listan i sorteringen (docs/design.md, "Frågan om samma del i
 * sorteringen"): vad bockarna gor, innan hon sparar. Null nar inget ar valt
 * eller ordningen inte gar att avgora.
 */
export function sorteringensRad(p: {
  nytt: SorteringensArbete;
  valda: readonly SorteringensArbete[];
  senast?: string | null;
}): string | null {
  const m = markeringarISorteringen(p);
  if (m.senaste === null) return null;
  const alla = [p.nytt, ...p.valda];
  const namnFor = (a: SorteringensArbete) => (a.id === NYTT_ARBETE ? SORTERING_DET_HAR : a.namn);
  const markerade = alla.filter((a) => m.markera.includes(a.id));
  const inte = markerade.filter((a) => !a.merkostnad).map(namnFor);
  const merkostnad = markerade.filter((a) => a.merkostnad).map(namnFor);
  const delar: string[] = [];
  if (inte.length > 0) delar.push(`${iLista(inte)} räknas då inte.`);
  if (merkostnad.length > 0) delar.push(`${iLista(merkostnad)} räknas då bara med merkostnaden.`);
  const senaste = alla.find((a) => a.id === m.senaste) as SorteringensArbete;
  delar.push(m.senaste === NYTT_ARBETE ? "Bara det här arbetet räknas." : `Bara ${senaste.namn} räknas.`);
  return delar.join(" ");
}

/** Vardet i raden "Gjort förut" pa arbetets sida (docs/design.md). */
export function gjortForutVarde(p: {
  markerad: boolean;
  merkostnad: boolean;
  /** Det senare arbetet som ersatter det har, nar det finns: aret. */
  ersattAr: number | null;
  /** De aldre arbeten det har ersatter: "Köksfirman 2022". */
  ersatter: readonly string[];
  /** Hon svarade nej. */
  nej: boolean;
}): string | null {
  if (p.markerad) {
    if (p.ersattAr === null) return "Räknas inte";
    return p.merkostnad ? `Gjordes om ${p.ersattAr} – bara merkostnaden räknas` : `Gjordes om ${p.ersattAr} – räknas inte`;
  }
  if (p.ersatter.length > 0) return `Ersätter ${iLista(p.ersatter)}`;
  return p.nej ? "Nej" : null;
}

/** Arbetena vars kvitton andrades av en andring av ett kvitto: alla det horde
 *  till nar datumet andrades, annars de det flyttades in i eller ut ur. */
export function arbetenSomAndrades({
  fore,
  efter,
  datumAndrat,
}: {
  fore: readonly string[];
  efter: readonly string[];
  datumAndrat: boolean;
}): string[] {
  if (datumAndrat) return [...new Set([...fore, ...efter])];
  return [...fore.filter((id) => !efter.includes(id)), ...efter.filter((id) => !fore.includes(id))];
}
