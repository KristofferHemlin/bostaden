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

/** Kvittolistans ingang till sorteringen nar kortet inte visas (fliken
 *  Högar togs bort 2026-12-21, beslutat av Kristoffer). */
export const SORTERA_KVITTONA = "Sortera kvittona";

export function visasKvittonUtanProjekt(antal: number): boolean {
  return antal >= MINSTA_ANTAL_UTAN_PROJEKT;
}

/** Kortets rubrik: "4 kvitton utan hög" (fliken Högar ersatte Projekt
 *  2026-12-21). */
export function kvittonUtanProjektText(antal: number): string {
  return `${antal} kvitton utan hög`;
}

/** Kortets rad: konsekvensen, inte uppmaningen (docs/design.md, "Varför
 *  projekt, och knuffen från deklarationen", 2026-12-18), i kvittolistan och
 *  pa oversikten. */
export const KVITTON_UTAN_PROJEKT_RAD =
  "Ett kvitto räknas med först när du lagt det i en hög och svarat på vad det gällde. Byggde du nytt eller bytte ut något? Svaret avgör hur mycket som får dras av när du säljer.";

export function KvittonUtanProjektKort({
  antal,
  rad = KVITTON_UTAN_PROJEKT_RAD,
}: {
  antal: number;
  rad?: string;
}) {
  if (!visasKvittonUtanProjekt(antal)) return null;
  // Kompakt kort med ikon, i samma form som oversiktens Nasta steg men utan
  // etiketten (docs/design.md, "Kvittosidorna, ny form").
  return (
    <KompaktKort
      href="/hogar"
      ikon={
        <Ikonruta>
          <MappPlusIkon />
        </Ikonruta>
      }
      rubrik={kvittonUtanProjektText(antal)}
      rad={rad}
      data={{ "data-kvitton-utan-projekt": "" }}
    />
  );
}
