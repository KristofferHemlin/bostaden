// Kvittona efter forsaljningen (CLAUDE.md, "Kvittona efter försäljningen",
// beslutat av Kristoffer 2026-12-16): vilka kvitton och projekt som maste ha
// ett svar innan en deklaration ar klar.
//
// Urvalet ar exakt det som under Återstår kan andra talen (src/lib/aterstar.ts,
// KAN_ANDRA_TALEN): ett kvitto utan projekt, utan betaldatum, ett utkast som
// inte ar tomt, och ett projekt som vantar pa sina fragor. Det lases ur samma
// berakning som underlaget (byggK6aExport), sa att fragan och talen aldrig
// kan saga olika om vilka kvitton som inte raknas. Ingenting har andrar ett
// tal.
//
// Ren: fakta hamtas av src/lib/deklarationer.ts.

import type { Kvittofraga } from "./deklarationer";
import type { K6aExport } from "./export-k6a";

/** Det som behovs om ett kvitto for att stalla fragan. */
export interface KvittotsFakta {
  namn: string;
  /** Oren, kvittots totalbelopp. Null for ett utkast. */
  belopp: number | null;
  /** Kvittots datum – dokumentdatumet, annars betaldatumet – eller null. */
  datum: string | null;
  raknasInte: boolean;
}

export interface Kvittourval {
  /** "YYYY-MM-DD": bara kvitton till och med den har dagen (en
   *  delforsaljning). */
  till?: string;
  /** "YYYY-MM-DD": bara kvitton fran och med den har dagen (den som kopt in
   *  sig svarar inte for kvitton fran fore sin andel). */
  fran?: string;
}

const ar = (datum: string) => Number(datum.slice(0, 4));

function inomKvitto(datum: string | null, u: Kvittourval): boolean {
  // Ett kvitto utan datum gar inte att visa vara utanfor, och fragas.
  if (datum === null) return true;
  if (u.till !== undefined && datum > u.till) return false;
  if (u.fran !== undefined && datum < u.fran) return false;
  return true;
}

function inomAr(a: number, u: Kvittourval): boolean {
  if (u.till !== undefined && a > ar(u.till)) return false;
  if (u.fran !== undefined && a < ar(u.fran)) return false;
  return true;
}

const SKAL_ORDNING: Kvittofraga["skal"][] = ["utan_belopp", "utan_betaldatum", "utan_hog", "vantar_pa_fragor"];

/**
 * Kvittofragorna ur underlagets Återstår. Ett kvitto fragas en gang, med det
 * forsta skalet i ordningen ovan: ett utkast kompletteras innan det kan
 * laggas i ett projekt. Projekten star sist.
 */
export function kvittofragor(
  ex: Pick<K6aExport, "aterstaende_kvitton" | "oklassificerade_hogar">,
  kvitto: (kostnadId: string) => KvittotsFakta | undefined,
  projektnamn: (projektId: string) => string,
  urval: Kvittourval = {},
): Kvittofraga[] {
  const perKvitto = new Map<string, Kvittofraga>();
  for (const k of ex.aterstaende_kvitton) {
    if (k.orsak !== "utan_hog" && k.orsak !== "utan_betaldatum" && k.orsak !== "utan_belopp") continue;
    const f = kvitto(k.kostnad_id);
    if (!f || !inomKvitto(f.datum, urval)) continue;
    const forut = perKvitto.get(k.kostnad_id);
    if (forut && SKAL_ORDNING.indexOf(forut.skal) <= SKAL_ORDNING.indexOf(k.orsak)) continue;
    perKvitto.set(k.kostnad_id, {
      id: k.kostnad_id,
      skal: k.orsak,
      namn: f.namn,
      belopp: f.belopp,
      datum: f.datum,
      raknasInte: f.raknasInte,
    });
  }
  const kvitton = [...perKvitto.values()].sort(
    (a, b) =>
      Number(a.datum === null) - Number(b.datum === null) ||
      (a.datum ?? "").localeCompare(b.datum ?? "") ||
      a.id.localeCompare(b.id),
  );

  const perProjekt = new Map<string, Kvittofraga>();
  for (const h of ex.oklassificerade_hogar) {
    if (!inomAr(h.ar, urval)) continue;
    const forut = perProjekt.get(h.projekt_id);
    perProjekt.set(h.projekt_id, {
      id: h.projekt_id,
      skal: "vantar_pa_fragor",
      namn: projektnamn(h.projekt_id),
      belopp: (forut?.belopp ?? 0) + h.belopp_brutto,
      datum: null,
      raknasInte: false,
    });
  }
  const projekt = [...perProjekt.values()].sort((a, b) => a.namn.localeCompare(b.namn, "sv") || a.id.localeCompare(b.id));
  return [...kvitton, ...projekt];
}
