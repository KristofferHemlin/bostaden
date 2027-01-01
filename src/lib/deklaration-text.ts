// Lydelserna i deklarationsresan (docs/design.md, "Deklarationsresan"). En
// kalla i koden; provet tester/deklarationer-lydelser.test.ts haller dem lika
// med designfilen.

import { bidragsFraga } from "@/lib/bidrag-text";
import type { Blankettnamn } from "@/doman/blankett";
import type { Agarsatt, Deklaration, Deklarationsfraga, Fragegrupp, Fragenyckel, Kvittofraga } from "@/doman/deklarationer";
import { formateraKronor } from "@/lib/format";
import { formateraAndel } from "@/lib/samagande";
import { SAMMA_DEL_FRAGA } from "@/doman/samma-del";

export const DEKLARATION_RUBRIK = "Deklaration";
export const LAGE_KLAR = "Klar";
export const LAGE_REDAN_DEKLARERAD = "Redan deklarerad";
export const KOPAREN_UTAN_EPOST = "delägaren";

/** Forsaljningens namn, samma pa varje sida som hor till den (docs/design.md,
 *  "Försäljningens namn", Kristoffer 2027-01-01). */
export function slutforsaljningRubrik(ar: number, ni: boolean): string {
  return `Bostaden ${ni ? "ni" : "du"} sålde ${ar}`;
}

export function delforsaljningensRubrik(ar: number): string {
  return `Andelen du sålde ${ar}`;
}

/** `ni`: bostaden har eller har haft fler agare. */
export function deklarationensRubrik(d: Pick<Deklaration, "slag" | "ar">, ni: boolean): string {
  return d.slag === "slut" ? slutforsaljningRubrik(d.ar, ni) : delforsaljningensRubrik(d.ar);
}

export function fragorKvar(kvar: number): string {
  return kvar === 1 ? "1 fråga kvar" : `${kvar} frågor kvar`;
}

export function lageText(d: Pick<Deklaration, "lage" | "kvar">): string {
  if (d.lage === "redan_deklarerad") return LAGE_REDAN_DEKLARERAD;
  return d.lage === "klar" ? LAGE_KLAR : fragorKvar(d.kvar);
}

export function slutforsaljningUndertext(p: {
  satt: Agarsatt;
  andel: number | null;
  blankett: Blankettnamn;
  ar: number;
}): string {
  const deklareras = `deklareras våren ${p.ar + 1}`;
  if (p.satt === "ensam" || p.andel === null) return `Hela bostaden · ${p.blankett} · ${deklareras}`;
  const satt = p.satt === "samma_dag" ? "gemensamma eller egna belopp" : "egna belopp";
  return `Din andel ${formateraAndel(p.andel)} · ${p.blankett} · ${satt} · ${deklareras}`;
}

export function delforsaljningUndertext(p: {
  sald_andel: number;
  kopare: string | null;
  pris: number | null;
  blankett: Blankettnamn;
  ar: number;
  redan: boolean;
}): string {
  const vad = `${formateraAndel(p.sald_andel)} till ${p.kopare ?? KOPAREN_UTAN_EPOST}${
    p.pris === null ? "" : ` för ${formateraKronor(p.pris)}`
  }`;
  return p.redan
    ? `${vad} · deklarerad våren ${p.ar + 1}`
    : `${vad} · ${p.blankett} · deklareras våren ${p.ar + 1}`;
}

/** Fore all forsaljning: en mening, ingen ruta (docs/design.md, "Varför
 *  projekt, och knuffen från deklarationen", 2026-12-18). */
export const INGEN_DEKLARATION_ENSAM =
  "Du har inte sålt bostaden, så det finns ingen deklaration här än. Här ser du det du samlat och vad som behövs när det blir dags.";
// Ocksa for delagare i du-form, som resten av sidan (beslutat av Kristoffer
// 2026-12-27; till dess "Ni har inte sålt …").
export const INGEN_DEKLARATION_DELAD =
  "Du har inte sålt bostaden, så det finns ingen deklaration här än. Här ser du det du samlat och vad som behövs när det blir dags.";

