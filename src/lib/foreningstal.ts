// Bostadsrattens foreningstal som de ligger i databasen (CLAUDE.md,
// "Bostadsrättens föreningstal"). Reglerna bor i src/doman/foreningstal.ts;
// har bor uppslaget och vart fonden vid kopet sparas.

import "server-only";
import { kapitaltillskottBesvarat, type Kapitaltillskott } from "@/doman/foreningstal";
import { sparadDag } from "@/lib/format";
import { prisma } from "@/lib/prisma";

export interface Foreningslage {
  bostadsratt: boolean;
  tilltradesdatum: string;
  forsaljningsdatum: string | null;
  /** Oren. Taket for fonden vid forsaljningen. */
  forsaljningspris: number | null;
  inreFondForsaljning: number | null;
  /** Lasarens fond vid kopet: hennes egen om hon kopt in sig, annars bostadens. */
  inreFondKop: number | null;
  /** Var fonden vid kopet sparas. */
  fondKopPa: { slag: "bostad" } | { slag: "kop"; periodId: string };
  /** Oren. Taket for fonden vid kopet: kopeskillingen, eller hennes pris. */
  kopetsPris: number | null;
  komplettTill: string | null;
  tillskott: (Kapitaltillskott & { id: string })[];
}

const tal = (b: bigint | null | undefined) => (b === null || b === undefined ? null : Number(b));

export async function hamtaForeningslage(bostadId: string, anvandareId: string): Promise<Foreningslage> {
  const [bostad, forsta, poster] = await Promise.all([
    prisma.bostad.findUniqueOrThrow({
      where: { id: bostadId },
      select: {
        upplatelseform: true,
        tilltradesdatum: true,
        forsaljningsdatum: true,
        forsaljningspris: true,
        kopeskilling: true,
        inre_fond_kop: true,
        inre_fond_forsaljning: true,
        kapitaltillskott_komplett_till: true,
      },
    }),
    // Den forsta perioden avgor om hon kopt in sig, som kopteInSig
    // (src/doman/agarperioder.ts). En inbjudan ger en kopare en enda kopperiod.
    prisma.agarperiod.findFirst({
      where: { bostad_id: bostadId, anvandare_id: anvandareId },
      orderBy: { fran: "asc" },
      select: { id: true, forvarvssatt: true, inkopspris: true, inre_fond_kop: true },
    }),
    prisma.kapitaltillskott.findMany({
      where: { bostad_id: bostadId },
      orderBy: [{ betaldag: "asc" }, { skapad_at: "asc" }, { id: "asc" }],
      select: { id: true, belopp: true, betaldag: true },
    }),
  ]);
  const kop = forsta?.forvarvssatt === "kop" ? forsta : null;
  return {
    bostadsratt: bostad.upplatelseform === "bostadsratt",
    tilltradesdatum: sparadDag(bostad.tilltradesdatum),
    forsaljningsdatum: bostad.forsaljningsdatum ? sparadDag(bostad.forsaljningsdatum) : null,
    forsaljningspris: tal(bostad.forsaljningspris),
    inreFondForsaljning: tal(bostad.inre_fond_forsaljning),
    inreFondKop: kop ? tal(kop.inre_fond_kop) : tal(bostad.inre_fond_kop),
    fondKopPa: kop ? { slag: "kop", periodId: kop.id } : { slag: "bostad" },
    kopetsPris: kop ? tal(kop.inkopspris) : tal(bostad.kopeskilling),
    komplettTill: bostad.kapitaltillskott_komplett_till ? sparadDag(bostad.kapitaltillskott_komplett_till) : null,
    tillskott: poster.map((p) => ({ id: p.id, belopp: Number(p.belopp), betaldag: sparadDag(p.betaldag) })),
  };
}

/** Vilka av fragorna i steget Foreningen som ar besvarade, for
 *  slutforsaljningen. Tillskotten ar besvarade nar listan ar komplett fram
 *  till forsaljningsdatumet (src/doman/foreningstal.ts). */
export function foreningensFragorBesvarade(l: Foreningslage): {
  fond_forsaljning: boolean;
  fond_kop: boolean;
  kapitaltillskott: boolean;
} {
  return {
    fond_forsaljning: l.inreFondForsaljning !== null,
    fond_kop: l.inreFondKop !== null,
    kapitaltillskott: l.forsaljningsdatum !== null && kapitaltillskottBesvarat(l.komplettTill, l.forsaljningsdatum),
  };
}
