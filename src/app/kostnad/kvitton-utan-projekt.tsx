// Kortet "N kvitton utan projekt" (docs/design.md, Kvittolistan och
// "Startskärmen med innehåll"). Samma kort pa tva stallen: overst i
// kvittolistan och overst pa startskarmen. Hela kortet leder till Skapa
// projekt och sager konsekvensen, inte uppmaningen.
//
// Pa startskarmen sedan 2026-12-12, beslutat av Kristoffer: nar ett sparat
// kvitto leder till oversikten var kortet annars osynligt dar hon landar, och
// den forsta riktiga anvandaren la in tjugo kvitton och gick aldrig vidare.
//
// I kvittolistan fran forsta kvittot, sedan 2026-12-23 (Kristoffer): med
// gransen tva sa listan ingenting medan deklarationen sa "1 kvitto att
// sortera". Pa startskarmen vid tva eller fler, som forut: dar star kortet i
// tur med kopeskillingen och andelen (docs/design.md).

import { Ikonruta, KompaktKort } from "@/components/oversikt/kompakt";
import { MappPlusIkon } from "@/components/oversiktsikoner";

export const MINSTA_ANTAL_UTAN_PROJEKT = 2;
export const MINSTA_ANTAL_I_KVITTOLISTAN = 1;

/** Kvittolistans ingang till sorteringen nar kortet inte visas (fliken
 *  Högar togs bort 2026-12-21, beslutat av Kristoffer). */
export const SORTERA_KVITTONA = "Sortera kvittona";

export function visasKvittonUtanProjekt(antal: number): boolean {
  return antal >= MINSTA_ANTAL_UTAN_PROJEKT;
}

export function visasIKvittolistan(antal: number): boolean {
  return antal >= MINSTA_ANTAL_I_KVITTOLISTAN;
}

/** Kortets rubrik: "4 kvitton att sortera" (docs/design.md, "Sortera
 *  kvittona"). */
export function kvittonUtanProjektText(antal: number): string {
  return antal === 1 ? "1 kvitto att sortera" : `${antal} kvitton att sortera`;
}

/** Kortets rad: konsekvensen, inte uppmaningen (docs/design.md, "Varför
 *  projekt, och knuffen från deklarationen", 2026-12-18), i kvittolistan och
 *  pa oversikten. */
export const KVITTON_UTAN_PROJEKT_RAD =
  "Ett kvitto räknas med först när du sorterat det och svarat på vad det gällde. Byggde du nytt eller bytte ut något? Svaret avgör hur mycket som får dras av när du säljer.";

export function KvittonUtanProjektKort({
  antal,
  rad = KVITTON_UTAN_PROJEKT_RAD,
  visas = visasKvittonUtanProjekt,
}: {
  antal: number;
  rad?: string;
  visas?: (antal: number) => boolean;
}) {
  if (!visas(antal)) return null;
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
