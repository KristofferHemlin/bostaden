// Ordningen inom steget Föreningen (docs/design.md, "Föreningens tal"): fonden
// vid forsaljningen, fonden vid kopet, kapitaltillskotten – en skarm per
// fraga. En besvarad fraga hoppas over, och sa gor en som hon svarat "Jag vet
// inte än" pa: den star kvar som obesvarad i checklistan och pa startsidan,
// och vilka hon hoppat over bars i adressen.

export type Foreningsfraga = "fond_forsaljning" | "fond_kop" | "kapitaltillskott";

export const FORENINGSFRAGORNA: readonly Foreningsfraga[] = ["fond_forsaljning", "fond_kop", "kapitaltillskott"];

export const FLODETS_SIDA = "/forsaljning/foreningen";

/** Hoppade fragor ur adressen eller formularet; okanda varden ignoreras. */
export function tolkaHoppade(varde: unknown): Foreningsfraga[] {
  if (typeof varde !== "string") return [];
  return FORENINGSFRAGORNA.filter((f) => varde.split(",").includes(f));
}

export function flodetsAdress(hoppade: readonly Foreningsfraga[]): string {
  const unika = FORENINGSFRAGORNA.filter((f) => hoppade.includes(f));
  return unika.length === 0 ? FLODETS_SIDA : `${FLODETS_SIDA}?hoppade=${unika.join(",")}`;
}

/** Forsta fragan som varken ar besvarad eller hoppad over, eller null. */
export function nastaForeningsfraga(
  besvarade: Record<Foreningsfraga, boolean>,
  hoppade: readonly Foreningsfraga[],
): Foreningsfraga | null {
  return FORENINGSFRAGORNA.find((f) => !besvarade[f] && !hoppade.includes(f)) ?? null;
}
