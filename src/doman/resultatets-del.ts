// Forlustens och vinstens del (CLAUDE.md, "Förlustens och vinstens del",
// beslutat av Kristoffer 2026-12-09): det Skatteverket sjalv gor med
// resultatet. En forlust pa en privatbostad far dras av till halften, en
// vinst beskattas till 22/30. Visas som forklaring, aldrig som ett tal som
// fors in, och aldrig som skatt i kronor.
//
// Avrundas till hela kronor i hennes favor: halva forlusten uppat, vinsten
// × 22/30 nedat. Riktningen ar var, inte matt mot Skatteverket.

export interface ResultatetsDel {
  slag: "forlust" | "vinst";
  /** Hela forlusten eller vinsten, i oren, utan tecken. */
  hela: number;
  /** Den avdragsgilla eller skattepliktiga delen, i oren, hela kronor. */
  del: number;
}

/** Resultatet i oren, negativt for en forlust. Null vid 0 kr och nar det saknas. */
export function resultatetsDel(resultat: number | null): ResultatetsDel | null {
  if (resultat === null || resultat === 0) return null;
  if (resultat < 0) {
    const hela = -resultat;
    return { slag: "forlust", hela, del: Math.ceil(hela / 200) * 100 };
  }
  return { slag: "vinst", hela: resultat, del: Math.floor((resultat * 22) / 3000) * 100 };
}
