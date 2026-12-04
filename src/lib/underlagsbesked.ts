// Beskedet fore ett sparande som andrar vilka kvitton som raknas (docs/design.md,
// "Beskedet när ett värde ändrar vilka kvitton som räknas"). Ren modul utan
// databas: typen gar fran servern till webblasaren, och texterna byggs pa
// samma satt pa bada sidor.

import type { Underlagsandring } from "@/doman/underlagsandring";
import { formateraAntal, formateraKronor } from "@/lib/format";

/** Det servern svarar i stallet for att spara, tills hon bekraftat. */
export interface Underlagsbesked extends Underlagsandring {
  /** Byts upplatelseformen blir lagrade svar om bostaden obesvarade igen –
   *  en forlust som inte syns i talen. */
  bostadsfragorNollstalls: boolean;
  /** De varden som faktiskt andras och har en egen mening pa orsaksraden,
   *  i tabellens ordning. Tilltradesdatumet har ingen: "hamnar utanför ditt
   *  innehav" sager redan varfor. */
  andradeVarden: AndratVarde[];
  /** Vad bekraftelsen galler: de nya vardena. Skickas tillbaka med "Spara
   *  ändå", och sparandet gar igenom bara om det ar samma varden – andrar hon
   *  nagot efter "Avbryt" fragar appen igen. Ingen sakerhet, en bekraftelse. */
  bekraftelse: string;
}

/** Faltet "Spara ändå" skickar bekraftelsen i. */
export const BEKRAFTAD_ANDRING = "bekraftad_andring";

// Ordagrant ur docs/design.md, citatet och tabellen under "Beskedet när ett
// värde ändrar vilka kvitton som räknas" (tester/underlagsbesked.test.ts
// laser dem dar).
export const UNDERLAGSBESKED_RUBRIK = "Ändringen påverkar ditt underlag";
export const UNDERLAGSBESKED_SPARA = "Spara ändå";
export const UNDERLAGSBESKED_AVBRYT = "Avbryt";

export type AndratVarde = "forsaljningsdatum" | "upplatelseform" | "forsta_agaren";

/** Ordagrant ur tabellen i design.md, under "Beskedet när ett värde ändrar
 *  vilka kvitton som räknas" – en mening per varde, i tabellens ordning. */
export const VARDETS_MENING: Record<AndratVarde, string> = {
  forsaljningsdatum: "Reparationer räknas bara försäljningsåret och de fem åren före.",
  upplatelseform: "Grundförbättringar räknas från olika år för ett småhus och en bostadsrätt.",
  forsta_agaren: "Svaret avgör om reparationer räknas med.",
};
const VARDENAS_ORDNING: AndratVarde[] = ["forsaljningsdatum", "upplatelseform", "forsta_agaren"];

/** "Kvitton för ", beloppet, " slutar räknas med." – i delar, sa att beloppet
 *  kan sta i fetstil som i design.md. Null nar raden inte ska sta dar. */
export function kronradensDelar(oren: number | null, riktning: "slutar" | "borjar") {
  if (oren === null || oren === 0) return null;
  return {
    fore: "Kvitton för ",
    belopp: formateraKronor(oren),
    efter: riktning === "slutar" ? " slutar räknas med." : " börjar räknas med.",
  };
}

/** "5 000" ur 500 000 oren – beloppet i "5 000-gränsen", utan "kr". */
function gransen(oren: number): string {
  return formateraAntal(Math.round(oren / 100));
}

/** Antalet i ord till och med tolv, annars med siffror (docs/design.md,
 *  "Antalet skrivs med bokstäver till och med tolv"). Neutrum: kvitto och år. */
const ORD = ["noll", "ett", "två", "tre", "fyra", "fem", "sex", "sju", "åtta", "nio", "tio", "elva", "tolv"];
function antal(n: number): string {
  return n <= 12 ? ORD[n] : formateraAntal(n);
}

/**
 * Orsakerna, inte kvittona – forst meningen om varje andrat varde (docs/design.md: "Andra raden namnger orsakerna"),
 * med lydelserna ur tabellen under "Beskedet när ett värde ändrar vilka
 * kvitton som räknas" – också när underlaget växer, den farliga riktningen.
 * Ordningen: kvitton ut, kvitton in, år under, år över. Null när ingen av de
 * fyra gäller – då står bara talet.
 */
export function orsaksraden(
  b: Pick<Underlagsandring, "kvittonUtanforInnehavet" | "kvittonInnanforInnehavet" | "arUnderTroskeln" | "arOverTroskeln"> & {
    andradeVarden?: readonly AndratVarde[];
  },
): string | null {
  const meningar = VARDENAS_ORDNING.filter((v) => b.andradeVarden?.includes(v)).map((v) => VARDETS_MENING[v]);
  const kvitton = (n: number) => `${antal(n)} ${n === 1 ? "kvitto" : "kvitton"}`;
  const delar: string[] = [];
  if (b.kvittonUtanforInnehavet > 0) delar.push(`${kvitton(b.kvittonUtanforInnehavet)} hamnar utanför ditt innehav`);
  if (b.kvittonInnanforInnehavet > 0) delar.push(`${kvitton(b.kvittonInnanforInnehavet)} kommer innanför ditt innehav`);
  if (b.arUnderTroskeln) {
    delar.push(`${antal(b.arUnderTroskeln.antal)} år faller under ${gransen(b.arUnderTroskeln.troskelbelopp)}-gränsen`);
  }
  if (b.arOverTroskeln) {
    delar.push(`${antal(b.arOverTroskeln.antal)} år når över ${gransen(b.arOverTroskeln.troskelbelopp)}-gränsen`);
  }
  if (delar.length > 0) {
    const text = delar.join(", och ");
    meningar.push(`${text[0].toUpperCase()}${text.slice(1)}.`);
  }
  return meningar.length === 0 ? null : meningar.join(" ");
}

/** Ordagrant ur tabellen i design.md, raden "Upplåtelseformen byts". Sidan
 *  heter Frågor om bostaden, och dit leder underlaget sedan. */
export const BOSTADSFRAGOR_NOLLSTALLS = "Frågorna om bostaden behöver besvaras igen.";
