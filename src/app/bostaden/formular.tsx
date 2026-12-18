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

/** Erbjudandets mening: underlaget ar riktigt ocksa utan inbjudan
 *  (docs/design.md, "Frågan är ett erbjudande och får aldrig bli ett krav"). */
export const UNDERLAGET_AR_RIKTIGT_ANDA =
  "Ditt underlag visar redan din andel, också om ingen annan delägare använder appen. Vill ni dela arkivet kan du bjuda in en delägare.";

/** Erbjudandets knapp – och rubriken pa inbjudningssidan den leder till.
 *  Aldrig "den andra delagaren": appen vet inte hur manga de ovriga ar
 *  (docs/design.md, "Appen räknar aldrig de andra delägarna"). */
export const BJUD_IN_KNAPPEN = "Bjud in en delägare";

/**
 * Inbjudningssteget, dit Spara ägarandelen leder under 100 %. Overst ekot av
 * den sparade andelen och erbjudandets mening, sedan inbjudan – ett erbjudande
 * och aldrig ett krav: "Hoppa över" lamnar ingenting halvt, och kortet pa
 * startsidan kommer inte tillbaka for det. Ekot och meningen stod till
 * 2026-12-18 pa andelsskarmen (beslutat av Kristoffer, fore docs/design.md).
 */
export function Inbjudningserbjudande({
  egenAndel,
  dit,
}: {
  egenAndel: number;
  /** Dit "Hoppa över" och, efter en skapad inbjudan, "Klar" leder. */
  dit: string;
}) {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-4 p-5 font-granssnitt text-sm">
      <p data-andelseko="" className="font-granssnitt text-base text-text-primar">
        {`Du äger ${formateraAndel(egenAndel)}.`}
      </p>
      <div data-inbjudningserbjudande="">
        <p className="text-text-primar">{UNDERLAGET_AR_RIKTIGT_ANDA}</p>
      </div>
      <SkapaInbjudan
        egenAndel={egenAndel}
        ovriga={[]}
        avbrytText="Hoppa över"
        onKlar={() => router.push(dit)}
      />
    </div>
  );
}
