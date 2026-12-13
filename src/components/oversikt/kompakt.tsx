// De kompakta korten ovanfor bostadskortet, och avataren (docs/design.md,
// "Översikten, ny form"): "Är det fler än ett kort ovanför bostadskortet blir
// alla kompakta: ikon i en rundad ruta, rubrik i Fraunces, en sekundär rad
// och en pil." Hela kortet ar tryckytan (docs/design.md, Listrader).

import Link from "next/link";
import type { ReactNode } from "react";
import { Kort } from "@/components/skarm";
import { IKONRUTA_KLASS, PersonIkon } from "@/components/oversiktsikoner";
import { initialerUrEpost } from "@/lib/initialer";

export function KompaktKort({
  href,
  ikon,
  rubrik,
  rad,
  data,
}: {
  href: string;
  /** En ikon fran oversiktsikoner, som laggs i den rundade rutan – eller en
   *  <Avatar>, som ar rund av sig sjalv och star utan ruta. */
  ikon: ReactNode;
  rubrik: string;
  rad: string;
  /** Data-attribut pa lanken, sa att ett prov kan hitta kortet utan klass. */
  data?: Record<`data-${string}`, string>;
}) {
  return (
    <Link href={href} className="block" {...data}>
      <Kort className="flex items-center gap-3 p-3.5 transition-colors hover:bg-yta-nedsankt">
        {ikon}
        <div className="min-w-0 flex-1">
          <h2 className="font-rubrik text-base text-text-primar">{rubrik}</h2>
          <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar">{rad}</p>
        </div>
        <span aria-hidden className="shrink-0 font-granssnitt text-text-sekundar">
          →
        </span>
      </Kort>
    </Link>
  );
}

/** En ikon i den rundade rutan, pa nedsankt yta. */
export function Ikonruta({ children }: { children: ReactNode }) {
  return <span className={`${IKONRUTA_KLASS} bg-yta-nedsankt text-text-primar`}>{children}</span>;
}

/** Rund avatar med initialerna ur en e-postadress. Utan adress en person. */
export function Avatar({ epost }: { epost: string | null }) {
  const initialer = epost ? initialerUrEpost(epost) : "";
  return (
    <span
      aria-hidden
      data-avatar=""
      className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sand font-granssnitt text-sm font-semibold text-text-primar"
    >
      {initialer || <PersonIkon className="h-5 w-5" />}
    </span>
  );
}
