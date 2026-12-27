// Vem som far vilket paminnelsemejl, och nar (beslutat av Kristoffer
// 2026-12-27). Rena funktioner: databasen lases i ./utskick.ts.
//
// Granserna star har och bara har. De ar installningar i koden och lovas inte
// i nagon text, sa att de gar att andra. Alla dagar ar svenska dagar som ISO.

export type Arstid = "var" | "sommar" | "host" | "vinter";
export type Mejlsort = "kom_igang" | "april" | "juli" | "oktober" | "januari" | "deklarera";
export type Svar = "ja" | "nej";

export interface ArstidInfo {
  arstid: Arstid;
  namn: string;
  /** Manaden som den star under namnet; i lopande text med liten bokstav. */
  manad: string;
  mejl: Mejlsort;
  /** "MM-DD", dagen utskicket borjar. */
  dag: string;
}

/** I den ordning de visas. */
export const ARSTIDER: readonly ArstidInfo[] = [
  { arstid: "var", namn: "Vår", manad: "April", mejl: "april", dag: "04-15" },
  { arstid: "sommar", namn: "Sommar", manad: "Juli", mejl: "juli", dag: "07-01" },
  { arstid: "host", namn: "Höst", manad: "Oktober", mejl: "oktober", dag: "10-15" },
  { arstid: "vinter", namn: "Vinter", manad: "Januari", mejl: "januari", dag: "01-15" },
];

/** Minst sa manga dagar mellan tva mejl till samma person – och hogst ett per
 *  kalenderkvartal. Mejl om losenord och inbjudningar raknas inte. */
export const DAGAR_MELLAN_MEJL = 60;
/** Ett utskick far spridas over sa manga dagar nar mottagarna ar manga. */
export const UTSKICKSDAGAR = 14;
/** Kom igång gar sa manga dagar efter att kontot skapats. */
export const KOM_IGANG_EFTER_DAGAR = 7;
/** Ett nytt konto far inga arstidsmejl den forsta tiden, och Kom igång bara da. */
export const NYTT_KONTO_DAGAR = 30;
/** Den som nyss lagt in ett kvitto behover ingen paminnelse om det. */
export const NYLIGEN_KVITTO_DAGAR = 30;
/** Dags att deklarera skickas mellan de har dagarna, aret efter forsaljningen. */
export const DEKLARERA_FRAN = "03-15";
export const DEKLARERA_TILL = "04-14";
/** Kortet i appen star kvar tills deklarationstiden ar over. */
export const DEKLARATIONSKORT_TILL = "05-04";

const DAG_MS = 24 * 60 * 60 * 1000;

export function plusDagar(iso: string, dagar: number): string {
  return new Date(Date.parse(`${iso}T00:00:00.000Z`) + dagar * DAG_MS).toISOString().slice(0, 10);
}

function dagarMellan(fran: string, till: string): number {
  return Math.round((Date.parse(`${till}T00:00:00.000Z`) - Date.parse(`${fran}T00:00:00.000Z`)) / DAG_MS);
}

function kvartal(iso: string): string {
  return `${iso.slice(0, 4)}-${Math.ceil(Number(iso.slice(5, 7)) / 3)}`;
}

/** Mejlen gar bara mandag till fredag (beslutat av Kristoffer 2026-12-27). Det
 *  som skulle ha gatt pa en lordag eller sondag gar pa mandagen. */
export function arHelg(iso: string): boolean {
  const veckodag = new Date(`${iso}T00:00:00.000Z`).getUTCDay();
  return veckodag === 0 || veckodag === 6;
}

/** Slapper sparren fram ett mejl den dagen? */
export function sparrenSlapper(tidigareMejl: readonly string[], dag: string): boolean {
  return tidigareMejl.every((t) => kvartal(t) !== kvartal(dag) && Math.abs(dagarMellan(t, dag)) >= DAGAR_MELLAN_MEJL);
}

export interface Mottagare {
  svar: Svar | null;
  kontoSkapat: string;
  /** Finns nagot kvitto, i nagon av hennes bostader. */
  harKvitto: boolean;
  /** Dagen hon sjalv senast lade in ett kvitto. */
  senasteKvitto: string | null;
  harOsaldBostad: boolean;
  /** Dagarna hennes bostader saldes, utom dem hon sagt ar deklarerade. */
  forsaljningar: readonly string[];
  tidigareMejl: readonly { sort: string; period: string; dag: string }[];
  /** Ett tidigare mejl studsade eller anmaldes som skrap. */
  stoppad: boolean;
}