/** Knuffen till projekt pa deklarationssidan fore forsaljningen. */
export function knuffProjektRubrik(antal: number): string {
  return antal === 1 ? "1 kvitto att sortera" : `${antal} kvitton att sortera`;
}
export function knuffProjektRad(antal: number): string {
  return antal === 1
    ? "Det räknas inte med i deklarationen förrän du berättat vad det gällde."
    : "De räknas inte med i deklarationen förrän du berättat vad de gällde.";
}
export const RUTA_SAMMA_DAG =
  "Ni köpte samma dag, så ni har samma underlag. Den som svarar på en fråga om bostaden svarar för båda.";

export function rutaSaljaren(delAr: number, slutAr: number, kopare: string | null): string {
  // En e-postadress skrivs som den ar, ocksa forst i en mening. Rutan visas
  // bara nar bostaden ar sald, sa bada forsaljningarna ar gjorda (beslutat av
  // Kristoffer 2026-12-27; till dess "andelen ni säljer nu").
  const vem = kopare ?? "Delägaren";
  return `Du har två deklarationer: andelen du sålde ${delAr} och bostaden ni sålde ${slutAr}. ${vem} har bara den senare.`;
}

export const SAMLAT_RUBRIK = "Det du har samlat";
export const SAMLAT_BETALT = "Betalt";
export const SAMLAT_UTAN_DATUM = "Utan datum";
export const SAMLAT_VID_FORSALJNINGEN =
  "När du säljer frågar appen om datum och pris, försäljningsutgifter och skicket på det du renoverat. Först då räknas beloppen fram.";

/** Kortet utan ett enda kvitto (docs/design.md, "Före försäljningen"). */
export const SAMLAT_INGA_KVITTON = "Inga kvitton än.";
export const SAMLAT_INGA_KVITTON_RAD =
  "Lägg in kvitton och berätta vad de gällde, så räknas de med när du säljer. Kvitton är inget krav – har du inte förbättrat något blir avdraget 0 kr.";

export function samlatAntal(projekt: number, kvitton: number): string {
  return `${projekt} ${projekt === 1 ? "arbete" : "arbeten"} · ${kvitton} ${kvitton === 1 ? "kvitto" : "kvitton"}`;
}

/** Checklistans rad nar flera kvitton inte ar sorterade. */
export function kvittonAttSortera(antal: number): string {
  return `${antal} kvitton att sortera`;
}

/** "11 av 12 besvarade" – samma rakning som oversiktens deklarationskort
 *  (docs/design.md, "Checklistan", 2026-12-16). */
export function checklistansRaknare(kvar: number, totalt: number): string {
  return `${totalt - kvar} av ${totalt} besvarade`;
}

/** Rutan med det som aterstar (docs/design.md, "Checklistan", 2026-12-16). */
export const ATT_SVARA_PA = "Att svara på";
export function antalFragor(n: number): string {
  return n === 1 ? "1 fråga" : `${n} frågor`;
}
/** Sist i checklistan nar nagot aterstar, i stallet for en avstangd knapp. */
export function beloppenRaknasFram(kvar: number): string {
  return kvar === 1
    ? "Beloppen räknas fram när 1 fråga till är besvarad."
    : `Beloppen räknas fram när ${kvar} frågor till är besvarade.`;
}
/** En fraga i taget. */
export function fragaNavAv(nr: number, av: number): string {
  return `Fråga ${nr} av ${av}`;
}
export const NASTA = "Nästa";
export const UNDERLAGET_BYGGER_PA = "Förslaget bygger på";
export const KVITTON_OCH_PROJEKT = "Kvitton och arbeten";
export const VISA = "Visa";
export function ingaKvittonUnderRaden(rad: string): string {
  return `0 kvitton. ${rad}`;
}

export function checklistansIngress(blankett: Blankettnamn): string {
  return `Svara på frågorna, så räknar appen fram det du ska föra in på ${blankett}.`;
}

export function gruppRubrik(grupp: Fragegrupp, slag: Deklaration["slag"]): string {
  if (grupp === "bostaden") return "Bostaden";
  if (grupp === "forsaljningen") return "Försäljningen";
  if (grupp === "kvittona") return "Kvittona";
  if (grupp === "bidraget") return "Bidrag";
  return slag === "slut" ? "Skicket när bostaden såldes" : "Skicket när du sålde andelen";
}

