// Varifran hon kom till ett kvitto (docs/design.md, "Kvittosidorna, ny
// form"): efter Spara kommer hon tillbaka dit, och kvittots tillbakalank
// leder dit. Bara oversikten, kvittolistan, ett projekts sida och en
// deklaration (kvittofragan, CLAUDE.md "Kvittona efter försäljningen") eller
// slutforsaljningens hogar godtas –
// vardet kommer ur adressfaltet och styr en omdirigering, sa det far aldrig
// kunna peka nagon annanstans. Allt annat ar null, och sidan gor som forut.

import { tillbakansText } from "@/lib/tillbaka";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const MONSTER = new RegExp(`^(/|/kostnad|/projekt/${UUID}|/export/forsaljning|/export/underlag/(forsaljning|${UUID})|/hogar|/hogar/${UUID}|/export/delforsaljning/${UUID})$`);

/** En godkand ursprungsadress, eller null for allt annat. */
export function tolkaUrsprung(varde: unknown): string | null {
  return typeof varde === "string" && MONSTER.test(varde) ? varde : null;
}

/** Dit Spara leder: ursprunget, eller oversikten nar det ar okant, med det
 *  sparade kvittot som parameter for bekraftelseraden. */
export function efterSpara(fran: string | null, kostnadId: string): string {
  return `${fran ?? "/"}?sparat=${encodeURIComponent(kostnadId)}`;
}

/** Dit Avbryt i inmatningen leder: ursprunget, eller oversikten. */
export function avbrytTill(fran: string | null): string {
  return fran ?? "/";
}

/** Kvittots tillbakalank: kvittolistan, utom nar hon kom fran oversikten
 *  eller ett projekt. */
export function kvittotsBakatlank(fran: string | null): { href: string; text: string } {
  if (fran === "/") return { href: "/", text: "Översikt" };
  if (fran?.startsWith("/projekt/")) return { href: fran, text: "Projektet" };
  if (fran?.startsWith("/export/")) return { href: fran, text: tillbakansText(fran) };
  return { href: "/kostnad", text: "Kvitton" };
}

/** `href` med `fran` som sokparameter, eller `href` som den ar utan. */
export function medUrsprung(href: string, fran: string | null): string {
  if (fran === null) return href;
  return `${href}${href.includes("?") ? "&" : "?"}fran=${encodeURIComponent(fran)}`;
}
