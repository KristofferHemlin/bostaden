"use client";

// Steg 10: radformularet for att dela upp ett kvitto (produktspec 5, 4.2,
// docs/design.md). En rad i taget staplat pa mobilen: artikel, belopp och ett
// mal (projekt / privat / okopplat), och nar malet ar ett projekt en andel som
// far vara under 100 % – resten ligger da kvar som okopplat.
//
// En lopande summa langst ner visar radernas belopp mot totalbeloppet. Det ar
// inte en spärr i sig – serverns tolkaUppdelning ar sanningen – men utan den ar
// det nastan omojligt att fa raderna att ga ihop pa ett langt kvitto.
//
// Primarknappen ar det enda orange elementet, fast i foten (docs/design.md,
// "Kvittosidorna, ny form"). Summeringsraden anvander aldrig orange: gron
// (--bg-klart) nar allt ar fordelat, sand nar nagot aterstar.

import { useActionState, useState } from "react";
import { delaUppKostnad, type KostnadRedigeraResultat } from "../actions";
import { BeloppFalt } from "@/components/belopp-falt";
import {
  Avdelningsrubrik,
  Bekraftelseruta,
  Falt,
  HJALPTEXT_KLASS,
  INPUT_KLASS,
  PRIMARKNAPP_KLASS,
} from "@/components/skarm";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import {
  formateraBeloppInmatning,
  formateraKronor,
  oreFranKronor,
} from "@/lib/format";
import { Projektalternativ, type Projektval } from "@/components/projektval";
import { DELARNA_GAR_IHOP, delensFraga, kvarAttFordela } from "@/lib/dela-upp";
import { FastFot } from "@/components/kvitto/topprad";

const START: KostnadRedigeraResultat = {};

interface Startrad {
  artikel: string;
  belopp: string;
  mal: string;
  andel: string;
}

interface Rad extends Startrad {
  nyckel: number;
}

/** Radernas innehall utan nycklarna, for att jamfora med det som skickades. */
function radernasInnehall(rader: Rad[]): string {
  return JSON.stringify(
    rader.map(({ artikel, belopp, mal, andel }) => [artikel, belopp, mal, andel]),
  );
}

