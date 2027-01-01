"use client";

// Kvitton som annu inte ligger i en hog. Hon valjer ett eller flera och
// svarar for dem pa en gang (./svara). Valet ar bara en adress: ingenting
// sparas forran svaren skickas.

import Link from "next/link";
import { useState } from "react";
import { PRIMARKNAPP_KLASS } from "@/components/skarm";
import { KvittoKryssLista, type ValbartKvitto } from "@/components/kvitto-kryssruta";
import { formateraKronor } from "@/lib/format";
import { VALJ_KVITTON, svaraForKvitton } from "@/lib/underlag-text";

export function HogLista({
  kvitton,
  deklarationId,
  tillbaka,
}: {
  kvitton: ValbartKvitto[];
  deklarationId?: string;
  /** Dit svaren leder: hit igen, tills inget ar kvar att sortera. */
  tillbaka: string;
}) {
  const [valda, setValda] = useState<Set<string>>(new Set());
  if (kvitton.length === 0) return null;
  const valdaKvitton = kvitton.filter((k) => valda.has(k.id));
  const summa = valdaKvitton.reduce((s, k) => s + k.belopp, 0);
  // En delforsaljnings hogar skickar med sitt id, sa att svaren leder dit.
  const href = `/hogar/svara?${[
    ...valdaKvitton.map((k) => `k=${k.id}`),
    ...(deklarationId ? [`d=${deklarationId}`] : []),
    `tillbaka=${encodeURIComponent(tillbaka)}`,
  ].join("&")}`;

  function vaxla(id: string) {
    setValda((f) => {
      const ny = new Set(f);
      if (ny.has(id)) ny.delete(id);
      else ny.add(id);
      return ny;
    });
  }

  return (
    <section aria-labelledby="att-sortera" className="flex flex-col gap-2">
      <h2 id="att-sortera" className="font-granssnitt text-sm font-semibold text-text-sekundar">
        Att sortera · {kvitton.length}
      </h2>
      {/* Listan har egna linjer over och under, och marginalen for att sta i
          ett stegkort; har ligger den i ett eget kort, sa linjerna doljs under
          kortets kant. */}
      <div className="overflow-hidden rounded-xl border border-linje bg-yta-upphojd px-5">
        <div className="-mb-px -mt-[13px]">
          <KvittoKryssLista kvitton={kvitton} valda={valda} onVaxla={vaxla} />
        </div>
      </div>
      {/* Fast over flikraden nar nagot ar valt, sa att den som har manga
          kvitton slipper rulla till slutet (docs/design.md, 2027-01-01). */}
      <div
        className={`mt-2 flex flex-col gap-2 ${
          valdaKvitton.length > 0
            ? "sticky bottom-[calc(57px+env(safe-area-inset-bottom))] z-10 -mx-4 border-t border-linje bg-yta-bas px-4 py-3 sm:bottom-0"
            : ""
        }`}
        data-valda-kvitton=""
      >
          <p className="flex justify-between font-granssnitt text-sm text-text-sekundar" aria-live="polite">
            <span>{valdaKvitton.length === 1 ? "1 kvitto valt" : `${valdaKvitton.length} kvitton valda`}</span>
            {valdaKvitton.length > 0 ? <span className="text-text-primar">{formateraKronor(summa)}</span> : null}
          </p>
          {valdaKvitton.length > 0 ? (
            <Link href={href} className={`${PRIMARKNAPP_KLASS} w-full`}>
              {svaraForKvitton(valdaKvitton.length)}
            </Link>
          ) : (
            <button type="button" disabled className={`${PRIMARKNAPP_KLASS} w-full`}>
              {VALJ_KVITTON}
            </button>
          )}
      </div>
    </section>
  );
}
