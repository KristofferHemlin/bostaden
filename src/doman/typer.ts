// Domantyper for berakningarna. Fristaende fran Prisma sa att reglerna kan testas
// utan databas. Datum ar alltid strangen "YYYY-MM-DD" – ingen tidszon, per
// konventionerna i CLAUDE.md (tidszon skapar bara arsskiftesbuggar).

// Fragetradets atgardstyp (produktspec 4.1, fraga 2-4).
export type Atgardstyp = "nybyggnad" | "planlosning" | "nytt_tillagg" | "utbytt";

export type Regelparameterenhet = "oren" | "ar";

export type Upplatelseform = "bostadsratt" | "fastighet";

export interface Regelparameter {
  nyckel: string;
  varde: number;
  enhet: Regelparameterenhet;
  giltig_fran: string; // YYYY-MM-DD
  giltig_till: string | null; // null = tills vidare
}

export interface Radfordelning {
  /** null tillsammans med privat=true betyder att raddelen ar privat. */
  projekt_id: string | null;
  privat: boolean;
  /** Andel av radens belopp, 0..1. Summan pa en rad far vara < 1. */
  andel: number;
}

export interface Kostnadsrad {
  /** Radens id i databasen. Bara for att valja en del av en delad faktura i
   *  sorteringen (src/lib/kvittoval.ts); ingen berakning laser det. */
  id?: string;
  artikel: string;
  belopp: number; // oren
  fordelningar: Radfordelning[];
}

export interface Kostnad {
  id: string;
  /** oren. null = UTKAST: kvittot valt och uppladdat men uppgifterna inte
   *  ifyllda an. Ett utkast raknas inte in nagonstans (arssumma, troskel,
   *  export) och rensas aldrig automatiskt. */
  totalbelopp: number | null;
  /** Kvittots eller fakturans datum, YYYY-MM-DD – det enda datumet
   *  (CLAUDE.md, "Datumen", 2026-12-21). Det avgor aret for troskeln,
   *  femarsfonstret och den bakre gransen, och provas mot kopets och
   *  forsaljningens datum. null = utan datum: kostnaden hor inte till
   *  nagot ar och raknas inte in. Ett aldre kvitto som bara har ett
   *  betaldatum far det har (src/lib/doman-fran-db.ts). */
  dokumentdatum: string | null;
  rot_utnyttjat: number; // oren, 0 om inget
  /** Kvittots del av varje projekts forsakringsersattning, i oren, per
   *  projekt-id. Harlett, aldrig lagrat: fordelaForsakring
   *  (src/doman/forsakring.ts) satter det ur projektens svar (CLAUDE.md,
   *  "Försäkringsersättningen hör till projektet", 2026-12-09). Saknas det
   *  bar kvittot ingen ersattning. Exporten och projektsumman fordelar
   *  sjalva och litar aldrig pa det som foljt med in. */
  forsakring?: Readonly<Record<string, number>>;
  /** Kvittots del av varje projekts bidrag fran stat eller kommun, i oren,
   *  per projekt-id. Harlett och satt av fordelaForsakring, som ovan. */
  erhallet_bidrag?: Readonly<Record<string, number>>;
  arkiverad: boolean;
  /** Svaret pa "gjordes arbetet innan du salde?" for ett kvitto daterat
   *  efter forsaljningsdatumet (CLAUDE.md, "Försäljningsgränsen"). Null ar
   *  obesvarat och raknas som nej. Saknar betydelse for ovriga kvitton. */
  arbete_fore_forsaljning: boolean | null;
  /** Svaret "Räkna inte med det" (CLAUDE.md, "Kvittona efter försäljningen").
   *  Null ar obesvarat. Andrar inget tal, men kvittot ar besvarat: ingen
   *  skarm ber om nagot mer for det (vadKvittotVantarPa,
   *  src/doman/genomgang.ts). Obligatoriskt, sa att en skarm inte kan lasa
   *  ett kvitto utan att svaret foljer med – till 2026-12-31 fick varje skarm
   *  sjalv minnas det, och fem glomde. */
  raknas_inte_med: boolean | null;
  rader: Kostnadsrad[];
}

