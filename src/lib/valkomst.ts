// Valkomstrutan efter registreringen (docs/design.md, "Välkomstrutan efter
// registreringen", beslutat av Kristoffer 2026-12-13): visas en enda gang,
// direkt efter att "Spara bostad" lyckats, och aldrig vid inloggning.
//
// Att den ska visas bars av en kortlivad kaka som registreringen satter nar
// bostaden sparats (src/app/registrera/actions.ts). Oversikten laser den och
// rutan tar bort den i samma stund den visas (src/components/valkomstruta.tsx)
// – sa en omladdning, en ny flik eller nasta inloggning ser den aldrig. Ingen
// kolumn i databasen: den som loggar in har aldrig kakan.
//
// Kakan bar ingen personuppgift, bara "1". Den ar inte httpOnly, eftersom det
// ar webblasaren som tar bort den.

export const VALKOMST_KAKA = "kvittobo-valkomst";

/** Hur lange kakan lever om ingen oversikt hinner visa den: tio minuter. */
export const VALKOMST_KAKA_SEKUNDER = 600;

/** Tar bort kakan i webblasaren. */
export function glomValkomsten(): void {
  try {
    document.cookie = `${VALKOMST_KAKA}=; Max-Age=0; Path=/; SameSite=Lax`;
  } catch {
    // Ingen document: inget att glomma.
  }
}
