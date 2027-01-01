import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { kvittonAttSortera } from "@/lib/deklaration-text";
import * as T from "@/lib/underlag-text";
import { OPPNA_FORSLAGET } from "@/components/oversikt/klar-deklaration";
import * as P from "@/lib/paminnelser/texter";

// Lydelserna för fliken Underlag och deklarationsförslaget, mot tabellen i
// docs/design.md. Båda hållen prövas: varje text i tabellen finns i koden, och
// varje text i src/lib/underlag-text.ts finns i tabellen. Filen läses inne i
// provet, och en rad som inte hittas faller med sitt namn.

const AVSNITT = "### Fliken Underlag och deklarationsförslaget";
const ren = (t: string) => t.replace(/[\u00a0\u202f]/g, " ");

function tabellen(): Map<string, string[]> {
  const design = readFileSync("docs/design.md", "utf-8");
  const start = design.indexOf(`\n${AVSNITT}\n`);
  if (start < 0) throw new Error(`docs/design.md saknar avsnittet ${AVSNITT}`);
  const slut = design.indexOf("\n### ", start + AVSNITT.length);
  const rader = [...design.slice(start, slut < 0 ? undefined : slut).matchAll(/^\| ([^|]+) \| (.*\*".*) \|$/gm)];
  if (rader.length === 0) throw new Error(`avsnittet ${AVSNITT} har ingen tabell`);
  const ut = new Map<string, string[]>();
  for (const [, var_, celler] of rader) {
    const texter = [...celler.matchAll(/\*"([^"]+)"\*/g)].map((m) => m[1]);
    ut.set(var_, [...(ut.get(var_) ?? []), ...texter]);
  }
  return ut;
}

/** Raderna i tabellen och vad koden säger, med samma exempel. */
const RADER: Record<string, string[]> = {
  "Fliken": [T.UNDERLAG],
  "Översikten före försäljningen, rubrik": [T.HAR_DU_SALT],
  "Översikten före försäljningen, rad": [T.HAR_DU_SALT_RAD],
  "Markera som såld, fältet": [T.KONTRAKTSDATUM_FALT],
  "Underlag, gröna raden": [T.SALD_RAD],
  "Underlag för en såld andel, köparen, exempel": [T.saltTill("ali@exempel.se")],
  "Underlag, kortets rader": [T.KOPT, T.SALT, T.ANDELEN_SALD],
  "Underlag, när köpeskillingen saknas": [T.LAGG_TILL_PRISET],
  "Underlag, kvittokortet": [T.KVITTON_OCH_FAKTUROR, T.VISA_ALLA_KVITTON],
  "Underlag, summan": [T.TOTALT],
  "Underlag, sista gruppen": [T.UTAN_DATUM],
  "Underlag, utan kvitton": [T.INGA_KVITTON_RAD],
  "Underlag, kvitton utanför summan, exempel": [T.inteMedRad(2), T.inteMedRad(1)],
  "Underlag, kvitton utan belopp, exempel": [T.utanBeloppRad(1), T.FYLL_I],
  "Underlag, daterat efter försäljningen, exempel": [`Stängsel, 2 500 kr${T.efterNamnet()}`, T.dateratEfterRad(2)],
  "Underlag, när bostaden delas": [T.GALLER_HELA_BOSTADEN],
  "Underlag, den som köpt in sig, exempel": [T.koptInSigRad("2024-01-01")],
  "Knappen": [T.LADDA_NER],
  "Knappen medan filen görs": [T.FORBEREDER, T.hamtarFil(3, 20), T.PACKAR],
  "Fel, exempel": [T.filerSaknas(1, 20), T.FORSOK_IGEN],
  "Fel, den enda filen": [T.filerSaknas(1, 1)],
  "Fel, bostaden är bytt i en annan flik": [T.BYTT_BOSTAD],
  "Fel, ingen kontakt": [T.NADDE_INTE_SERVERN],
  "Fel, servern kunde inte göra filen": [T.KUNDE_INTE_LADDAS_NER],
  "Efter nedladdningen": [T.NEDLADDAT],
  "Efter nedladdningen, rubrik": [T.I_FILEN],
  "Efter nedladdningen, pdf:en": [T.SAMMANSTALLNING, T.SAMMANSTALLNING_RAD],
  "Efter nedladdningen, filerna, exempel": [T.filernaRad(20), T.filernaRad(1)],
  "Efter nedladdningen, förbehållet": [T.INTE_RAKNAT],
  "Efter nedladdningen, rådet": [T.SPARA_FILEN],
  "Efter nedladdningen, knappen": [T.LADDA_NER_IGEN],
  "Förslaget, namnet och märket": [T.DEKLARATIONSFORSLAG, T.BETA],
  "Kortet före": [T.FA_ETT_FORSLAG],
  "Kortet före, rad": [T.FA_ETT_FORSLAG_RAD],
  "Kortet före, rad utan kvitton": [T.FA_ETT_FORSLAG_RAD_UTAN_KVITTON],
  "Kortet före, knapp": [T.KOM_IGANG],
  "Kortet när hon börjat": [T.DITT_FORSLAG, T.SVAREN_SPARADE, T.FORTSATT],
  "Kortet när hon valt att deklarera på annat sätt": [T.SVAREN_SPARADE_AVSLUTAT],
  "Kortet när andelen redan är deklarerad": [T.REDAN_DEKLARERAD_RAD, T.ANDRA_SVARET],
  "Kortet när allt är besvarat": [T.FORSLAGET_KLART_RAD, T.VISA_BELOPPEN],
  "Sidan före, rubrik": [T.SA_GAR_DET_TILL],
  "Sidan före, steg 1": [T.saGarDetTill("K5")[0]],
  "Sidan före, steg 2": [T.saGarDetTill("K5")[1]],
  "Sidan före, steg 3, exempel": [T.saGarDetTill("K5")[2]],
  "Sidan före, förbehållet": [T.BYGGER_PA_DINA_SVAR],
  "Sidan före, knappen": [T.BORJA],
  "Sidan före, under knappen": [T.KAN_AVBRYTA],
  "Checklistan, flera kvitton att sortera, exempel": [kvittonAttSortera(24)],
  "Sorteringen": [T.VILKA_HOR_IHOP],
  "Sorteringen, rad": [T.VILKA_HOR_IHOP_RAD],
  "Sorteringen, knappen": [T.VALJ_KVITTON, T.svaraForKvitton(2)],
  "Frågan om priset": [T.vadSaldesDenFor(null)],
  "Frågan om priset, när hon också sålt en andel": [T.vadSaldesDenFor(2026)],
  "En fråga i taget, kortet": [T.SEDAN_FRAGAR_VI_OM],
  "Resultatet": [T.KONTROLLERA_BELOPPEN],
  "Avsluta": [T.PA_ANNAT_SATT],
  "Översikten, förslag på gång": [T.FORTSATT_MED_FORSLAGET],
  "Översikten, förslag på gång, flera försäljningar": [T.FORTSATT_SPARADE],
  "Tillbakalänken i en fråga som öppnat en egen sida": [T.TILL_FORSLAGET],
  "Översikten, knappen när det är klart": [OPPNA_FORSLAGET],
  "Vårens mejl, rubrik": [P.DEKLARERA_RUBRIK],
  "Vårens mejl": [P.DEKLARERA_RAD],
  "Kortet om deklarationen och vårens mejl": [P.DEKLARERA_TVA_VAGAR],
  "Kortet om deklarationen och vårens mejl, knappen": [P.DEKLARERA_OPPNA],
  "Kortet om deklarationen, rubrik": [P.DEKLARERAKORT_RUBRIK],
  "Kortet om deklarationen, exempel": [P.deklarerakortetsRad(null, 2026)],
  "Kortet om deklarationen, en annan bostad än den öppna, exempel": [P.deklarerakortetsRad("Provgatan 1", 2026)],
  "Kortet om deklarationen, länken": [T.PA_ANNAT_SATT],
};

describe("fliken Underlag och deklarationsförslaget har design.md:s lydelser", () => {
  it.each(Object.entries(RADER))("%s", (var_, texter) => {
    const rad = tabellen().get(var_);
    if (!rad) throw new Error(`raden "${var_}" hittades inte i tabellen under ${AVSNITT}`);
    expect(texter.map(ren)).toEqual(rad.map(ren));
  });

  it("varje rad i tabellen är prövad ovan", () => {
    expect([...tabellen().keys()].filter((k) => !(k in RADER))).toEqual([]);
  });

  it("varje fast text i underlag-text.ts står i tabellen", () => {
    const alla = new Set([...tabellen().values()].flat());
    // Översikt är flikens namn och står i avsnittet Navigation.
    const utan = Object.entries(T).filter(([namn, v]) => typeof v === "string" && namn !== "OVERSIKT" && !alla.has(v));
    expect(utan).toEqual([]);
  });
});
