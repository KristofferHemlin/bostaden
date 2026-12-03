"use server";

// Skicket den dag hon salde en andel, per forbattrande reparation
// (src/doman/delforsaljning.ts, CLAUDE.md "Delförsäljningen"). Sparas for
// lasaren och delforsaljningens datum; ett nytt svar ersatter det gamla.

import { revalidatePath } from "next/cache";
import { tolkaSkickForvarv } from "@/doman/fragetradet";
import { hamtaAgarperioder, sparaSkickVidDelforsaljning as spara } from "@/lib/agarperioder";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";

export interface SkickVidDelforsaljningResultat {
  fel?: string;
}

export async function sparaSkickVidDelforsaljning(
  _foreg: SkickVidDelforsaljningResultat,
  formData: FormData,
): Promise<SkickVidDelforsaljningResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const projektId = String(formData.get("projekt_id") ?? "");
  const datum = String(formData.get("datum") ?? "");
  const skick = tolkaSkickForvarv(String(formData.get("skick") ?? ""));
  if (skick === null) return { fel: "Ange skicket när du sålde andelen, 0–5." };

  try {
    const [projekt, perioder] = await Promise.all([
      prisma.projekt.findFirst({ where: { id: projektId, bostad_id: bostadId }, select: { atgardstyp: true } }),
      hamtaAgarperioder(bostadId, anvandareId),
    ]);
    if (!projekt) return { fel: "Projektet hittades inte." };
    if (projekt.atgardstyp !== "utbytt") return { fel: "Det här projektet har ingen reparationsdel att bedöma." };
    if (!perioder.some((p) => p.forvarvssatt === "salde_del" && p.fran === datum)) {
      return { fel: "Du sålde ingen andel den dagen." };
    }
    await prisma.$transaction((tx) => spara(tx, { projektId, anvandareId, datum, skick }));
  } catch (fel) {
    return {
      fel: serverfelMeddelande(fel, { sida: "export", anrop: "sparaSkickVidDelforsaljning", anvandareId }),
    };
  }
  revalidatePath("/export", "layout");
  return {};
}
