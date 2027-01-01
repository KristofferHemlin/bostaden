// Ett kvitto som ingar i projektets bas men inte i avdraget (docs/design.md,
// "Ett kvitto som ingår i basen men inte i avdraget säger det på sin rad").
//
// Merkostnaden fordelas pa hela projektets belopp, ocksa kvitton som sedan
// nollas i steg 3 (CLAUDE.md, "Kostnader som faller bort senare får ändå sin
// del"). Talen ar ratt; det som fattades var att projektsidan sa det. Raden
// och summans "varav" berattar – de raknar ingenting nytt och andrar inget
// tal.
//
// Vilka kvitton: de som steg 3 nollar HELT. I dag ar det ett skal: kvittot ar
// daterat fore tilltradet – samma jamforelse som berakningen och Återstår
// (dateratForeTilltradet). Den bakre tidsgransen nollar grundforbattringsdelen,
// inte kvittot, och ar inte med (docs/design.md, rattat 2026-11-25).
// Femarsfonstret, nybyggd-regeln och troskeln nollar en del eller ett ar.
//
// Betaldatumet spelar ingen roll har (docs/design.md, "Obetald lovar något den
// inte kan hålla"): tilltradesgransen provar kvittots datum, sa ett obetalt
// kvitto fore tilltradet raknas aldrig, hur det an betalas. Tilltradet avgor
// forst – fore raden "Obetald". Arkiverade kvitton och utkast ar inte med:
// de har sina egna tillstand.

import { arBortvalt, arUtkast, bidragForKostnad, summeraInlagt } from "@/doman/berakningar";
import { dateratForeTilltradet, efterForsaljningen } from "@/doman/atgardsberakning";
import type { Kostnad } from "@/doman/typer";
import { foreLasarensKop } from "@/lib/aterstar";
import { RAKNAS_INTE_MED } from "@/lib/deklaration-text";
import { formateraKronor, sparadDag } from "@/lib/format";

// Ordagrant ur docs/design.md, samma avsnitt
// (tester/projekt-raknas-inte.test.ts laser dem dar). Hart mellanslag i
// "räknas inte": annars bryts raden vid 360 px som "… · räknas" / "inte i
// underlaget", och forsta raden lases som sin motsats bredvid beloppet
// (docs/design.md, "Tillträdesraden bryter på negationen").
export const RAKNAS_INTE_FORE_TILLTRADET = "Daterat före köpet · räknas\u00a0inte i underlaget";

// Nej pa fragan om arbetet gjordes fore forsaljningen
// (docs/design.md, "Kvittodatum utanför innehavet", 2026-12-07). Samma harda
// mellanslag, av samma skal.
export const RAKNAS_INTE_EFTER_FORSALJNINGEN = "Daterat efter försäljningen · räknas\u00a0inte i underlaget";

// Obesvarat: om det raknas avgors av hennes svar, och underlagets summa har
// kvittot med (2026-12-31).
export const DATERAT_EFTER_FORSALJNINGEN = "Daterat efter försäljningen";

/** Ett kvitto utan datum, i varje lista: det raknas inte an. */
export const SAKNAR_DATUM = "Saknar datum – räknas när datumet är ifyllt";

/** Ett kvitto fran fore den dag lasaren kopte in sig: hennes del ar 0 %
 *  (CLAUDE.md, "Delägare som fick sina andelar vid olika tillfällen"). */
export const FORE_DITT_KOP = "Från före ditt köp, räknas\u00a0inte för\u00a0dig";

/** Bostadens tva granser for vilka kvitton som var hennes. Forsaljnings-
 *  datumet ar null fore forsaljningen, och da finns ingen ovre grans. */
export interface Innehavsgranser {
  inkopsdatum: string;
  forsaljningsdatum: string | null;
  /** Dagen lasaren kopte in sig. Bara for raderna i listorna – inget tal
   *  prover den. */
  lasarenFran?: string;
}

/** "varav 43 807,50 kr räknas inte" – efter summan, i samma matt som den
 *  (projektSumma: utan privat del, efter ROT). Tva harda mellanslag, inte
 *  fler (docs/design.md, "Två mellanslag, inte fler"): mellan "varav" och
 *  talet, sa att ordet aldrig blir sist pa en rad skilt fran sitt belopp, och
 *  inuti "räknas inte", sa att negationen aldrig star ensam pa nasta rad och
 *  raden ovanfor lases som sin motsats. Beloppet haller ihop av sina egna;
 *  mellanslaget mellan beloppet och "räknas" ska kunna brytas – hela satsen
 *  som block ar 241 px och svammar over vid 360 px. */
export function varavRaknasInteText(oren: number): string {
  return `varav\u00a0${formateraKronor(oren)} räknas\u00a0inte`;
}

/**
 * Vilket tillstand en kvittorad i ett projekt bar. Det som gor kvittot
 * permanent utanfor vinner over det som bara drojer (docs/design.md, "Ett
 * arkiverat kvitto i ett projekt säger ingenting om att det är arkiverat"):
 *
 * 1. arkiverat – ligger utanfor basen, sa tilltradesraden ("ingår i basen men
 *    inte i avdraget") vore osann om det
 * 2. daterat fore tilltradet – raknas aldrig, hur det an betalas
 * 3. utan_datum – raknas nar datumet ar ifyllt
 *
 * Varje steg provar sitt eget villkor och inte de andras uteslutningar, sa
 * att en omkastad ordning andrar utfallet och faller i sitt prov.
 */
