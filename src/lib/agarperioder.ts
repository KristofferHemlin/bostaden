// Agarperioderna som de ligger i databasen (prisma model agarperiod). Reglerna
// bor i src/doman/agarperioder.ts; har bor uppslaget, skrivningen vid en
// inbjudan och provningen av svaren.

import "server-only";
import type { Prisma } from "@prisma/client";
import type { Agarperiod, Forvarvssatt } from "@/doman/agarperioder";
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
    select: { fran: true, andel: true, forvarvssatt: true, inkopspris: true },
  });
  return rader.map(tillDoman);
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
