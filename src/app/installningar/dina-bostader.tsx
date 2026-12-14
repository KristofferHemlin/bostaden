"use client";

// Tva delar av installningssidan (docs/design.md, "Att lägga till en bostad",
// beslutat 2026-12-14):
//
//   * DinaBostaderKort – kortet overst, utan "Ändra". En rad per bostad med
//     husikonen, adressen och en dampad underrad. Ett tryck pa en annan bostad
//     byter som vaxlaren gor (bytBostad) och landar pa oversikten. Den aktiva
//     raden ar ingen knapp. Sist samma rad "Lägg till en bostad" som i
//     vaxlaren.
//   * TaBortBostad – raden sist i kortet Bostaden och bekraftelsen. Sidan
//     visar den bara nar villkoren haller; servern provar dem igen
//     (src/app/bostader/actions.ts). Ingen orange: svaret star i
//     --accent-mork, som raden.

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { bytBostad, type BytBostadResultat } from "@/app/bostadsval/actions";
import { taBortBostad, type TaBortBostadResultat } from "@/app/bostader/actions";
import { Flerbostadshus, Villa } from "@/components/bostadsikoner";
import {
  LAGG_TILL_BOSTAD,
  LAGG_TILL_BOSTAD_UNDERRAD,
  LaggTillIkon,
  saldText,
  UPPLATELSEFORM,
} from "@/components/bostadsvaxlare";
import { DIALOGSVAR_KLASS, DIALOGSVAR_RAD_KLASS, FALTFEL_KLASS } from "@/components/skarm";
import {
  DINA_BOSTADER,
  ordnaBostader,
  TA_BORT_RAD,
  TA_BORT_SVAR,
  TA_BORT_UNDERRAD,
  taBortRubrik,
  taBortText,
  VISAS_NU,
  type Bostadsval,
} from "@/lib/bostader";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";

/** Underraden: upplatelseformen, eller "Såld {datum}", och "visas nu" for den aktiva. */
export function bostadensUnderrad(b: Bostadsval, aktiv: boolean): string {
  const forsta = b.saldDatum ? saldText(b.saldDatum) : UPPLATELSEFORM[b.upplatelseform];
  return aktiv ? `${forsta} · ${VISAS_NU}` : forsta;
}

const RAD_KLASS = "flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-left";

const START_BYTE: BytBostadResultat = {};

