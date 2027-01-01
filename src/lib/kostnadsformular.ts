// Tolkning och validering av inmatningens falt (src/app/kostnad/nytt). Delas av
// server-actionen och formularet sjalvt: formularet provar samma regler innan
// det fragar om bilagan eller skickar nagot, och servern provar dem igen. En
// enda uppsattning regler, sa att de tva aldrig kan saga olika saker.
//
// Alla fel samlas, i den ordning falten star pa skarmen – belopp, ROT, privat
// del, datum, leverantor – sa att varje falt far sin egen mening och fokus hamnar pa det
// forsta (docs/design.md, "Nar ett formular vagrar"). Servern anvander det
// forsta.

import { dateratForeTilltradet } from "@/doman/atgardsberakning";
import type { Kostnadsrad } from "@/doman/typer";
import type { Faltfel } from "@/lib/formularfel";
import { fortidigtDatumFel, TIDIGASTE_DATUM } from "@/lib/datum";
import { OTYDLIGT_BELOPP } from "@/lib/belopp-text";
import { formateraKronor, oreFranKronor, otydligtBelopp } from "@/lib/format";
import { byggRedigeradeRader } from "@/lib/kostnadsuppdelning";

/** Faltens namn i FormData. */
export type Kostnadsfalt =
  | "totalbelopp"
  | "rot_utnyttjat"
  | "privatbelopp"
  | "dokumentdatum"
  | "leverantor";

export interface TolkadKostnad {
  leverantor: string;
  totalbelopp: number;
  dok: Date;
  anteckning: string | null;
  rotUtnyttjat: number | null;
  /** Kostnadens rader: en pa hela beloppet, eller Privat plus resten nar en
   *  privat del angetts – samma rader som andringslaget bygger. */
  rader: Kostnadsrad[];
}

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
// Undre grans: regelparametrarna seedas med giltig_fran 1970-01-01. En kostnad
// med ett datum fore dess avvisas har i stallet for att berakningen kastar fel.
// Undre gransen ar TIDIGASTE_DATUM i @/lib/datum.

/** Ett belopp som anvandaren kan ha lamnat tomt eller pa noll blir null. */
function positivtEllerNull(varde: number | null): number | null {
  return varde !== null && varde > 0 ? varde : null;
}

/** Det storsta belopp ett kvitto kan sparas med: kolumnen ar int4, i oren
 *  (docs/design.md, "För stort belopp"). En grans for vad som gar att spara,
 *  inte en gissning om vad ett kvitto kan kosta. */
export const STORSTA_KVITTOBELOPP = 2_147_483_647;
export const BELOPPET_FOR_STORT = "Beloppet är för stort. Kontrollera antalet siffror.";

/** Varfor ett totalbelopp inte gar att spara, eller null. */
export function totalbeloppetsFel(oren: number | null): string | null {
  if (oren === null || oren <= 0) return "Fyll i ett belopp större än noll, t.ex. 1 020,95.";
  return oren > STORSTA_KVITTOBELOPP ? BELOPPET_FOR_STORT : null;
}