export function DelaUppForm({
  kostnadId,
  totalbelopp,
  projekt,
  startRader,
  sortera = null,
}: {
  kostnadId: string;
  totalbelopp: number;
  projekt: Projektval[];
  startRader: Startrad[];
  /** Satt nar hon kom fran sorteringen: dit hon ska tillbaka. Da fragas bara
   *  vad varje del gallde och vad den kostade – vilket arbete den hor till
   *  svarar hon pa i sorteringen. */
  sortera?: string | null;
}) {
  const [resultat, spara, sparar] = useActionState(delaUppKostnad, START);
  const hanteraSubmit = useForhindraDubbelinskick(sparar);

  const [rader, setRader] = useState<Rad[]>(() =>
    startRader.map((r, i) => ({
      ...r,
      belopp: formateraBeloppInmatning(r.belopp),
      nyckel: i,
    })),
  );
  const [nastaNyckel, setNastaNyckel] = useState(startRader.length);

  // Serverns fel galler raderna som skickades, inte de som star i formularet
  // nu. Andrar hon dem efter ett avslag ar felet inaktuellt, och bredvid
  // "Raderna går ihop med totalbeloppet." sager det emot bekraftelsen (funnet
  // vid en genomklickning 2026-12-08). Raderna sparas darfor som de skickades,
  // och felet visas bara sa lange de ar desamma – ett tillstand som foljer av
  // en jamforelse, inte en flagga nagon maste komma ihag att slacka.
  const [skickadeRader, setSkickadeRader] = useState<string | null>(null);

  function andraRad(nyckel: number, delvis: Partial<Startrad>) {
    setRader((prev) =>
      prev.map((r) => (r.nyckel === nyckel ? { ...r, ...delvis } : r)),
    );
  }

  function laggTillRad() {
    setRader((prev) => [
      ...prev,
      { artikel: "", belopp: "", mal: "", andel: "", nyckel: nastaNyckel },
    ]);
    setNastaNyckel((n) => n + 1);
  }

  function taBortRad(nyckel: number) {
    setRader((prev) => prev.filter((r) => r.nyckel !== nyckel));
  }

  // Bilagorna-monstret: state ager sanningen, formdatan byggs for hand vid
  // sparning sa att raderna hamnar i ratt ordning och alltid har ett andel-falt.
  function skicka(formData: FormData) {
    for (const namn of ["artikel", "belopp", "mal", "andel"]) {
      formData.delete(namn);
    }
    for (const r of rader) {
      formData.append("artikel", r.artikel);
      formData.append("belopp", r.belopp);
      formData.append("mal", r.mal);
      const arProjekt = r.mal !== "" && r.mal !== "privat";
      formData.append("andel", arProjekt ? r.andel : "");
    }
    setSkickadeRader(radernasInnehall(rader));
    spara(formData);
  }

  const summaOren = rader.reduce(
    (s, r) => s + (oreFranKronor(r.belopp) ?? 0),
    0,
  );
  const differens = totalbelopp - summaOren;
  const garIhop = differens === 0;
  const fel =
    resultat.fel && skickadeRader === radernasInnehall(rader) ? resultat.fel : null;

  return (
    <form action={skicka} onSubmit={hanteraSubmit} className="flex flex-col">
      <input type="hidden" name="kostnad_id" value={kostnadId} />
      {sortera ? <input type="hidden" name="sortera" value={sortera} /> : null}

      <div className="border-b border-linje px-5 py-4">
        <span className="font-granssnitt text-sm text-text-sekundar">
          Kvittots totalbelopp
        </span>
        <p className="font-rubrik text-lg tabular-nums text-text-primar">
          {formateraKronor(totalbelopp)}
        </p>
        <p className={`mt-1 ${HJALPTEXT_KLASS}`}>
          {sortera ? "Delarna ska tillsammans bli exakt den summan." : "Radernas belopp ska tillsammans bli exakt den summan."}
        </p>
      </div>

      <div className="divide-y divide-linje">
        {rader.map((r, index) => {
          const arProjekt = r.mal !== "" && r.mal !== "privat";
          return (
            <div key={r.nyckel} className="flex flex-col gap-4 p-5">
              <div className="flex items-center justify-between">
                <Avdelningsrubrik som="span">
                  {sortera ? `Del ${index + 1}` : `Rad ${index + 1}`}
                </Avdelningsrubrik>
                {rader.length > 2 ? (
                  <button
                    type="button"
                    onClick={() => taBortRad(r.nyckel)}
                    className="font-granssnitt text-sm text-text-sekundar underline hover:text-text-primar"
                  >
                    Ta bort
                  </button>
                ) : null}
              </div>

              <Falt etikett={sortera ? (r.mal === "privat" ? "Det som inte hörde till bostaden" : delensFraga(index)) : "Vad avser raden?"}>
                <input
                  type="text"
                  value={r.artikel}
                  onChange={(e) =>
                    andraRad(r.nyckel, { artikel: e.target.value })
                  }
                  className={INPUT_KLASS}
                  placeholder={sortera ? undefined : "t.ex. Väggfärg"}
                />
              </Falt>

              <Falt etikett="Belopp">
                <BeloppFalt
                  value={r.belopp}
                  onValueChange={(v) => andraRad(r.nyckel, { belopp: v })}
                  className={INPUT_KLASS}
                  placeholder="0,00"
                />
              </Falt>

              {sortera ? null : (
              <Falt etikett="Hör raden till">
                <select
                  value={r.mal}
                  onChange={(e) => andraRad(r.nyckel, { mal: e.target.value })}
                  className={INPUT_KLASS}
                >
                  <option value="">– inte sorterat –</option>
                  <option value="privat">Privat</option>
                  <Projektalternativ projekt={projekt} />
                </select>
              </Falt>
              )}

              {arProjekt && !sortera ? (
                <Falt
                  etikett="Andel till arbetet"
                  hjalp="100 % om hela radens belopp hör dit. Med en lägre andel är resten inte sorterad."
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={r.andel}
                      onChange={(e) =>
                        andraRad(r.nyckel, { andel: e.target.value })
                      }
                      className={INPUT_KLASS}
                      placeholder="100"
                    />
                    <span className="font-granssnitt text-sm text-text-sekundar">
                      %
                    </span>
                  </div>
                </Falt>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="flex flex-col gap-4 border-t border-linje p-5">
        <button
          type="button"
          onClick={laggTillRad}
          className="-my-3 min-h-[44px] self-start font-granssnitt text-sm text-text-sekundar underline hover:text-text-primar"
        >
          {sortera ? "Lägg till en del" : "Lägg till rad"}
        </button>

        {garIhop ? (
          <div data-summering="klart">
            <Bekraftelseruta>
              {sortera ? DELARNA_GAR_IHOP : "Raderna går ihop med totalbeloppet."}
            </Bekraftelseruta>
          </div>
        ) : (
          <p
            data-summering="kvar"
            className="rounded-lg bg-sand px-3 py-3 font-granssnitt text-sm text-text-sekundar"
          >
            {sortera ? (
              <span className="tabular-nums text-text-primar">{kvarAttFordela(differens)}</span>
            ) : (
              <>
            Fördelat{" "}
            <span className="tabular-nums text-text-primar">
              {formateraKronor(summaOren)}
            </span>{" "}
            av {formateraKronor(totalbelopp)} –{" "}
            <span className="tabular-nums text-text-primar">
              {formateraKronor(Math.abs(differens))}
            </span>{" "}
            {differens > 0 ? "kvar att fördela" : "för mycket"}.
              </>
            )}
          </p>
        )}

        {fel ? (
          <p role="alert" className="font-granssnitt text-sm text-accent">
            {fel}
          </p>
        ) : null}

      </div>

      {/* Avbryt ligger i topraden (dela/page.tsx). */}
      <FastFot>
        <button type="submit" disabled={sparar} className={PRIMARKNAPP_KLASS}>
          {sparar ? "Sparar…" : "Spara uppdelningen"}
        </button>
      </FastFot>
    </form>
  );
}
