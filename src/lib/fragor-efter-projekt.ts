// Vagen till Frågor om bostaden efter ett projekt med ett byte, och tillbaka
// (CLAUDE.md, Skickskalan, beslutat 2026-12-03; docs/design.md, "Efter ett
// projekt leder sidan tillbaka dit hon kom ifrån"). Pa ett stalle, sa att
// adressen dit och tolkningen av den inte kan glida isar.
//
// Ett projekt-id fran adressen eller formularet ar indata: det styr en
// omdirigering bara om det ar ett giltigt id, och sidan och action provar
// dessutom att projektet hor till bostaden.

import { arGiltigtId } from "@/lib/giltigt-id";

/** Adressen till fragorna efter ett skapat (utan id) eller andrat projekt. */
export function fragorOmBostadenEfterProjekt(projektId?: string): string {
  return projektId === undefined
    ? "/bostaden/fragor?fran=projekt"
    : `/bostaden/fragor?fran=projekt&projekt=${projektId}`;
}

/** Vardet for faltet nasta: "projekt" efter ett skapat projekt,
 *  "projekt/<id>" efter ett andrat. */
export function nastaEfterProjekt(projektId: string | null): string {
  return projektId === null ? "projekt" : `projekt/${projektId}`;
}

/** Tolkar nasta. Null for allt som inte ar en av de tva formerna. */
export function tolkaNastaEfterProjekt(nasta: unknown): { projektId: string | null } | null {
  if (nasta === "projekt") return { projektId: null };
  if (typeof nasta !== "string" || !nasta.startsWith("projekt/")) return null;
  const id = nasta.slice("projekt/".length);
  return arGiltigtId(id) ? { projektId: id } : null;
}
