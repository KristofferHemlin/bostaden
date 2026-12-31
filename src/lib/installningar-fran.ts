// Vagen tillbaka fran installningarna (docs/design.md, "Installningssidan":
// "Att lämna inställningarna leder tillbaka dit man kom ifrån"). Kugghjulet
// skickar med vilken flik hon stod i, och bakatlanken namnger fliken – fran
// en sida langre in leder den till fliken, inte till sidan.
//
// Oversikten har ingen post: en lank "← Översikt" ar aldrig ratt, eftersom
// Oversikt ar en flik och flikraden alltid ligger inom rackhall
// (docs/design.md, Navigation). Sidor som inte hor till nagon flik –
// genomgangen, bostadens fragekort – ger heller ingen lank.
//
// Ren modul utan "use client", sa att bade kugghjulet (klient) och
// installningssidan (server) kan lasa samma tabell.

export const FLIKAR_TILLBAKA = {
  kvitton: { href: "/kostnad", text: "Kvitton" },
  // Fliken Högar togs bort 2026-12-21 (beslutat av Kristoffer): hogarna hor
  // till fliken Kvitton. Nyckeln ar kvar for en gammal adress med ?fran=projekt.
  projekt: { href: "/kostnad", text: "Kvitton" },
  deklaration: { href: "/export", text: "Underlag" },
} as const;

export type FlikTillbaka = keyof typeof FLIKAR_TILLBAKA;

/** Fliken en sokvag hor till, eller null for oversikten och sidor utan flik. */
export function flikForSokvag(sokvag: string): FlikTillbaka | null {
  const under = (rot: string) => sokvag === rot || sokvag.startsWith(`${rot}/`);
  if (under("/kostnad") || under("/projekt")) return "kvitton";
  if (under("/export") || under("/forsaljning") || under("/hogar")) return "deklaration";
  return null;
}

/** Adressen till installningarna fran en sokvag – med ?fran= nar den hor till en flik. */
export function installningarHref(sokvag: string): string {
  const flik = flikForSokvag(sokvag);
  return flik ? `/installningar?fran=${flik}` : "/installningar";
}

/** Bakatlanken pa installningssidan, eller undefined nar ingen ska visas.
 *  Underlag finns bara for en bostad med en forsaljning: fran "Markera som
 *  såld" i en osald bostad finns ingen flik att ga tillbaka till. */
export function tillbakaFranInstallningar(
  fran: string | undefined,
  harForsaljning = true,
): { href: string; text: string } | undefined {
  if (!fran || !Object.hasOwn(FLIKAR_TILLBAKA, fran)) return undefined;
  if (fran === "deklaration" && !harForsaljning) return undefined;
  return { ...FLIKAR_TILLBAKA[fran as FlikTillbaka] };
}