/** Delad falttolkning for bade "skapa ny" och "slutfor utkast". */
export function tolkaKostnadsformular(
  formData: FormData,
): TolkadKostnad | { felen: Faltfel<Kostnadsfalt>[] } {
  const leverantor = String(formData.get("leverantor") ?? "").trim();
  const beloppText = String(formData.get("totalbelopp") ?? "");
  const dokumentdatum = String(formData.get("dokumentdatum") ?? "").trim();
  const anteckning = String(formData.get("anteckning") ?? "").trim();

  // ROT-avdraget (docs/design.md, "ROT-avdrag"). Ett enda falt, far lamnas tomt,
  // anges i kronor. Det ar det enda som paverkar underlaget av det en
  // entreprenorsfaktura bar – arbets- och materialuppdelning efterfragas inte.
  const rotText = String(formData.get("rot_utnyttjat") ?? "");
  const rotUtnyttjat = positivtEllerNull(oreFranKronor(rotText));

  const felen: Faltfel<Kostnadsfalt>[] = [];
  // Annars sparades kvittot utan avdraget, och bostadens del blev for hog.
  if (otydligtBelopp(rotText)) felen.push({ falt: "rot_utnyttjat", fel: OTYDLIGT_BELOPP });

  const totalbelopp = oreFranKronor(beloppText);
  const beloppsfel = totalbeloppetsFel(totalbelopp);
  const giltigtBelopp = totalbelopp !== null && beloppsfel === null;
  if (beloppsfel) felen.push({ falt: "totalbelopp", fel: beloppsfel });

  // Den privata delen (docs/design.md, "Uppdelning av kvitto"). Valfri: saknas
  // faltet (fragan hopfalld) eller ar det tomt ar inget privat. Samma regler och
  // samma rader som andringslaget – byggRedigeradeRader ar den enda platsen som
  // bestammer dem, och dess fel for en privat del lika stor som kvittot galler
  // har ocksa.
  const privatText = String(formData.get("privatbelopp") ?? "").trim();
  let privatbelopp = 0;
  let privatFel: string | null = null;
  if (privatText !== "") {
    const parsat = oreFranKronor(privatText);
    if (parsat === null || parsat <= 0) {
      privatFel = "Ange ett privatbelopp större än noll, t.ex. 400.";
    } else {
      privatbelopp = parsat;
    }
  }
  const raderna =
    giltigtBelopp && privatFel === null
      ? byggRedigeradeRader({
          totalbelopp,
          artikel: leverantor,
          projektId: null,
          privatbelopp,
        })
      : null;
  if (raderna && "fel" in raderna) {
    privatFel = raderna.fel;
    privatbelopp = 0;
  }

  // ROT-beloppet ar en reduktion pa arbetsdelen och alltid mindre an kvittots
  // del som hor till bostaden (avdragensFel nedan): totalbeloppet minus den
  // privata delen. Inmatningen har ingen forsakringsersattning.
  if (giltigtBelopp && rotUtnyttjat !== null) {
    const fel = avdragensFel({
      bas: totalbelopp - privatbelopp,
      harPrivatDel: privatbelopp > 0,
      rot: rotUtnyttjat,
      forsakring: 0,
    });
    if (fel) felen.push({ falt: "rot_utnyttjat", fel: fel.fel });
  }
  if (privatFel) felen.push({ falt: "privatbelopp", fel: privatFel });

  // Inmatningens enda datumfalt ar kvittots eller fakturans datum, och det ar
  // obligatoriskt (CLAUDE.md, "Datumen", 2026-12-21). Betaldatumet skrivs inte.
  if (dokumentdatum === "") {
    felen.push({ falt: "dokumentdatum", fel: "Fyll i datumet." });
  } else if (!DATUM.test(dokumentdatum)) {
    felen.push({ falt: "dokumentdatum", fel: "Datumet har fel format." });
  } else if (dokumentdatum < TIDIGASTE_DATUM) {
    felen.push({ falt: "dokumentdatum", fel: fortidigtDatumFel("Datum") });
  }

  if (!leverantor) felen.push({ falt: "leverantor", fel: "Fyll i leverantör." });

  if (felen.length > 0 || totalbelopp === null || !raderna || "fel" in raderna) {
    return { felen };
  }

  return {
    leverantor,
    totalbelopp,
    dok: new Date(`${dokumentdatum}T00:00:00.000Z`),
    anteckning: anteckning || null,
    rotUtnyttjat,
    rader: raderna.rader,
  };
}

/**
 * Hjalptexten vid Privat del, i inmatningen och i kvittots andringslage
 * (docs/design.md, "Momsen står i hjälptexten"). Samma bas som totalbeloppet:
 * kvittots belopp ar inklusive moms, och det som dras ifran maste vara det
 * ocksa. Till 2026-11-21 sa texten inte vilken bas beloppet hade, och en
 * nettorad avlast fran kvittot drog av for lite – bostadens del blev for hog.
 */
/** Fragan och faltet for avdraget pa fakturan: ROT eller gron teknik
 *  (docs/design.md, "ROT-avdrag", "Grön teknik"). Samma falt och samma
 *  uträkning for bada. */
export const AVDRAG_FRAGA = "Drogs ROT eller grön teknik av på fakturan?";
export const AVDRAG_ETIKETT = "ROT eller grön teknik";

export const PRIVAT_DEL_HJALPTEXT = "Ange beloppet som inte hörde till bostaden, inklusive moms. Resten räknas med.";

/** En fraga om sparandet som inmatningen kan stalla. */
export type Sparfraga = "tilltrade" | "belopp" | "bilaga";

/** Fragan nar ett kvitto ar pa mer an bostaden kostade (docs/design.md,
 *  "Frågan om ett belopp över köpeskillingen", Kristoffer 2027-01-01). Den
 *  fangar en siffra for mycket och ar aldrig en sparr. */
export const OVER_KOPESKILLINGEN_RUBRIK = "Beloppet är högre än köpeskillingen";
export const overKopeskillingenText = (belopp: number, kopeskilling: number) =>
  `Kvittot är på ${formateraKronor(belopp)}, och bostaden köptes för ${formateraKronor(kopeskilling)}. Stämmer det?`;
export const ANDRA_BELOPPET = "Ändra beloppet";
export const BELOPPET_STAMMER = "Beloppet stämmer";

/** Ska fragan stallas? Inte utan kopeskilling, och inte for det belopp hon
 *  redan bekraftat (eller som redan var sparat). */
export function overKopeskillingen({
  belopp,
  kopeskilling,
  bekraftat,
}: {
  /** I oren, null nar faltet inte gar att lasa. */
  belopp: number | null;
  kopeskilling: number | null;
  bekraftat: number | null;
}): boolean {
  return belopp !== null && kopeskilling !== null && belopp > kopeskilling && belopp !== bekraftat;
}

