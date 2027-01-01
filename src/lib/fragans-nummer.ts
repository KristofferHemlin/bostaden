// "Fråga N av M" i deklarationsforslaget (docs/design.md, "En räknare på alla
// frågor", Kristoffer 2027-01-01). Adressen till en fraga i taget bar tva tal:
// `av`, antalet fragor sedan hon borjade, och `kvar`, hur manga som aterstod
// nar hon lamnade sidan for att svara. Ur dem foljer numret pa varje sida i
// forslaget, ocksa de som inte laser deklarationen.

import { SVARA_MONSTER } from "@/lib/tillbaka";

export interface Fragenummer {
  nr: number;
  av: number;
}

export function fragansNummer(av: number, kvar: number): Fragenummer {
  return { nr: Math.min(av, Math.max(1, av - kvar + 1)), av };
}

/**
 * Antalet nar hon kommer tillbaka efter ett svar. Ett svar kan ge nya fragor:
 * ett sorterat kvitto ger fragan om skicket. Da vaxer antalet, sa att numret
 * anda gar ett steg framat i stallet for att sta kvar.
 */
export function antaletEfterSvar(av: number, kvarFore: number, kvarNu: number): number {
  return kvarNu >= kvarFore ? av + (kvarNu - kvarFore + 1) : av;
}

/** Numret pa en fraga med en egen sida, ur vagen tillbaka. Null nar hon kom
 *  nagon annanstans ifran, till exempel fran "Ändra". */
export function nummerUrTillbaka(tillbaka: string | null): Fragenummer | null {
  const m = tillbaka === null ? null : SVARA_MONSTER.exec(tillbaka);
  if (!m?.[3]) return null;
  return fragansNummer(Number(m[3]), m[4] ? Number(m[4]) : Number(m[3]));
}
