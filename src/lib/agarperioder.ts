// Agarperioderna som de ligger i databasen (prisma model agarperiod). Reglerna
// bor i src/doman/agarperioder.ts; har bor uppslaget, skrivningen vid en
// inbjudan och provningen av svaren.

import "server-only";
import type { Prisma } from "@prisma/client";
import { egetForvarvsdatum, type Agarperiod, type Forvarvssatt } from "@/doman/agarperioder";
import { lasAndel } from "@/lib/andelar";
import { idagISverige } from "@/lib/datum";
import { oreFranKronor, sparadDag } from "@/lib/format";
import { prisma } from "@/lib/prisma";

type Klient = Prisma.TransactionClient | typeof prisma;

function tillDoman(r: {
  fran: Date;
  andel: Prisma.Decimal;
  forvarvssatt: Forvarvssatt;
  inkopspris: bigint | null;
}): Agarperiod {
  // andel ar NOT NULL i tabellen, sa lasAndel ger alltid ett tal har.
  return {
    fran: sparadDag(r.fran),
    andel: lasAndel(r.andel) ?? 0,
    forvarvssatt: r.forvarvssatt,
    inkopspris: r.inkopspris === null ? null : Number(r.inkopspris),
  };
}

/** Lasarens perioder i bostaden, aldst forst. Tom for en medlem som haft samma
 *  andel hela tiden – det vanliga fallet. */
export async function hamtaAgarperioder(
  bostadId: string,
  anvandareId: string,
  db: Klient = prisma,
): Promise<Agarperiod[]> {
  const rader = await db.agarperiod.findMany({
    where: { bostad_id: bostadId, anvandare_id: anvandareId },
    orderBy: { fran: "asc" },
    select: { fran: true, andel: true, forvarvssatt: true, inkopspris: true, inbjudan_id: true },
  });
  // Priset for en sald andel ar kopets inkopspris hos den som kopte – samma
  // inbjudan, samma tal. Det lagras en gang, pa kopet.
  const inbjudningar = rader
    .filter((r) => r.forvarvssatt === "salde_del" && r.inbjudan_id !== null)
    .map((r) => r.inbjudan_id as string);
  const kop =
    inbjudningar.length === 0
      ? []
      : await db.agarperiod.findMany({
          where: { bostad_id: bostadId, forvarvssatt: "kop", inbjudan_id: { in: inbjudningar } },
          select: { inbjudan_id: true, inkopspris: true },
        });
  const prisFor = new Map(kop.map((k) => [k.inbjudan_id, k.inkopspris === null ? null : Number(k.inkopspris)]));
  return rader.map((r) => ({
    ...tillDoman(r),
    ...(r.forvarvssatt === "salde_del" ? { forsaljningspris: prisFor.get(r.inbjudan_id) ?? null } : {}),
  }));
}

/**
 * Lasarens skick vid hennes eget forvarv, per projekt-id. Bara den som kopt
 * in sig har svar har (skick_eget_forvarv); berakningen laser dem bara for
 * henne (src/doman/agarperioder.ts, egetForvarvsdatum).
 */
export async function hamtaEgetSkick(
  bostadId: string,
  anvandareId: string,
  db: Klient = prisma,
): Promise<Record<string, number>> {
  const rader = await db.skick_eget_forvarv.findMany({
    where: { anvandare_id: anvandareId, projekt: { bostad_id: bostadId } },
    select: { projekt_id: true, skick: true },
  });
  return Object.fromEntries(rader.map((r) => [r.projekt_id, r.skick]));
}

export interface EgnaSkickfragor {
  /** Dagen lasaren kopte in sig, eller null nar hon var med fran tilltradet –
   *  da har hon inga egna skickfragor. */
  egetForvarv: string | null;
  /** Hennes svar hittills, per projekt-id. */
  svar: Record<string, number>;
  /** Atgarder med en reparationsdel och ett kvitto fran hennes tid som
   *  annu saknar hennes svar. */
  vantar: Set<string>;
}

