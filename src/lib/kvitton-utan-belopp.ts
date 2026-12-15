// Kvitton som saknar belopp (docs/design.md, "Kvitton som saknar belopp går
// först i nästa steg", 2026-12-15): ett utkast som inte ar tomt – ett fotat
// kvitto som aldrig fyllts i, eller en faktura dar avlasningen lamnade
// beloppet tomt. De raknas inte med i nagonting, och oversikten paminner om
// dem fran ett kvitto. En paminnelse, ingen sparr.

/** Kortet visas fran ett kvitto (inte fran tva som kvitton utan projekt). */
export function visasKvittonUtanBelopp(antal: number): boolean {
  return antal >= 1;
}

/** Rubriken, ordagrant ur docs/design.md. */
export function kvittonUtanBeloppRubrik(antal: number): string {
  return antal === 1 ? "1 kvitto saknar belopp" : `${antal} kvitton saknar belopp`;
}

/** Raden under rubriken, ordagrant ur docs/design.md. */
export function kvittonUtanBeloppRad(antal: number): string {
  return antal === 1
    ? "Det räknas inte med förrän beloppet är ifyllt."
    : "De räknas inte med förrän beloppen är ifyllda.";
}

/** Ett kvitto leder direkt till det, flera till kvittolistan. */
export function kvittonUtanBeloppSokvag(ider: string[]): string {
  return ider.length === 1 ? `/kostnad/nytt?utkast=${ider[0]}&fran=/` : "/kostnad";
}
