// Underlaget for fragan om samma del av bostaden (src/app/forsaljning/samma-del).
// Kandidaterna raknas av byggK6aExport – samma steg 3 som underlaget, sa att
// fragan aldrig visar ett annat urval an det berakningen gor.
//
// Lasaren ser bara de kandidater hon agde nagot av – samma urval som
// skickflodet (CLAUDE.md, "Detsamma gäller frågan om samma del av bostaden",
// 2026-12-05). De andra ar nagon annans att svara pa, och tillstandet raknas
// for hennes (src/doman/samma-del.ts).

import "server-only";
import { byggK6aExport, VantarPaBostadsfragor } from "@/doman/export-k6a";
import { sammaDelStatus, type SammaDelStatus } from "@/doman/samma-del";
import { projektLasarenAgde } from "@/lib/agarperioder";
import {
  hamtaUtkastSomInteArTomma,
  tillDomanBostad,
  tillDomanKostnad,
  tillDomanProjekt,
  tillDomanRegelparameter,
} from "@/lib/doman-fran-db";
import { prisma } from "@/lib/prisma";
import { iKvittonasArsordning, projektarTextKarta } from "@/lib/projektar";

export interface SammaDelKandidat {
  id: string;
  namn: string;
  /** Aret som text, samma harledning som overallt (projektarTextKarta). */
  ar: string | null;
  markerad: boolean;
}

export interface SammaDelVy {
  status: SammaDelStatus;
  /** Lasarens, i samma ordning som fragan visar dem: aldst forst. */
  kandidater: SammaDelKandidat[];
  /** Kandidaterna fran fore lasarens tid – nagon annans att svara pa. */
  ovriga: string[];
  /** Har fragan nagon gang besvarats – da fylls svaret i (nej eller ja). */
  besvarad: boolean;
}

/** Null nar underlaget inte gar att rakna – bostadsfragorna ar obesvarade. */
export async function hamtaSammaDelVy(bostadId: string, anvandareId: string): Promise<SammaDelVy | null> {
  const [bostad, projektRader, kostnadRader, regelparameterRader, utkastSomInteArTomma] =
    await Promise.all([
      prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
      prisma.projekt.findMany({
        where: { bostad_id: bostadId },
        orderBy: [{ ar: "asc" }, { skapad_at: "asc" }],
      }),
      prisma.kostnad.findMany({
        where: { bostad_id: bostadId },
        include: { rader: { include: { fordelningar: true } } },
        orderBy: { skapad_at: "asc" },
      }),
      prisma.regelparameter.findMany(),
      hamtaUtkastSomInteArTomma(bostadId),
    ]);

  let ex;
  try {
    ex = byggK6aExport({
      bostad: tillDomanBostad(bostad),
      // Agarandelen paverkar inte urvalet – den tillampas sist (steg 6) –
      // och null multiplicerar ingenting.
      medlemskap: { agarandel: null },
      projekt: projektRader.map(tillDomanProjekt),
      kostnader: kostnadRader.map(tillDomanKostnad),
      utkast_som_inte_ar_tomma: utkastSomInteArTomma,
      regelparametrar: regelparameterRader.map(tillDomanRegelparameter),
    });
  } catch (fel) {
    if (fel instanceof VantarPaBostadsfragor) return null;
    throw fel;
  }

  // Aret ur kvittona, inte etiketten – samma som varje annan skarm.
  const arText = projektarTextKarta(projektRader, kostnadRader);
  // I kvittonas ordning, inte etikettens: aret star bredvid varje rad.
  const agda = await projektLasarenAgde(bostadId, anvandareId, ex.samma_del_kandidater);
  const hennes = (id: string) => agda === null || agda.has(id);
  const kandidater = iKvittonasArsordning(projektRader, kostnadRader)
    .filter((p) => ex.samma_del_kandidater.includes(p.id) && hennes(p.id))
    .map((p) => ({
      id: p.id,
      namn: p.namn,
      ar: arText.get(p.id) ?? null,
      markerad: p.tidigare_gang_samma_del === true,
    }));

  const ovriga = ex.samma_del_kandidater.filter((id) => !hennes(id));
  const status = sammaDelStatus({
    kandidater: kandidater.map((k) => k.id),
    ovriga,
    markerade: projektRader.filter((p) => p.tidigare_gang_samma_del === true).map((p) => p.id),
    besvaradFor: bostad.samma_del_besvarad_for,
  });

  return {
    status,
    kandidater,
    ovriga,
    besvarad: bostad.samma_del_besvarad_for.length > 0,
  };
}
