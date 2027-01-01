// Agarperioderna som de ligger i databasen (prisma model agarperiod). Reglerna
// bor i src/doman/agarperioder.ts; har bor uppslaget, skrivningen vid en
// inbjudan och provningen av svaren.

import "server-only";
import type { Prisma } from "@prisma/client";
import { andelPaDatum, type Agarperiod, type Forvarvssatt } from "@/doman/agarperioder";
import { FEL_FORE_TILLTRADET, FEL_HUR, FEL_NYCKLAR, kopetForeTilltradet } from "@/lib/agarperioder-text";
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
  kopkostnader?: bigint | null;
}): Agarperiod {
  // andel ar NOT NULL i tabellen, sa lasAndel ger alltid ett tal har.
  return {
    fran: sparadDag(r.fran),
    andel: lasAndel(r.andel) ?? 0,
    forvarvssatt: r.forvarvssatt,
    inkopspris: r.inkopspris === null ? null : Number(r.inkopspris),
    ...(r.forvarvssatt === "kop"
      ? { kopkostnader: r.kopkostnader === null || r.kopkostnader === undefined ? null : Number(r.kopkostnader) }
      : {}),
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
    select: {
      id: true,
      fran: true,
      andel: true,
      forvarvssatt: true,
      inkopspris: true,
      kopkostnader: true,
      inbjudan_id: true,
      forsaljningsutgifter: true,
      redan_deklarerad: true,
    },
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
    id: r.id,
    ...(r.forvarvssatt === "salde_del"
      ? {
          forsaljningspris: prisFor.get(r.inbjudan_id) ?? null,
          forsaljningsutgifter: r.forsaljningsutgifter === null ? null : Number(r.forsaljningsutgifter),
          redan_deklarerad: r.redan_deklarerad,
        }
      : {}),
  }));
}

/**
 * Har lasaren kopt in sig – ar hennes forsta period ett kop? Da andrar hon
 * inte bostadens tilltrade och kopeskilling (docs/design.md, beslutat av
 * Kristoffer 2026-12-05). En inbjudan ger kopet en enda kopperiod.
 */
export async function lasarensKop(
  bostadId: string,
  anvandareId: string,
  db: Klient = prisma,
): Promise<{ id: string } | null> {
  const forsta = await db.agarperiod.findFirst({
    where: { bostad_id: bostadId, anvandare_id: anvandareId },
    orderBy: { fran: "asc" },
    select: { id: true, forvarvssatt: true },
  });
  return forsta?.forvarvssatt === "kop" ? { id: forsta.id } : null;
}

/** Dagen lasaren kopte in sig, eller undefined for den som var med fran
 *  borjan. Kvitton fran fore den raknas inte for henne. */
export async function lasarenFran(bostadId: string, anvandareId: string, db: Klient = prisma): Promise<string | undefined> {
  const forsta = await db.agarperiod.findFirst({
    where: { bostad_id: bostadId, anvandare_id: anvandareId },
    orderBy: { fran: "asc" },
    select: { fran: true, forvarvssatt: true },
  });
  return forsta?.forvarvssatt === "kop" ? sparadDag(forsta.fran) : undefined;
}

/** E-posten till den som salde andelen i kopet, eller null nar den inte gar
 *  att veta – inbjudan saknas, eller den som bjod in har raderat sitt konto. */
export async function saljarenAvKopet(periodId: string, db: Klient = prisma): Promise<string | null> {
  const p = await db.agarperiod.findFirst({
    where: { id: periodId },
    select: { inbjudan: { select: { inbjudare: { select: { epost: true } } } } },
  });
  return p?.inbjudan?.inbjudare?.epost ?? null;
}

/** Kopmarket for varje salde_del-period: e-posten i inbjudan, perioden-id ->
 *  e-post. Saknas inbjudan finns ingen post. */
