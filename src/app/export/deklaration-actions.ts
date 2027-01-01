"use server";

// Svaren som deklarationens checklista fragar efter pa raden (docs/design.md,
// "Deklarationsresan"): forsaljningsutgifterna, kopkostnaderna och om en
// delforsaljning redan ar deklarerad. Ovriga fragor har egna sidor.
//
// `deklaration` ar "slut" eller delforsaljningens agarperiod-id. En
// delforsaljning ar lasarens egen: perioden provas mot bostaden, lasaren och
// forvarvssattet salde_del, sa att ett id fran en annan bostad eller en annan
// delagare inte skriver nagot.

import { bytBostadFel } from "@/lib/sidans-bostad";
import { revalidatePath } from "next/cache";
import { arGiltigtId } from "@/lib/giltigt-id";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { oreFranKronor } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { KOPKOSTNADER_SAKNAS, PROJEKTET_VANTAR_PA_MERKOSTNADEN, UTGIFTER_SAKNAS } from "@/lib/deklaration-text";
import { beloppOmKopplade, merkostnadFragasVid } from "@/doman/kvittokoppling";
import { hamtaProjektetsBelopp, tillDomanKostnad } from "@/lib/doman-fran-db";
import { bidragetsFel, VALJ_ETT_ARBETE } from "@/lib/bidrag-text";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { kopplaKvittonTillProjekt } from "@/lib/kvittokoppling";

export interface DeklarationssvarResultat {
  fel?: string;
  sparat?: boolean;
}

const OKAND = "Försäljningen hittades inte.";

async function delforsaljningensPeriod(bostadId: string, anvandareId: string, id: string) {
  if (!arGiltigtId(id)) return null;
  return prisma.agarperiod.findFirst({
    where: { id, bostad_id: bostadId, anvandare_id: anvandareId, forvarvssatt: "salde_del" },
    select: { id: true },
  });
}

function omladda(deklaration: string) {
  revalidatePath("/export", "layout");
  revalidatePath(deklaration === "slut" ? "/export/forsaljning" : `/export/delforsaljning/${deklaration}`);
}

/** Slutforsaljningens pris fran deklarationsforslagets fraga. Bara for en
 *  sald bostad, och bara priset: datumet ror ingen. */
export async function sparaForsaljningspriset(
  _foreg: DeklarationssvarResultat,
  formData: FormData,
): Promise<DeklarationssvarResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  const pris = oreFranKronor(String(formData.get("forsaljningspris") ?? ""));
  if (pris === null || pris <= 0) return { fel: PRISET_SAKNAS };
  try {
    const { count } = await prisma.bostad.updateMany({
      where: { id: bostadId, forsaljningsdatum: { not: null } },
      data: { forsaljningspris: BigInt(pris) },
    });
    if (count !== 1) return { fel: OKAND };
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "export", anrop: "sparaForsaljningspriset", anvandareId }) };
  }
  omladda("slut");
  revalidatePath("/forsaljning");
  return { sparat: true };
}

const PRISET_SAKNAS = "Skriv priset, till exempel 3 450 000.";

export async function sparaForsaljningsutgifter(
  _foreg: DeklarationssvarResultat,
  formData: FormData,
): Promise<DeklarationssvarResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  const deklaration = String(formData.get("deklaration") ?? "");
  // Null ar obesvarat och 0 ett svar (CLAUDE.md, "Deklarationerna"): ett
  // tomt falt ar inget svar.
  const utgifter = oreFranKronor(String(formData.get("forsaljningsutgifter") ?? ""));
  if (utgifter === null) return { fel: UTGIFTER_SAKNAS };
  try {
    if (deklaration === "slut") {
      const bostad = await prisma.bostad.findUniqueOrThrow({
        where: { id: bostadId },
        select: { forsaljningsdatum: true },
      });
      if (bostad.forsaljningsdatum === null) return { fel: OKAND };
      await prisma.bostad.update({ where: { id: bostadId }, data: { forsaljningsutgifter: BigInt(utgifter) } });
    } else {
      const period = await delforsaljningensPeriod(bostadId, anvandareId, deklaration);
      if (!period) return { fel: OKAND };
      await prisma.agarperiod.update({ where: { id: period.id }, data: { forsaljningsutgifter: BigInt(utgifter) } });
    }
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "export", anrop: "sparaForsaljningsutgifter", anvandareId }) };
  }
  omladda(deklaration);
  return { sparat: true };
}

/**
 * Kopkostnaderna for lasarens forvarv (CLAUDE.md, "Köpkostnaderna"). Har hon
 * kopt in sig ar de hennes egna, pa kopets agarperiod; annars bostadens. Inget
 * id fran formularet avgor vart svaret gar – bara lasaren och hennes bostad.
 * `deklaration` styr bara vilken sida som laddas om.
 */
