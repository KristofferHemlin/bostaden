// Valet av kvitton i sorteringen och i "Välj bland dina kvitton". Ett val ar
// ett kvitto, eller en del av en faktura som delats upp: kvittots id, en punkt
// och radens id (docs/design.md, "En faktura för flera arbeten"). Vardet kommer
// ur adressfaltet och formulardata, sa allt som inte ar tva uuid kastas.

import type { DelarFor } from "@/doman/kvittokoppling";
import { arGiltigtId } from "@/lib/giltigt-id";

/** Vardet for en rad i listan: kvittot, eller en del av det. */
export function kvittovalId(kostnadId: string, radId?: string): string {
  return radId === undefined ? kostnadId : `${kostnadId}.${radId}`;
}

export interface Kvittoval {
  /** Kvittonas id, en gang var. */
  kostnadIder: string[];
  /** Vilka delar av kvittot som ar valda; null ar hela kvittot. */
  delar: DelarFor;
}

/** Valen som de skickades. Ar bade hela kvittot och en del av det valt
 *  galler hela. */
export function tolkaKvittoval(varden: readonly unknown[]): Kvittoval {
  const val = new Map<string, Set<string> | null>();
  for (const v of varden) {
    const [kostnadId, radId, ...rest] = String(v).split(".");
    if (rest.length > 0 || !arGiltigtId(kostnadId)) continue;
    if (radId === undefined) {
      val.set(kostnadId, null);
      continue;
    }
    if (!arGiltigtId(radId)) continue;
    const forut = val.get(kostnadId);
    if (forut === null) continue;
    val.set(kostnadId, new Set([...(forut ?? []), radId]));
  }
  return { kostnadIder: [...val.keys()], delar: (id) => val.get(id) ?? null };
}
