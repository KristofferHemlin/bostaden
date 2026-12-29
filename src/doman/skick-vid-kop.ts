// Skicket nar var och en kopte (CLAUDE.md, "Skicket när var och en köpte",
// beslutat av Kristoffer 2026-12-29). En forbattrande reparation jamfors med
// skicket vid lasarens eget forvarv: de som fick sin andel nar bostaden
// koptes har projektets svar (projekt.skick_forvarv), den som kopt in sig
// senare sitt eget (skick_vid_kop). Ett annat kops svar anvands aldrig i
// stallet – saknas lasarens svar ar det null, och reparationen blir 0 kr med
// en obligatorisk fraga.

import type { Projekt } from "./typer";

export interface LasarensKop {
  /** Lasarens forsta agarperiod ar ett kop (kopteInSig). */
  kopteInSig: boolean;
  /** Hennes egna svar, projekt-id -> skick. Bara for den som kopt in sig. */
  egnaSvar: ReadonlyMap<string, number>;
}

/** Skicket vid forvarvet for lasaren, eller null nar hon inte svarat. */
export function lasarensSkickForvarv(
  projekt: Pick<Projekt, "id" | "skick_forvarv">,
  kop: LasarensKop,
): number | null {
  if (kop.kopteInSig) return kop.egnaSvar.get(projekt.id) ?? null;
  return projekt.skick_forvarv;
}

/** Projekten med skick_forvarv utbytt mot lasarens eget svar. Beraknningen
 *  laser bara skick_forvarv, sa allt annat i kedjan ar orort. */
export function medLasarensSkick<P extends Pick<Projekt, "id" | "skick_forvarv">>(
  projekt: readonly P[],
  kop: LasarensKop,
): P[] {
  if (!kop.kopteInSig) return [...projekt];
  return projekt.map((p) => ({ ...p, skick_forvarv: lasarensSkickForvarv(p, kop) }));
}
