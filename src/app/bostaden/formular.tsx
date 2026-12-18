"use client";

// Formularen for fragorna fran startsidans kort (docs/design.md,
// "Ägarandelen frågas från startsidan"). Ett formular per fraga, och varje
// sparar sitt eget svar – se ./actions.ts. Inga stegnummer: det har ar inte
// steg tre och fyra i registreringen.

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { AgarandelFalt } from "@/components/agarandel-falt";
import { BeloppFalt } from "@/components/belopp-falt";
import { Falt, INPUT_KLASS, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { ANDELENS_HJALPTEXT, KOPESKILLINGENS_HJALPTEXT } from "@/lib/bostadsuppgifter";
import { agarandelFel } from "@/lib/agarandel";
import { formateraAndel } from "@/lib/samagande";
import { useFormularfel } from "@/lib/formularfel-klient";
import { SkapaInbjudan } from "@/app/installningar/dela-bostaden";
import {
  sparaAndelen,
  sparaKopeskillingen,
  type UppgiftResultat,
} from "./actions";
import { kopeskillingsfel } from "./validering";

const START: UppgiftResultat = {};

function Knapp({ pagar, text }: { pagar: boolean; text: string }) {
  return (
    <button type="submit" disabled={pagar} className={PRIMARKNAPP_KLASS}>
      {pagar ? "Sparar…" : text}
    </button>
  );
}

export function KopeskillingFormular({ forval }: { forval: string }) {
  const [resultat, action, pagar] = useActionState(sparaKopeskillingen, START);
  const [kopeskilling, setKopeskilling] = useState(forval);
  const { formRef, hanteraSubmit, felFor, markering } = useFormularfel({
    pagar,
    resultat,
    validera: (fd) => {
      const fel = kopeskillingsfel(String(fd.get("kopeskilling") ?? ""));
      return fel ? { falt: "kopeskilling" as const, fel } : null;
    },
  });
  return (
    <form ref={formRef} action={action} onSubmit={hanteraSubmit} noValidate className="flex flex-col gap-5 p-5">
      <Falt etikett="Köpeskilling" hjalp={KOPESKILLINGENS_HJALPTEXT} fel={felFor("kopeskilling")}>
        <BeloppFalt
          name="kopeskilling"
          {...markering("kopeskilling")}
          value={kopeskilling}
          onValueChange={setKopeskilling}
          className={INPUT_KLASS}
          placeholder="t.ex. 3 250 000"
        />
      </Falt>
      <Knapp pagar={pagar} text="Spara köpeskillingen" />
    </form>
  );
}

/**
 * Andelsfragan: faltet och "Spara ägarandelen", inget annat. Skarmen andras
 * inte medan hon skriver – beslutat av Kristoffer 2026-12-18, fore
 * docs/design.md. Till dess ekades talet under faltet och erbjudandet om att
 * bjuda in foljde i samma kort, men forst nar talet statt stilla en stund, och
 * vantan upplevdes som hackig. Ekot och erbjudandet star nu pa
 * inbjudningssteget som sparandet leder till under 100 % (./actions.ts).
 */
export function AndelFormular({
  forval,
  franExport,
}: {
  forval: string;
  franExport: boolean;
}) {
  const [resultat, action, pagar] = useActionState(sparaAndelen, START);
  const { formRef, hanteraSubmit, felFor, rensa } = useFormularfel({
    pagar,
    resultat,
    // Ett formular vars enda arende ar svaret: tomt ar ett fel.
    validera: (fd) => {
      const fel = agarandelFel(String(fd.get("agarandel") ?? ""));
      return fel ? { falt: "agarandel" as const, fel } : null;
    },
  });

  return (
    <form ref={formRef} action={action} onSubmit={hanteraSubmit} noValidate className="flex flex-col gap-5 p-5">
      {franExport ? <input type="hidden" name="fran" value="export" /> : null}
      <Falt etikett="Din ägarandel" hjalp={ANDELENS_HJALPTEXT}>
        <AgarandelFalt
          name="agarandel"
          defaultValue={forval}
          fel={felFor("agarandel")}
          // Ett fel fran ett tidigare forsok galler inte det nya talet. Ar
          // det nya ogiltigt visar faltet sitt eget fel.
          onVarde={() => rensa()}
        />
      </Falt>
      <Knapp pagar={pagar} text="Spara ägarandelen" />
    </form>
  );
}

// Steget Bjud in en delägare (docs/design.md, samma rubrik). Lydelserna star
// i design.md och provas mot den i tester/inbjudan-bjud-in-steget-dom.test.ts.
export const BJUD_IN_RUBRIK = "Vill ni dela arkivet?";
export const ANDELEN_AR_SPARAD = "Din andel är sparad. Ditt underlag visar din del.";
export const VAD_SOM_DELAS = "Ni ser samma kvitton och underlag, och båda kan lägga in nya.";

/**
 * Steget dit Spara ägarandelen leder under 100 %. Overst kortet med den
 * sparade andelen – en cirkel som foljer talet och meningen om att underlaget
 * redan visar hennes del – sedan rubriken, raden om vad som delas och
 * formularet. Ett erbjudande och aldrig ett krav: "Inte nu" lamnar ingenting
 * halvt, och kortet pa startsidan kommer inte tillbaka for det.
 */
export function Inbjudningserbjudande({
  egenAndel,
  dit,
  kopeskillingOren,
  tilltradesdatum = null,
}: {
  egenAndel: number;
  /** Dit "Inte nu" och, efter en skapad inbjudan, "Klar" leder. */
  dit: string;
  /** Bostadens koppeskilling i oren, for platshallaren i prisfaltet. */
  kopeskillingOren: number | null;
  /** Bostadens tilltradesdatum (AAAA-MM-DD), mot vilket datumet for ett kop provas. */
  tilltradesdatum?: string | null;
}) {
  const router = useRouter();
  return (
    <>
      <div className="rounded-xl border border-linje bg-yta-upphojd px-5 py-4" data-sparad-andel="">
        <div className="flex items-center gap-4">
          {/* Cirkeln sager samma sak som talet bredvid och doljs for uppläsare. */}
          <div
            aria-hidden="true"
            data-andelscirkel=""
            className="h-16 w-16 shrink-0 rounded-full"
            style={{
              background: `conic-gradient(var(--text-primar) 0 ${egenAndel}%, var(--yta-nedsankt) ${egenAndel}% 100%)`,
            }}
          />
          <div className="min-w-0">
            <div data-andelstal="" className="font-rubrik text-3xl leading-none text-text-primar">
              {formateraAndel(egenAndel)}
            </div>
            <p className="mt-1.5 font-granssnitt text-sm text-text-sekundar">{ANDELEN_AR_SPARAD}</p>
          </div>
        </div>
      </div>
      <SkapaInbjudan
        egenAndel={egenAndel}
        ovriga={[]}
        avbrytText="Inte nu"
        kopeskillingOren={kopeskillingOren}
        tilltradesdatum={tilltradesdatum}
        ovanfor={
          <div className="flex flex-col gap-3 px-1">
            <h1 className="font-rubrik text-2xl text-text-primar">{BJUD_IN_RUBRIK}</h1>
            <p className="flex items-start gap-3 font-granssnitt text-[15px] text-text-primar">
              <span
                aria-hidden
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-yta-nedsankt text-sm"
              >
                ✓
              </span>
              <span className="pt-0.5">{VAD_SOM_DELAS}</span>
            </p>
          </div>
        }
        onKlar={() => router.push(dit)}
      />
    </>
  );
}
