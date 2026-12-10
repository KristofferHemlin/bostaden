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
// Troskeln, femarsfonstret och skickfaktorn provas som forut, for hela
// bostaden. Det har andrar bara vilken andel av varje rad som ar lasarens.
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
  /** Oren. Kopets egna kopkostnader for andelen, bara for "kop" (CLAUDE.md,
   *  "Köpkostnaderna"). Null ar obesvarat, 0 ett svar. Saknas i prov som
   *  bygger perioder for hand utan dem. */
  kopkostnader?: number | null;
  /** Oren. Den inre reparationsfonden som horde till andelen den dag hon
   *  kopte den, bara for "kop" i en bostadsratt (CLAUDE.md, "Bostadsrättens
   *  föreningstal"). Null ar obesvarat, 0 ett svar. */
  inre_fond_kop?: number | null;
  /** Oren. Vad den salda andelen betalades med, bara for "salde_del" – samma
   *  tal som kopets inkopspris hos den som kopte. */
  forsaljningspris?: number | null;
  /** Agarperiodens id i databasen. Saknas i prov som bygger perioder for hand. */
  id?: string;
  /** Oren. Delforsaljningens utgifter, bara for "salde_del". Null ar
   *  obesvarat, 0 ett svar (CLAUDE.md, "Deklarationerna"). */
  forsaljningsutgifter?: number | null;
  /** Bara for "salde_del": har hon redan deklarerat delforsaljningen? Null ar
   *  obesvarat. */
  redan_deklarerad?: boolean | null;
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
 * En andel i ord, for meningar som "när du sålde hälften av bostaden". Vanliga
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
 * Bostadens anskaffningsutgift: kopeskillingen plus kopkostnaderna vid
 * tilltradet (CLAUDE.md, "Köpkostnaderna"), i oren. Null nar nagot av dem
 * ar obesvarat.
 */
export function bostadensAnskaffning(kopeskilling: number | null, kopkostnader: number | null): number | null {
  return kopeskilling === null || kopkostnader === null ? null : kopeskilling + kopkostnader;
}

/** Ett kops anskaffningsutgift: priset plus kopets egna kopkostnader. Null
 *  nar nagot av dem ar obesvarat. */
export function kopetsAnskaffning(p: Agarperiod): number | null {
  const kostnader = p.kopkostnader ?? null;
  return p.inkopspris === null || kostnader === null ? null : p.inkopspris + kostnader;
}

/** Sant nar lasaren kopt in sig: hennes forsta period ar ett kop. */
export function kopteInSig(perioder: readonly Agarperiod[]): boolean {
  return sorterade(perioder)[0]?.forvarvssatt === "kop";
}

/**
 * Lasarens inkopspris, i oren, eller null nar det inte gar att veta.
 * Kopkostnaderna ar inraknade (CLAUDE.md, "Köpkostnaderna"). Den som kopt in
 * sig betalade det som star pa kopet, plus sina egna kopkostnader. Den som
 * var med fran borjan har sin andel av bostadens kopeskilling och
 * kopkostnader – den del hon salt har lamnat inkopspriset med andelen.
 */
export function inkopsprisForLasaren({
  perioder,
  kopeskilling,
  kopkostnader,
  andelNu,
}: {
  perioder: readonly Agarperiod[];
  kopeskilling: number | null;
  /** Bostadens kopkostnader vid tilltradet. */
  kopkostnader: number | null;
  andelNu: number | null;
}): number | null {
  const kop = sorterade(perioder).filter((p) => p.forvarvssatt === "kop");
  if (kop.length > 0) {
    let summa = 0;
    for (const p of kop) {
      const a = kopetsAnskaffning(p);
      if (a === null) return null;
      summa += a;
    }
    return summa;
  }
  const anskaffning = bostadensAnskaffning(kopeskilling, kopkostnader);
  if (anskaffning === null || andelNu === null) return null;
  return Math.round((anskaffning * andelNu) / 100);
}
