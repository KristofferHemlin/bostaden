"use server";

// Skicket den dag hon salde en andel, per forbattrande reparation
// (src/doman/delforsaljning.ts, CLAUDE.md "Delförsäljningen"). Sparas for
// lasaren och delforsaljningens datum; ett nytt svar ersatter det gamla.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { tolkaSkickForvarv } from "@/doman/fragetradet";
import { hamtaAgarperioder, sparaSkickVidDelforsaljning as spara } from "@/lib/agarperioder";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { idagISverige } from "@/lib/datum";
import {
  BEKRAFTELSE_DATUM,
  BEKRAFTELSE_PRIS,
  FEL_INTE_SALJAREN,
  FEL_PRIS_SAKNAS,
  bekraftelsensRubrik,
  datumFel,
} from "@/lib/delforsaljning-andring";
import { oreFranKronor, sparadDag } from "@/lib/format";
import { tolkaTillbaka } from "@/lib/tillbaka";
import { BEKRAFTAD_ANDRING } from "@/lib/underlagsbesked";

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

// Delforsaljningens datum och pris (docs/design.md, "Delförsäljningens datum
// och pris"; CLAUDE.md, beslutat av Kristoffer 2026-12-05). Bara den som
// salde andelen andrar dem: perioden ar hennes salde_del. Priset ar kopets
// inkopspris och datumet bada periodernas start, sa en andring andrar
// kopets ocksa – och hennes skicksvar fran den dagen foljer med.

export interface DatumPrisResultat {
  fel?: string;
  falt?: "datum" | "pris";
  /** Rutan fore sparandet. Servern har inte sparat nagot nar den visas. */
  bekrafta?: { rubrik: string; meningar: string[]; bekraftelse: string };
}

export async function sparaDelforsaljningensDatumOchPris(
  _foreg: DatumPrisResultat,
  formData: FormData,
): Promise<DatumPrisResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const las = (n: string) => String(formData.get(n) ?? "").trim();
  const periodId = las("period");
  const nyttDatum = las("datum");
  const tillbaka = tolkaTillbaka(las("tillbaka"));

  const perioden = await prisma.agarperiod.findFirst({
    where: { id: periodId, bostad_id: bostadId, anvandare_id: anvandareId, forvarvssatt: "salde_del" },
    select: { id: true, fran: true, inbjudan_id: true },
  });
  if (!perioden || perioden.inbjudan_id === null) return { fel: FEL_INTE_SALJAREN };
  const kopet = await prisma.agarperiod.findFirst({
    where: { bostad_id: bostadId, inbjudan_id: perioden.inbjudan_id, forvarvssatt: "kop" },
    select: { id: true, anvandare_id: true, inkopspris: true, inbjudan: { select: { epost: true } } },
  });
  if (!kopet) return { fel: FEL_INTE_SALJAREN };

  const bostad = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
    select: { tilltradesdatum: true, forsaljningsdatum: true },
  });
  const gammalt = sparadDag(perioden.fran);
  const ovriga = await prisma.agarperiod.findMany({
    where: {
      bostad_id: bostadId,
      id: { notIn: [perioden.id, kopet.id] },
      OR: [{ anvandare_id: anvandareId }, ...(kopet.anvandare_id ? [{ anvandare_id: kopet.anvandare_id }] : [])],
    },
    select: { fran: true },
  });
  const fel = datumFel({
    datum: nyttDatum,
    gammalt,
    tilltrade: sparadDag(bostad.tilltradesdatum),
    idag: idagISverige(),
    forsaljningsdatum: bostad.forsaljningsdatum ? sparadDag(bostad.forsaljningsdatum) : null,
    ovriga: ovriga.map((o) => sparadDag(o.fran)),
  });
  if (fel) return { fel, falt: "datum" };
  const pris = oreFranKronor(las("pris"));
  if (pris === null || pris <= 0) return { fel: FEL_PRIS_SAKNAS, falt: "pris" };

  const datumAndras = nyttDatum !== gammalt;
  const prisAndras = kopet.inkopspris === null || Number(kopet.inkopspris) !== pris;
  if (datumAndras || prisAndras) {
    const bekraftelse = `${nyttDatum}|${pris}`;
    if (las(BEKRAFTAD_ANDRING) !== bekraftelse) {
      return {
        bekrafta: {
          rubrik: bekraftelsensRubrik(kopet.inbjudan?.epost ?? null),
          meningar: [...(datumAndras ? [BEKRAFTELSE_DATUM] : []), ...(prisAndras ? [BEKRAFTELSE_PRIS] : [])],
          bekraftelse,
        },
      };
    }
    const dag = new Date(`${nyttDatum}T00:00:00.000Z`);
    try {
      await prisma.$transaction(async (tx) => {
        await tx.agarperiod.update({ where: { id: perioden.id }, data: { fran: dag } });
        await tx.agarperiod.update({ where: { id: kopet.id }, data: { fran: dag, inkopspris: BigInt(pris) } });
        if (datumAndras) {
          await tx.skick_delforsaljning.updateMany({
            where: { anvandare_id: anvandareId, datum: perioden.fran, projekt: { bostad_id: bostadId } },
            data: { datum: dag },
          });
        }
      });
    } catch (e) {
      return {
        fel: serverfelMeddelande(e, { sida: "export", anrop: "sparaDelforsaljningensDatumOchPris", anvandareId }),
      };
    }
    revalidatePath("/export", "layout");
    revalidatePath("/installningar");
  }
  redirect(tillbaka ?? `/export/delforsaljning/${perioden.id}`);
}
