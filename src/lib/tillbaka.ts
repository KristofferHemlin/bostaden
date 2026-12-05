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

const MONSTER = /^\/export\/(forsaljning|delforsaljning\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

/** En deklarations adress, eller null for allt annat. */
export function tolkaTillbaka(varde: unknown): string | null {
  return typeof varde === "string" && MONSTER.test(varde) ? varde : null;
}

/** Deklarationens adress: slutforsaljningen, eller en delforsaljning. */
export function deklarationensAdress(d: { slag: "slut" | "del"; id?: string }): string {
  return d.slag === "slut" ? "/export/forsaljning" : `/export/delforsaljning/${d.id}`;
}

/** `href` med `tillbaka` som sokparameter, eller `href` som den ar utan. */
export function medTillbaka(href: string, tillbaka: string | null): string {
  if (tillbaka === null) return href;
  return `${href}${href.includes("?") ? "&" : "?"}tillbaka=${encodeURIComponent(tillbaka)}`;
}
