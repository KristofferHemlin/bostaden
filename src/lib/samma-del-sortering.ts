// Fragan om samma del i sorteringen (CLAUDE.md, "Beslutet: en fråga när
// arbetet sorteras, och en kontroll vid försäljningen", 2026-12-29).
//
// Kandidaterna ar de andra arbetena med en reparationsdel som lasaren ager
// nagot av – samma urval av hennes arbeten som fragan vid forsaljningen
// (projektLasarenAgde), men utan steg 3: forsaljningsaret ar inte kant.
// Det senaste avgors pa kvittonas senaste datum.
//
// Sparandet (sparaSammaDelISorteringen) raknar om kandidaterna har, aldrig
// ur formularet, och sparar svaret som markeringar pa arbetena och som de
// arbeten hon sag, pa hennes medlemskap – samma tva stallen som svaret vid
// forsaljningen.

import "server-only";
import type { Prisma } from "@prisma/client";
import { arBostadsdel, type Bostadsdel } from "@/doman/bostadsdel";
import {
  NYTT_ARBETE,
  andraSomBlirObesvarade,
  gjortForutVarde,
  markeringarISorteringen,
  svarSomOppnasIgen,
  type SorteringensArbete,
} from "@/doman/samma-del";
import { projektLasarenAgde } from "@/lib/agarperioder";
import { sparadDag } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { kvittoDag, projektarTextKarta } from "@/lib/projektar";

type Klient = Prisma.TransactionClient | typeof prisma;

export interface SorteringensKandidat extends SorteringensArbete {
  /** Svaret pa "Vad rörde arbetet?" – bara for ordningen i listan. */
  delar: Bostadsdel[];
}

/** Senaste datum bland kvittona, "YYYY-MM-DD", null nar nagot saknar datum
 *  eller inga kvitton finns. */
function senastDatum(datum: readonly (Date | null)[]): string | null {
  if (datum.length === 0 || datum.some((d) => d === null)) return null;
  return datum.map((d) => sparadDag(d as Date)).reduce((m, d) => (d > m ? d : m));
}

/** Kvittonas senaste datum for de kvitton som sorteras nu. */
export async function nyaKvittonasSenaste(bostadId: string, kostnadIder: readonly string[], db: Klient = prisma) {
  const kvitton = await db.kostnad.findMany({
    where: { bostad_id: bostadId, id: { in: [...kostnadIder] } },
    select: { dokumentdatum: true, betaldatum: true },
  });
  return senastDatum(kvitton.map(kvittoDag));
}

/** De andra arbetena med en reparationsdel som lasaren ager nagot av, aldst
 *  forst. `utom` ar arbetet som sorteras, nar det redan har ett id. */
export async function sorteringensKandidater(
  bostadId: string,
  anvandareId: string,
  { utom, db = prisma }: { utom?: string; db?: Klient } = {},
): Promise<SorteringensKandidat[]> {
  const projekt = await db.projekt.findMany({
    where: { bostad_id: bostadId, atgardstyp: "utbytt", ...(utom ? { id: { not: utom } } : {}) },
    orderBy: [{ skapad_at: "asc" }, { id: "asc" }],
    select: {
      id: true,
      namn: true,
      battre_kvalitet: true,
      merkostnad: true,
      bostadsdelar: { select: { del: true } },
    },
  });
  if (projekt.length === 0) return [];
  const agda = await projektLasarenAgde(bostadId, anvandareId, projekt.map((p) => p.id), db);
  const hennes = projekt.filter((p) => agda === null || agda.has(p.id));
  if (hennes.length === 0) return [];
  const kvitton = await db.kostnad.findMany({
    where: {
      bostad_id: bostadId,
      arkiverad: false,
      rader: { some: { fordelningar: { some: { projekt_id: { in: hennes.map((p) => p.id) } } } } },
    },
    select: {
      dokumentdatum: true,
      betaldatum: true,
      rader: { select: { fordelningar: { select: { projekt_id: true } } } },
    },
  });
  const arText = projektarTextKarta(hennes, kvitton);
  const datumFor = (id: string) =>
    kvitton.filter((k) => k.rader.some((r) => r.fordelningar.some((f) => f.projekt_id === id))).map(kvittoDag);
  return hennes
    .map((p) => {
      const ar = arText.get(p.id) ?? null;
      return {
        id: p.id,
        namn: ar === null ? p.namn : `${p.namn} ${ar}`,
        senast: senastDatum(datumFor(p.id)),
        merkostnad: p.battre_kvalitet === true && (p.merkostnad ?? 0) > 0,
        delar: p.bostadsdelar.map((d) => String(d.del)).filter(arBostadsdel),
      };
    })
    .sort((a, b) => (a.senast ?? "").localeCompare(b.senast ?? ""));
}

export interface SammaDelISorteringen {
  svar: "ja" | "nej";
  valda: string[];
  /** Hennes val nar tva har samma senaste datum: ett kandidat-id eller
   *  NYTT_ARBETE. */
  senast: string | null;
}

