// Fragan innan ett kvitto raderas (docs/design.md). Ar kvittot det enda i
// ett arbete tas arbetet bort med det, och svaren pa det med cascaden
// (src/lib/tomma-arbeten.ts) – fragan sager det, sa att inget forsvinner
// som hon inte blev tillfragad om (beslutat av Kristoffer 2026-12-27).

const GRUND = "Ta bort kvittot och alla dess bilagor?";
const SLUT = "Det går inte att ångra.";

function uppraknat(namn: readonly string[]): string {
  return namn.length === 1 ? namn[0] : `${namn.slice(0, -1).join(", ")} och ${namn[namn.length - 1]}`;
}

export function raderaKvittoFraga(forsvinnerMed: readonly string[]): string {
  if (forsvinnerMed.length === 0) return `${GRUND} ${SLUT}`;
  const vad =
    forsvinnerMed.length === 1
      ? `Arbetet ${forsvinnerMed[0]} försvinner också, med dina svar om det.`
      : `Arbetena ${uppraknat(forsvinnerMed)} försvinner också, med dina svar om dem.`;
  return `${GRUND} ${vad} ${SLUT}`;
}
