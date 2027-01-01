// Vad ett projekt vantar pa fran henne (docs/design.md, "Projektsidorna, ny
// form"): fragorna for ett projekt utan svar, merkostnaden nar den ska
// besvaras eller besvaras igen, och forsakringen nar den ska besvaras igen.
// Samma urval i projektlistan, dar det ar radens enda signal, och i rutan
// under projektets huvudkort – sa att de tva inte kan saga olika.
//
// Ingen ny regel: villkoren ar de som projektets sida redan anvande
// (merkostnadBehoverBekraftas, forsakringBehoverBekraftas). En merkostnad som
// saknas medan projektet saknar belopp ar inget hon kan svara pa an – fragan
// kommer nar ett kvitto kopplas – och raknas darfor inte.

import { merkostnadBehoverBekraftas, projektetsBelopp } from "@/doman/atgardsberakning";
import { forsakringBehoverBekraftas, projektetsBetalda } from "@/doman/forsakring";
import type { Kostnad, Projekt } from "@/doman/typer";

export type MerkostnadsBesked = NonNullable<ReturnType<typeof merkostnadBehoverBekraftas>>;

export type ObesvaratIProjektet =
  | { typ: "fragorna" }
  | { typ: "merkostnad"; besked: MerkostnadsBesked }
  | { typ: "forsakring" };

/** Listans rad for ett projekt som vantar pa merkostnaden – ordagrant ur
 *  docs/design.md, "Projektsidorna, ny form". */
export const MERKOSTNADEN_BEHOVER_SVAR = "Merkostnaden behöver ett svar";
/** Listans rad for ett projekt vars forsakringssvar ska besvaras igen. */
export const FORSAKRINGEN_BEHOVER_SVAR = "Försäkringen behöver ett svar";

export function obesvaratIProjektet(
  projekt: Pick<
    Projekt,
    | "id"
    | "atgardstyp"
    | "battre_kvalitet"
    | "merkostnad"
    | "merkostnad_bas"
    | "forsakringsersattning"
    | "forsakringsersattning_bas"
  >,
  kostnader: readonly Kostnad[],
): ObesvaratIProjektet[] {
  if (projekt.atgardstyp === null) return [{ typ: "fragorna" }];
  const ut: ObesvaratIProjektet[] = [];
  const belopp = projektetsBelopp(kostnader, projekt.id);
  const besked = merkostnadBehoverBekraftas(projekt, belopp);
  if (besked !== null && !(besked === "merkostnad_saknas" && belopp === 0)) {
    ut.push({ typ: "merkostnad", besked });
  }
  if (forsakringBehoverBekraftas(projekt, projektetsBetalda(kostnader, projekt.id)) !== null) {
    ut.push({ typ: "forsakring" });
  }
  return ut;
}

/**
 * Maste svaret kontrolleras innan en deklaration ar klar (CLAUDE.md,
 * "Kvittona efter försäljningen")? Merkostnaden bara nar projektet blivit
 * billigare eller svaret saknas: blir det dyrare star merkostnaden kvar och
 * avdraget blir inte hogre an svaret, sa da racker upplysningen pa projektets
 * sida. Forsakringen alltid nar den ska besvaras igen, som bidraget.
 */
export function svaretMasteKontrolleras(
  projekt: Parameters<typeof obesvaratIProjektet>[0],
  kostnader: readonly Kostnad[],
): boolean {
  return obesvaratIProjektet(projekt, kostnader).some(
    (o) =>
      o.typ === "forsakring" ||
      (o.typ === "merkostnad" &&
        (o.besked !== "projektet_andrat" ||
          projektetsBelopp(kostnader, projekt.id) < (projekt.merkostnad_bas ?? 0))),
  );
}

/** Den korta raden i projektlistan for det forsta som vantar. */
export function obesvaratKortText(o: ObesvaratIProjektet, vantarPaFragor: string): string {
  return o.typ === "fragorna"
    ? vantarPaFragor
    : o.typ === "merkostnad"
      ? MERKOSTNADEN_BEHOVER_SVAR
      : FORSAKRINGEN_BEHOVER_SVAR;
}

/** "1 projekt", "3 projekt" – ordet ar detsamma i singular och plural. */
export function antalProjektText(antal: number): string {
  return `${antal} projekt`;
}
