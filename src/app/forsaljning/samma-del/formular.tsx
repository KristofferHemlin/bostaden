"use client";

// Fragan om samma del av bostaden – samma form som skickfragan
// (src/app/forsaljning/skick): Fraga med Kortval, "Hoppa över" och
// friskrivningen langst ned. Svarar hon ja visas hennes egna atgarder med
// reparationsdel, med artal, och hon markerar de tidigare gangerna.
//
// Ett tidigare svar ar ifyllt: nej om inget var markerat, ja med
// markeringarna annars.

import { SidansBostad } from "@/components/sidans-bostad";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Fraga, Kortval } from "@/app/projekt/fragetradet";
import { Meddelanderuta, PRIMARKNAPP_KLASS } from "@/components/skarm";
import {
  SAMMA_DEL_ANDRAD,
  SAMMA_DEL_FRAGA,
  SAMMA_DEL_HJALP,
  SAMMA_DEL_MARKERA,
  SAMMA_DEL_OVRIGA,
  SAMMA_DEL_RAKNAS,
  SAMMA_DEL_RAKNAS_INTE,
  grupperaSammaDel,
} from "@/doman/samma-del";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import type { SammaDelKandidat } from "@/lib/samma-del-vy";
import { sparaSammaDel, type SammaDelResultat } from "./actions";

const START: SammaDelResultat = {};

export function SammaDelFormular({
  kandidater,
  besvarad,
  andrad,
  tillbaka = null,
  hoppaOver,
}: {
  kandidater: SammaDelKandidat[];
  besvarad: boolean;
  andrad: boolean;
  /** Deklarationen hon kom fran, som sparandet leder tillbaka till. */
  tillbaka?: string | null;
  /** Dit Hoppa over leder: checklistan hon kom fran, eller nasta steg. */
  hoppaOver: string;
}) {
  const [resultat, action, pagar] = useActionState(sparaSammaDel, START);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);

  const tidigareMarkerade = kandidater.filter((k) => k.markerad).map((k) => k.id);
  const [svar, setSvar] = useState<"" | "ja" | "nej">(
    tidigareMarkerade.length > 0 ? "ja" : besvarad ? "nej" : "",
  );
  const [markerade, setMarkerade] = useState<string[]>(tidigareMarkerade);

  const { grupper, ovriga } = grupperaSammaDel(kandidater);

  function vaxla(id: string) {
    setMarkerade((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  }

  return (
    <form action={action} onSubmit={hanteraSubmit} className="flex flex-col gap-6 p-5">
      {andrad ? <Meddelanderuta>{SAMMA_DEL_ANDRAD}</Meddelanderuta> : null}

      <Fraga rubrik={SAMMA_DEL_FRAGA} hjalp={SAMMA_DEL_HJALP}>
        <Kortval vald={svar === "ja"} text="Ja" onClick={() => setSvar("ja")} />
        <Kortval vald={svar === "nej"} text="Nej" onClick={() => setSvar("nej")} />
      </Fraga>
      <input type="hidden" name="svar" value={svar} />
      {tillbaka ? <input type="hidden" name="tillbaka" value={tillbaka} /> : null}

      {svar === "ja" ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 font-granssnitt text-base font-medium text-text-primar">
            {SAMMA_DEL_MARKERA}
          </legend>
          {/* Arbeten som rorde samma del star tillsammans, overst; resten
              under Övriga arbeten (grupperaSammaDel). Appen sorterar, hon
              avgor: ingenting tas bort och ingenting ar forvalt. */}
          {grupper.map((g) => (
            <div key={g.del} className="flex flex-col gap-2">
              <p className={GRUPPRUBRIK_KLASS}>{g.rubrik}</p>
              {g.kandidater.map((k) => (
                <SammaDelVal key={k.id} kandidat={k} vald={markerade.includes(k.id)} onClick={() => vaxla(k.id)} />
              ))}
            </div>
          ))}
          {ovriga.length > 0 ? (
            <div className="flex flex-col gap-2">
              {grupper.length > 0 ? <p className={GRUPPRUBRIK_KLASS}>{SAMMA_DEL_OVRIGA}</p> : null}
              {ovriga.map((k) => (
                <SammaDelVal key={k.id} kandidat={k} vald={markerade.includes(k.id)} onClick={() => vaxla(k.id)} />
              ))}
            </div>
          ) : null}
          {markerade.map((id) => (
            <input key={id} type="hidden" name="markerad" value={id} />
          ))}
        </fieldset>
      ) : null}

      {resultat.fel ? (
        <p role="alert" className="font-granssnitt text-sm text-accent">
          {resultat.fel}
        </p>
      ) : null}

      <button type="submit" disabled={pagar || svar === ""} className={PRIMARKNAPP_KLASS}>
        {pagar ? "Sparar…" : "Spara"}
      </button>
      {/* Hoppa over: inget sparas, fragan star kvar obesvarad i deklarationens
          checklista. */}
      <Link
        href={hoppaOver}
        className="flex min-h-[44px] items-center justify-center font-granssnitt text-sm text-text-sekundar underline hover:text-text-primar"
      >
        Svara senare
      </Link>
      {/* Ingen friskrivning har sedan 2026-11-22 – den bor pa exportvyn
          (docs/design.md, "de två skärmarna vid försäljningen tappar också
          friskrivningen"). */}
      <SidansBostad />
    </form>
  );
}

const GRUPPRUBRIK_KLASS =
  "mt-2 font-granssnitt text-xs font-medium uppercase tracking-wider text-text-sekundar";

/** Ett arbete att bocka for. Under namnet star vad bocken gor, sa att hon
 *  ser foljden innan hon sparar (forslag 2, 2026-12-26). */
function SammaDelVal({
  kandidat,
  vald,
  onClick,
}: {
  kandidat: SammaDelKandidat;
  vald: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={vald}
      onClick={onClick}
      className={[
        "flex flex-col rounded-lg border-2 px-4 py-3 text-left font-granssnitt transition-colors",
        vald ? "border-text-primar bg-yta-nedsankt" : "border-linje hover:border-text-dampad",
      ].join(" ")}
    >
      <span className="text-base text-text-primar">
        {kandidat.ar === null ? kandidat.namn : `${kandidat.ar} · ${kandidat.namn}`}
      </span>
      <span className="text-sm text-text-sekundar">{vald ? SAMMA_DEL_RAKNAS_INTE : SAMMA_DEL_RAKNAS}</span>
    </button>
  );
}
