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

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
// Deklarationens adress, med eller utan sin fragelista (?fragor=1, dit en
// rad som andrats i en klar deklaration leder tillbaka; docs/design.md,
// Kristoffer 2026-12-23), eller dess fraga i taget (docs/design.md,
// "Checklistan", 2026-12-16) med antalet fragor nar hon borjade, eller
// en deklarations hogar (src/app/hogar).
const MONSTER = new RegExp(
  `^(/hogar(/${UUID})?|/export/((forsaljning|delforsaljning/${UUID})(\\?fragor=1)?|svara/(forsaljning|${UUID})(\\?av=[1-9][0-9]?)?))$`,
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

/** En fraga i taget for deklarationen: den forsta obesvarade. `av` ar antalet
 *  som aterstod nar hon borjade, for "Fråga N av M". */
export function svaraAdress(d: { slag: "slut" | "del"; id?: string }, av?: number): string {
  const bas = `/export/svara/${d.slag === "slut" ? "forsaljning" : d.id}`;
  return av === undefined ? bas : `${bas}?av=${av}`;
}

const SVARA_MONSTER = new RegExp(`^/export/svara/(forsaljning|${UUID})(\\?av=[1-9][0-9]?)?$`);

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
