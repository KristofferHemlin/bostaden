// Kortet "Kvar att dra av från tiden innan du sålde en andel" overst i
// exportvyn, for den som salt en del av bostaden till en delagare
// (src/doman/agarperioder.ts). Den salda delen av varje aldre kvitto horde
// till den forsaljningen; resten drar hon av nu. En liten tidslinje visar
// vilken andel hon agde nar.
//
// Bara visning: talen kommer fardiga ur byggK6aExport (kvar_fran_tidigare).

import { Kort } from "@/components/skarm";
import { tidslinje, type Agarperiod } from "@/doman/agarperioder";
import type { KvarFranTidigare } from "@/doman/export-k6a";
import { KVAR_RUBRIK, kvarRad } from "@/lib/agarperioder-text";
import { formateraKronorEllerStreck } from "@/lib/format";
import { formateraAndel } from "@/lib/samagande";

export function KvarFranTidigareKort({
  kvar,
  summa,
  perioder,
  forsaljningsdatum,
}: {
  kvar: KvarFranTidigare[];
  /** Oren. Null medan summan beror av obesvarade bostadsfragor – da star
   *  strecket, som for varje annan vantande summa (src/doman/vantande-underlag.ts). */
  summa: number | null;
  perioder: Agarperiod[];
  forsaljningsdatum: string | null;
}) {
  const steg = tidslinje(perioder, forsaljningsdatum);
  return (
    <Kort>
      <section className="bg-sand p-4" data-kvar-fran-tidigare="">
        <h2 className="font-rubrik text-lg text-text-primar">{KVAR_RUBRIK}</h2>
        <p className="mt-1 whitespace-nowrap font-rubrik text-2xl tabular-nums text-text-primar">
          {formateraKronorEllerStreck(summa)}
        </p>
        <ul className="mt-2 space-y-1 font-granssnitt text-sm text-text-primar">
          {kvar.map((k, i) => (
            <li key={`${k.atgard}-${k.ar}-${i}`}>{kvarRad(k)}</li>
          ))}
        </ul>
        {steg.length > 1 ? (
          <ol aria-label="Din andel över tid" className="mt-3 flex gap-1 font-granssnitt text-sm">
            {steg.map((s) => (
              <li
                key={s.franAr}
                className="flex-1 rounded-lg bg-yta-upphojd px-2 py-1.5 text-text-sekundar"
              >
                <span className="block tabular-nums text-text-primar">
                  {s.tillAr === null
                    ? `${s.franAr}–`
                    : s.tillAr === s.franAr
                      ? `${s.franAr}`
                      : `${s.franAr}–${s.tillAr}`}
                </span>
                <span className="block">du äger {formateraAndel(s.andel)}</span>
              </li>
            ))}
          </ol>
        ) : null}
      </section>
    </Kort>
  );
}
