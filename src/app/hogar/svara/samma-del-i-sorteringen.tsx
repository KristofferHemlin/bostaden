"use client";

// Fragan om samma del i sorteringen (docs/design.md, "Frågan om samma del i
// sorteringen", beslutat av Kristoffer 2026-12-29). Star efter "Vad rörde
// arbetet?", i samma fragekort. Frivillig: Nästa fungerar utan svar. Svarar
// hon Ja visas de andra arbetena med en reparationsdel som hon ager nagot
// av, med kryssrutor, och raden under listan sager foljden innan hon sparar.
// Inga belopp. Faltens namn tolkas av tolkaSammaDelISorteringen
// (src/lib/samma-del-sortering.ts), som ocksa raknar om allt pa servern.

import { Fraga, Kortval } from "@/app/projekt/fragetradet";
import type { BostadsdelSvar } from "@/doman/bostadsdel";
import {
  NYTT_ARBETE,
  SAMMA_DEL_OVRIGA,
  SORTERING_DET_HAR,
  SORTERING_FRAGA,
  SORTERING_HJALP,
  SORTERING_LIKA,
  SORTERING_VALJ_HJALP,
  SORTERING_VALJ_RUBRIK,
  grupperaSammaDel,
  markeringarISorteringen,
  sorteringensRad,
  type SorteringensArbete,
} from "@/doman/samma-del";
import type { Bostadsdel } from "@/doman/bostadsdel";

export interface SorteringensKandidatVy extends SorteringensArbete {
  delar: Bostadsdel[];
}

export interface SammaDelSvarUI {
  svar: "" | "ja" | "nej";
  valda: string[];
  senast: string | null;
}

export const TOMT_SAMMA_DEL_SVAR: SammaDelSvarUI = { svar: "", valda: [], senast: null };

const GRUPPRUBRIK_KLASS =
  "mt-2 font-granssnitt text-xs font-medium uppercase tracking-wider text-text-sekundar";

export function SammaDelISorteringen({
  kandidater,
  nyttSenast,
  delar,
  varde,
  onAndring,
}: {
  kandidater: SorteringensKandidatVy[];
  /** De valda kvittonas senaste datum. */
  nyttSenast: string | null;
  /** Svaret pa "Vad rörde arbetet?" – bara for ordningen i listan. */
  delar: BostadsdelSvar[];
  varde: SammaDelSvarUI;
  onAndring: (v: SammaDelSvarUI) => void;
}) {
  const nytt: SorteringensArbete = { id: NYTT_ARBETE, namn: SORTERING_DET_HAR, senast: nyttSenast, merkostnad: false };
  const valda = kandidater.filter((k) => varde.valda.includes(k.id));
  const rad = varde.svar === "ja" ? sorteringensRad({ nytt, valda, senast: varde.senast }) : null;
  const markering = markeringarISorteringen({ nytt, valda, senast: varde.senast });
  // Har tva samma senaste datum, eller saknar nagot datum, valjer hon sjalv.
  const fragaLika = varde.svar === "ja" && valda.length > 0 && markering.kandidater.length > 1;

  // Arbeten som rorde samma del som det har star overst, under delens namn
  // (grupperaSammaDel, samma ordning som fragan vid forsaljningen). Det nya
  // arbetet ar med i grupperingen men visas inte i listan.
  const { grupper, ovriga } = grupperaSammaDel([{ id: NYTT_ARBETE, delar: delar.map((d) => d.del) }, ...kandidater]);
  const visa = (lista: readonly { id: string }[]) =>
    lista.filter((k) => k.id !== NYTT_ARBETE).map((k) => kandidater.find((x) => x.id === k.id) as SorteringensKandidatVy);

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
          {grupper.map((g) => {
            const lista = visa(g.kandidater);
            return lista.length === 0 ? null : (
              <div key={g.del} className="flex flex-col gap-2">
                <p className={GRUPPRUBRIK_KLASS}>{g.rubrik}</p>
                {lista.map((k) => (
                  <Kryss key={k.id} kandidat={k} vald={varde.valda.includes(k.id)} onClick={() => vaxla(k.id)} />
                ))}
              </div>
            );
          })}
          {visa(ovriga).length > 0 ? (
            <div className="flex flex-col gap-2">
              {grupper.length > 0 ? <p className={GRUPPRUBRIK_KLASS}>{SAMMA_DEL_OVRIGA}</p> : null}
              {visa(ovriga).map((k) => (
                <Kryss key={k.id} kandidat={k} vald={varde.valda.includes(k.id)} onClick={() => vaxla(k.id)} />
              ))}
            </div>
          ) : null}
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

function Kryss({ kandidat, vald, onClick }: { kandidat: SorteringensKandidatVy; vald: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={vald}
      onClick={onClick}
      className={[
        "flex items-center gap-3 rounded-lg border-2 px-4 py-3 text-left font-granssnitt transition-colors",
        vald ? "border-text-primar bg-yta-nedsankt" : "border-linje hover:border-text-dampad",
      ].join(" ")}
    >
      <span
        aria-hidden
        className={[
          "flex h-5 w-5 shrink-0 items-center justify-center rounded border-2",
          vald ? "border-text-primar bg-text-primar text-yta-upphojd" : "border-text-dampad",
        ].join(" ")}
      >
        {vald ? "✓" : null}
      </span>
      <span className="text-base text-text-primar">{kandidat.namn}</span>
    </button>
  );
}
