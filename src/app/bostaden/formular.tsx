"use client";

// Formularen for fragorna fran startsidans kort (docs/design.md,
// "Ägarandelen frågas från startsidan"). Ett formular per fraga, och varje
// sparar sitt eget svar – se ./actions.ts. Inga stegnummer: det har ar inte
// steg tre och fyra i registreringen.

import { SidansBostad } from "@/components/sidans-bostad";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { AgarandelFalt } from "@/components/agarandel-falt";
import { BeloppFalt } from "@/components/belopp-falt";
import { Falt, INPUT_KLASS, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { ANDELENS_HJALPTEXT, KOPESKILLINGENS_HJALPTEXT } from "@/lib/bostadsuppgifter";
import { agarandelFel } from "@/lib/agarandel";
import { formateraAndel, formateraAndelEllerInteAngiven } from "@/lib/samagande";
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
      <SidansBostad />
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
  tillbaka = null,
}: {
  forval: string;
  franExport: boolean;
  /** Fragan i deklarationsforslaget hon kom fran (src/lib/tillbaka.ts). */
  tillbaka?: string | null;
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
      {tillbaka ? <input type="hidden" name="tillbaka" value={tillbaka} /> : null}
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
      <SidansBostad />
    </form>
  );
}

// Steget Bjud in en delägare (docs/design.md, samma rubrik). Lydelserna star
// i design.md och provas mot den i tester/inbjudan-bjud-in-steget-dom.test.ts.
export const BJUD_IN_RUBRIK = "Vill ni dela arkivet?";
export const ANDELEN_AR_SPARAD = "Din andel är sparad.";
export const VAD_SOM_DELAS = "Ni ser samma kvitton och underlag, och båda kan lägga in nya.";
/** Bockraden nar bostaden redan har andra delagare (docs/design.md, "När
 *  bostaden redan har andra delägare"). */
export const VAD_SOM_DELAS_ALLA = "Ni ser samma kvitton och underlag, och alla kan lägga in nya.";
/** Raden for den nya delagaren i kortet overst. */
export const NY_DELAGARE = "Ny delägare";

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
  inkopsdatum = null,
}: {
  egenAndel: number;
  /** Dit "Inte nu" och, efter en skapad inbjudan, "Klar" leder. */
  dit: string;
  /** Bostadens koppeskilling i oren, for platshallaren i prisfaltet. */
  kopeskillingOren: number | null;
  /** Bostadens inkopsdatum (AAAA-MM-DD), mot vilket datumet for ett kop provas. */
  inkopsdatum?: string | null;
}) {
  const router = useRouter();
  return (
    <>
      <Andelskort egen={egenAndel} text={ANDELEN_AR_SPARAD} />
      <SkapaInbjudan
        egenAndel={egenAndel}
        ovriga={[]}
        avbrytText="Inte nu"
        kopeskillingOren={kopeskillingOren}
        inkopsdatum={inkopsdatum}
        ovanfor={<InbjudanRubrik rubrik={BJUD_IN_RUBRIK} />}
        onKlar={() => router.push(dit)}
        uppdateraInteSidorna
      />
    </>
  );
}

/**
 * Kortet med andelen overst i inbjudan (docs/design.md, "Steget Bjud in en
 * delägare" och "Bjud in från Inställningar"): en cirkel pa 64 px och talet
 * bredvid. Cirkeln sager samma sak som talet och doljs for uppläsare. Den
 * egna delen ar morkast; delagarens och ovrigas delar, nar de finns, star i
 * allt ljusare toner av samma farg.
 */
/** I stallet for talet nar andelen saknas (docs/design.md, "Inställningarnas
 *  inbjudningssida, i stället för talet när andelen saknas"). */
export const ANDEL_SAKNAS_UPPMANING = "Fyll i andelarna nedan";

