"use client";

// Kvittot utan projekt pa sin egen sida, medan hon har ett deklarationsforslag
// pa gang (CLAUDE.md, "Kvittona efter försäljningen"; docs/design.md, "På
// kvittots sida"). Kortet fragar vad kvittot gallde: ett arbete eller ett nytt
// arbete. Andra svaret, "Räkna inte med det", star bland atgarderna under
// (rakna-inte-med.tsx), for alla kvitton. Ett kvitto som inte ska raknas med
// har inget kort.

import { SidansBostad } from "@/components/sidans-bostad";
import Link from "next/link";
import { useActionState, useState } from "react";
import { kopplaKvittotTillProjektet, type DeklarationssvarResultat } from "@/app/export/deklaration-actions";
import { Kort, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { ETT_NYTT_PROJEKT, KVITTOFRAGANS_HJALP, LAGG_I_ETT_PROJEKT, VAD_GALLDE_KVITTOT } from "@/lib/deklaration-text";

const START: DeklarationssvarResultat = {};

export function VadGalldeKvittot({
  kostnadId,
  projekt,
}: {
  kostnadId: string;
  projekt: { id: string; namn: string; underrad: string | null }[];
}) {
  const [visaProjekt, setVisaProjekt] = useState(false);
  const [koppling, kopplaAction, kopplar] = useActionState(kopplaKvittotTillProjektet, START);
  const [valt, setValt] = useState("");
  const kopplaSubmit = useForhindraDubbelinskick(kopplar);
  const fel = koppling.fel;

  return (
    <div data-vad-gallde-kvittot="">
    <Kort className="p-5">
      <h2 className="font-rubrik text-lg text-text-primar">{VAD_GALLDE_KVITTOT}</h2>
      <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
        {KVITTOFRAGANS_HJALP.utan_hog}
      </p>

      {visaProjekt ? (
        <form action={kopplaAction} onSubmit={kopplaSubmit} className="mt-3 flex flex-col gap-2" data-kvitto-projekt="">
          <input type="hidden" name="kostnad" value={kostnadId} />
          <input type="hidden" name="projekt" value={valt} />
          {projekt.map((p) => (
            <button
              key={p.id}
              type="submit"
              aria-pressed={valt === p.id}
              onClick={() => setValt(p.id)}
              disabled={kopplar}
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
          <SidansBostad />
        </form>
      ) : (
        <button type="button" onClick={() => setVisaProjekt(true)} className={`${PRIMARKNAPP_KLASS} mt-3 w-full`}>
          {LAGG_I_ETT_PROJEKT}
        </button>
      )}

      {fel ? (
        <p role="alert" className="mt-2 font-granssnitt text-sm text-accent">
          {fel}
        </p>
      ) : null}
    </Kort>
    </div>
  );
}