export function DinaBostaderKort({ bostader, aktivId }: { bostader: Bostadsval[]; aktivId: string }) {
  const [resultat, byt, pagar] = useActionState(bytBostad, START_BYTE);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  return (
    <div data-dina-bostader="">
      <div className="p-4 pb-1">
        <h2 className="font-rubrik text-base text-text-primar">{DINA_BOSTADER}</h2>
      </div>
      <form action={byt} onSubmit={hanteraSubmit}>
        <ul className="divide-y divide-linje">
          {ordnaBostader(bostader).map((b) => {
            const aktiv = b.id === aktivId;
            const innehall = (
              <>
                <span className="shrink-0">
                  {b.upplatelseform === "bostadsratt" ? <Flerbostadshus storlek={32} /> : <Villa storlek={32} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-granssnitt text-base text-text-primar">{b.namn}</span>
                  <span className="block font-granssnitt text-sm text-text-sekundar" data-underrad="">
                    {bostadensUnderrad(b, aktiv)}
                  </span>
                </span>
              </>
            );
            return (
              <li key={b.id} data-bostad={b.id}>
                {aktiv ? (
                  <div className={RAD_KLASS} aria-current="true">
                    {innehall}
                  </div>
                ) : (
                  <button
                    type="submit"
                    name="bostad_id"
                    value={b.id}
                    disabled={pagar}
                    className={`${RAD_KLASS} outline-none transition-colors hover:bg-yta-hover focus-visible:bg-yta-hover disabled:opacity-60`}
                  >
                    {innehall}
                  </button>
                )}
              </li>
            );
          })}
          <li>
            <Link
              href="/bostader/ny?fran=installningar"
              data-lagg-till-bostad=""
              className={`${RAD_KLASS} outline-none transition-colors hover:bg-yta-hover focus-visible:bg-yta-hover`}
            >
              <LaggTillIkon />
              <span className="min-w-0 flex-1">
                <span className="block font-granssnitt text-base text-text-primar">{LAGG_TILL_BOSTAD}</span>
                <span className="block font-granssnitt text-sm text-text-sekundar">{LAGG_TILL_BOSTAD_UNDERRAD}</span>
              </span>
            </Link>
          </li>
        </ul>
      </form>
      {resultat.fel ? (
        <p role="alert" className={`px-4 pb-3 ${FALTFEL_KLASS}`}>
          {resultat.fel}
        </p>
      ) : null}
    </div>
  );
}

export interface TaBortData {
  bostadId: string;
  /** Bostadens namn, som i toppraden. */
  adress: string;
  /** Den bostad hon kommer tillbaka till. */
  annan: string;
}

const START_TA_BORT: TaBortBostadResultat = {};

export function TaBortBostad({ data }: { data: TaBortData }) {
  const [oppen, setOppen] = useState(false);
  return (
    <div className="border-t border-linje px-4 py-2" data-ta-bort-bostad="">
      <button
        type="button"
        onClick={() => setOppen(true)}
        className="flex min-h-[44px] w-full flex-col items-start justify-center py-1 text-left font-granssnitt"
      >
        <span className="text-sm font-medium text-accent-mork">{TA_BORT_RAD}</span>
        <span className="text-sm text-text-sekundar">{TA_BORT_UNDERRAD}</span>
      </button>
      {oppen ? createPortal(<TaBortRuta data={data} onAvbryt={() => setOppen(false)} />, document.body) : null}
    </div>
  );
}

/** Bekraftelsen, utan portalen – exporterad sa att den gar att rendera i prov. */
export function TaBortRuta({ data, onAvbryt }: { data: TaBortData; onAvbryt: () => void }) {
  const [resultat, taBort, pagar] = useActionState(taBortBostad, START_TA_BORT);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  const rutaRef = useRef<HTMLFormElement | null>(null);
  // Fokus till sjalva rutan, aldrig till svaret (src/components/bekraftelsefraga.tsx).
  useEffect(() => {
    rutaRef.current?.focus();
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[color-mix(in_srgb,var(--text-primar)_90%,transparent)] p-4">
      <form
        ref={rutaRef}
        action={taBort}
        onSubmit={hanteraSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ta-bort-bostad-rubrik"
        aria-describedby="ta-bort-bostad-text"
        tabIndex={-1}
        data-ta-bort-ruta=""
        className="flex w-full max-w-sm flex-col gap-3 rounded-lg bg-yta-upphojd p-5 outline-none"
      >
        <input type="hidden" name="bostad_id" value={data.bostadId} />
        <h2 id="ta-bort-bostad-rubrik" className="font-rubrik text-base text-text-primar">
          {taBortRubrik(data.adress)}
        </h2>
        <p id="ta-bort-bostad-text" className="font-granssnitt text-sm text-text-sekundar">
          {taBortText(data.annan)}
        </p>
        {resultat.fel ? (
          <p role="alert" className={FALTFEL_KLASS}>
            {resultat.fel}
          </p>
        ) : null}
        <div className={DIALOGSVAR_RAD_KLASS}>
          <button
            type="submit"
            disabled={pagar}
            className={`${DIALOGSVAR_KLASS} font-medium text-accent-mork underline`}
          >
            {pagar ? "Tar bort…" : TA_BORT_SVAR}
          </button>
          <button type="button" onClick={onAvbryt} disabled={pagar} className={`${DIALOGSVAR_KLASS} text-text-sekundar`}>
            Avbryt
          </button>
        </div>
      </form>
    </div>
  );
}
