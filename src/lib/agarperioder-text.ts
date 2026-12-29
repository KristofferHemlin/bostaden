// Lydelserna for agarperioderna – i inbjudan och i underlaget. De star i
// docs/design.md, "Delägare som fick sina andelar vid olika tillfällen", och
// tester/agarperioder-lydelser.test.ts provar att koden sager samma sak.

import { andelIOrd } from "@/doman/agarperioder";
import { formateraAndel } from "@/lib/samagande";
import { formateraKronor } from "@/lib/format";

export const FRAGA_NYCKLAR = "Fick delägaren sin andel samma dag som du köpte?";
export const SVAR_SAMMA_DAG = "Ja, samma dag";
export const SVAR_SENARE = "Nej, senare";
export const FRAGA_HUR = "Hur fick delägaren sin andel?";
export const SVAR_KOP = "Köpte av mig";
export const SVAR_ANNAT = "På annat sätt";
export const ANNAT_STODS_INTE =
  "Bodelning, gåva och arv stöds inte än. Andelen räknas då som om delägaren hade den från köpet.";
export const FRAGA_NAR = "När fick delägaren sin andel?";
/** Overlatelseavtalets datum (CLAUDE.md, Datumen; fynd 19 i testrundan 2026-12-21). */
export const HJALP_NAR = "Dagen ni skrev under.";
export const FRAGA_PRIS = "Vad betalade delägaren för sin andel?";

// Informationsknapparna vid nyckelfragan och fragan om hur (docs/design.md,
// "Informationsknappen vid en fråga"). Ingen annan fraga i inbjudan har en.
export const INFO_NYCKLAR = "Om frågan om samma dag";
export const FORKLARING_NYCKLAR =
  "Samma dag: ni köpte tillsammans och har samma inköp och samma deklaration. Senare: delägaren fick sin andel efter att du köpte.";
export const INFO_HUR = "Om frågan om hur delägaren fick sin andel";
export const FORKLARING_HUR =
  "Köpte delägaren andelen av dig blir det en egen försäljning för dig, med ett eget år att deklarera.";

// Serverns fel nar en fraga saknar svar. Fragorna har inget forval sedan
// 2026-12-18; knappen ar avstangd tills de ar besvarade, och servern provar
// samma sak.
export const FEL_NYCKLAR = "Välj om delägaren fick sin andel samma dag som du köpte.";
export const FEL_HUR = "Välj hur delägaren fick sin andel.";
/** Datumet for kopet ligger pa eller fore bostadens tilltrade. Visas vid
 *  faltet sa snart datumet ar ifyllt, och servern provar samma sak. */
export const FEL_FORE_TILLTRADET = "Datumet måste ligga efter ditt köp. Var det samma dag, välj Ja, samma dag.";

/** Sant nar ett ifyllt datum for kopet inte ligger efter tilltradet. Samma
 *  jamforelse som servern gor (src/lib/agarperioder.ts). */
export function kopetForeTilltradet(kopdatum: string, inkopsdatum: string | null | undefined): boolean {
  return kopdatum !== "" && !!inkopsdatum && kopdatum <= inkopsdatum;
}

const STANDARD_PRIS = "t.ex. 500 000";

/**
 * Platshallaren i prisfaltet: koppeskillingen ganger delagarens andel,
 * avrundad till hela tusental kronor (docs/design.md, "Steget Bjud in en
 * delägare"). Ett exempel, aldrig ett varde – den sparas inte. Utan
 * koppeskilling eller andel, eller nar exemplet blir noll, star dagens.
 */
export function prisPlatshallare(kopeskillingOren: number | null, delagarensAndel: number | undefined): string {
  if (kopeskillingOren === null || delagarensAndel === undefined) return STANDARD_PRIS;
  const kronor = Math.round((kopeskillingOren / 100) * (delagarensAndel / 100) / 1000) * 1000;
  if (!(kronor > 0)) return STANDARD_PRIS;
  return `t.ex. ${String(kronor).replace(/\B(?=(\d{3})+(?!\d))/g, " ")}`;
}