export function fragansText(
  nyckel: Exclude<Fragenyckel, "skick" | "arbete_fore_forsaljning" | "kvitto">,
  delad: boolean,
): string {
  switch (nyckel) {
    case "tilltrade":
      return "Köpekontrakt och köpeskilling";
    case "kopkostnader":
      return "Köpkostnader när du köpte";
    case "forsta_agaren":
      return "Var du första ägaren?";
    case "andelar":
      return delad ? "Ägarandelar och när ni fick dem" : "Din ägarandel";
    case "datum_pris":
      return "Datum och försäljningspris";
    case "utgifter":
      return "Mäklararvode och andra försäljningsutgifter";
    case "samma_del":
      return SAMMA_DEL_FRAGA;
    case "redan_deklarerad":
      return "Har du redan deklarerat den försäljningen?";
    case "bidrag":
      return bidragsFraga(delad);
  }
}

// Fragan om ett kvitto daterat efter forsaljningen (docs/design.md,
// "Kvittodatum utanför innehavet", tabellen; CLAUDE.md, "Försäljningsgränsen").
// Leverantör, belopp och datum – aldrig anteckningen, som kan bli tre rader
// på en telefon (design.md, "Frågan på raden i checklistan").
/** Radens text for en fraga – samma i checklistan och pa startsidan. */
export function fragansRadtext(
  f: Pick<Deklarationsfraga, "nyckel" | "projekt" | "kvitto" | "kvittofraga"> & { besvarad?: boolean },
  delad: boolean,
  /** Forsaljningen, nar fragan ska saga vilken den galler: en sald andel, och
   *  slutforsaljningen for den som ocksa salt en andel (docs/design.md,
   *  "Försäljningens namn"). */
  galler: Pick<Deklaration, "slag" | "ar"> | null = null,
): string {
  if (galler && f.nyckel === "utgifter") return utgifternasFraga(galler);
  if (galler?.slag === "del" && f.nyckel === "redan_deklarerad") return redanDeklareradFraga(galler.ar);
  // Raden namner skicket, inte bara arbetet (beslutat av Kristoffer
  // 2026-12-27; till dess bara arbetets namn).
  if (f.nyckel === "skick") return skickfragansText(f.projekt?.namn ?? "");
  if (f.nyckel === "kvitto") return f.kvittofraga ? kvittofragansText(f.kvittofraga) : "";
  if (f.nyckel === "arbete_fore_forsaljning") {
    return arbeteForeForsaljningenFraga(f.kvitto?.namn ?? "Kvitto", f.kvitto?.belopp ?? 0, f.kvitto?.datum ?? "");
  }
  // Datumet ar redan angivet nar fragan ar obesvarad: bara priset fattas.
  if (f.nyckel === "datum_pris" && f.besvarad === false) return FORSALJNINGSPRIS_FRAGA;
  return fragansText(f.nyckel, delad);
}
export const FORSALJNINGSPRIS_FRAGA = "Försäljningspris";

export function utgifternasFraga(d: Pick<Deklaration, "slag" | "ar">): string {
  return `Vad kostade det att sälja ${d.slag === "del" ? "andelen" : "bostaden"} ${d.ar}?`;
}
export function redanDeklareradFraga(ar: number): string {
  return `Har du redan deklarerat andelen du sålde ${ar}?`;
}
/** Nar fragorna ska saga vilken forsaljning de galler, eller null. */
export function fragornaGaller<D extends Pick<Deklaration, "slag" | "ar">>(d: D, antalForsaljningar: number): D | null {
  return d.slag === "del" || antalForsaljningar > 1 ? d : null;
}

