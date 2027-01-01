// Vagen tillbaka till checklistan (docs/design.md, Deklarationsresan, "En rad
// som leder till en egen sida leder tillbaka till checklistan", 2026-12-05).
//
// En rad i en deklarations checklista som leder till en egen sida skickar med
// deklarationens adress som `tillbaka`. Sidan leder dit efter svaret i stallet
// for till nasta steg i forsaljningsflodet, och dess tillbakalank leder dit.
//
// Vardet kommer ur adressfaltet och formulardata, och styr en omdirigering:
// bara en deklarations egen adress godtas. Allt annat ar null, och sidan gor
// som forut.

import { DEKLARATIONSFORSLAG, UNDERLAG, VILKA_HOR_IHOP } from "@/lib/underlag-text";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
// Deklarationens adress, med eller utan sin fragelista (?fragor=1, dit en
// rad som andrats i en klar deklaration leder tillbaka; docs/design.md,
// Kristoffer 2026-12-23), eller dess fraga i taget (docs/design.md,
// "Checklistan", 2026-12-16) med antalet fragor nar hon borjade, eller
// en deklarations hogar och valet av kvitton (src/app/hogar), eller
// underlaget for en forsaljning (docs/design.md, "Fliken Underlag").
const MONSTER = new RegExp(
  `^(/hogar(/${UUID})?(/valj)?|/export/((forsaljning|delforsaljning/${UUID})(\\?fragor=1)?|underlag/(forsaljning|${UUID})|svara/(forsaljning|${UUID})(\\?av=[1-9][0-9]?(&kvar=[1-9][0-9]?)?)?))$`,
);

/** En deklarations adress, eller null for allt annat. */
export function tolkaTillbaka(varde: unknown): string | null {
  return typeof varde === "string" && MONSTER.test(varde) ? varde : null;
}

const KVITTOTS_ADRESS = new RegExp(`^/kostnad/${UUID}$`);

/**
 * Dit ett nytt projekt leder efter sparandet och Avbryt (CLAUDE.md, "Kvittona
 * efter försäljningen", beslutat av Kristoffer 2026-12-16): en deklarations
 * adress, eller kvittots egen sida nar hon borjade dar. Allt annat ar null.
 */
export function tolkaTillbakaFranProjekt(varde: unknown): string | null {
  if (tolkaTillbaka(varde) !== null) return varde as string;
  return typeof varde === "string" && KVITTOTS_ADRESS.test(varde) ? varde : null;
}

/** Deklarationens adress: slutforsaljningen, eller en delforsaljning. */
export function deklarationensAdress(d: { slag: "slut" | "del"; id?: string }): string {
  return d.slag === "slut" ? "/export/forsaljning" : `/export/delforsaljning/${d.id}`;
}

/** Underlaget for en forsaljning (docs/design.md, "Fliken Underlag"). */
export function underlagetsAdress(d: { slag: "slut" | "del"; id?: string }): string {
  return `/export/underlag/${d.slag === "slut" ? "forsaljning" : d.id}`;
}

/** Sidan fore deklarationsforslaget (docs/design.md, "Deklarationsförslaget"). */
export function forslagetsForstaSida(d: { slag: "slut" | "del"; id?: string }): string {
  return `/export/forslag/${d.slag === "slut" ? "forsaljning" : d.id}`;
}

/** Dit en sida i forslaget leder nar inget forslag pagar: sidan fore det. Har
 *  hon svarat att den salda andelen redan ar deklarerad ar det underlaget –
 *  en uppmaning att borja vore fel svar pa det. */
export function utanForslag(d: { slag: "slut" | "del"; id?: string; lage: string }): string {
  return d.lage === "redan_deklarerad" ? underlagetsAdress(d) : forslagetsForstaSida(d);
}

/** En fraga i taget for deklarationen: den forsta obesvarade. `av` ar antalet
 *  nar hon borjade och `kvar` antalet nar hon lamnar sidan for att svara
 *  (src/lib/fragans-nummer.ts). */
export function svaraAdress(d: { slag: "slut" | "del"; id?: string }, av?: number, kvar?: number): string {
  const bas = `/export/svara/${d.slag === "slut" ? "forsaljning" : d.id}`;
  return av === undefined ? bas : `${bas}?av=${av}${kvar === undefined ? "" : `&kvar=${kvar}`}`;
}

export const SVARA_MONSTER = new RegExp(`^/export/svara/(forsaljning|${UUID})(\\?av=([1-9][0-9]?)(?:&kvar=([1-9][0-9]?))?)?$`);

/** Bakatlanken pa en sida som en fraga i taget oppnar sjalv (andelen,
 *  samma del och skicket; beslutat av Kristoffer 2026-12-27): deklarationen,
 *  inte fragan i taget, som annars skulle oppna sidan igen. Allt annat ar
 *  `tillbaka` som det ar. */
export function bakatFranFragan(tillbaka: string): string {
  const m = SVARA_MONSTER.exec(tillbaka);
  if (!m) return tillbaka;
  return m[1] === "forsaljning" ? "/export/forsaljning" : `/export/delforsaljning/${m[1]}`;
}

/** Deklarationens fragelista: adressen med ?fragor=1, dar en klar
 *  deklaration visar sina fragor i stallet for beloppen. */
export function fragelistansAdress(d: { slag: "slut" | "del"; id?: string }): string {
  return `${deklarationensAdress(d)}?fragor=1`;
}

/** `href` med `tillbaka` som sokparameter, eller `href` som den ar utan. */
export function medTillbaka(href: string, tillbaka: string | null): string {
  if (tillbaka === null) return href;
  return `${href}${href.includes("?") ? "&" : "?"}tillbaka=${encodeURIComponent(tillbaka)}`;
}

/** Tillbakalankens ord for en tolkad adress: den sager vart den leder. */
export function tillbakansText(tillbaka: string): string {
  if (tillbaka.startsWith("/export/underlag/")) return UNDERLAG;
  if (tillbaka.endsWith("/valj")) return VILKA_HOR_IHOP;
  return DEKLARATIONSFORSLAG;
}

/** Tillbakalanken pa en sida som en fraga oppnar: checklistan hon kom fran,
 *  eller underlaget nar adressen saknas. */
export function forslagetsBakatlank(tillbaka: string | null): { href: string; text: string } {
  if (tillbaka === null) return { href: "/export", text: UNDERLAG };
  const href = bakatFranFragan(tillbaka);
  return { href, text: tillbakansText(href) };
}
