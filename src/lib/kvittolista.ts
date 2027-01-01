// Kvittolistans belopp och arsgrupper (docs/design.md, Listrader: "Samma
// belopp ska se likadant ut overallt" och "Arsrubriken och Inlagt {ar} maste
// rakna samma sak"). Raderna visar fakturans totalbelopp – summan pa pappret –
// men arsrubriken summerar det som raknas: utan privat del, efter ROT. En rad
// med ROT far darfor en dampad rad som visar avdraget.
//
// Ingen egen regel bor har. Aret ar kostnadensAr, summan ar summeraInlagt –
// samma funktioner som "Inlagt {ar}" pa startskarmen, sa att de tva talen inte
// kan glida isar.

import {
  arUtkast,
  avrunda,
  bostadensBelopp,
  erhalletBidragForKostnad,
  forsakringForKostnad,
  inlagtForKostnad,
  kostnadensAr,
  privatBelopp,
  rotForBelopp,
  summeraInlagt,
} from "@/doman/berakningar";
import type { Kostnad } from "@/doman/typer";
import { formateraKronor } from "@/lib/format";
import { sorteraPaDatumFallande } from "@/lib/sortering";

export interface Kvittopost {
  kostnad: Kostnad;
  /** Kvittots datum for sorteringen inom gruppen: betaldatum, dokumentdatum
   *  som reserv. Avgor ALDRIG vilket ar posten hor till. */
  datum: string | null;
}

export interface Arsgrupp<T extends Kvittopost> {
  /** Kvittodatumets ar; null = "Utan datum". */
  ar: number | null;
  /** Det som raknas av gruppens kvitton (summeraInlagt). For ett ar ar det
   *  exakt "Inlagt {ar}". */
  summa: number;
  poster: T[];
}

/**
 * Grupperar kvittolistans poster per ar. Aret ar betaldatumets; saknas
 * betaldatum hamnar posten under "Utan betaldatum" (ar null) och i ingen
 * arssumma. Aren star fallande och den gruppen sist (docs/design.md,
 * Kvittolistan) – ett saknat betaldatum ar en lucka, inte en tidpunkt. Inom
 * gruppen sorteras pa kvittots eget datum, nyast forst.
 */
export function grupperaPerAr<T extends Kvittopost>(poster: T[]): Arsgrupp<T>[] {
  const grupper = new Map<number | null, T[]>();
  for (const post of poster) {
    const ar = kostnadensAr(post.kostnad);
    const lista = grupper.get(ar) ?? [];
    lista.push(post);
    grupper.set(ar, lista);
  }
  return [...grupper.entries()]
    .sort(([a], [b]) => {
      if (a === b) return 0;
      if (a === null) return 1;
      if (b === null) return -1;
      return b - a;
    })
    .map(([ar, lista]) => ({
      ar,
      summa: summeraInlagt(lista.map((p) => p.kostnad)),
      poster: sorteraPaDatumFallande(lista, (p) => p.datum),
    }));
}

/**
 * Om kvittolistans arssektioner ar hopfallda nar sidan oppnas
 * (docs/design.md, Kvittolistan): nar bostaden har fler an fyra kvitton OCH
 * de ligger pa mer an ett ar. Bada villkoren tillsammans – ett ensamt
 * antalsvillkor faller ihop tjugo kvitton fran ett enda ar till en rubrik pa
 * en tom skarm, ett ensamt arsvillkor gommer tre kvitton bakom ett tryck.
 * Galler alla arssektioner, ocksa den nyaste. Ingenting sparas – sidan oppnas
 * i samma lage varje gang.
 *
 * "Utan betaldatum" ar inte ett ar och raknas inte bland aren – men dess
 * kvitton raknas bland kvittona. Den sektionen falls aldrig ihop (anroparen).
 */
export function arssektionerHopfallda(antalKvitton: number, antalAr: number): boolean {
  return antalKvitton > 4 && antalAr > 1;
}

// Bilagemarkets etiketter (docs/design.md, "Kvittoraden ska gå att skilja
// från nästa"): spegelvanda, sa att de hors som ett par nar de lases upp.
export const BILAGA_FINNS = "Kvitto bifogat";
export const BILAGA_SAKNAS = "Inget kvitto bifogat";