export function arbeteForeForsaljningenFraga(namn: string, belopp: number, datum: string): string {
  return `${namn}, ${formateraKronor(belopp)}, ${datum}: gjordes arbetet innan du sålde?`;
}
// Kvittona efter forsaljningen (CLAUDE.md, "Kvittona efter försäljningen";
// docs/design.md, "Kvittona efter försäljningen", 2026-12-16). Det hon skrev, annars butiken,
// belopp och datum, som fragan om arbetet efter forsaljningen.
export function kvittofragansText(k: Kvittofraga): string {
  const om = [k.namn, k.belopp === null ? null : formateraKronor(k.belopp), k.skal === "utan_hog" || k.skal === "utan_datum" ? null : k.datum]
    .filter((x) => x !== null)
    .join(", ");
  switch (k.skal) {
    case "utan_hog":
      return `${om}: vilket arbete hör kvittot till?`;
    case "utan_belopp":
      return `${om}: vad kostade det?`;
    case "utan_datum":
      return `${om}: vilket datum står på kvittot?`;
    case "vantar_pa_fragor":
      return `${k.namn}: arbetet väntar på sina frågor`;
    case "svara_igen":
      return `${k.namn}: stämmer ditt svar fortfarande?`;
  }
}
export const KVITTOFRAGANS_HJALP: Record<Kvittofraga["skal"], string> = {
  utan_hog: "Kvittot är inte sorterat än. Det är svaren som avgör om det är en förbättring eller en reparation.",
  utan_belopp: "Kvittot saknar belopp och räknas inte. Fyll i det, eller välj att inte räkna med det.",
  utan_datum: "Året bestäms av kvittots datum, och utan det räknas kvittot inte. Fyll i det, eller välj att inte räkna med det.",
  vantar_pa_fragor: "Arbetet räknas när du har svarat på dess frågor.",
  svara_igen: "Kvittona i arbetet har ändrats sedan du svarade. Kontrollera svaret, så räknar appen rätt.",
};
export const ETT_NYTT_PROJEKT = "Ett nytt arbete";
export const RAKNA_INTE_MED = "Räkna inte med det";
export const RAKNA_INTE_MED_HJALP =
  "Det hörde inte till bostaden, eller du vill inte dra av det. Kvittot ligger kvar och svaret går att ändra.";
/** Valet nar det galler flera kvitton pa en gang (docs/design.md, "Räkna inte
 *  med flera kvitton på en gång"). */
export function raknaInteMedText(antal: number): string {
  return antal > 1 ? `Räkna inte med de ${antal} kvittona` : RAKNA_INTE_MED;
}
export function raknaInteMedHjalp(antal: number): string {
  return antal > 1
    ? "De hörde inte till bostaden, eller du vill inte dra av dem. Kvittona ligger kvar och svaret går att ändra."
    : RAKNA_INTE_MED_HJALP;
}
/** Fragan innan, nar kvittot ar det sista i ett arbete (docs/design.md, "Ett
 *  arbete som blir tomt tas bort"). */
export function raknaInteMedFraga(arbeten: readonly string[], delas: boolean): string {
  const ett = arbeten.length === 1;
  const vad = ett
    ? `Det är det enda i arbetet ${arbeten[0]}, så arbetet tas också bort med dina svar.`
    : `Det är det enda i arbetena ${arbeten.slice(0, -1).join(", ")} och ${arbeten[arbeten.length - 1]}, så arbetena tas också bort med dina svar.`;
  return `Räkna inte med kvittot? ${vad} Räknar du med kvittot igen får du svara på nytt.${delas ? " Det gäller för er alla." : ""}`;
}
export const RAKNAS_INTE_MED = "Räknas inte med";

/** Den hopfallda raden under Återstår med kvittona hon valt bort, och dess
 *  utfallda lage (docs/design.md, "Återstår", Kristoffer 2026-12-26: "att det
 *  bara står summan och man kan klicka in sig"). */
export const RAKNAS_INTE_MED_INLEDNING = "Du har valt att inte räkna med de här kvittona.";
export function raknasInteMedAntal(antal: number): string {
  return antal === 1 ? "1 kvitto" : `${antal} kvitton`;
}
/** Tillstandsraden for ett kvitto som inte ar sorterat (docs/design.md,
 *  "Kvittots rad i listorna, inte sorterat"). */
export const INTE_SORTERAT = "Inte sorterat";
/** Kvittots sida (docs/design.md, "Kvittona efter försäljningen"). */
export const HOR_INTE_TILL_NAGOT_PROJEKT = "Inte sorterat";
export const VAD_GALLDE_KVITTOT = "Vad gällde kvittot?";
export const LAGG_I_ETT_PROJEKT = "Sortera kvittot";
export const RAKNA_MED_DET_IGEN = "Räkna med det igen";
export const FYLL_I_KVITTOT = "Fyll i kvittot";
export const SVARA_PA_PROJEKTETS_FRAGOR = "Svara på arbetets frågor";
export const KONTROLLERA_SVARET = "Kontrollera svaret";
export const PROJEKTET_VANTAR_PA_MERKOSTNADEN =
  "Arbetet väntar på svaret om merkostnaden. Lägg till kvittot från arbetets sida, så frågas det där.";

