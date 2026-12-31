"use client";

// Kvittot utan projekt pa sin egen sida (CLAUDE.md, "Kvittona efter
// försäljningen"; docs/design.md, "Kvittona efter försäljningen",
// 2026-12-16). Ett kvitto som inte hor till nagot projekt raknas inte, och
// sidan sager det med markets ord i stallet for "räknas med". Kortet fragar
// vad kvittot gallde: ett projekt, ett nytt projekt eller "Räkna inte med
// det". Ett kvitto hon valt att inte rakna med sager det, och svaret gar att
// angra.
//
// Kvittolistan rors inte – beslutat av Kristoffer 2026-12-16.

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  kopplaKvittotTillProjektet,
  sparaRaknasInteMed,
  type DeklarationssvarResultat,
} from "@/app/export/deklaration-actions";
import { Kort, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import {
  ETT_NYTT_PROJEKT,
  KVITTOFRAGANS_HJALP,
  LAGG_I_ETT_PROJEKT,
  RAKNA_INTE_MED,
  RAKNA_INTE_MED_HJALP,
  RAKNA_MED_DET_IGEN,
  RAKNAS_INTE_MED,
  RAKNAS_INTE_MED_HJALP,
  RAKNAS_INTE_MED_HJALP_FORE_FORSALJNINGEN,
  VAD_GALLDE_KVITTOT,
  VALT_ATT_INTE_RAKNA_MED,
} from "@/lib/deklaration-text";

const START: DeklarationssvarResultat = {};
const LANK_KLASS = "font-granssnitt text-sm text-text-primar underline underline-offset-2";

export function VadGalldeKvittot({
  kostnadId,
  raknasInte,
  sorteras,
  sald,
  projekt,
}: {
  kostnadId: string;
  raknasInte: boolean;
  /** Lasaren har ett deklarationsforslag pa gang. Annars gar svaret "Räkna
   *  inte med det" bara att angra. */
  sorteras: boolean;
  /** Fragan "kommer tillbaka" bara i en deklaration, alltsa efter forsaljningen. */
  sald: boolean;
  projekt: { id: string; namn: string; underrad: string | null }[];
}) {
  const [visaProjekt, setVisaProjekt] = useState(false);
  const [koppling, kopplaAction, kopplar] = useActionState(kopplaKvittotTillProjektet, START);
  const [inte, inteAction, sparar] = useActionState(sparaRaknasInteMed, START);
  const [valt, setValt] = useState("");
  const kopplaSubmit = useForhindraDubbelinskick(kopplar || sparar);
  const inteSubmit = useForhindraDubbelinskick(kopplar || sparar);
  const fel = koppling.fel ?? inte.fel;

  return (
    <div data-vad-gallde-kvittot="">
    <Kort className="p-5">
      <h2 className="font-rubrik text-lg text-text-primar">{sorteras ? VAD_GALLDE_KVITTOT : RAKNAS_INTE_MED}</h2>
      <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
        {!sorteras
          ? VALT_ATT_INTE_RAKNA_MED
          : raknasInte
          ? sald
            ? RAKNAS_INTE_MED_HJALP
            : RAKNAS_INTE_MED_HJALP_FORE_FORSALJNINGEN
          : KVITTOFRAGANS_HJALP.utan_hog}
      </p>

      {!sorteras ? null : visaProjekt ? (
        <form action={kopplaAction} onSubmit={kopplaSubmit} className="mt-3 flex flex-col gap-2" data-kvitto-projekt="">
          <input type="hidden" name="kostnad" value={kostnadId} />
          <input type="hidden" name="projekt" value={valt} />
          {projekt.map((p) => (
            <button
              key={p.id}
              type="submit"
              aria-pressed={valt === p.id}
              onClick={() => setValt(p.id)}
              disabled={kopplar || sparar}
              className={[
                "rounded-lg border-2 px-4 py-3 text-left font-granssnitt text-base text-text-primar transition-colors",
                valt === p.id ? "border-text-primar bg-yta-nedsankt" : "border-linje hover:border-text-dampad",
              ].join(" ")}
            >
              <span className="block">{p.namn}</span>
              {p.underrad ? <span className="mt-0.5 block text-sm text-text-sekundar">{p.underrad}</span> : null}
            </button>
          ))}
          <Link
            // Sparandet och Avbryt leder tillbaka hit (src/lib/tillbaka.ts).
            href={`/hogar/svara?k=${kostnadId}&tillbaka=${encodeURIComponent(`/kostnad/${kostnadId}`)}`}
            className="rounded-lg border-2 border-dashed border-linje px-4 py-3 font-granssnitt text-base text-text-primar hover:border-text-dampad"
            data-nytt-projekt=""
          >
            + {ETT_NYTT_PROJEKT}
          </Link>
        </form>
      ) : (
        <button type="button" onClick={() => setVisaProjekt(true)} className={`${PRIMARKNAPP_KLASS} mt-3 w-full`}>
          {LAGG_I_ETT_PROJEKT}
        </button>
      )}

      <form action={inteAction} onSubmit={inteSubmit} className="mt-3" data-raknas-inte="">
        <input type="hidden" name="kostnad" value={kostnadId} />
        <input type="hidden" name="raknas_inte_med" value={raknasInte ? "angra" : "ja"} />
        <button type="submit" disabled={kopplar || sparar} className={LANK_KLASS}>
          {raknasInte ? RAKNA_MED_DET_IGEN : RAKNA_INTE_MED}
        </button>
        {raknasInte ? null : (
          <p className="mt-1 font-granssnitt text-sm text-text-sekundar">{RAKNA_INTE_MED_HJALP}</p>
        )}
      </form>

      {fel ? (
        <p role="alert" className="mt-2 font-granssnitt text-sm text-accent">
          {fel}
        </p>
      ) : null}
    </Kort>
    </div>
  );
}