export async function sparaKopkostnader(
  _foreg: DeklarationssvarResultat,
  formData: FormData,
): Promise<DeklarationssvarResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  const deklaration = String(formData.get("deklaration") ?? "");
  const kopkostnader = oreFranKronor(String(formData.get("kopkostnader") ?? ""));
  if (kopkostnader === null) return { fel: KOPKOSTNADER_SAKNAS };
  try {
    // Den forsta perioden avgor, som kopteInSig (src/doman/agarperioder.ts).
    // En inbjudan ger en kopare en enda kopperiod.
    const forsta = await prisma.agarperiod.findFirst({
      where: { bostad_id: bostadId, anvandare_id: anvandareId },
      orderBy: { fran: "asc" },
      select: { id: true, forvarvssatt: true },
    });
    if (forsta?.forvarvssatt === "kop") {
      await prisma.agarperiod.update({ where: { id: forsta.id }, data: { kopkostnader: BigInt(kopkostnader) } });
    } else {
      await prisma.bostad.update({ where: { id: bostadId }, data: { kopkostnader: BigInt(kopkostnader) } });
    }
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "export", anrop: "sparaKopkostnader", anvandareId }) };
  }
  omladda(deklaration === "slut" || arGiltigtId(deklaration) ? deklaration : "slut");
  revalidatePath("/installningar");
  return { sparat: true };
}

export async function sparaRedanDeklarerad(
  _foreg: DeklarationssvarResultat,
  formData: FormData,
): Promise<DeklarationssvarResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  const deklaration = String(formData.get("deklaration") ?? "");
  const svar = String(formData.get("redan_deklarerad") ?? "");
  if (svar !== "ja" && svar !== "nej") return { fel: "Välj Ja eller Nej." };
  try {
    const period = await delforsaljningensPeriod(bostadId, anvandareId, deklaration);
    if (!period) return { fel: OKAND };
    await prisma.agarperiod.update({ where: { id: period.id }, data: { redan_deklarerad: svar === "ja" } });
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "export", anrop: "sparaRedanDeklarerad", anvandareId }) };
  }
  omladda(deklaration);
  return { sparat: true };
}

/** Svaret pa "gjordes arbetet innan du salde?" for ett kvitto daterat efter
 *  forsaljningen (CLAUDE.md, "Försäljningsgränsen"). Svaret ligger pa
 *  kvittot och ar gemensamt for bostaden. Kvittot provas mot bostaden, sa att
 *  ett id fran en annan bostad inte skriver nagot. */
export async function sparaArbeteForeForsaljningen(
  _foreg: DeklarationssvarResultat,
  formData: FormData,
): Promise<DeklarationssvarResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  const kostnadId = String(formData.get("kostnad") ?? "");
  const svar = String(formData.get("arbete_fore_forsaljning") ?? "");
  if (svar !== "ja" && svar !== "nej") return { fel: "Välj Ja eller Nej." };
  if (!arGiltigtId(kostnadId)) return { fel: KVITTOT_OKANT };
  try {
    const { count } = await prisma.kostnad.updateMany({
      where: { id: kostnadId, bostad_id: bostadId },
      data: { arbete_fore_forsaljning: svar === "ja" },
    });
    if (count !== 1) return { fel: KVITTOT_OKANT };
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "export", anrop: "sparaArbeteForeForsaljningen", anvandareId }) };
  }
  omladda("slut");
  revalidatePath(`/kostnad/${kostnadId}`);
  revalidatePath("/kostnad");
  return { sparat: true };
}

const KVITTOT_OKANT = "Kvittot hittades inte.";

/** "Räkna inte med det", eller att det svaret angras, for ett kvitto som
 *  efter forsaljningen saknar projekt, belopp eller betaldatum (CLAUDE.md,
 *  "Kvittona efter försäljningen"). Svaret ligger pa kvittot och ar
 *  gemensamt for bostaden. */
export async function sparaRaknasInteMed(
  _foreg: DeklarationssvarResultat,
  formData: FormData,
): Promise<DeklarationssvarResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  const kostnadId = String(formData.get("kostnad") ?? "");
  const svar = String(formData.get("raknas_inte_med") ?? "");
  if (svar !== "ja" && svar !== "angra") return { fel: "Välj ett svar." };
  if (!arGiltigtId(kostnadId)) return { fel: KVITTOT_OKANT };
  try {
    // Arbetet lossas inte har, som pa kvittots sida: ligger en del av kvittot i
    // ett arbete galler svaret det som ar kvar.
    const { count } = await prisma.kostnad.updateMany({
      where: { id: kostnadId, bostad_id: bostadId, arkiverad: false },
      data: { raknas_inte_med: svar === "ja" ? true : null },
    });
    if (count !== 1) return { fel: KVITTOT_OKANT };
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "export", anrop: "sparaRaknasInteMed", anvandareId }) };
  }
  omladdaKvittot(kostnadId);
  return { sparat: true };
}

