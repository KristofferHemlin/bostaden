import "server-only";
import { bostadsfragornaBesvarade, lasBostadsfragor, reparationsgrenenSlackt } from "@/doman/bostadsfragor";
import {
  FORSALJNINGSSTEG_SIDA,
  nastaForsaljningssteg,
  type Forsaljningslage,
  type Forsaljningssteg,
} from "@/doman/forsaljningsflode";
import { behoverSkickForsaljning } from "@/doman/fragetradet";
import { lasAndel } from "@/lib/andelar";
import { prisma } from "@/lib/prisma";
import { arAndelenBekraftad } from "@/lib/samagande";
import { hamtaSammaDelVy } from "@/lib/samma-del-vy";
import { projektSkickfraganGaller } from "@/lib/skickfragan";
import { hamtaUnderlagetsIndata } from "@/lib/underlagets-indata";
import type { K6aIndata } from "@/doman/export-k6a";
import { bostadsfragornaKanAndra } from "@/doman/forsta-agaren-fragan";

/** Om svaret om forsta agaren kan andra ett tal. Gar berakningen inte att
 *  gora stalls fragan hellre an inte, som skickfragans urval. */
function kanAndra(indata: K6aIndata): boolean {
  try {
    return bostadsfragornaKanAndra(indata);
  } catch {
    return true;
  }
}

/** Lagets fakta for ordningen i src/doman/forsaljningsflode.ts. */
export async function hamtaForsaljningslage(
  bostadId: string,
  anvandareId: string,
): Promise<Forsaljningslage> {
  const [bostad, utbytta, medlemskap, sammaDel] = await Promise.all([
    prisma.bostad.findUniqueOrThrow({
      where: { id: bostadId },
      select: { upplatelseform: true, nybyggd_vid_forvarv: true, ombildning_fran_hyresratt: true },
    }),
    prisma.projekt.findMany({
      where: { bostad_id: bostadId, atgardstyp: "utbytt" },
      select: { id: true, atgardstyp: true, skick_forsaljning: true },
    }),
    prisma.medlemskap.findFirst({
      where: { bostad_id: bostadId, anvandare_id: anvandareId },
      select: { agarandel: true, bekraftad_andel: true },
    }),
    hamtaSammaDelVy(bostadId, anvandareId),
  ]);
  // Samma urval som skickflodet: bara projekt som raknas for lasaren
  // (src/doman/skickfragan.ts).
  const egenAndel = medlemskap === null ? null : lasAndel(medlemskap.agarandel);
  const { indata } = await hamtaUnderlagetsIndata(bostadId, egenAndel, anvandareId);
  const galler = await projektSkickfraganGaller(bostadId, anvandareId, egenAndel, utbytta.map((p) => p.id), indata);
  const hennes = utbytta.filter((p) => galler.has(p.id));
  return {
    bostadsfragorBesvarade: bostadsfragornaBesvarade(lasBostadsfragor(bostad)),
    bostadsfragorKanAndra: kanAndra(indata),
    reparationsgrenenSlackt: reparationsgrenenSlackt(bostad),
    // Saknas hennes svar om sitt kop ar skicket ocksa obedomt (CLAUDE.md,
    // "Skicket när var och en köpte"): skickflodet fragar efter det.
    skickAttBedoma: hennes.some(
      (p) => behoverSkickForsaljning(p) || indata.projekt.find((x) => x.id === p.id)?.skick_forvarv == null,
    ),
    sammaDelVisas: sammaDel !== null && sammaDel.status !== "visas_inte",
    andelBekraftad:
      medlemskap !== null &&
      arAndelenBekraftad(lasAndel(medlemskap.agarandel), lasAndel(medlemskap.bekraftad_andel)),
  };
}

/** Sidan for nasta steg i forsaljningsflodet efter `efter`. */
export async function nastaSidaIForsaljningen(
  bostadId: string,
  anvandareId: string,
  efter: "datum" | Forsaljningssteg,
): Promise<string> {
  const lage = await hamtaForsaljningslage(bostadId, anvandareId);
  return FORSALJNINGSSTEG_SIDA[nastaForsaljningssteg(efter, lage)];
}
