// Indatan till underlaget, hamtad pa ett stalle (docs/design.md, "Beskedet när
// ett värde ändrar vilka kvitton som räknas"). Exportvyn och beskedet fore ett
// sparande raknar pa samma indata, sa att talet i beskedet ar det tal hon
// sedan ser i underlaget. Byggdes de tva for sig skulle de glida isar – ett
// andelsvillkor eller ett filter pa utkast som bara den ena kanner till – och
// beskedet skulle lova ett tal som exportvyn inte visar.

import type { K6aIndata } from "@/doman/export-k6a";
import { hamtaAndelar } from "@/lib/andelar";
import { hamtaBostadsdata, hamtaUtkastSomInteArTomma, tillDomanBostad } from "@/lib/doman-fran-db";
import { andelAttMultiplicera, andelForUnderlag } from "@/lib/samagande";
import {
  andelarnaFicksVidOlikaTillfallen,
  hamtaAgarperioder,
  hamtaSkickVidDelforsaljning,
} from "@/lib/agarperioder";
import { inkopsprisForLasaren } from "@/doman/agarperioder";
import { medLasarensSkick } from "@/doman/skick-vid-kop";
import { hamtaLasarensKop } from "@/lib/skick-vid-kop";

/**
 * `anvandareId` ger lasarens agarperioder (src/doman/agarperioder.ts). Utan
 * det raknas underlaget med samma andel hela tiden, som forut.
 */
export async function hamtaUnderlagetsIndata(bostadId: string, egenAndel: number | null, anvandareId?: string) {
  const [data, andelar, utkastSomInteArTomma, agarperioder, olikaTillfallen, skickVidDel, kop] = await Promise.all([
    hamtaBostadsdata(bostadId),
    hamtaAndelar(bostadId),
    hamtaUtkastSomInteArTomma(bostadId),
    anvandareId ? hamtaAgarperioder(bostadId, anvandareId) : Promise.resolve([]),
    anvandareId ? andelarnaFicksVidOlikaTillfallen(bostadId) : Promise.resolve(false),
    anvandareId ? hamtaSkickVidDelforsaljning(bostadId, anvandareId) : Promise.resolve({}),
    anvandareId ? hamtaLasarensKop(bostadId, anvandareId) : Promise.resolve(null),
  ]);
  const medlemsandelar = andelar.medlemmar.map((m) => m.andel);
  const andelslage = andelForUnderlag({ egenAndel, medlemsandelar });
  const andelarnaGarIhop = andelslage.slag !== "gar_inte_ihop";
  const indata: K6aIndata = {
    bostad: tillDomanBostad(data.bostad),
    medlemskap: { agarandel: andelAttMultiplicera(andelslage) },
    // Skicket vid lasarens eget forvarv (CLAUDE.md, "Skicket när var och en
    // köpte"): for den som kopt in sig hennes svar, aldrig bostadens.
    projekt: kop ? medLasarensSkick(data.projekt, kop) : data.projekt,
    kostnader: data.kostnader,
    utkast_som_inte_ar_tomma: utkastSomInteArTomma,
    regelparametrar: data.regelparametrar,
    ...(agarperioder.length > 0 ? { agarperioder, skick_vid_delforsaljning: skickVidDel } : {}),
  };
  const agarandelNu = andelAttMultiplicera(andelslage);
  const inkopspris = inkopsprisForLasaren({
    perioder: agarperioder,
    kopeskilling: data.bostad.kopeskilling === null ? null : Number(data.bostad.kopeskilling),
    kopkostnader: data.bostad.kopkostnader === null ? null : Number(data.bostad.kopkostnader),
    andelNu: agarandelNu,
  });
  return {
    ...data,
    andelar,
    utkastSomInteArTomma,
    andelslage,
    andelarnaGarIhop,
    indata,
    agarperioder,
    olikaTillfallen,
    inkopspris,
  };
}