export async function hamtaKopare(
  bostadId: string,
  anvandareId: string,
  db: Klient = prisma,
): Promise<Map<string, string>> {
  const rader = await db.agarperiod.findMany({
    where: { bostad_id: bostadId, anvandare_id: anvandareId, forvarvssatt: "salde_del", inbjudan_id: { not: null } },
    select: { id: true, inbjudan: { select: { epost: true } } },
  });
  const ut = new Map<string, string>();
  for (const r of rader) if (r.inbjudan) ut.set(r.id, r.inbjudan.epost);
  return ut;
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
 * Projekten bland `projektIder` som lasaren agde nagot av: minst ett kvitto
 * daterat nar hon agde en andel. Null nar hon inte har nagra agarperioder –
 * da agde hon allt hela tiden, och alla projekt ar hennes.
 *
 * Skickfragan vid forsaljningen ar ett svar for alla som har en andel av
 * projektet (CLAUDE.md, "Skicket gäller alla som ägde bostaden när arbetet
 * gjordes"). Ett projekt fran fore hennes tilltrade raknas med 0 % for henne,
 * sa hon ska inte svara pa det – hennes svar skulle avgora nagon annans
 * avdrag. Ett kvitto utan datum, och ett projekt utan kvitton, raknas som
 * hennes: det gar inte att visa att det ar fran fore hennes tid. Kvittots
 * datum ar dokumentdatum, annars betaldatum – samma datum som andelen provas pa.
 */
export async function projektLasarenAgde(
  bostadId: string,
  anvandareId: string,
  projektIder: readonly string[],
  db: Klient = prisma,
): Promise<Set<string> | null> {
  const perioder = await hamtaAgarperioder(bostadId, anvandareId, db);
  if (perioder.length === 0) return null;
  const ider = new Set(projektIder);
  const kvitton = await db.kostnad.findMany({
    where: {
      bostad_id: bostadId,
      rader: { some: { fordelningar: { some: { projekt_id: { in: [...ider] } } } } },
    },
    select: {
      dokumentdatum: true,
      betaldatum: true,
      rader: { select: { fordelningar: { select: { projekt_id: true } } } },
    },
  });
  const medKvitto = new Set<string>();
  const agda = new Set<string>();
  for (const k of kvitton) {
    const datum = k.dokumentdatum ?? k.betaldatum;
    const hennes = datum === null || andelPaDatum(perioder, sparadDag(datum)) > 0;
    for (const r of k.rader) {
      for (const f of r.fordelningar) {
        if (f.projekt_id === null || !ider.has(f.projekt_id)) continue;
        medKvitto.add(f.projekt_id);
        if (hennes) agda.add(f.projekt_id);
      }
    }
  }
  for (const id of ider) if (!medKvitto.has(id)) agda.add(id);
  return agda;
}

/**
 * Fick bostadens delagare sina andelar vid olika tillfallen? Da fyller var
 * och en i egna belopp, och vaxeln for gemensamma belopp doljs. Bara
 * perioder som hor till en medlem raknas – en inbjudan som inte losts in an
 * har ingen delagare.
 */
/** Hur manga medlemmar som kopt in sig: har en period som ar ett kop. */
export async function antalSomKoptIn(bostadId: string, db: Klient = prisma): Promise<number> {
  const rader = await db.agarperiod.findMany({
    where: { bostad_id: bostadId, anvandare_id: { not: null }, forvarvssatt: "kop" },
    select: { anvandare_id: true },
  });
  return new Set(rader.map((r) => r.anvandare_id)).size;
}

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
 * samma dag – som innan fragorna fanns. Ett obesvarat svar ar ett fel. "På annat sätt" (bodelning, gava,
 * arv) stods inte an och raknas som samma dag.
 */
export function tolkaKopAvAndel(
  svar: { nycklar: string; hur: string; datum: string; pris: string },
  inkopsdatum: string,
  idag: string = idagISverige(),
): { ok: true; kop: KopAvAndel | null } | { ok: false; fel: string } {
  // Inget forval sedan 2026-12-18: ett obesvarat svar ar ett fel, aldrig
  // samma dag (docs/design.md, "Delägare som fick sina andelar vid olika
  // tillfällen").
  if (svar.nycklar !== "samma" && svar.nycklar !== "senare") return { ok: false, fel: FEL_NYCKLAR };
  if (svar.nycklar === "senare" && svar.hur !== "kop" && svar.hur !== "annat") return { ok: false, fel: FEL_HUR };
  if (svar.nycklar !== "senare" || svar.hur !== "kop") return { ok: true, kop: null };
  const datum = svar.datum.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum)) {
    return { ok: false, fel: "Ange när delägaren fick sin andel." };
  }
  if (kopetForeTilltradet(datum, inkopsdatum)) {
    return { ok: false, fel: FEL_FORE_TILLTRADET };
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
    inkopsdatum: string;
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
              fran: dag(p.inkopsdatum),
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

/** Varje medlems kop, nar hennes forsta period ar ett: aret och vem som salde.
 *  Medlemmar utan kop saknas i kartan. For raden under personen i kortet
 *  Tillgang – bara data som redan finns (docs/design.md, "Inställningssidan,
 *  ny form"). */
export async function hamtaMedlemmarnasKop(
  bostadId: string,
  db: Klient = prisma,
): Promise<Map<string, { ar: number; saljareId: string | null; saljareEpost: string | null }>> {
  const rader = await db.agarperiod.findMany({
    where: { bostad_id: bostadId },
    orderBy: { fran: "asc" },
    select: {
      anvandare_id: true,
      fran: true,
      forvarvssatt: true,
      inbjudan: { select: { inbjuden_av: true, inbjudare: { select: { epost: true } } } },
    },
  });
  const sedda = new Set<string>();
  const ut = new Map<string, { ar: number; saljareId: string | null; saljareEpost: string | null }>();
  for (const r of rader) {
    if (r.anvandare_id === null || sedda.has(r.anvandare_id)) continue;
    sedda.add(r.anvandare_id);
    if (r.forvarvssatt !== "kop") continue;
    ut.set(r.anvandare_id, {
      ar: Number(sparadDag(r.fran).slice(0, 4)),
      saljareId: r.inbjudan?.inbjuden_av ?? null,
      saljareEpost: r.inbjudan?.inbjudare?.epost ?? null,
    });
  }
  return ut;
}
