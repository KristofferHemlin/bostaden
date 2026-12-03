// Agarperioder: en delagare som fatt sin andel vid ett annat tillfalle an
// tilltradet. Regeln star i CLAUDE.md, "Delägare som fick sina andelar vid
// olika tillfällen" (beslutad 2026-12-03); har aterges den bara.
//
// Regeln: varje kvitto raknas for lasaren med
//   min(andelen hon agde pa kvittots datum, andelen hon ager vid forsaljningen)
// och 0 % for ett kvitto fran fore hennes tilltrade. Skalet: den del av en
// forbattring som hon agde da men inte ager nu hor till den forsaljning dar
// hon salde den delen; den del hon ager nu men inte agde da ingar i priset hon
// betalade for sin andel.
//
// Troskeln och femarsfonstret provas som forut, for hela bostaden. Det har
// andrar vilken andel av varje rad som ar lasarens – och, for den som kopt in
// sig, fran vilket skick hennes reparationer raknas (egetForvarvsdatum nedan).
//
// En lasare utan perioder raknas exakt som forut – samma andel hela tiden.

export type Forvarvssatt = "samma_dag" | "kop" | "salde_del";

export interface Agarperiod {
  /** "YYYY-MM-DD": fran och med den har dagen gallde andelen. */
  fran: string;
  /** Procent, 0 < andel <= 100. */
  andel: number;
  forvarvssatt: Forvarvssatt;
  /** Oren. Vad andelen kostade, bara for "kop". */
  inkopspris: number | null;
  /** Oren. Vad den salda andelen betalades med, bara for "salde_del" – samma
   *  tal som kopets inkopspris hos den som kopte. */
  forsaljningspris?: number | null;
}

function sorterade(perioder: readonly Agarperiod[]): Agarperiod[] {
  return [...perioder].sort((a, b) => (a.fran < b.fran ? -1 : a.fran > b.fran ? 1 : 0));
}

/** Andelen lasaren agde pa datumet, i procent. 0 fore den forsta perioden. */
export function andelPaDatum(perioder: readonly Agarperiod[], datum: string): number {
  let andel = 0;
  for (const p of sorterade(perioder)) {
    if (p.fran <= datum) andel = p.andel;
  }
  return andel;
}

/** Andelen ett kvitto daterat `datum` raknas med, i procent. */
export function raknadAndel(perioder: readonly Agarperiod[], datum: string, andelNu: number): number {
  return Math.min(andelPaDatum(perioder, datum), andelNu);
}

/** Sant nar lasaren har perioder som skiljer sig fran "samma andel hela tiden". */
export function harPerioder(perioder: readonly Agarperiod[] | undefined): perioder is Agarperiod[] {
  return perioder !== undefined && perioder.length > 0;
}

/**
 * Dagen lasaren kopte in sig, eller null nar hon var med fran tilltradet.
 * Den som kopt in sig raknar sin skickfaktor fran skicket den dagen; den som
 * salde en andel behaller bostadens forsta tilltrade (CLAUDE.md, "Delägare
 * som fick sina andelar vid olika tillfällen").
 */
export function egetForvarvsdatum(perioder: readonly Agarperiod[]): string | null {
  const forsta = sorterade(perioder)[0];
  return forsta?.forvarvssatt === "kop" ? forsta.fran : null;
}

/** Varningen pa en reparationsrad nar den som kopt in sig inte svarat pa
 *  skicket den dagen. Lydelsen star i docs/design.md. */
export function varningEgetSkickSaknas(atgard: string): string {
  return `Projekt "${atgard}": frågan om skicket när du köpte din andel är inte besvarad.`;
}

/**
 * Forsta dagen efter `datum` da lasarens andel sjonk under `andel` – den
 * forsaljning av en andel som tog en del av kvittot med sig. Null om ingen.
 */
export function salAvAndelEfter(
  perioder: readonly Agarperiod[],
  datum: string,
  andel: number,
): Agarperiod | null {
  for (const p of sorterade(perioder)) {
    if (p.fran > datum && p.andel < andel) return p;
  }
  return null;
}

/**
 * En andel i ord, for meningar som "när du sålde hälften av huset". Vanliga
 * brak i ord, annars procent.
 */
export function andelIOrd(procent: number): string {
  const ord: Record<string, string> = {
    "50": "hälften",
    "25": "en fjärdedel",
    "75": "tre fjärdedelar",
    "33.33": "en tredjedel",
    "66.67": "två tredjedelar",
    "100": "hela",
  };
  const nyckel = String(Math.round(procent * 100) / 100);
  return ord[nyckel] ?? `${nyckel.replace(".", ",")} %`;
}

/** Som andelIOrd, men for "Hälften av varje kvitto" – stor bokstav. */
export function andelIOrdVersal(procent: number): string {
  const s = andelIOrd(procent);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface Tidslinjesteg {
  franAr: number;
  /** Null nar perioden fortfarande pagar. */
  tillAr: number | null;
  andel: number;
}

/**
 * Tidslinjen i kortet "Kvar att dra av": ett steg per period, med ar. Den
 * sista perioden slutar vid forsaljningen, eller pagar.
 */
export function tidslinje(perioder: readonly Agarperiod[], forsaljningsdatum: string | null): Tidslinjesteg[] {
  const s = sorterade(perioder);
  return s.map((p, i) => {
    const nasta = s[i + 1];
    const franAr = Number(p.fran.slice(0, 4));
    const tillAr = nasta
      ? Number(nasta.fran.slice(0, 4)) - 1
      : forsaljningsdatum
        ? Number(forsaljningsdatum.slice(0, 4))
        : null;
    return { franAr, tillAr: tillAr !== null && tillAr < franAr ? franAr : tillAr, andel: p.andel };
  });
}

/**
 * Lasarens inkopspris, i oren, eller null nar det inte gar att veta. Den som
 * kopt in sig betalade det som star pa kopet. Den som var med fran borjan har
 * sin andel av bostadens kopeskilling – den del hon salt har lamnat
 * inkopspriset med andelen.
 */
export function inkopsprisForLasaren({
  perioder,
  kopeskilling,
  andelNu,
}: {
  perioder: readonly Agarperiod[];
  kopeskilling: number | null;
  andelNu: number | null;
}): number | null {
  const kop = sorterade(perioder).filter((p) => p.forvarvssatt === "kop");
  if (kop.length > 0) {
    let summa = 0;
    for (const p of kop) {
      if (p.inkopspris === null) return null;
      summa += p.inkopspris;
    }
    return summa;
  }
  if (kopeskilling === null || andelNu === null) return null;
  return Math.round((kopeskilling * andelNu) / 100);
}