/**
 * Bilagemarket pa en kvittorad – samma regel i kvittolistan och pa
 * startskarmens sex senaste, som visar samma rader (docs/design.md,
 * Kvittolistan). Inget marke pa en rad som visar ett tillstand: ett utkast
 * och ett kvitto som inte hor till bostaden sager redan vad som galler.
 */
export function bilagemarke(k: {
  arkiverad: boolean;
  utkast: boolean;
  antalBilagor: number;
}): { finns: boolean; etikett: string } | undefined {
  if (k.arkiverad || k.utkast) return undefined;
  return k.antalBilagor > 0
    ? { finns: true, etikett: BILAGA_FINNS }
    : { finns: false, etikett: BILAGA_SAKNAS };
}

/** Antalet i arsrubriken: "1 kvitto", "12 kvitton". */
export function antalKvittonText(antal: number): string {
  return `${antal} ${antal === 1 ? "kvitto" : "kvitton"}`;
}

/** Den dampade raden under en rad med ROT: "varav ROT 11 587,50 kr, avgår".
 *  Samma lydelse som PDF-paketets rad. Utan ROT ingen rad. */
export function rotAvgarRad(rotUtnyttjat: number | null): string | undefined {
  if (rotUtnyttjat === null || rotUtnyttjat <= 0) return undefined;
  return `varav ROT ${formateraKronor(rotUtnyttjat)}, avgår`;
}

/** Den dampade raden under en rad med forsakringsersattning: "varav
 *  försäkringen 48 000 kr, avgår" (docs/design.md, "Försäkringsärendet").
 *  Utan ersattning ingen rad. */
export function forsakringAvgarRad(forsakring: number | null): string | undefined {
  if (forsakring === null || forsakring <= 0) return undefined;
  return `varav försäkringen ${formateraKronor(forsakring)}, avgår`;
}

/** "varav bidrag 20 000 kr, avgår" (docs/design.md, "Frågan om bidrag"). */
export function bidragAvgarRad(bidrag: number | null): string | undefined {
  if (bidrag === null || bidrag <= 0) return undefined;
  return `varav bidrag ${formateraKronor(bidrag)}, avgår`;
}

/** Under sorteringens rad, nar en del av de valda kvittona inte horde till
 *  bostaden: beloppet pa raden ar da utan den (docs/design.md, "Sortera
 *  kvittona", 2026-12-23). Utan privat del ingen rad. */
export function sorteringensPrivatRad(privatBelopp: number): string | undefined {
  if (privatBelopp <= 0) return undefined;
  return `utan ${formateraKronor(privatBelopp)} som inte hörde till bostaden`;
}

/** Under summan pa ett arbetes sida (docs/design.md, "Projektets sida").
 *  Har bostaden flera agare ar summan hela bostadens, och raden sager det
 *  (Kristoffer 2026-12-23). Inget tal andras. */
export function arbetetsRaknasMedRad(flerAgare: boolean): string {
  return flerAgare ? "räknas med i underlaget, för hela bostaden" : "räknas med i underlaget";
}

/** Under "räknas med i underlaget" pa ett arbetes sida, nar ROT eller
 *  forsakringen drar ner summan (docs/design.md, "Projektets sida",
 *  2026-12-23): talet pa kvittona och vad som avgar. Ingen rad utan avdrag. */
export function arbetetsAvdragsRad(paKvittona: number, rot: number, forsakring: number, bidrag: number): string | undefined {
  const delar = [
    ...(rot > 0 ? [`ROT ${formateraKronor(rot)}`] : []),
    ...(forsakring > 0 ? [`försäkringen ${formateraKronor(forsakring)}`] : []),
    ...(bidrag > 0 ? [`bidraget ${formateraKronor(bidrag)}`] : []),
  ];
  if (delar.length === 0) return undefined;
  return `${formateraKronor(paKvittona)} på kvittona, varav ${delar.length > 2 ? `${delar.slice(0, -1).join(", ")} och ${delar[delar.length - 1]}` : delar.join(" och ")} avgår`;
}

