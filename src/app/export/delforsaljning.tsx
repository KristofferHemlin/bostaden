// Kortet "Delförsäljningen [år]" i exportvyn, for den som salt en andel av
// bostaden till en delagare (src/doman/delforsaljning.ts). Den forsaljningen
// deklareras for sitt eget ar, med egna belopp, och syns har aven innan hela
// bostaden ar sald.
//
// Bara visning: talen kommer fardiga ur delforsaljningar().

import { Kort } from "@/components/skarm";
import type { Delforsaljning } from "@/doman/delforsaljning";
import {
  DELFORS_FORE_UTGIFTER,
  DELFORS_FORLUST,
  DELFORS_FORSALJNINGSPRIS,
  DELFORS_GRUND,
  DELFORS_INKOPSPRIS,
  DELFORS_REP,
  DELFORS_SAKNAS,
  DELFORS_VINST,
  delforsaljningDeklareras,
  delforsaljningIngress,
  delforsaljningRubrik,
  delforsSkickSaknas,
} from "@/lib/agarperioder-text";
import { SkickVidDelforsaljning } from "./delforsaljning-skick";
import { formateraKronor } from "@/lib/format";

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

export function DelforsaljningKort({ delforsaljning: d }: { delforsaljning: Delforsaljning }) {
  return (
    <Kort>
      <section className="p-4" data-delforsaljning="">
        <h2 className="font-rubrik text-lg text-text-primar">{delforsaljningRubrik(d.ar)}</h2>
        <p className="mt-1 font-granssnitt text-sm text-text-sekundar">{delforsaljningIngress(d.sald_andel, d.ar)}</p>
        <dl className="mt-3 divide-y divide-linje font-granssnitt text-sm">
          <Rad etikett={DELFORS_FORSALJNINGSPRIS} belopp={d.forsaljningspris} />
          <Rad etikett={DELFORS_INKOPSPRIS} belopp={d.inkopspris} />
          <Rad etikett={DELFORS_GRUND} belopp={d.grundforbattringar} />
          <Rad etikett={DELFORS_REP} belopp={d.reparationer} />
          <Rad
            etikett={d.resultat !== null && d.resultat < 0 ? DELFORS_FORLUST : DELFORS_VINST}
            belopp={d.resultat === null ? null : Math.abs(d.resultat)}
            stark
          />
        </dl>
        <p className="mt-2 font-granssnitt text-sm text-text-sekundar">{DELFORS_FORE_UTGIFTER}</p>
        {d.skickfragor
          .filter((f) => f.skick === null)
          .map((f) => (
            <p key={f.projekt_id} className="mt-2 font-granssnitt text-sm text-text-primar" data-skick-saknas="">
              {delforsSkickSaknas(f.atgard)}
            </p>
          ))}
        {/* Skicket den dag hon salde andelen avgor de forbattrande
            reparationerna (src/doman/delforsaljning.ts). Fragan star har,
            vid talet den andrar; ett svar ar forvalt och gar att andra. */}
        {d.skickfragor.map((f) => (
          <SkickVidDelforsaljning
            key={f.projekt_id}
            projektId={f.projekt_id}
            atgard={f.atgard}
            datum={d.datum}
            ar={d.ar}
            skick={f.skick}
          />
        ))}
        <p className="mt-3 rounded-lg bg-sand px-3 py-2 font-granssnitt text-sm text-text-primar">
          {delforsaljningDeklareras(d.ar)}
        </p>
      </section>
    </Kort>
  );
}
