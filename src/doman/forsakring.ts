// Forsakringsersattningen (CLAUDE.md, "Försäkringsersättningen hör till
// projektet, inte till kvittot", beslutat av Kristoffer 2026-12-09).
//
// Svaret ges en gang per projekt, som ett belopp for hela projektet. Det dras
// bara fran raderna i just det projektet – ett kvitto delat med ett annat
// arbete bar ingen ersattning pa den andra delen – och fordelas inom
// projektet efter vad hon sjalv betalade for varje kostnad, efter ROT. Den
// basen gor att ingen kostnad kan fa mer ersattning an hon betalade for den.

import { arUtkast, beloppForKostnad, rotFaktor } from "./berakningar";
import { fordelaMerkostnad } from "./atgardsberakning";
import type { Kostnad, Projekt } from "./typer";

/** Det hon betalade for kostnadens del i projektet: bruttot till projektet
 *  gange ROT-faktorn. Oavrundat – det ar en fordelningsbas. */
export function betaltForKostnad(kostnad: Kostnad, projektId: string): number {
  return beloppForKostnad(kostnad, projektId) * rotFaktor(kostnad);
}

/** Kostnaden deltar i fordelningen: inte arkiverad, inget utkast, har ett datum. Samma
 *  mangd som merkostnaden fordelas over (CLAUDE.md, steg 2). */
function deltar(k: Kostnad): boolean {
  return !k.arkiverad && !arUtkast(k) && k.dokumentdatum !== null;
}

/**
 * Vad hon betalade for projektet, efter ROT, i hela oren: summan av
 * radens_betalda over de kostnader som deltar. Grans for svaret
 * (0 < ersattning ≤ detta) och det som sparas som forsakringsersattning_bas.
 */
export function projektetsBetalda(kostnader: readonly Kostnad[], projektId: string): number {
  return Math.round(projektetsBetaldaOavrundat(kostnader, projektId));
}

/** projektetsBetalda fore avrundningen – for den som summerar kvitto for
 *  kvitto och avrundar sjalv, sa att summan blir densamma som serverns. */
export function projektetsBetaldaOavrundat(kostnader: readonly Kostnad[], projektId: string): number {
  let summa = 0;
  for (const k of kostnader) if (deltar(k)) summa += betaltForKostnad(k, projektId);
  return summa;
}

/**
 * Satter varje kostnads del av projektens ersattning (Kostnad.forsakring).
 * For varje angivet projekt ersatts kostnadens post for just det projektet;
 * poster for andra projekt ligger kvar. Ersattningen raknas som hogst det
 * betalda – taket tills fragan besvarats igen – och delarna summerar till
 * exakt det talet, med resten pa den storsta kostnaden.
 *
 * Detsamma for bidraget fran stat eller kommun (Kostnad.erhallet_bidrag;
 * CLAUDE.md, "Bidraget hör till projektet"), pa det hon betalade efter bade
 * ROT och forsakringen.
 */
export function fordelaForsakring(
  kostnader: readonly Kostnad[],
  projekt: readonly Pick<Projekt, "id" | "forsakringsersattning" | "erhallet_bidrag">[],
): Kostnad[] {
  const delar = new Map<Kostnad, Record<string, number>>();
  for (const k of kostnader) {
    const kvar = { ...(k.forsakring ?? {}) };
    for (const p of projekt) delete kvar[p.id];
    delar.set(k, kvar);
  }
  for (const p of projekt) {
    const ersattning = p.forsakringsersattning ?? 0;
    if (ersattning <= 0) continue;
    const poster = kostnader
      .filter(deltar)
      .map((k) => ({ id: k, bas: betaltForKostnad(k, p.id) }))
      .filter((x) => x.bas > 0);
    if (poster.length === 0) continue;
    const betalt = Math.round(poster.reduce((s, x) => s + x.bas, 0));
    const fordelat = fordelaMerkostnad(Math.min(ersattning, betalt), poster);
    for (const [k, del] of fordelat) if (del > 0) delar.get(k)![p.id] = del;
  }
  const bidragsdelar = new Map<Kostnad, Record<string, number>>();
  for (const k of kostnader) {
    const kvar = { ...(k.erhallet_bidrag ?? {}) };
    for (const p of projekt) delete kvar[p.id];
    bidragsdelar.set(k, kvar);
  }
  for (const p of projekt) {
    const bidrag = p.erhallet_bidrag ?? 0;
    if (bidrag <= 0) continue;
    const poster = kostnader
      .filter(deltar)
      .map((k) => ({ id: k, bas: betaltForKostnad(k, p.id) - (delar.get(k)![p.id] ?? 0) }))
      .filter((x) => x.bas > 0);
    if (poster.length === 0) continue;
    const betalt = Math.round(poster.reduce((s, x) => s + x.bas, 0));
    for (const [k, del] of fordelaMerkostnad(Math.min(bidrag, betalt), poster)) if (del > 0) bidragsdelar.get(k)![p.id] = del;
  }
  return kostnader.map((k) => {
    const d = delar.get(k)!;
    const b = bidragsdelar.get(k)!;
    const { forsakring: _gammal, erhallet_bidrag: _gammalt, ...utan } = k;
    return {
      ...utan,
      ...(Object.keys(d).length > 0 ? { forsakring: d } : {}),
      ...(Object.keys(b).length > 0 ? { erhallet_bidrag: b } : {}),
    };
  });
}

/**
 * Behover forsakringssvaret bekraftas igen? Bara ett ja med ett belopp kan
 * bli inaktuellt: har det hon betalade for projektet andrats sedan svaret
 * stalls fragan igen (CLAUDE.md, samma regel som merkostnaden). Ett nej och
 * ett obesvarat svar beror inte pa beloppet.
 */
export function forsakringBehoverBekraftas(
  projekt: Pick<Projekt, "forsakringsersattning" | "forsakringsersattning_bas">,
  betalt: number,
): "projektet_andrat" | null {
  if ((projekt.forsakringsersattning ?? 0) <= 0) return null;
  const bas = projekt.forsakringsersattning_bas ?? null;
  return bas !== null && bas !== betalt ? "projektet_andrat" : null;
}

/** Vad hon betalade for projektet efter ROT och forsakringen, i hela oren:
 *  gransen for bidraget (0 < bidrag ≤ detta) och det som sparas som
 *  erhallet_bidrag_bas (CLAUDE.md, "Bidraget hör till projektet"). */
export function betaltEfterForsakringen(
  kostnader: readonly Kostnad[],
  projekt: Pick<Projekt, "id" | "forsakringsersattning">,
): number {
  return Math.max(0, projektetsBetalda(kostnader, projekt.id) - Math.max(0, projekt.forsakringsersattning ?? 0));
}