/** Den dampade raden under en rad med privat del: "varav 1 000 kr hörde inte
 *  till bostaden, avgår" (docs/design.md, Listrader). Samma ord som valet
 *  "Hör inte till bostaden". Utan privat del ingen rad. */
export function privatAvgarRad(privatBelopp: number | null): string | undefined {
  if (privatBelopp === null || privatBelopp <= 0) return undefined;
  return `varav ${formateraKronor(privatBelopp)} hörde inte till bostaden, avgår`;
}

/**
 * Raden som sager vad kvittot raknas med, nar nagot dragits av: "1 kr räknas
 * med" (docs/design.md, Listrader). Talet ar berakningens eget –
 * inlagtForKostnad, samma som underlaget och arssummorna – aldrig en egen
 * uppraknad differens.
 *
 * Raden ar det som ersatter en procentgrans for ROT (CLAUDE.md, under
 * granserna: "Det som ska fånga resten är inte en spärr utan en siffra på
 * skärmen"). Den som skrivit arbetskostnaden i ROT-faltet ska se ett tal som
 * inte stammer med fakturan. Uppmatt i produktionen: 18 000 kr med 6 000 kr
 * privat och 11 999 kr ROT visade tre tal och aldrig den krona som raknades.
 *
 * Null nar ingenting dragits av – da ar talet beloppet, och raden vore en
 * upprepning – och for ett kvitto som satts at sidan, som inte raknas alls
 * och sager det med en egen rad.
 *
 * Null ocksa for ett kvitto daterat fore tilltradet (raknasAldrig): det
 * raknas aldrig i underlaget, och "… räknas med" bredvid "Daterat före
 * tillträdet" sa emot sig sjalv (docs/design.md, "Ett kvitto före
 * tillträdet räknas inte med någonstans"). Uppmatt i produktionen
 * 2026-11-26 pa kvittolistan, startskarmen, kvittosidan och Återstår.
 * Parametern ar obligatorisk, sa att ingen skarm kan glomma fragan.
 */
export function raknasMedRad(kostnad: Kostnad, raknasAldrig: boolean): string | null {
  if (kostnad.arkiverad || kostnad.totalbelopp === null || raknasAldrig) return null;
  const raknas = avrunda(inlagtForKostnad(kostnad));
  if (raknas === kostnad.totalbelopp) return null;
  return `${formateraKronor(raknas)} räknas med`;
}

/**
 * Det som avgar under en rad som visar HELA kvittot (kvittolistan,
 * startskarmens sex senaste): kvittots ROT och dess privata del, och vad som
 * blir kvar – raden "… räknas med" (raknasMedRad). Totalbeloppet minus de tva
 * ar exakt vad kvittot raknas med (inlagtForKostnad). En funktion for bada
 * skarmarna – inga undantag per skarm (docs/design.md, Listrader) – och
 * resultatet foljer med avdragen, sa att ingen lista kan visa avdragen utan
 * det.
 *
 * Inte for projektsidan: dar visas projektets del av kvittot, och berakningens
 * tal ar projektets bidrag, inte kvittots. Samma lydelse med ett annat tal
 * vore varre an ingen rad (docs/design.md, Listrader).
 *
 * Ett utkast far inga rader alls (docs/design.md, "Ett kvittoutkast minns det
 * hon skrev"): ett sparat ROT-svar under en rad utan belopp vore en
 * upplysning om ett tal som inte star dar.
 *
 * Utkastraden nedan ar ett forsvar i djupled, inte den barande raden. Uppmatt
 * 2026-11-20: tas den bort ensam faller ingenting, eftersom bostadensBelopp
 * redan ger 0 for ett utkast och darmed bade ROT och privat del blir 0. Den
 * star kvar for att regeln ska halla om bostadensBelopp nagon gang andras.
 * Det som vaktar regeln ar tester/utkast-gransen.test.ts, som faller nar
 * bada skydden ar borta.
 *
 * Ett kvitto som aldrig raknas (raknasAldrig: daterat fore tilltradet)
 * behaller ROT-raden och den privata delen men far ingen "… räknas med"
 * (raknasMedRad). ROT-raden star kvar av samma skal som pa projektsidan
 * (docs/design.md, "Ett kvitto som ingår i basen men inte i avdraget säger
 * det på sin rad"): beloppet ingar i arsrubrikens summa, och utan raden gar
 * summan inte att stamma av. Raden bar sitt tillstand
 * (RAKNAS_INTE_FORE_TILLTRADET) och ett dampat belopp – det satter anroparen.
 */
