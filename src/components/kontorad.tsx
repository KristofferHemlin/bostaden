// En rad i installningarnas kort Ditt konto (docs/design.md,
// "Inställningssidan, ny form"): ikonruta i samma form som kvittoradens, en
// titel, en valfri dampad underrad och en pil. Hela raden ar knappen, 44 px
// eller hogre. Ingen orange: inget har ar skarmens huvudhandling.

import type { ReactNode } from "react";
import { HogerpilIkon, IKONRUTA_KLASS } from "@/components/oversiktsikoner";

export const KONTORAD_KLASS =
  "-mx-4 flex min-h-[56px] w-[calc(100%+2rem)] items-center gap-3 px-4 py-2 text-left font-granssnitt transition-colors hover:bg-yta-hover disabled:opacity-60";

export function KontoradInnehall({
  ikon,
  titel,
  under,
}: {
  ikon: ReactNode;
  titel: ReactNode;
  under?: ReactNode;
}) {
  return (
    <>
      <span aria-hidden className={`${IKONRUTA_KLASS} bg-yta-nedsankt text-text-primar`}>
        {ikon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base text-text-primar">{titel}</span>
        {under ? <span className="block text-sm text-text-sekundar">{under}</span> : null}
      </span>
      <HogerpilIkon className="h-5 w-5 text-text-sekundar" />
    </>
  );
}