export const KVAR_RUBRIK = "Kvar att dra av från tiden innan du sålde en andel";

export function kvarRad(k: { atgard: string; ar: number; kostnad: number; sald_andel_procent: number; sald_ar: number }): string {
  return `${k.atgard} ${k.ar} kostade ${formateraKronor(k.kostnad)}. När du sålde ${andelIOrd(k.sald_andel_procent)} av bostaden ${k.sald_ar} hörde den delen till den försäljningen. Resten drar du av nu.`;
}

/** "du ägde 100 %, äger 50 % nu → 50 %" */
export function andelPaRaden(a: { agd: number; nu: number; raknad: number }): string {
  return `du ägde ${formateraAndel(a.agd)}, äger ${formateraAndel(a.nu)} nu → ${formateraAndel(a.raknad)}`;
}

export const FORE_DIN_TID_RUBRIK = "Före din tid";
export const FORE_DIN_TID_TEXT = "ingår i priset du betalade för din andel";

export function olikaTillfallenText(inkopspris: number | null): string {
  const bas =
    "Ni fick era andelar vid olika tillfällen, så var och en fyller i egna belopp. Försäljningspris, försäljningsutgifter och inköpspris ska också vara din del.";
  return inkopspris === null ? bas : `${bas} Ditt inköpspris är ${formateraKronor(inkopspris)}.`;
}

// Delforsaljningen – kortet i underlaget for den som salt en andel
// (src/app/export/delforsaljning.tsx, src/doman/delforsaljning.ts).
export function delforsaljningRubrik(ar: number): string {
  return `Delförsäljningen ${ar}`;
}

export function delforsaljningIngress(salt: number, ar: number): string {
  return `Du sålde ${andelIOrd(salt)} av bostaden ${ar}. Den försäljningen har egna belopp, räknade på kvittona från före den.`;
}

export const DELFORS_FORSALJNINGSPRIS = "Försäljningspris";
export const DELFORS_INKOPSPRIS = "Inköpspris";
export const DELFORS_GRUND = "Grundförbättringar";
export const DELFORS_REP = "Förbättrande reparationer";
export const DELFORS_VINST = "Vinst";
export const DELFORS_FORLUST = "Förlust";
export const DELFORS_UTGIFTER = "Försäljningsutgifter";
export const DELFORS_SKICK_FRAGA = "Hur var skicket på det du bytt ut eller renoverat när du sålde andelen?";

/** Hjalpen till skicket nar andelen saldes. Skickfaktorn raknas fran skicket
 *  nar saljaren kopte (CLAUDE.md, "Delförsäljningen", 2026-12-29): bostaden,
 *  eller hennes andel om hon sjalv kopt in sig. */
export function delforsSkickHjalp(ar: number, kopteInSig = false): string {
  return kopteInSig
    ? `Jämför med hur det såg ut när du köpte din andel. Svaret gäller bara försäljningen ${ar}.`
    : `Jämför med hur det såg ut när du köpte bostaden. Svaret gäller bara försäljningen ${ar}.`;
}

export const DELFORS_SAKNAS = "saknas";

/** Raden under en person i kortet Tillgang (docs/design.md, "Inställningssidan,
 *  ny form"): hur hon fick sin andel, ur agarperioderna. `kop` ar null nar
 *  hennes forsta period inte ar ett kop – vid tilltradet, pa annat satt eller
 *  utan agarperiod. `saljare` ar "du" nar lasaren salde, e-posten annars, och
 *  null nar det inte gar att veta. */
export const FRAN_TILLTRADET = "Från köpet";
export function hurAndelenKomText(kop: { ar: number; saljare: "du" | string | null } | null): string {
  if (!kop) return FRAN_TILLTRADET;
  if (kop.saljare === "du") return `Köpte av dig ${kop.ar}`;
  if (kop.saljare) return `Köpte av ${kop.saljare} ${kop.ar}`;
  return `Köpte ${kop.ar}`;
}
