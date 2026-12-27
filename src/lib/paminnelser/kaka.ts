// Lanken "Välj när" i mejlet Kom igång (src/app/paminnelser/route.ts): den som
// inte ar inloggad kommer till inloggningen och darifran till oversikten, och
// kakan bar att fragan ska oppnas dar. Bara "1", ingen personuppgift. Rutan
// tar bort den i samma stund den visas, som valkomstkakan (src/lib/valkomst.ts).

export const FRAGA_KAKA = "kvittobo-paminnelser";
export const FRAGA_KAKA_SEKUNDER = 3600;

export function glomFragan(): void {
  try {
    document.cookie = `${FRAGA_KAKA}=; Max-Age=0; Path=/; SameSite=Lax`;
  } catch {
    // Ingen document: inget att glomma.
  }
}
