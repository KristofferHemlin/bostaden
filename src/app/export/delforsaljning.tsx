// Kortet "Det här förs till K5" for en sald andel: delforsaljningens klara deklaration, for
// den som salt en andel av bostaden till en delagare (src/doman/
// delforsaljning.ts; docs/design.md, "Delägare som fick sina andelar vid
// olika tillfällen"). Visas bara nar deklarationens fragor ar besvarade
// (src/doman/deklarationer.ts) – fragan om skicket star i checklistan.
//
// Bara visning: talen kommer fardiga ur delforsaljningar().

import type { ReactNode } from "react";
import { Kort } from "@/components/skarm";
import type { Delforsaljning } from "@/doman/delforsaljning";
import {
  DELFORS_FORLUST,
  DELFORS_FORSALJNINGSPRIS,
  DELFORS_INKOPSPRIS,
  DELFORS_SAKNAS,
  DELFORS_UTGIFTER,
  DELFORS_VINST,
  blankettensIngress,
} from "@/lib/agarperioder-text";
import { RUTA4_NAMN, RUTA5_NAMN, detHarForsTill } from "@/lib/deklaration-text";
import { formateraKronor } from "@/lib/format";
import {
  RESULTAT_FORLUST_BOSTADSRATT,
  RESULTAT_VINST_BOSTADSRATT,
  UNDER_KORTET_BOSTADSRATT,
} from "@/lib/foreningstal-text";
import { ResultatetsDelKort } from "./resultatets-del";

function Rad({ etikett, belopp, stark = false }: { etikett: ReactNode; belopp: number | null; stark?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <dt className={stark ? "text-text-primar" : "text-text-sekundar"}>{etikett}</dt>
      <dd className={`whitespace-nowrap tabular-nums ${stark ? "font-rubrik text-lg text-text-primar" : "text-text-primar"}`}>
        {belopp === null ? DELFORS_SAKNAS : formateraKronor(belopp)}
      </dd>
    </div>
  );
}

/** Rutans nummer bryts aldrig fran ordet (docs/design.md, "Rutans nummer
 *  står aldrig ensamt"). */
function Ruta({ nr, namn }: { nr: 4 | 5; namn: string }) {
  return (
    <span data-blankettruta="">
      <span className="whitespace-nowrap">Ruta {nr}</span> · {namn}
    </span>
  );
}

export function DelforsaljningKort({
  delforsaljning: d,
  bostadsratt = false,
}: {
  delforsaljning: Delforsaljning;
  /** Resultatet ar fore foreningens tal (CLAUDE.md, "Bostadsrättens
   *  föreningstal"), och forklaringen av det visas inte. */
  bostadsratt?: boolean;
}) {
  const blankett = bostadsratt ? "K6" : "K5";
  const forlust = d.resultat !== null && d.resultat < 0;
  const resultatEtikett = bostadsratt
    ? forlust
      ? RESULTAT_FORLUST_BOSTADSRATT
      : RESULTAT_VINST_BOSTADSRATT
    : forlust
      ? DELFORS_FORLUST
      : DELFORS_VINST;
  return (
    <>
    <Kort>
      <section className="p-4" data-delforsaljning="">
        <h2 className="font-rubrik text-lg text-text-primar">{detHarForsTill(blankett)}</h2>
        <p className="mt-1 font-granssnitt text-sm text-text-sekundar">{blankettensIngress(blankett)}</p>
        <dl className="mt-3 divide-y divide-linje font-granssnitt text-sm">
          <Rad etikett={DELFORS_FORSALJNINGSPRIS} belopp={d.forsaljningspris} />
          <Rad etikett={DELFORS_UTGIFTER} belopp={d.forsaljningsutgifter} />
          <Rad etikett={DELFORS_INKOPSPRIS} belopp={d.inkopspris} />
          <Rad etikett={<Ruta nr={4} namn={RUTA4_NAMN} />} belopp={d.grundforbattringar} />
          <Rad etikett={<Ruta nr={5} namn={RUTA5_NAMN} />} belopp={d.reparationer} />
          <Rad
            etikett={resultatEtikett}
            belopp={d.resultat === null ? null : Math.abs(d.resultat)}
            stark
          />
        </dl>
        {bostadsratt ? (
          <p className="mt-1 font-granssnitt text-sm text-text-sekundar" data-foreningens-tal="">
            {UNDER_KORTET_BOSTADSRATT}
          </p>
        ) : null}
      </section>
    </Kort>
    {bostadsratt ? null : <ResultatetsDelKort resultat={d.resultat} egen />}
    </>
  );
}
