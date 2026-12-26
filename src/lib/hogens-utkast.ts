// Utkastet for fragorna om en hog (src/app/hogar/svara/hog-flode.tsx), i
// webblasaren som projektflodets var (docs/design.md, "Utkastet lever i
// webbläsaren, och säger inte mer än det kan hålla"). Det som besvarats
// ligger kvar om hon lamnar mitt i, med Stäng eller genom att stanga sidan,
// och hon hamnar dar hon var nar hon oppnar samma kvitton igen. Ingenting
// skrivs till databasen forran Lägg i högen.
//
// Nyckeln ar de valda kvittona, sorterade: ett annat urval ar en annan hog och
// borjar tomt. Ett utkast som inte gar att lasa – trasigt, fran en annan form,
// eller en webblasare som vagrar – ar inget utkast.

import { TOMMA_SVAR, type FragetradetUIState } from "@/app/projekt/fragetradet";
import type { ForsakringUIState } from "@/lib/forsakring-formdata";
import { arBostadsdel, type BostadsdelSvar } from "@/doman/bostadsdel";

export interface HogensUtkast {
  svar: FragetradetUIState;
  forsakring: ForsakringUIState;
  /** Fragan hon stod pa. */
  fragaNr: number;
  /** Sista skarmen, med merkostnaden och forsakringen. */
  sista: boolean;
  /** Steget om vad arbetet rorde. */
  delsteg: boolean;
  /** Svaret pa det, frivilligt. */
  delar: BostadsdelSvar[];
}

export const TOM_FORSAKRING: ForsakringUIState = { arende: "", text: "" };

export function hogensUtkastNyckel(kvittoIder: string[]): string {
  return `kvittobo:hog:${[...kvittoIder].sort().join(",")}`;
}

/** Ett utkast utan nagot svar finns inte – samma regel som for kvitton. */
export function arTomtUtkast(u: Pick<HogensUtkast, "svar" | "forsakring">): boolean {
  return JSON.stringify(u.svar) === JSON.stringify(TOMMA_SVAR) && u.forsakring.arende === "" && u.forsakring.text === "";
}

export function lasHogensUtkast(nyckel: string): HogensUtkast | null {
  try {
    const text = window.localStorage.getItem(nyckel);
    if (!text) return null;
    const u = JSON.parse(text) as Partial<HogensUtkast>;
    const svar = { ...TOMMA_SVAR };
    for (const k of Object.keys(TOMMA_SVAR) as (keyof FragetradetUIState)[]) {
      // merkostnad ar alltid null i flodet; den raknas ur likvardigtText.
      if (k === "merkostnad") continue;
      const v = u.svar?.[k];
      if (typeof v === "string") (svar as Record<string, unknown>)[k] = v;
    }
    const forsakring =
      u.forsakring && ["", "ja", "nej"].includes(u.forsakring.arende) && typeof u.forsakring.text === "string"
        ? { arende: u.forsakring.arende, text: u.forsakring.text }
        : TOM_FORSAKRING;
    const utkast: HogensUtkast = {
      svar,
      forsakring,
      fragaNr: Number.isInteger(u.fragaNr) && (u.fragaNr as number) >= 0 ? (u.fragaNr as number) : 0,
      sista: u.sista === true,
      delsteg: u.delsteg === true,
      delar: Array.isArray(u.delar)
        ? u.delar
            .filter((d): d is BostadsdelSvar => typeof d?.del === "string" && arBostadsdel(d.del))
            .map((d) => ({ del: d.del, fritext: d.del === "ANNAT" && typeof d.fritext === "string" ? d.fritext : null }))
        : [],
    };
    return arTomtUtkast(utkast) ? null : utkast;
  } catch {
    return null;
  }
}

export function sparaHogensUtkast(nyckel: string, u: HogensUtkast): void {
  try {
    if (arTomtUtkast(u)) window.localStorage.removeItem(nyckel);
    else window.localStorage.setItem(nyckel, JSON.stringify(u));
  } catch {
    // Utan lagring blir flodet som utan utkast: det som besvarats finns kvar
    // tills sidan lamnas.
  }
}

export function glomHogensUtkast(nyckel: string): void {
  try {
    window.localStorage.removeItem(nyckel);
  } catch {
    // Se ovan.
  }
}
