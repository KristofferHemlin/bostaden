// Fragan om forsta agaren (och ombildningen) staller sig bara nar svaret kan
// andra ett tal: nar det finns en reparationsdel som raknas. Beslutat av
// Kristoffer 2026-12-22. Svaret nollar bara reparationsdelar (CLAUDE.md,
// steg 3), sa utan nagon sadan ar fragan utan verkan.
//
// Villkoret ar berakningens eget, inte en kopia av det: berakningen kors med
// fragan obesvarad, och den vantar pa svaret precis nar en reparationsdel
// raknas (src/doman/export-k6a.ts, VantarPaBostadsfragor). Det gors ocksa nar
// fragan ar besvarad, sa att raden star kvar i checklistan med sitt svar sa
// lange det kan andra nagot – och forsvinner nar det inte langre kan det.

import { byggK6aExport, OgiltigAgarandel, VantarPaBostadsfragor, type K6aIndata } from "./export-k6a";

export function bostadsfragornaKanAndra(indata: K6aIndata): boolean {
  try {
    byggK6aExport({
      ...indata,
      bostad: { ...indata.bostad, nybyggd_vid_forvarv: null },
    });
    return false;
  } catch (fel) {
    if (fel instanceof VantarPaBostadsfragor) return true;
    // En ogiltig andel ar en egen fraga i deklarationen. Tills den ar
    // besvarad gar det inte att veta, och da stalls fragan hellre an inte.
    if (fel instanceof OgiltigAgarandel) return true;
    throw fel;
  }
}