/**
 * Vilka atgarder den som kopt in sig behover svara pa skicket for: de med en
 * reparationsdel (atgardstyp "utbytt") och minst ett kvitto daterat samma dag
 * som hon kopte eller senare. Ett kvitto fran fore hennes tid raknas med 0 %
 * for henne, sa skicket da saknar betydelse. Kvittots datum ar dokumentdatum,
 * annars betaldatum – samma datum som andelen provas pa.
 */
export async function egnaSkickfragor(
  bostadId: string,
  anvandareId: string,
  db: Klient = prisma,
): Promise<EgnaSkickfragor> {
  const [perioder, svar] = await Promise.all([
    hamtaAgarperioder(bostadId, anvandareId, db),
    hamtaEgetSkick(bostadId, anvandareId, db),
  ]);
  const egetForvarv = egetForvarvsdatum(perioder);
  const vantar = new Set<string>();
  if (egetForvarv === null) return { egetForvarv, svar, vantar };

  const utbytta = await db.projekt.findMany({
    where: { bostad_id: bostadId, atgardstyp: "utbytt" },
    select: { id: true },
  });
  const ider = new Set(utbytta.map((p) => p.id).filter((id) => !(id in svar)));
  if (ider.size === 0) return { egetForvarv, svar, vantar };
  const kvitton = await db.kostnad.findMany({
    where: {
      bostad_id: bostadId,
      arkiverad: false,
      rader: { some: { fordelningar: { some: { projekt_id: { in: [...ider] } } } } },
    },
    select: {
      dokumentdatum: true,
      betaldatum: true,
      rader: { select: { fordelningar: { select: { projekt_id: true } } } },
    },
  });
  for (const k of kvitton) {
    const datum = k.dokumentdatum ?? k.betaldatum;
    if (datum === null || sparadDag(datum) < egetForvarv) continue;
    for (const r of k.rader) {
      for (const f of r.fordelningar) {
        if (f.projekt_id !== null && ider.has(f.projekt_id)) vantar.add(f.projekt_id);
      }
    }
  }
  return { egetForvarv, svar, vantar };
}

/** Sparar lasarens skick vid hennes eget forvarv for en atgard. Ett nytt svar
 *  ersatter det gamla. */
export async function sparaEgetSkick(
  tx: Prisma.TransactionClient,
  p: { projektId: string; anvandareId: string; skick: number },
): Promise<void> {
  await tx.skick_eget_forvarv.deleteMany({ where: { projekt_id: p.projektId, anvandare_id: p.anvandareId } });
  await tx.skick_eget_forvarv.create({
    data: { projekt_id: p.projektId, anvandare_id: p.anvandareId, skick: p.skick },
  });
}

/** Lasarens skick den dag hon salde en andel: delforsaljningens datum ->
 *  projekt-id -> skick. */
export async function hamtaSkickVidDelforsaljning(
  bostadId: string,
  anvandareId: string,
  db: Klient = prisma,
): Promise<Record<string, Record<string, number>>> {
  const rader = await db.skick_delforsaljning.findMany({
    where: { anvandare_id: anvandareId, projekt: { bostad_id: bostadId } },
    select: { projekt_id: true, datum: true, skick: true },
  });
  const ut: Record<string, Record<string, number>> = {};
  for (const r of rader) {
    const d = sparadDag(r.datum);
    (ut[d] ??= {})[r.projekt_id] = r.skick;
  }
  return ut;
}

/** Sparar skicket den dag hon salde andelen. Ett nytt svar ersatter det gamla. */
export async function sparaSkickVidDelforsaljning(
  tx: Prisma.TransactionClient,
  p: { projektId: string; anvandareId: string; datum: string; skick: number },
): Promise<void> {
  const datum = dag(p.datum);
  await tx.skick_delforsaljning.deleteMany({
    where: { projekt_id: p.projektId, anvandare_id: p.anvandareId, datum },
  });
  await tx.skick_delforsaljning.create({
    data: { projekt_id: p.projektId, anvandare_id: p.anvandareId, datum, skick: p.skick },
  });
}