/**
 * Vilka fragor om sparandet som aterstar, i turordning.
 *
 *   * "tilltrade" (docs/design.md, "Bekräftelsen vid sparandet"): kvittot ar
 *     daterat fore tilltradet och just det datumet ar inte bekraftat. Forst,
 *     eftersom ett feltypat arstal tar pengarna ur underlaget. Bara den undre
 *     gransen – efter forsaljningen ar det vanliga fallet det korrekta.
 *   * "belopp": kvittot ar pa mer an kopeskillingen, och just det beloppet ar
 *     inte bekraftat (overKopeskillingen).
 *   * "bilaga" (produktspec 4.7): ingen bilaga och "Spara ändå" inte valt.
 *     Stalls inte for ett kvitto vars datum just bekraftats fore tilltradet:
 *     det star utanfor underlaget, och "Datumet stämmer" ska spara, precis
 *     som "Spara ändå" sparar – inte oppna en fraga till.
 */
export function sparfragor({
  kvittodatum,
  inkopsdatum,
  bekraftatKvittodatum,
  belopp,
  kopeskilling,
  bekraftatBelopp,
  harBilaga,
  bilagaBekraftad,
}: {
  /** ISO-datum, eller "" nar faltet inte ar ett komplett datum. */
  kvittodatum: string;
  inkopsdatum: string;
  /** Det kvittodatum som bekraftats med "Datumet stämmer", eller null. */
  bekraftatKvittodatum: string | null;
  /** Totalbeloppet i oren, och bostadens kopeskilling. */
  belopp: number | null;
  kopeskilling: number | null;
  /** Det belopp som bekraftats med "Beloppet stämmer", eller null. */
  bekraftatBelopp: number | null;
  harBilaga: boolean;
  bilagaBekraftad: boolean;
}): Sparfraga[] {
  const foreTilltradet = dateratForeTilltradet(
    kvittodatum || null,
    inkopsdatum,
  );
  const tilltradeBekraftat =
    foreTilltradet && bekraftatKvittodatum === kvittodatum;
  const fragor: Sparfraga[] = [];
  if (foreTilltradet && !tilltradeBekraftat) fragor.push("tilltrade");
  if (overKopeskillingen({ belopp, kopeskilling, bekraftat: bekraftatBelopp })) fragor.push("belopp");
  if (!harBilaga && !bilagaBekraftad && !tilltradeBekraftat) {
    fragor.push("bilaga");
  }
  return fragor;
}

/**
 * Gransen for de tva tal som dras fran en kostnad i steg 1 (CLAUDE.md, steg 1
 * och tabellen i steg 2):
 *
 *   0 ≤ rot_utnyttjat < bas                    strangt – ROT ar en reduktion pa
 *                                              arbetsdelen, aldrig hela fakturan
 *   0 ≤ forsakringsersattning ≤ bas            lika med tillats – en forsakring
 *                                              kan ha betalat hela skadan
 *   rot_utnyttjat + forsakringsersattning ≤ bas
 *
 * `bas` ar kvittots del som hor till bostaden – totalbeloppet minus privata
 * rader – eftersom det ar den steg 1 drar ROT och ersattning fran
 * (bostadensBelopp, src/doman/berakningar.ts). Utan privat del ar det
 * totalbeloppet. Fastslaget 2026-10-19.
 *
 * Utan gransen klams avdragsgrundande tyst till noll i steg 1, och en hel
 * kostnad forsvinner ur underlaget utan ett ord. Spärra det som inte kan vara
 * sant, forklara det som kan (docs/design.md).
 *
 * Meddelandet innehaller talet det galler (docs/design.md, "När ett formulär
 * vägrar"). Gransen for ROT och forsakring ar harledd, inte avlast –
 * Skatteverket fragar aldrig efter ett ROT-belopp (CLAUDE.md).
 */
export function avdragensFel({
  bas,
  harPrivatDel,
  rot,
  forsakring,
}: {
  /** Kvittots del som hor till bostaden, i oren. */
  bas: number;
  /** Om en del av kvittot ar privat – da sager meddelandet det. */
  harPrivatDel: boolean;
  rot: number;
  forsakring: number;
}): { fel: string; falt: "rot_utnyttjat" | "forsakringsersattning" } | null {
  const vad = harPrivatDel
    ? "det är vad kvittot kostade utan den privata delen"
    : "det är vad kvittot kostade";
  // Faltet meningen hor till: ROT och summan star vid ROT-faltet – det ar
  // det tal anvandaren har framfor sig och kan andra. Forsakringsersattningen
  // har inget eget falt i dag; anroparen visar den dar basen andrades.
  if (rot > 0 && rot >= bas) {
    return {
      fel: `Ange ett avdrag mindre än ${formateraKronor(bas)} – ${vad}.`,
      falt: "rot_utnyttjat",
    };
  }
  if (forsakring > bas) {
    return {
      fel: `Försäkringsersättningen kan vara högst ${formateraKronor(bas)} – ${vad}.`,
      falt: "forsakringsersattning",
    };
  }
  if (rot + forsakring > bas) {
    return {
      fel: `Avdraget på fakturan och försäkringsersättningen blir tillsammans ${formateraKronor(rot + forsakring)}, men kvittot kostade ${formateraKronor(bas)}${harPrivatDel ? " utan den privata delen" : ""}.`,
      falt: "rot_utnyttjat",
    };
  }
  return null;
}
