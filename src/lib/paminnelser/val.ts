// Vad hon svarat om paminnelserna, i databasen (beslutat av Kristoffer
// 2026-12-27). Laget star i mejlval, en rad per anvandare och sort, och varje
// svar laggs dessutom till i mejlval_handelse med texten hon sag.

import "server-only";
import type { Prisma } from "@prisma/client";
import { idagISverige } from "@/lib/datum";
import { prisma } from "@/lib/prisma";
import { ALLA_ARSTIDER, nastaPaminnelse, tolkaArstider, type Arstid, type Svar } from "./regler";
import { TEXTVERSION } from "./texter";

/** Var svaret gavs. */
export type Kalla = "registrering" | "ark" | "installningar" | "mejl" | "skrapanmalan";

const PAMINNELSER = "paminnelser";
const KOM_IGANG = "kom_igang";

export interface Mejlvalet {
  svar: Svar | null;
  arstider: Arstid[];
  /** Fragan vantar som registreringens sista steg och har inte visats. */
  steg3Vantar: boolean;
  /** Fragan har visats i arket efter ett sparat kvitto. */
  arketVisat: boolean;
}

/** Ska arket fraga efter ett sparat kvitto? Hoppa över i registreringen ar
 *  inget svar, sa da fragas hon en gang till. */
export function fraganAterstar(val: Mejlvalet): boolean {
  return !val.arketVisat && (val.svar === null || val.svar === "hoppade_over");
}

export function tolkaSvar(varde: string | null | undefined): Svar | null {
  return varde === "ja" || varde === "nej" || varde === "hoppade_over" ? varde : null;
}

export async function lasMejlval(anvandareId: string): Promise<Mejlvalet> {
  const rad = await prisma.mejlval.findFirst({
    where: { anvandare_id: anvandareId, sort: PAMINNELSER },
    select: { svar: true, arstider: true, steg3: true, ark_visad_at: true },
  });
  return {
    svar: tolkaSvar(rad?.svar),
    arstider: tolkaArstider(rad?.arstider ?? []),
    steg3Vantar: rad?.steg3 === "vantar" && rad.svar === null,
    arketVisat: rad?.ark_visad_at != null,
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

/** Sparar svaret. Ett ja utan arstider finns inte: det ar ett nej. */
export async function sparaSvaret(p: {
  anvandareId: string;
  svar: Svar;
  arstider?: readonly Arstid[];
  kalla: Kalla;
}): Promise<void> {
  const arstider = p.svar === "ja" ? tolkaArstider(p.arstider ?? []) : [];
  const svar: Svar = p.svar === "ja" && arstider.length === 0 ? "nej" : p.svar;
  const falt = { svar, arstider, textversion: TEXTVERSION, kalla: p.kalla };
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

export async function markeraArketVisat(anvandareId: string): Promise<void> {
  await skriv(prisma, anvandareId, PAMINNELSER, { ark_visad_at: new Date() });
}

/** Raden om hjalp att komma igång stod pa sidan dar kontot skapades. */
export async function sparaUpplysningen(anvandareId: string): Promise<void> {
  await skriv(prisma, anvandareId, KOM_IGANG, { svar: "upplyst", textversion: TEXTVERSION, kalla: "registrering" });
}

/** Vilken arstid den forsta paminnelsen kommer, for den som valt `arstider`.
 *  Null nar inget ar valt. */
export async function forstaPaminnelsen(
  anvandareId: string,
  arstider: readonly Arstid[] = ALLA_ARSTIDER,
): Promise<{ arstid: Arstid; manad: string } | null> {
  const rad = await prisma.anvandare.findUnique({
    where: { id: anvandareId },
    select: { skapad_at: true, paminnelsemejl: { select: { skickat_at: true } } },
  });
  if (!rad) return null;
  const nasta = nastaPaminnelse({
    arstider,
    kontoSkapat: idagISverige(rad.skapad_at),
    tidigareMejl: rad.paminnelsemejl.map((m) => idagISverige(m.skickat_at)),
    idag: idagISverige(),
  });
  return nasta ? { arstid: nasta.arstid, manad: nasta.manad } : null;
}

/** Bostaderna hon salde forra aret och inte har sagt ar deklarerade. */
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