/**
 * Fick bostadens delagare sina andelar vid olika tillfallen? Da fyller var
 * och en i egna belopp, och vaxeln for gemensamma belopp doljs. Bara
 * perioder som hor till en medlem raknas – en inbjudan som inte losts in an
 * har ingen delagare.
 */
export async function andelarnaFicksVidOlikaTillfallen(bostadId: string, db: Klient = prisma): Promise<boolean> {
  const antal = await db.agarperiod.count({
    where: { bostad_id: bostadId, anvandare_id: { not: null }, forvarvssatt: { not: "samma_dag" } },
  });
  return antal > 0;
}

export type Nycklar = "samma" | "senare";
export type HurAndelen = "kop" | "annat";

export interface KopAvAndel {
  /** "YYYY-MM-DD" */
  datum: string;
  /** Oren */
  pris: number;
}

/**
 * Svaren pa fragorna om nar och hur den inbjudna fick sin andel. Null betyder
 * samma dag – som innan fragorna fanns. "På annat sätt" (bodelning, gava,
 * arv) stods inte an och raknas som samma dag.
 */
export function tolkaKopAvAndel(
  svar: { nycklar: string; hur: string; datum: string; pris: string },
  tilltradesdatum: string,
  idag: string = idagISverige(),
): { ok: true; kop: KopAvAndel | null } | { ok: false; fel: string } {
  if (svar.nycklar !== "senare" || svar.hur !== "kop") return { ok: true, kop: null };
  const datum = svar.datum.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) {
    return { ok: false, fel: "Ange när delägaren fick sin andel." };
  }
  if (datum <= tilltradesdatum) {
    return { ok: false, fel: "Datumet måste ligga efter ditt tillträde. Var det samma dag, välj Ja, samma dag." };
  }
  if (datum > idag) return { ok: false, fel: "Datumet kan inte ligga i framtiden." };
  const pris = oreFranKronor(svar.pris);
  if (pris === null || pris <= 0) {
    return { ok: false, fel: "Ange vad delägaren betalade för sin andel." };
  }
  return { ok: true, kop: { datum, pris } };
}

const dag = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/**
 * Skriver periodernas rader for en inbjudan dar delagaren kopte sin andel.
 * Den inbjudnas period ligger pa inbjudan tills den loses in. Den som bjod in
 * far sina direkt: fore kopet agde hon sin andel och den salda, efter kopet
 * sin nuvarande. Har hon redan perioder laggs bara den nya till.
 *
 * Tidigare perioder for samma inbjudan raderas forst, sa att en ny inbjudan
 * till samma adress ersatter svaren i stallet for att lagga dem bredvid.
 */
export async function skrivPerioderForInbjudan(
  tx: Prisma.TransactionClient,
  p: {
    bostadId: string;
    inbjudanId: string;
    inbjudareId: string;
    tilltradesdatum: string;
    egen: number;
    inbjuden: number;
    kop: KopAvAndel | null;
  },
): Promise<void> {
  await tx.agarperiod.deleteMany({ where: { inbjudan_id: p.inbjudanId, bostad_id: p.bostadId } });
  if (p.kop === null) return;

  const egnaFinns =
    (await tx.agarperiod.count({ where: { bostad_id: p.bostadId, anvandare_id: p.inbjudareId } })) > 0;
  const gemensamt = { bostad_id: p.bostadId, inbjudan_id: p.inbjudanId };
  await tx.agarperiod.createMany({
    data: [
      ...(egnaFinns
        ? []
        : [
            {
              ...gemensamt,
              anvandare_id: p.inbjudareId,
              fran: dag(p.tilltradesdatum),
              andel: Math.min(100, p.egen + p.inbjuden),
              forvarvssatt: "samma_dag" as const,
            },
          ]),
      {
        ...gemensamt,
        anvandare_id: p.inbjudareId,
        fran: dag(p.kop.datum),
        andel: p.egen,
        forvarvssatt: "salde_del" as const,
      },
      {
        ...gemensamt,
        anvandare_id: null,
        fran: dag(p.kop.datum),
        andel: p.inbjuden,
        forvarvssatt: "kop" as const,
        inkopspris: BigInt(p.kop.pris),
      },
    ],
  });
}