export interface ValtMejl {
  sort: Mejlsort;
  period: string;
}

export const EN_GANG = "en_gang";

/** Provmejlen fran /statistik har en egen period per gang. De raknas varken i
 *  sparren, turordningen eller statistiken. */
const PROV = "prov-";
export const provperiod = (nu: Date) => `${PROV}${nu.toISOString()}`;
export const arProv = (period: string) => period.startsWith(PROV);

/** Mejlet personen ska ha i dag, eller null. Ett enda, i ordningen Dags att
 *  deklarera, arstidens mejl, Kom igång. */
export function valjMejl(m: Mottagare, idag: string): ValtMejl | null {
  if (m.stoppad || m.svar !== "ja") return null;
  const dagar = m.tidigareMejl.map((t) => t.dag);
  if (!sparrenSlapper(dagar, idag)) return null;

  const ar = idag.slice(0, 4);
  const manadDag = idag.slice(5);
  const saldForraAret = m.forsaljningar.some((d) => d.slice(0, 4) === String(Number(ar) - 1));
  const nytt = (sort: Mejlsort, period: string): ValtMejl | null =>
    m.tidigareMejl.some((t) => t.sort === sort && t.period === period) ? null : { sort, period };

  if (saldForraAret && manadDag >= DEKLARERA_FRAN && manadDag <= DEKLARERA_TILL) {
    const val = nytt("deklarera", ar);
    if (val) return val;
  }

  const arstid = ARSTIDER.find((a) => {
    const start = `${ar}-${a.dag}`;
    return idag >= start && idag < plusDagar(start, UTSKICKSDAGAR);
  });
  if (
    arstid &&
    m.harOsaldBostad &&
    plusDagar(m.kontoSkapat, NYTT_KONTO_DAGAR) <= `${ar}-${arstid.dag}` &&
    (m.senasteKvitto === null || dagarMellan(m.senasteKvitto, idag) > NYLIGEN_KVITTO_DAGAR) &&
    // Januari star tillbaka for mejlet om deklarationen i mars.
    !(arstid.mejl === "januari" && saldForraAret)
  ) {
    const val = nytt(arstid.mejl, ar);
    if (val) return val;
  }

  // Kom igång gar fore nasta arstids mejl: ligger det for nara star arstidens
  // mejl over, och hon far det darpa.
  const alder = dagarMellan(m.kontoSkapat, idag);
  if (!m.harKvitto && alder >= KOM_IGANG_EFTER_DAGAR && alder < NYTT_KONTO_DAGAR) return nytt("kom_igang", EN_GANG);
  return null;
}

/** Star mottagaren pa listan for mejlet, som det ser ut i dag? For sidan
 *  /statistik. Det som bara skjuter upp eller hoppar over ett enstaka mejl –
 *  sparren, ett nytt konto, ett farskt kvitto – raknas inte bort har, eftersom
 *  det ser annorlunda ut den dag mejlet gar. */
export function narsAv(m: Mottagare, sort: Mejlsort, idag: string): boolean {
  if (m.stoppad || m.svar !== "ja") return false;
  if (sort === "kom_igang") {
    return (
      !m.harKvitto &&
      dagarMellan(m.kontoSkapat, idag) < NYTT_KONTO_DAGAR &&
      !m.tidigareMejl.some((t) => t.sort === "kom_igang")
    );
  }
  if (sort === "deklarera") {
    // Till och med sista utskicksdagen ar det arets mejl, darefter nasta ars.
    const ar = Number(idag.slice(0, 4));
    const saldAr = idag.slice(5) <= DEKLARERA_TILL ? ar - 1 : ar;
    return m.forsaljningar.some((d) => d.slice(0, 4) === String(saldAr));
  }
  return m.harOsaldBostad && ARSTIDER.some((a) => a.mejl === sort);
}

/** Ar det tid for kortet Dags att deklarera, for den som inte far mejlen? Vilka
 *  bostader det galler svarar attDeklarera pa (./val.ts). */
export function kanVisaDeklarationskortet(svar: Svar | null, idag: string): boolean {
  const manadDag = idag.slice(5);
  return svar !== "ja" && manadDag >= DEKLARERA_FRAN && manadDag <= DEKLARATIONSKORT_TILL;
}
