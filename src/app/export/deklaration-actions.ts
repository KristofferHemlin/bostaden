"use server";

// Svaren som deklarationens checklista fragar efter pa raden (docs/design.md,
// "Deklarationsresan"): forsaljningsutgifterna, kopkostnaderna och om en
// delforsaljning redan ar deklarerad. Ovriga fragor har egna sidor.
//
// `deklaration` ar "slut" eller delforsaljningens agarperiod-id. En
// delforsaljning ar lasarens egen: perioden provas mot bostaden, lasaren och
// forvarvssattet salde_del, sa att ett id fran en annan bostad eller en annan
// delagare inte skriver nagot.

import { revalidatePath } from "next/cache";
import { arGiltigtId } from "@/lib/giltigt-id";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { oreFranKronor } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { KOPKOSTNADER_SAKNAS, UTGIFTER_SAKNAS } from "@/lib/deklaration-text";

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
  revalidatePath("/export");
  revalidatePath(deklaration === "slut" ? "/export/forsaljning" : `/export/delforsaljning/${deklaration}`);
}

export async function sparaForsaljningsutgifter(
  _foreg: DeklarationssvarResultat,
  formData: FormData,
): Promise<DeklarationssvarResultat> {
  const { bostadId, anvandareId } = await kravBostad();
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