/** Tolkar formularets falt. Null nar hon inte svarat – fragan ar frivillig. */
export function tolkaSammaDelISorteringen(formData: FormData): SammaDelISorteringen | null {
  const svar = String(formData.get("samma_del_svar") ?? "");
  if (svar !== "ja" && svar !== "nej") return null;
  const senast = String(formData.get("samma_del_senast") ?? "");
  return {
    svar,
    valda: svar === "ja" ? [...new Set(formData.getAll("samma_del_vald").map(String))] : [],
    senast: senast === "" ? null : senast,
  };
}

/**
 * Sparar svaret for det nyss skapade arbetet `projektId`, i samma
 * transaktion som arbetet. Returnerar ett fel nar svaret inte gar att spara
 * – da sparas inte arbetet heller.
 */
export async function sparaSammaDelISorteringen(
  tx: Prisma.TransactionClient,
  {
    bostadId,
    anvandareId,
    projektId,
    nyttNamn,
    svar,
    andra = false,
  }: {
    bostadId: string;
    anvandareId: string;
    projektId: string;
    nyttNamn: string;
    svar: SammaDelISorteringen;
    /** Svaret andras fran arbetets sida: det forra svaret for arbetet ersatts. */
    andra?: boolean;
  },
): Promise<{ fel: string } | null> {
  const kandidater = await sorteringensKandidater(bostadId, anvandareId, { utom: projektId, db: tx });
  if (kandidater.length === 0 && !andra) return null;
  const idn = new Set(kandidater.map((k) => k.id));
  if (svar.valda.some((id) => !idn.has(id))) {
    return { fel: "Ett av arbetena går inte att välja längre. Ladda om sidan och svara igen." };
  }
  if (svar.svar === "ja" && svar.valda.length === 0) {
    return { fel: "Välj det arbete som gällde samma sak, eller svara nej." };
  }
  const nyttKvitton = await tx.kostnad.findMany({
    where: { bostad_id: bostadId, rader: { some: { fordelningar: { some: { projekt_id: projektId } } } } },
    select: { dokumentdatum: true, betaldatum: true },
  });
  const nytt: SorteringensArbete = {
    id: NYTT_ARBETE,
    namn: nyttNamn,
    senast: senastDatum(nyttKvitton.map(kvittoDag)),
    merkostnad: false,
  };
  const valda = kandidater.filter((k) => svar.valda.includes(k.id));
  const markering = markeringarISorteringen({ nytt, valda, senast: svar.senast });
  if (svar.svar === "ja" && markering.senaste === null) {
    return { fel: "Välj vilket arbete som gjordes senast." };
  }
  const tillId = (id: string) => (id === NYTT_ARBETE ? projektId : id);
  const markera = markering.markera.map(tillId);
  const senaste = markering.senaste === null ? null : tillId(markering.senaste);

  // Markeringarna fore svaret, for att se vilka det andrar.
  const relevanta = [projektId, ...kandidater.map((k) => k.id)];
  const fore = await tx.projekt.findMany({
    where: { bostad_id: bostadId, id: { in: relevanta } },
    select: { id: true, tidigare_gang_samma_del: true },
  });
  const markeradFore = new Map(fore.map((p) => [p.id, p.tidigare_gang_samma_del === true]));

  // Ett andrat svar ersatter det forra: markeringarna som hor till det har
  // arbetet tas bort forst – dess egen, och de arbeten det gjorde om.
  if (andra) {
    await tx.projekt.updateMany({
      where: { bostad_id: bostadId, OR: [{ id: projektId }, { gjordes_om_i: projektId }] },
      data: { tidigare_gang_samma_del: null, gjordes_om_i: null },
    });
  }
  if (markera.length > 0) {
    await tx.projekt.updateMany({
      where: { bostad_id: bostadId, id: { in: markera } },
      // Vilket arbete som gjorde om dem, for raden "Gjort förut".
      data: { tidigare_gang_samma_del: true, gjordes_om_i: senaste },
    });
  }
  if (senaste !== null) {
    await tx.projekt.updateMany({
      where: { bostad_id: bostadId, id: senaste, tidigare_gang_samma_del: true },
      data: { tidigare_gang_samma_del: null, gjordes_om_i: null },
    });
  }

  // De andra delagarnas svar som sag ett arbete vars markering andrades
  // (CLAUDE.md, "Markeringen är gemensam, svaret är var och ens").
  const efter = await tx.projekt.findMany({
    where: { bostad_id: bostadId, id: { in: relevanta } },
    select: { id: true, tidigare_gang_samma_del: true },
  });
  const andrade = efter
    .filter((p) => (p.tidigare_gang_samma_del === true) !== (markeradFore.get(p.id) ?? false))
    .map((p) => p.id);
  const andraMedlemskap = await tx.medlemskap.findMany({
    where: { bostad_id: bostadId, anvandare_id: { not: anvandareId } },
    select: { id: true, samma_del_besvarad_for: true },
  });
  const obesvarade = andraSomBlirObesvarade({
    andra: andraMedlemskap.map((m) => ({ id: m.id, besvaradFor: m.samma_del_besvarad_for })),
    andrade,
  });

  // Svaret ar hennes svar pa fragan, med de arbeten hon sag och det nya.
  const medlemskap = await tx.medlemskap.findFirst({
    where: { bostad_id: bostadId, anvandare_id: anvandareId },
    select: { id: true, samma_del_besvarad_for: true },
  });
  if (medlemskap) {
    const sett = new Set([...medlemskap.samma_del_besvarad_for, ...kandidater.map((k) => k.id), projektId]);
    await tx.medlemskap.update({ where: { id: medlemskap.id }, data: { samma_del_besvarad_for: [...sett] } });
  }
  if (obesvarade.length > 0) {
    await tx.medlemskap.updateMany({
      where: { bostad_id: bostadId, id: { in: obesvarade } },
      data: { samma_del_besvarad_for: [] },
    });
  }
  return null;
}