export function avgarForKvitto(
  kostnad: Kostnad,
  raknasAldrig: boolean,
): {
  rot: number;
  forsakring: number;
  bidrag: number;
  privat: number;
  raknasMed: string | null;
} {
  if (arUtkast(kostnad)) return { rot: 0, forsakring: 0, bidrag: 0, privat: 0, raknasMed: null };
  return {
    rot: rotForBelopp(kostnad, bostadensBelopp(kostnad)),
    forsakring: avrunda(forsakringForKostnad(kostnad)),
    bidrag: avrunda(erhalletBidragForKostnad(kostnad)),
    privat: privatBelopp(kostnad),
    raknasMed: raknasMedRad(kostnad, raknasAldrig),
  };
}

/**
 * Avgår-raderna som text, i samma ordning som Listrad skriver dem: ROT,
 * privat, räknas med. For de listor som skriver raderna sjalva i stallet for
 * genom Listrad – valen bland kvittona till ett projekt och Återstår i
 * exportvyn och PDF:en (src/lib/aterstar.ts). Ett stalle, sa att ordningen och
 * lydelsen inte kan glida isar mellan dem.
 */
export function avgarRader(a: ReturnType<typeof avgarForKvitto>): string[] {
  return [rotAvgarRad(a.rot), forsakringAvgarRad(a.forsakring), bidragAvgarRad(a.bidrag), privatAvgarRad(a.privat), a.raknasMed].filter((r): r is string => !!r);
}

/** "120 000 kr räknas med" – talet pa varje kvittorad. */
export function raknasMedText(oren: number): string {
  return `${formateraKronor(oren)} räknas med`;
}

/** Underraden for en del av en delad faktura: "Del av Blandad faktura". */
export function delAv(kvittonamn: string): string {
  return `Del av ${kvittonamn}`;
}

/**
 * Kvittoradens sista rad i listorna (docs/design.md, "Kvittoraden är samma rad
 * på tre skärmar", Kristoffer 2027-01-01): vad kvittot raknas med efter alla
 * avdrag – ROT och gron teknik, forsakringen och den privata delen. Star pa
 * varje kvitto som raknas, ocksa nar inget dragits av. Vad som dragits av
 * forklaras pa kvittots egen sida. Null for ett kvitto som inte raknas, ett
 * utkast och ett med svaret "Räkna inte med det" – de sager det sjalva.
 */
export function raknasMedIListan(kostnad: Kostnad, raknasAldrig: boolean): string | null {
  if (kostnad.arkiverad || arUtkast(kostnad) || kostnad.raknas_inte_med === true || raknasAldrig) return null;
  // Utan datum hor det inte till nagot ar och raknas inte an.
  if (kostnad.dokumentdatum === null) return null;
  return raknasMedText(avrunda(inlagtForKostnad(kostnad)));
}

/**
 * Kvittoradens huvudtext och rad under (docs/design.md, Kvittolistan):
 * anteckningen med leverantoren under. Saknas anteckningen ar leverantoren
 * huvudtext och har ingen rad under – aldrig leverantoren tva ganger. `namn`
 * ar null nar varken anteckning eller leverantor finns; anroparen valjer da
 * sin egen text. Datumet star pa kvittots sida och i underlagets fil, inte i
 * listorna; `datum` ges bara av den som vill ha det med.
 */
export function kvittoradText(k: {
  anteckning: string | null;
  leverantor: string | null;
  datum?: string | null;
}): { namn: string | null; underrad: string } {
  const anteckning = k.anteckning?.trim();
  const leverantor = k.leverantor?.trim() || null;
  if (anteckning) {
    return {
      namn: anteckning,
      underrad: [leverantor, k.datum].filter((d): d is string => !!d).join(" · "),
    };
  }
  return { namn: leverantor, underrad: k.datum ?? "" };
}
