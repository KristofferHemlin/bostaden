// Kortet "Delförsäljningen [år]": delforsaljningens klara deklaration, for
// den som salt en andel av bostaden till en delagare (src/doman/
// delforsaljning.ts; docs/design.md, "Delägare som fick sina andelar vid
// olika tillfällen"). Visas bara nar deklarationens fragor ar besvarade
// (src/doman/deklarationer.ts) – fragan om skicket star i checklistan.
//
// Bara visning: talen kommer fardiga ur delforsaljningar().

import { Kort } from "@/components/skarm";
import type { Delforsaljning } from "@/doman/delforsaljning";
import {
  DELFORS_FORLUST,
  DELFORS_FORSALJNINGSPRIS,
  DELFORS_GRUND,
  DELFORS_INKOPSPRIS,
  DELFORS_REP,
  DELFORS_SAKNAS,
  DELFORS_UTGIFTER,
  DELFORS_VINST,
  delforsaljningIngress,
  delforsaljningRubrik,
} from "@/lib/agarperioder-text";
import { deklarerasNar } from "@/lib/deklaration-text";
import { formateraKronor } from "@/lib/format";
import {
  RESULTAT_FORLUST_BOSTADSRATT,
  RESULTAT_VINST_BOSTADSRATT,
  UNDER_KORTET_BOSTADSRATT,
} from "@/lib/foreningstal-text";
import { ResultatetsDelKort } from "./resultatets-del";

function Rad({ etikett, belopp, stark = false }: { etikett: string; belopp: number | null; stark?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <dt className={stark ? "text-text-primar" : "text-text-sekundar"}>{etikett}</dt>
      <dd className={`whitespace-nowrap tabular-nums ${stark ? "font-rubrik text-lg text-text-primar" : "text-text-primar"}`}>
        {belopp === null ? DELFORS_SAKNAS : formateraKronor(belopp)}
      </dd>
    </div>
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
        <h2 className="font-rubrik text-lg text-text-primar">{delforsaljningRubrik(d.ar)}</h2>
        <p className="mt-1 font-granssnitt text-sm text-text-sekundar">{delforsaljningIngress(d.sald_andel, d.ar)}</p>
        <dl className="mt-3 divide-y divide-linje font-granssnitt text-sm">
          <Rad etikett={DELFORS_FORSALJNINGSPRIS} belopp={d.forsaljningspris} />
          <Rad etikett={DELFORS_UTGIFTER} belopp={d.forsaljningsutgifter} />
          <Rad etikett={DELFORS_INKOPSPRIS} belopp={d.inkopspris} />
          <Rad etikett={DELFORS_GRUND} belopp={d.grundforbattringar} />
          <Rad etikett={DELFORS_REP} belopp={d.reparationer} />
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
        <p className="mt-3 rounded-lg bg-sand px-3 py-2 font-granssnitt text-sm text-text-primar">
          {deklarerasNar(d.ar)}
        </p>
      </section>
    </Kort>
    {bostadsratt ? null : <ResultatetsDelKort resultat={d.resultat} />}
    </>
  );
}