export function Andelskort({
  egen,
  inbjuden = 0,
  ovriga = 0,
  andra = [],
  text,
}: {
  /** null nar andelen inte ar angiven eller faltet ar ogiltigt: en uppmaning i stallet for talet. */
  egen: number | null;
  inbjuden?: number;
  ovriga?: number;
  /** De andra delagarna och vantande inbjudningarna. Finns de star en rad per
   *  person under talet, och den nya delagaren i accentfargen
   *  (docs/design.md, "När bostaden redan har andra delägare"). */
  andra?: { epost: string; andel: number | null }[];
  text: string;
}) {
  const e = egen ?? 0;
  const fler = andra.length > 0;
  const tonEgen = "var(--text-primar)";
  const tonNy = fler ? "var(--accent)" : "color-mix(in srgb, var(--text-primar) 45%, var(--yta-nedsankt))";
  const tonAndra = "color-mix(in srgb, var(--text-primar) 20%, var(--yta-nedsankt))";
  const delar: [string, number][] = [
    [tonEgen, e],
    [tonNy, inbjuden],
    [tonAndra, ovriga],
  ];
  let fran = 0;
  const steg: string[] = [];
  for (const [farg, andel] of delar) {
    if (andel <= 0) continue;
    const till = Math.min(100, fran + andel);
    // Den forsta delen borjar vid 0 utan procenttecken, som forut: "0 50%".
    steg.push(`${farg} ${fran === 0 ? "0" : `${fran}%`} ${till}%`);
    fran = till;
  }
  steg.push(`var(--yta-nedsankt) ${fran}% 100%`);
  const bild = `conic-gradient(${steg.join(", ")})`;
  return (
    <div className="rounded-xl border border-linje bg-yta-upphojd px-5 py-4" data-sparad-andel="">
      {/* Pa datorn star cirkeln och raderna bredvid varandra. */}
      <div className={fler ? "flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8" : undefined}>
        <div className="flex shrink-0 items-center gap-4">
          <div aria-hidden="true" data-andelscirkel="" className="h-16 w-16 shrink-0 rounded-full" style={{ background: bild }} />
          <div className="min-w-0">
            {/* Utan andel star en uppmaning i brodtextens storlek, inte ett
                streck i rubrikens: strecket lastes som en rubrik (docs/design.md,
                Kristoffer 2026-12-23). */}
            {egen === null ? (
              <p data-andelstal="" data-andelstal-saknas="" className="font-granssnitt text-base text-text-primar">
                {ANDEL_SAKNAS_UPPMANING}
              </p>
            ) : (
              <div data-andelstal="" className="font-rubrik text-3xl leading-none text-text-primar">
                {formateraAndel(egen)}
              </div>
            )}
            <p className="mt-1.5 font-granssnitt text-sm text-text-sekundar">{text}</p>
          </div>
        </div>
        {fler ? (
          <ul
            data-andelsrader=""
            className="flex min-w-0 flex-1 flex-col border-t border-linje pt-3 font-granssnitt text-sm sm:border-l sm:border-t-0 sm:pl-8 sm:pt-0"
          >
            <Andelsrad ton={tonEgen} namn="Du" andel={egen === null ? "–" : formateraAndel(egen)} />
            {andra.map((a) => (
              <Andelsrad key={a.epost} ton={tonAndra} namn={a.epost} andel={formateraAndelEllerInteAngiven(a.andel)} />
            ))}
            <Andelsrad ton={tonNy} namn={NY_DELAGARE} andel={inbjuden > 0 ? formateraAndel(inbjuden) : "–"} />
          </ul>
        ) : null}
      </div>
    </div>
  );
}

function Andelsrad({ ton, namn, andel }: { ton: string; namn: string; andel: string }) {
  return (
    <li className="flex items-center gap-2.5 py-1">
      <span aria-hidden data-prick="" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: ton }} />
      <span data-namn="" className="min-w-0 flex-1 truncate text-text-primar">
        {namn}
      </span>
      <span data-andel="" className="shrink-0 tabular-nums text-text-primar">
        {andel}
      </span>
    </li>
  );
}

/** Rubriken och raden om vad som delas, ovanfor inbjudans formular. */
export function InbjudanRubrik({ rubrik, alla = false }: { rubrik: string; alla?: boolean }) {
  return (
    <div className="flex flex-col gap-3 px-1">
      <h1 className="font-rubrik text-2xl text-text-primar">{rubrik}</h1>
      <p className="flex items-start gap-3 font-granssnitt text-[15px] text-text-primar">
        <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-yta-nedsankt text-sm">
          ✓
        </span>
        <span className="pt-0.5">{alla ? VAD_SOM_DELAS_ALLA : VAD_SOM_DELAS}</span>
      </p>
    </div>
  );
}