export const ARBETE_FORE_FORSALJNINGEN_HJALP =
  "Kvittot är daterat efter försäljningen. Arbete du gjorde innan räknas med, arbete efter försäljningen gör det inte.";

// Kopkostnaderna (docs/design.md, tabellen under "Deklarationsresan"; vad som
// raknas star i CLAUDE.md, "Köpkostnaderna"). Hjalptexten ar tva meningar:
// vad som raknas for upplatelseformen, sedan vems de ar.
export const KOPKOSTNADER_VAD = {
  fastighet: "Lagfart (stämpelskatt), pantbrev och provision.",
  bostadsratt: "Pantbrev, provision, upplåtelse- eller inträdesavgift och ersättning för utrustning.",
} as const;
export const KOPKOSTNADER_VEMS = {
  ensam: "Det du betalade när du köpte. Hade du inga, skriv 0.",
  samma_dag: "Hela bostadens, som ni betalade när ni köpte. Hade ni inga, skriv 0.",
  kopet: "Det du betalade när du köpte din andel. Hade du inga, skriv 0.",
} as const;
export const KOPKOSTNADER_SAKNAS = "Ange köpkostnaderna i kronor. Hade du inga, skriv 0.";

export function kopkostnadernasHjalp(
  form: "fastighet" | "bostadsratt",
  vems: keyof typeof KOPKOSTNADER_VEMS,
): string {
  return `${KOPKOSTNADER_VAD[form]} ${KOPKOSTNADER_VEMS[vems]}`;
}

export const UTGIFTER_FALT = "Belopp i kronor";
export const UTGIFTER_HJALP = "Till exempel mäklararvode, energideklaration och styling, men inte städning, flytt eller köpta möbler. Hade du inga, skriv 0.";
/** Slutforsaljningen nar bostaden har fler an en medlem: utgifterna galler hela
 *  bostaden och lasaren ser sin andel (CLAUDE.md, Deklarationerna; fynd 22 i
 *  testrundan 2026-12-21). En delforsaljnings utgifter ar saljarens egna. */
export const UTGIFTER_HJALP_DELAD =
  "Ange beloppet för hela bostaden, till exempel mäklararvode och styling men inte städning, flytt eller köpta möbler, så räknar appen ut din del. Hade ni inga, skriv 0.";
export const UTGIFTER_SAKNAS = "Ange försäljningsutgifterna i kronor. Hade du inga, skriv 0.";

export const SVARA = "Svara";
export const ANDRA = "Ändra";
/** I "Ändra svaren", nar allt ar besvarat: en lank tillbaka till beloppen. */
export const VISA_BELOPPEN = "Visa beloppen";
export const MARKET_KLAR = "Klar";
export const RAD_FORSALJNINGSPRIS = "Försäljningspris";
export const RAD_FORSALJNINGSUTGIFTER = "Försäljningsutgifter";
export const RAD_INKOPSPRIS = "Inköpspris";
export const VISA_KVITTONA = "Visa kvittona bakom beloppen";
export const ANDRA_SVAREN = "Ändra svaren";

/** Rubriken i kortet med beloppen, samma for hela bostaden och for en andel. */
export function detHarForsTill(blankett: Blankettnamn): string {
  return `Det här förs till ${blankett}`;
}
export const RUTA4_NAMN = "grundförbättringar";
export const RUTA5_NAMN = "förbättrande reparationer";

export function deklarerasNar(ar: number): string {
  return `Deklareras våren ${ar + 1}, för inkomståret ${ar}.`;
}

/** Under ruta 4 och 5 for den som kopt in sig (docs/design.md, "Delägare som
 *  fick sina andelar vid olika tillfällen"). */
export const KOPTE_IN_RUTRAD = "Din del av kvittona från när du ägde en andel. Kvitton från före ditt köp räknas inte för dig.";

/** Ombildningens rad i checklistan, efter raden om forsta agaren, nar fragan
 *  stalls (beslutat av Kristoffer 2026-12-27: svaret syntes inte). */
export const OMBILDNING_RAD = "Köpte du vid ombildning från hyresrätt?";

/** Skickfragans rad i checklistan: arbetet och fragan om skicket. */
export function skickfragansText(namn: string): string {
  return `${namn}: hur var skicket?`;
}
