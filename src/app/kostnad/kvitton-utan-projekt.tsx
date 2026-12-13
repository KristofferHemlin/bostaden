// Kortet "N kvitton utan projekt" (docs/design.md, Kvittolistan och
// "Startskärmen med innehåll"). Samma kort pa tva stallen: overst i
// kvittolistan och overst pa startskarmen. Hela kortet leder till Skapa
// projekt och sager konsekvensen, inte uppmaningen.
//
// Pa startskarmen sedan 2026-12-12, beslutat av Kristoffer: nar ett sparat
// kvitto leder till oversikten var kortet annars osynligt dar hon landar, och
// den forsta riktiga anvandaren la in tjugo kvitton och gick aldrig vidare.
//
// Visas forst vid tva eller fler: ett kort som fyller skarmens topp for en
// enda post ar tyngre an vad posten ar vard.

import { Ikonruta, KompaktKort } from "@/components/oversikt/kompakt";
import { MappPlusIkon } from "@/components/oversiktsikoner";

export const MINSTA_ANTAL_UTAN_PROJEKT = 2;

export function visasKvittonUtanProjekt(antal: number): boolean {
  return antal >= MINSTA_ANTAL_UTAN_PROJEKT;
}

/** Kortets rubrik: "4 kvitton utan projekt". */
export function kvittonUtanProjektText(antal: number): string {
  return `${antal} kvitton utan projekt`;
}

/** Kortets rad: konsekvensen, inte uppmaningen. */
export const KVITTON_UTAN_PROJEKT_RAD = "Tills du berättat vad de gällde är talen i ditt underlag ungefärliga.";

export function KvittonUtanProjektKort({ antal }: { antal: number }) {
  if (!visasKvittonUtanProjekt(antal)) return null;
  // Kompakt kort med ikon, i samma form som oversiktens Nasta steg men utan
  // etiketten (docs/design.md, "Kvittosidorna, ny form").
  return (
    <KompaktKort
      href="/projekt/nytt"
      ikon={
        <Ikonruta>
          <MappPlusIkon />
        </Ikonruta>
      }
      rubrik={kvittonUtanProjektText(antal)}
      rad={KVITTON_UTAN_PROJEKT_RAD}
      data={{ "data-kvitton-utan-projekt": "" }}
    />
  );
}
