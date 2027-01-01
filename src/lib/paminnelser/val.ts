// Vad hon svarat om paminnelserna, i databasen (beslutat av Kristoffer
// 2026-12-27). Laget star i mejlval, en rad per anvandare och sort, och varje
// svar laggs dessutom till i mejlval_handelse med texten hon sag.

import "server-only";
import type { Prisma } from "@prisma/client";
import { SLUT } from "@/lib/deklarationsforslag";
import { idagISverige } from "@/lib/datum";
import { prisma } from "@/lib/prisma";
import type { Svar } from "./regler";
import { TEXTVERSION } from "./texter";

/** Var svaret gavs. */
export type Kalla = "registrering" | "installningar" | "mejl" | "skrapanmalan";

const PAMINNELSER = "paminnelser";

export interface Mejlvalet {
  svar: Svar | null;
  /** Fragan vantar som registreringens sista steg och har inte visats. */
  steg3Vantar: boolean;
}

export function tolkaSvar(varde: string | null | undefined): Svar | null {
  return varde === "ja" || varde === "nej" ? varde : null;
}

export async function lasMejlval(anvandareId: string): Promise<Mejlvalet> {
  const rad = await prisma.mejlval.findFirst({
    where: { anvandare_id: anvandareId, sort: PAMINNELSER },
    select: { svar: true, steg3: true },
  });
  return {
    svar: tolkaSvar(rad?.svar),
    steg3Vantar: rad?.steg3 === "vantar" && rad.svar === null,
  };
}

type Falt = Omit<Prisma.mejlvalUncheckedCreateInput, "anvandare_id" | "sort">;

async function skriv(tx: Pick<typeof prisma, "mejlval">, anvandareId: string, sort: string, falt: Falt): Promise<void> {
  await tx.mejlval.upsert({
    where: { anvandare_id_sort: { anvandare_id: anvandareId, sort } },
    create: { anvandare_id: anvandareId, sort, ...falt },
    update: falt,
  });
}

/** Sparar svaret: ett ja galler alla mejl, ett nej inga. */
export async function sparaSvaret(p: {
  anvandareId: string;
  svar: Svar;
  kalla: Kalla;
}): Promise<void> {
  const falt = { svar: p.svar, textversion: TEXTVERSION, kalla: p.kalla };
  await prisma.$transaction(async (tx) => {
    await skriv(tx, p.anvandareId, PAMINNELSER, { ...falt, svarad_at: new Date() });
    await tx.mejlval_handelse.create({ data: { ...falt, anvandare_id: p.anvandareId, sort: PAMINNELSER } });
  });
}

/** Registreringen sparade bostaden: fragan ar nasta steg, nu eller efter att
 *  hon bekraftat sin adress och loggat in. */
export async function latFraganVanta(anvandareId: string): Promise<void> {
  await skriv(prisma, anvandareId, PAMINNELSER, { steg3: "vantar" });
}

/** Steget visas. Oversikten leder inte dit igen. */
export async function markeraSteg3Visat(anvandareId: string): Promise<void> {
  await skriv(prisma, anvandareId, PAMINNELSER, { steg3: "visad" });
}

/** Hennes salda bostader dar hon inte har valt: varken borjat pa ett forslag
 *  eller sagt att hon deklarerar pa annat satt. Inget datum avgor (beslutat av
 *  Kristoffer 2027-01-01). Den senast salda forst. */
export async function saldaUtanVal(anvandareId: string): Promise<{ id: string; ar: number }[]> {
  const rader = await prisma.bostad.findMany({
    where: {
      medlemskap: { some: { anvandare_id: anvandareId } },
      forsaljningsdatum: { not: null },
      deklarationskort_klart: { none: { anvandare_id: anvandareId } },
      deklarationsforslag: { none: { anvandare_id: anvandareId, forsaljning: SLUT } },
    },
    select: { id: true, forsaljningsdatum: true },
    orderBy: [{ forsaljningsdatum: "desc" }, { id: "asc" }],
  });
  return rader.map((r) => ({ id: r.id, ar: r.forsaljningsdatum!.getUTCFullYear() }));
}

/** Bostaderna hon salde forra aret och inte har sagt ar deklarerade. For
 *  mejlets lank. */
export async function attDeklarera(anvandareId: string, idag: string = idagISverige()): Promise<{ id: string; datum: string }[]> {
  const ar = Number(idag.slice(0, 4)) - 1;
  const rader = await prisma.bostad.findMany({
    where: {
      medlemskap: { some: { anvandare_id: anvandareId } },
      forsaljningsdatum: { gte: new Date(`${ar}-01-01T00:00:00.000Z`), lte: new Date(`${ar}-12-31T00:00:00.000Z`) },
      deklarationskort_klart: { none: { anvandare_id: anvandareId } },
    },
    select: { id: true, forsaljningsdatum: true },
    orderBy: { forsaljningsdatum: "asc" },
  });
  return rader.map((r) => ({ id: r.id, datum: r.forsaljningsdatum!.toISOString().slice(0, 10) }));
}

/** Avstangningslanken i ett mejl. Falskt nar nyckeln inte finns. */
export async function stangAvMedNyckel(nyckel: string): Promise<boolean> {
  const mejl = await prisma.paminnelsemejl.findUnique({
    where: { nyckel },
    select: { id: true, anvandare_id: true, avstangt_at: true },
  });
  if (!mejl) return false;
  // Ett andra tryck pa samma lank andrar ingenting, om hon inte slagit pa dem
  // igen daremellan.
  const val = await lasMejlval(mejl.anvandare_id);
  if (val.svar !== "nej") await sparaSvaret({ anvandareId: mejl.anvandare_id, svar: "nej", kalla: "mejl" });
  if (!mejl.avstangt_at) {
    await prisma.paminnelsemejl.update({ where: { id: mejl.id }, data: { avstangt_at: new Date() } });
  }
  return true;
}
