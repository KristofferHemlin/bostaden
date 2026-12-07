// Vilka projekt skickfragan vid slutforsaljningen galler (CLAUDE.md,
// "Deklarationerna": "skicket den dagen for varje forbattrande reparation som
// raknas"; beslutat av Kristoffer 2026-12-07).
//
// Fragan stalls bara dar svaret kan andra ett tal: ett projekt med ett
// reparationsunderlag kvar for lasaren efter tidsgranserna, tillträdet,
// samma del och troskeln – steg 1–4, fore skickfaktorn. En reparation utanfor
// femarsfonstret, ett kvitto fore tilltradet eller ett ar under troskeln har
// redan underlag 0, och inget skick kan ge det ett tal. Samma urval som
// delforsaljningens skickfragor (src/doman/delforsaljning.ts).
//
// Lasarens del, inte bostadens: ett projekt fran fore hennes tilltrade har
// 0 % for henne och ingen rad med ett belopp, sa urvalet omfattar ocksa
// regeln att hon inte svarar for nagon annans arbete (CLAUDE.md, "Skicket
// gäller alla som ägde bostaden när arbetet gjordes").

import { byggK6aExport, VantarPaBostadsfragor, type K6aExport, type K6aIndata } from "./export-k6a";
import { medSvar } from "./vantande-underlag";

function urExporten(ex: K6aExport): Set<string> {
  const ut = new Set<string>();
  for (const r of ex.sida2.rader) {
    if (r.projekt_id !== undefined && r.belopp_individuellt > 0) ut.add(r.projekt_id);
  }
  return ut;
}

/**
 * Projekten som skickfragan vid slutforsaljningen galler for lasaren. Tom
 * nar bostaden inte ar sald. Ar bostadsfragorna obesvarade raknas svaret
 * "inte nybyggd", som ger minst lika manga reparationer som det andra – fragan
 * ar meningsfull om nagot av svaren ger en reparation.
 */
export function projektSomSkickfraganGaller(indata: K6aIndata): Set<string> {
  if (indata.bostad.forsaljningsdatum === null) return new Set();
  try {
    return urExporten(byggK6aExport(indata));
  } catch (fel) {
    if (!(fel instanceof VantarPaBostadsfragor)) throw fel;
    return urExporten(medSvar(indata, false));
  }
}