/**
 * Oppnar svaret igen nar kvitton i arbetena andras (CLAUDE.md, beslutat
 * 2026-12-29): ett kvittos datum andras, eller kvittot flyttas in i eller ut
 * ur ett arbete. Galler de som svarat for nagot av arbetena nar minst ett av
 * dem hon svarat for ar markerat.
 */
export async function oppnaSammaDelIgen(
  tx: Klient,
  bostadId: string,
  andradeArbeten: readonly string[],
): Promise<void> {
  if (andradeArbeten.length === 0) return;
  // Utan nagon markering finns inget svar att oppna.
  const markerade = await tx.projekt.findMany({
    where: { bostad_id: bostadId, tidigare_gang_samma_del: true },
    select: { id: true },
  });
  if (markerade.length === 0) return;
  const medlemskap = await tx.medlemskap.findMany({
    where: { bostad_id: bostadId },
    select: { id: true, samma_del_besvarad_for: true },
  });
  for (const m of svarSomOppnasIgen({
    medlemmar: medlemskap.map((x) => ({ id: x.id, besvaradFor: x.samma_del_besvarad_for })),
    andrade: andradeArbeten,
    markerade: markerade.map((p) => p.id),
  })) {
    await tx.medlemskap.update({ where: { id: m.id }, data: { samma_del_besvarad_for: m.besvaradFor } });
  }
}

/** Raden "Gjort förut" pa arbetets sida (docs/design.md, "Frågan om samma del
 *  i sorteringen"). Null nar fragan inte stallts eller lamnats obesvarad. */
export async function gjortForutFor(
  bostadId: string,
  anvandareId: string,
  projekt: { id: string; tidigare_gang_samma_del: boolean | null; gjordes_om_i: string | null; battre_kvalitet: boolean | null; merkostnad: number | null },
): Promise<string | null> {
  const [ersatter, medlemskap, senare] = await Promise.all([
    prisma.projekt.findMany({
      where: { bostad_id: bostadId, gjordes_om_i: projekt.id, tidigare_gang_samma_del: true },
      select: { id: true, namn: true },
      orderBy: { skapad_at: "asc" },
    }),
    prisma.medlemskap.findFirst({
      where: { bostad_id: bostadId, anvandare_id: anvandareId },
      select: { samma_del_besvarad_for: true },
    }),
    projekt.gjordes_om_i
      ? prisma.kostnad.findMany({
          where: { bostad_id: bostadId, rader: { some: { fordelningar: { some: { projekt_id: projekt.gjordes_om_i } } } } },
          select: { dokumentdatum: true, betaldatum: true },
        })
      : Promise.resolve([]),
  ]);
  const ersattDatum = senastDatum(senare.map(kvittoDag));
  // Nej bara nar svaret inte har en markering utan lank bland de arbeten
  // hon svarat for: en markering fran forsaljningen sager inte vilket arbete
  // som var den senare gangen, och da kan det har vara det.
  const besvarad = medlemskap?.samma_del_besvarad_for ?? [];
  const tvetydig =
    besvarad.length > 0 &&
    (await prisma.projekt.count({
      where: { bostad_id: bostadId, id: { in: besvarad }, tidigare_gang_samma_del: true, gjordes_om_i: null },
    })) > 0;
  let ersatterNamn: string[] = [];
  if (ersatter.length > 0) {
    const kvitton = await prisma.kostnad.findMany({
      where: { bostad_id: bostadId, rader: { some: { fordelningar: { some: { projekt_id: { in: ersatter.map((p) => p.id) } } } } } },
      select: { dokumentdatum: true, betaldatum: true, rader: { select: { fordelningar: { select: { projekt_id: true } } } } },
    });
    const ar = projektarTextKarta(ersatter, kvitton);
    ersatterNamn = ersatter.map((p) => (ar.get(p.id) ? `${p.namn} ${ar.get(p.id)}` : p.namn));
  }
  return gjortForutVarde({
    markerad: projekt.tidigare_gang_samma_del === true,
    merkostnad: projekt.battre_kvalitet === true && (projekt.merkostnad ?? 0) > 0,
    ersattAr: projekt.gjordes_om_i && ersattDatum ? Number(ersattDatum.slice(0, 4)) : null,
    ersatter: ersatterNamn,
    nej: besvarad.includes(projekt.id) && !tvetydig,
  });
}
