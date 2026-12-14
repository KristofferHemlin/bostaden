// Lydelserna for agarperioderna – i inbjudan och i underlaget. De star i
// docs/design.md, "Delägare som fick sina andelar vid olika tillfällen", och
// tester/agarperioder-lydelser.test.ts provar att koden sager samma sak.

import { andelIOrd, andelIOrdVersal } from "@/doman/agarperioder";
import { formateraAndel } from "@/lib/samagande";
import { formateraKronor } from "@/lib/format";

export const FRAGA_NYCKLAR = "Fick delägaren nycklarna samma dag som du?";
export const SVAR_SAMMA_DAG = "Ja, samma dag";
export const SVAR_SENARE = "Nej, senare";
export const FRAGA_HUR = "Hur fick delägaren sin andel?";
export const SVAR_KOP = "Köpte av mig";
export const SVAR_ANNAT = "På annat sätt";
export const ANNAT_STODS_INTE =
  "Bodelning, gåva och arv stöds inte än. Andelen räknas då som om delägaren hade den från tillträdet.";
export const FRAGA_NAR = "När fick delägaren sin andel?";
export const FRAGA_PRIS = "Vad betalade delägaren för sin andel?";

/**
 * Meningen under kopfragorna: vad kopet betyder for den som salde. `salt` ar
 * den inbjudnas andel – det hon salde – och `kvar` hennes egen efter kopet.
 */
export function kopetsInnebord({ salt, kvar, ar }: { salt: number; kvar: number; ar: number }): string {
  const resten =
    salt === 50 && kvar === 50
      ? "Den andra hälften sparar appen till nästa."
      : `${andelIOrdVersal(kvar)} sparar appen till nästa.`;
  return (
    `Då sålde du ${andelIOrd(salt)} av bostaden ${ar}. ` +
    `Den försäljningen deklareras ${ar + 1}, för inkomståret ${ar}. ` +
    `${andelIOrdVersal(salt)} av varje kvitto från före ${ar} hör till den försäljningen. ` +
    resten
  );
}

export const KVAR_RUBRIK = "Kvar att dra av från tiden innan du sålde en andel";

export function kvarRad(k: { atgard: string; ar: number; kostnad: number; sald_andel_procent: number; sald_ar: number }): string {
  return `${k.atgard} ${k.ar} kostade ${formateraKronor(k.kostnad)}. När du sålde ${andelIOrd(k.sald_andel_procent)} av bostaden ${k.sald_ar} hörde den delen till den försäljningen. Resten drar du av nu.`;
}

/** "du ägde 100 %, äger 50 % nu → 50 %" */
export function andelPaRaden(a: { agd: number; nu: number; raknad: number }): string {
  return `du ägde ${formateraAndel(a.agd)}, äger ${formateraAndel(a.nu)} nu → ${formateraAndel(a.raknad)}`;
}

export const FORE_DIN_TID_RUBRIK = "Före din tid";
export const FORE_DIN_TID_TEXT = "ingår i priset du betalade för din andel";

export function olikaTillfallenText(inkopspris: number | null): string {
  const bas =
    "Ni fick era andelar vid olika tillfällen, så var och en fyller i egna belopp. Försäljningspris, försäljningsutgifter och inköpspris ska också vara din del.";
  return inkopspris === null ? bas : `${bas} Ditt inköpspris är ${formateraKronor(inkopspris)}.`;
}

// Delforsaljningen – kortet i underlaget for den som salt en andel
// (src/app/export/delforsaljning.tsx, src/doman/delforsaljning.ts).
export function delforsaljningRubrik(ar: number): string {
  return `Delförsäljningen ${ar}`;
}

export function delforsaljningIngress(salt: number, ar: number): string {
  return `Du sålde ${andelIOrd(salt)} av bostaden ${ar}. Den försäljningen har egna belopp, räknade på kvittona från före den.`;
}

export const DELFORS_FORSALJNINGSPRIS = "Försäljningspris";
export const DELFORS_INKOPSPRIS = "Inköpspris";
export const DELFORS_GRUND = "Grundförbättringar";
export const DELFORS_REP = "Förbättrande reparationer";
export const DELFORS_VINST = "Vinst";
export const DELFORS_FORLUST = "Förlust";
export const DELFORS_UTGIFTER = "Försäljningsutgifter";
export const DELFORS_SKICK_FRAGA = "Hur var skicket på det du bytt ut eller renoverat när du sålde andelen?";

export function delforsSkickHjalp(ar: number): string {
  return `Jämför med hur det såg ut innan arbetet. Svaret gäller bara försäljningen ${ar}.`;
}

export const DELFORS_SAKNAS = "saknas";

/** Raden under en person i kortet Tillgang (docs/design.md, "Inställningssidan,
 *  ny form"): hur hon fick sin andel, ur agarperioderna. `kop` ar null nar
 *  hennes forsta period inte ar ett kop – vid tilltradet, pa annat satt eller
 *  utan agarperiod. `saljare` ar "du" nar lasaren salde, e-posten annars, och
 *  null nar det inte gar att veta. */
export const FRAN_TILLTRADET = "Från tillträdet";
export function hurAndelenKomText(kop: { ar: number; saljare: "du" | string | null } | null): string {
  if (!kop) return FRAN_TILLTRADET;
  if (kop.saljare === "du") return `Köpte av dig ${kop.ar}`;
  if (kop.saljare) return `Köpte av ${kop.saljare} ${kop.ar}`;
  return `Köpte ${kop.ar}`;
}
