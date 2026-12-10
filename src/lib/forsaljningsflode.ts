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
import { hamtaForeningslage, foreningensFragorBesvarade } from "@/lib/foreningstal";

/** Lagets fakta for ordningen i src/doman/forsaljningsflode.ts. */
export async function hamtaForsaljningslage(
  bostadId: string,
  anvandareId: string,
): Promise<Forsaljningslage> {
  const [bostad, utbytta, medlemskap, sammaDel, forening] = await Promise.all([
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
    hamtaForeningslage(bostadId, anvandareId),
  ]);
  // Samma urval som skickflodet: bara projekt som raknas for lasaren
  // (src/doman/skickfragan.ts).
  const galler = await projektSkickfraganGaller(
    bostadId,
    anvandareId,
    medlemskap === null ? null : lasAndel(medlemskap.agarandel),
    utbytta.map((p) => p.id),
  );
  const hennes = utbytta.filter((p) => galler.has(p.id));
  return {
    bostadsfragorBesvarade: bostadsfragornaBesvarade(lasBostadsfragor(bostad)),
    reparationsgrenenSlackt: reparationsgrenenSlackt(bostad),
    skickAttBedoma: hennes.some(behoverSkickForsaljning),
    sammaDelVisas: sammaDel !== null && sammaDel.status !== "visas_inte",
    andelBekraftad:
      medlemskap !== null &&
      arAndelenBekraftad(lasAndel(medlemskap.agarandel), lasAndel(medlemskap.bekraftad_andel)),
    foreningenObesvarad:
      forening.bostadsratt && Object.values(foreningensFragorBesvarade(forening)).some((b) => !b),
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