/** Kvittot i ett projekt som redan finns, fran kvittofragan. Samma koppling
 *  som "Välj bland dina kvitton" (src/lib/kvittokoppling.ts). Vantar
 *  projektet pa merkostnaden kopplas ingenting: den fragan stalls dar, mot
 *  projektets nya belopp (src/app/projekt/[id]/kvitton/actions.ts). */
export async function kopplaKvittotTillProjektet(
  _foreg: DeklarationssvarResultat,
  formData: FormData,
): Promise<DeklarationssvarResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  const kostnadId = String(formData.get("kostnad") ?? "");
  const projektId = String(formData.get("projekt") ?? "");
  if (!arGiltigtId(kostnadId)) return { fel: KVITTOT_OKANT };
  if (!arGiltigtId(projektId)) return { fel: PROJEKTET_OKANT };
  const [projekt, kostnad] = await Promise.all([
    prisma.projekt.findFirst({
      where: { id: projektId, bostad_id: bostadId },
      select: { id: true, atgardstyp: true, battre_kvalitet: true, merkostnad: true },
    }),
    prisma.kostnad.findFirst({
      where: { id: kostnadId, bostad_id: bostadId },
      include: { rader: { include: { fordelningar: true } } },
    }),
  ]);
  if (!projekt) return { fel: PROJEKTET_OKANT };
  if (!kostnad) return { fel: KVITTOT_OKANT };
  const fore = await hamtaProjektetsBelopp(bostadId, projektId);
  if (merkostnadFragasVid(projekt, fore.belopp + beloppOmKopplade([tillDomanKostnad(kostnad)]))) {
    return { fel: PROJEKTET_VANTAR_PA_MERKOSTNADEN };
  }
  try {
    const kopplade = await prisma.$transaction((tx) => kopplaKvittonTillProjekt(tx, bostadId, projektId, [kostnadId]));
    if (kopplade.length !== 1) return { fel: "Kvittot ligger redan i det projektet." };
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "export", anrop: "kopplaKvittotTillProjektet", anvandareId }) };
  }
  omladdaKvittot(kostnadId);
  revalidatePath("/hogar");
  revalidatePath(`/projekt/${projektId}`);
  return { sparat: true };
}

const PROJEKTET_OKANT = "Arbetet hittades inte.";

function omladdaKvittot(kostnadId: string) {
  revalidatePath("/");
  revalidatePath("/export", "layout");
  revalidatePath(`/kostnad/${kostnadId}`);
  revalidatePath("/kostnad");
}

/**
 * Bidraget fran stat eller kommun (CLAUDE.md, "Bidraget hör till projektet").
 * `svar` ar "nej", eller "ja" med faltet `bidrag-<projekt-id>` for varje
 * arbete bidraget gallde. Svaret skrivs pa de arbeten fragan galler for
 * lasaren i den har forsaljningen, och inga andra: urvalet tas fram pa nytt
 * har, aldrig ur formularet. De hon inte pekat ut far 0, som ar ett svar.
 */
export async function sparaBidrag(
  _foreg: DeklarationssvarResultat,
  formData: FormData,
): Promise<DeklarationssvarResultat> {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  const deklaration = String(formData.get("deklaration") ?? "");
  const svar = String(formData.get("svar") ?? "");
  if (svar !== "ja" && svar !== "nej") return { fel: "Välj Ja eller Nej." };
  try {
    const vy = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
    const d = vy.deklarationer.find((x) => x.id === deklaration);
    const arbeten = d?.fragor.find((f) => f.nyckel === "bidrag")?.bidragsprojekt;
    if (!arbeten) return { fel: OKAND };
    const valda = svar === "ja" ? arbeten.filter((p) => formData.has(`bidrag-${p.id}`)) : [];
    if (svar === "ja" && valda.length === 0) return { fel: VALJ_ETT_ARBETE };
    const belopp = new Map(valda.map((p) => [p.id, oreFranKronor(String(formData.get(`bidrag-${p.id}`) ?? ""))]));
    for (const p of valda) {
      const fel = bidragetsFel(belopp.get(p.id) ?? null, p.betalt, vy.fakta.delad);
      if (fel) return { fel: arbeten.length > 1 ? `${p.namn}: ${fel}` : fel };
    }
    await prisma.$transaction(
      arbeten.map((p) => {
        const bidrag = belopp.get(p.id) ?? 0;
        return prisma.projekt.updateMany({
          where: { id: p.id, bostad_id: bostadId },
          data: { erhallet_bidrag: bidrag, erhallet_bidrag_bas: bidrag > 0 ? p.betalt : null },
        });
      }),
    );
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "export", anrop: "sparaBidrag", anvandareId }) };
  }
  omladda(deklaration);
  // Kvittonas och arbetenas "räknas med" bar bidraget.
  revalidatePath("/", "layout");
  return { sparat: true };
}
