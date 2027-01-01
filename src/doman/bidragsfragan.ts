// Vilka arbeten fragan om bidrag galler (CLAUDE.md, "Bidraget hör till
// projektet", beslutat av Kristoffer 2027-01-01): de som raknas for lasaren i
// forsaljningen efter tidsgranserna, tilltradet och troskeln – steg 1–4, fore
// skickfaktorn. Bara dar kan svaret andra ett tal.
//
// Bidragen raknas inte av nar urvalet tas fram. Annars skulle ett bidrag som
// tacker hela kostnaden ta bort arbetet ur sin egen fraga, och svaret gick
// inte att andra.

import { byggK6aExport, OgiltigAgarandel, VantarPaBostadsfragor, type K6aExport, type K6aIndata } from "./export-k6a";
import { medSvar } from "./vantande-underlag";

function urExporten(ex: K6aExport): Set<string> {
  const ut = new Set<string>();
  for (const r of [...ex.sida1.rader, ...ex.sida2.rader]) {
    if (r.projekt_id !== undefined && r.belopp_individuellt > 0) ut.add(r.projekt_id);
  }
  return ut;
}

/** Tom nar inget ar salt. Ar bostadsfragorna obesvarade raknas "inte
 *  nybyggd", som ger minst lika manga arbeten (jfr src/doman/skickfragan.ts). */
export function projektSomBidragsfraganGaller(indata: K6aIndata): Set<string> {
  if (indata.bostad.forsaljningsdatum === null) return new Set();
  const utan: K6aIndata = { ...indata, projekt: indata.projekt.map((p) => ({ ...p, erhallet_bidrag: null })) };
  try {
    return urExporten(byggK6aExport(utan));
  } catch (fel) {
    // En ogiltig andel ar en egen fraga, och den stalls fore den har.
    if (fel instanceof OgiltigAgarandel) return new Set();
    if (!(fel instanceof VantarPaBostadsfragor)) throw fel;
    return urExporten(medSvar(utan, false));
  }
}