export type ProjektradensTillstand =
  | "hor_inte_till_bostaden"
  | "fore_tilltradet"
  | "efter_forsaljningen"
  | "utan_datum"
  | null;

export function projektradensTillstand(k: Kostnad, granser: Innehavsgranser): ProjektradensTillstand {
  if (k.arkiverad) return "hor_inte_till_bostaden";
  if (!arUtkast(k) && dateratForeTilltradet(k.dokumentdatum, granser.inkopsdatum)) return "fore_tilltradet";
  if (!arUtkast(k) && efterForsaljningen(k, granser.forsaljningsdatum) !== null) return "efter_forsaljningen";
  if (!k.dokumentdatum) return "utan_datum";
  return null;
}

/** Vilken av de tva granserna som nollar kvittot helt, eller null. */
export function utanforInnehavet(k: Kostnad, granser: Innehavsgranser): "fore_tilltradet" | "efter_forsaljningen" | null {
  if (k.arkiverad || arUtkast(k)) return null;
  if (dateratForeTilltradet(k.dokumentdatum, granser.inkopsdatum)) return "fore_tilltradet";
  if (efterForsaljningen(k, granser.forsaljningsdatum) !== null) return "efter_forsaljningen";
  return null;
}

/** Granserna ur en sparad bostadsrad. */
export function innehavsgranser(
  bostad: { inkopsdatum: Date; forsaljningsdatum: Date | null },
  lasarenFran?: string,
): Innehavsgranser {
  return {
    lasarenFran,
    inkopsdatum: sparadDag(bostad.inkopsdatum),
    forsaljningsdatum: bostad.forsaljningsdatum ? sparadDag(bostad.forsaljningsdatum) : null,
  };
}

/** Tillstandsraden for ett kvitto utanfor innehavet, eller null. */
export function raknasInteRad(k: Kostnad, granser: Innehavsgranser): string | null {
  const u = utanforInnehavet(k, granser);
  if (u === "fore_tilltradet") return RAKNAS_INTE_FORE_TILLTRADET;
  if (u === null) return null;
  return efterForsaljningen(k, granser.forsaljningsdatum) === "obesvarad" ? DATERAT_EFTER_FORSALJNINGEN : RAKNAS_INTE_EFTER_FORSALJNINGEN;
}

/** Tillstandsraden i kvittolistan och oversiktens Senaste kvitton: utanfor
 *  innehavet forst, sedan svaret "Räkna inte med det" (docs/design.md,
 *  "Kvittona efter försäljningen", 2026-12-17). Svaret andrar inget tal, bara
 *  att raden slutar saga "räknas med" om ett kvitto som inte raknas. */
export function listradensTillstand(
  k: Kostnad,
  granser: Innehavsgranser,
): string | null {
  const utanfor = raknasInteRad(k, granser);
  // Obesvarat om arbetet, men svarat om kvittot: det svaret sager mer.
  if (utanfor === DATERAT_EFTER_FORSALJNINGEN && arBortvalt(k)) return RAKNAS_INTE_MED;
  return utanfor ?? (arBortvalt(k) ? RAKNAS_INTE_MED : foreLasarensEgetKop(k, granser) ? FORE_DITT_KOP : null);
}

/** Kvittot ar fran fore lasarens eget kop, och raknas inte for henne. */
export function foreLasarensEgetKop(k: Kostnad, granser: Innehavsgranser): boolean {
  return !arUtkast(k) && foreLasarensKop(k.dokumentdatum, granser.lasarenFran);
}

/** Sant for ett kvitto som steg 3 nollar helt, betalt eller inte. */
export function raknasInteIUnderlaget(k: Kostnad, granser: Innehavsgranser): boolean {
  return utanforInnehavet(k, granser) !== null;
}

/** Den del av projektSumma som kommer fran sadana kvitton, i oren. Ett
 *  obetalt kvitto fore tilltradet ar med: det ar med i projektSumma, som
 *  raknar oavsett betaldatum, och det raknas aldrig i underlaget. */
export function projektSummaSomRaknasInte(
  kostnader: readonly Kostnad[],
  projektId: string,
  granser: Innehavsgranser,
): number {
  let summa = 0;
  for (const k of kostnader) {
    if (raknasInteIUnderlaget(k, granser)) summa += bidragForKostnad(k, projektId);
  }
  return summa;
}

/** Den del av en arsrubriks summa i kvittolistan som kommer fran kvitton
 *  daterade fore tilltradet, i oren. Samma matt som summan (summeraInlagt:
 *  utan privat del, efter ROT), sa att "varav" ar en del av talet bredvid
 *  (docs/design.md, "Årsrubriken säger vad som inte räknas"). Arsrubriken
 *  raknar dem, liksom "Inlagt {ar}" – de ar inlagda – men de raknas aldrig i
 *  underlaget. */
export function arssummaSomRaknasInte(kostnader: readonly Kostnad[], granser: Innehavsgranser): number {
  // Bara det som ar avgjort (Kristoffer 2026-12-27, punkt 18 A): ett kvitto
  // efter forsaljningen med fragan om arbetet obesvarad ar en oppen fraga,
  // som ett osorterat kvitto, och ar inte med. Svaret nej ar med.
  return summeraInlagt(
    kostnader.filter(
      (k) =>
        raknasInteIUnderlaget(k, granser) && efterForsaljningen(k, granser.forsaljningsdatum) !== "obesvarad",
    ),
  );
}
