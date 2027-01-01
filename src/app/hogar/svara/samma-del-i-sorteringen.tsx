"use client";

// Fragan om samma del i sorteringen (docs/design.md, "Frågan om samma del i
// sorteringen", beslutat av Kristoffer 2026-12-29). Star efter "Vad rörde
// arbetet?", i samma fragekort. Frivillig: Nästa fungerar utan svar. Svarar
// hon Ja visas de andra arbetena med en reparationsdel som hon ager nagot
// av, med kryssrutor, och raden under listan sager foljden innan hon sparar.
// Inga belopp. Faltens namn tolkas av tolkaSammaDelISorteringen
// (src/lib/samma-del-sortering.ts), som ocksa raknar om allt pa servern.

import { Fraga, Kortval } from "@/app/projekt/fragetradet";
import { Arbetskryss } from "@/components/arbetskryss";
import {
  NYTT_ARBETE,
  SORTERING_DET_HAR,
  SORTERING_FRAGA,
  SORTERING_HJALP,
  SORTERING_LIKA,
  SORTERING_VALJ_HJALP,
  SORTERING_VALJ_RUBRIK,
  manadOchAr,
  markeringarISorteringen,
  senastForst,
  sorteringensRad,
  type SorteringensArbete,
} from "@/doman/samma-del";

export interface SorteringensKandidatVy extends SorteringensArbete {
  /** Namnet utan ar: listan har manaden under. */
  rubrik: string;
}

export interface SammaDelSvarUI {
  svar: "" | "ja" | "nej";
  valda: string[];
  senast: string | null;
}

export const TOMT_SAMMA_DEL_SVAR: SammaDelSvarUI = { svar: "", valda: [], senast: null };

export function SammaDelISorteringen({
  kandidater,
  nyttSenast,
  varde,
  onAndring,
}: {
  kandidater: SorteringensKandidatVy[];
  /** De valda kvittonas senaste datum. */
  nyttSenast: string | null;
  varde: SammaDelSvarUI;
  onAndring: (v: SammaDelSvarUI) => void;
}) {
  const nytt: SorteringensArbete = { id: NYTT_ARBETE, namn: SORTERING_DET_HAR, senast: nyttSenast, merkostnad: false };
  const valda = kandidater.filter((k) => varde.valda.includes(k.id));
  const rad = varde.svar === "ja" ? sorteringensRad({ nytt, valda, senast: varde.senast }) : null;
  const markering = markeringarISorteringen({ nytt, valda, senast: varde.senast });
  // Har tva samma senaste datum, eller saknar nagot datum, valjer hon sjalv.
  const fragaLika = varde.svar === "ja" && valda.length > 0 && markering.kandidater.length > 1;

  function vaxla(id: string) {
    const nya = varde.valda.includes(id) ? varde.valda.filter((x) => x !== id) : [...varde.valda, id];
    onAndring({ ...varde, valda: nya, senast: null });
  }

  return (
    <div className="flex flex-col gap-6" data-samma-del-sortering="">
      <Fraga rubrik={SORTERING_FRAGA} hjalp={SORTERING_HJALP} hjalpBakomLank>
        <Kortval vald={varde.svar === "ja"} text="Ja" onClick={() => onAndring({ ...varde, svar: "ja" })} />
        <Kortval vald={varde.svar === "nej"} text="Nej" onClick={() => onAndring({ svar: "nej", valda: [], senast: null })} />
      </Fraga>

      {varde.svar === "ja" ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 font-granssnitt text-base font-medium text-text-primar">{SORTERING_VALJ_RUBRIK}</legend>
          <p className="font-granssnitt text-sm text-text-sekundar">{SORTERING_VALJ_HJALP}</p>
          {senastForst(kandidater).map((k) => (
            <Arbetskryss
              key={k.id}
              namn={k.rubrik}
              under={manadOchAr(k.senast)}
              vald={varde.valda.includes(k.id)}
              onClick={() => vaxla(k.id)}
            />
          ))}
        </fieldset>
      ) : null}

      {fragaLika ? (
        <Fraga rubrik={SORTERING_LIKA} hjalp={null}>
          {markering.kandidater.map((a) => (
            <Kortval
              key={a.id}
              vald={varde.senast === a.id}
              text={a.namn}
              onClick={() => onAndring({ ...varde, senast: a.id })}
            />
          ))}
        </Fraga>
      ) : null}

      {rad ? (
        <p className="font-granssnitt text-sm text-text-sekundar" data-samma-del-rad="" aria-live="polite">
          {rad}
        </p>
      ) : null}
    </div>
  );
}

/** Formularets falt for svaret. Utan svar skickas ingenting. */
export function SammaDelDoldaFalt({ varde }: { varde: SammaDelSvarUI }) {
  if (varde.svar === "") return null;
  return (
    <>
      <input type="hidden" name="samma_del_svar" value={varde.svar} />
      {varde.svar === "ja"
        ? varde.valda.map((id) => <input key={id} type="hidden" name="samma_del_vald" value={id} />)
        : null}
      {varde.svar === "ja" && varde.senast ? <input type="hidden" name="samma_del_senast" value={varde.senast} /> : null}
    </>
  );
}