export interface Projekt {
  id: string;
  namn: string;
  /** Fraga 2-4. null = hogen ar grupperad men annu inte klassificerad (fas 2 i
   *  genomgangen) – motsvarar den gamla modellens kategori = null. */
  atgardstyp: Atgardstyp | null;
  /** Fraga 5. Endast relevant nar atgardstyp ar "utbytt". */
  battre_kvalitet: boolean | null;
  /** Oren. Obligatorisk nar battre_kvalitet ar true, och
   *  0 < merkostnad < projektets belopp (CLAUDE.md, steg 2). Annars null. */
  merkostnad: number | null;
  /** Oren. Projektets belopp nar merkostnaden besvarades – skiljer det sig
   *  fran beloppet i dag stalls fragan igen. Null utan merkostnad, och for
   *  svar fran innan det sparades. */
  merkostnad_bas?: number | null;
  /** Oren. Vad forsakringen betalade for hela projektet (CLAUDE.md,
   *  2026-12-09). Null = obesvarat, raknas som nej; 0 = nej. */
  forsakringsersattning?: number | null;
  /** Oren. Vad hon betalade for projektet, efter ROT, nar fragan besvarades –
   *  skiljer det sig i dag stalls fragan igen. */
  forsakringsersattning_bas?: number | null;
  /** Oren. Bidrag fran stat eller kommun for hela projektet (CLAUDE.md,
   *  "Bidraget hör till projektet", 2027-01-01). Null = obesvarat, 0 = nej. */
  erhallet_bidrag?: number | null;
  /** Oren. Vad hon betalade for projektet, efter ROT och forsakringen, nar
   *  fragan besvarades – skiljer det sig i dag stalls fragan igen. */
  erhallet_bidrag_bas?: number | null;
  /** Fraga 6, heltal 0-5. Stalls bara nar atgarden har en reparationsdel. */
  skick_forvarv: number | null;
  /** Fraga 7, heltal 0-5. null fram till forsaljningen. */
  skick_forsaljning: number | null;
  /** Markerad vid forsaljningen som en tidigare gang av samma del av
   *  bostaden – reparationsunderlaget nollas i steg 3 (src/doman/samma-del.ts).
   *  Optional/default false. */
  tidigare_gang_samma_del?: boolean;
}

export interface Bostad {
  upplatelseform: Upplatelseform;
  inkopsdatum: string; // YYYY-MM-DD
  forsaljningsdatum: string | null; // YYYY-MM-DD, null tills markerad som sald
  /** Reparation och underhall raknas aldrig med om bostaden var nybyggd vid
   *  forvarvet (produktspec 4.6) – utom vid ombildning fran hyresratt, se
   *  ombildning_fran_hyresratt nedan.
   *
   *  null = bostadsfragorna ar obesvarade. Satts ur databasen ENDAST via
   *  bostadsfragorForBerakning (src/doman/bostadsfragor.ts) – aldrig ur den
   *  rå kolumnen, som ger false for obesvarat. */
  nybyggd_vid_forvarv: boolean | null;
  /** Upphaver nybyggd_vid_forvarv-undantaget (produktspec 4.6): kopte man sin
   *  hyresratt vid en ombildning fanns lagenheten redan och var anvand, aven
   *  om man formellt ar forsta agare av bostadsratten. Optional/default false
   *  sa att befintliga anrop som bara satter nybyggd_vid_forvarv inte behover
   *  andras. */
  ombildning_fran_hyresratt?: boolean;
}

export interface Medlemskap {
  /** Procent, 0 < andel <= 100. null = underlaget multipliceras inte: andelen
   *  ar inte angiven, eller medlemmarnas andelar gar inte ihop (CLAUDE.md,
   *  "Andelen ar null tills den besvarats"). Aldrig 100 som gissning. */
  agarandel: number | null;
}
