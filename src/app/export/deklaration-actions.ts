"use server";

// Svaren som bara deklarationens checklista fragar efter (docs/design.md,
// "Deklarationsresan"): forsaljningsutgifterna och om en delforsaljning redan
// ar deklarerad. Ovriga fragor har egna sidor.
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
import { UTGIFTER_SAKNAS } from "@/lib/deklaration-text";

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
