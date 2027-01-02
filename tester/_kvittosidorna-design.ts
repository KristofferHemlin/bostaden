// Lydelserna ur docs/design.md, "Kvittosidorna, ny form" (2026-12-13), for
// de prov som vaktar dem dar de renderas. Lasningen sker nar funktionen
// anropas, inne i testet – aldrig pa modulniva – och ett avsnitt eller en
// lydelse som inte hittas kastar med sitt namn i stallet for att ge ett
// tomt varde (CLAUDE.md, "Ett prov som läser ett dokument ska falla högt").

import { readFileSync } from "node:fs";
import { join } from "node:path";

const RUBRIK = "### Kvittosidorna, ny form";

function avsnittet(): string {
  const text = readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8");
  const start = text.split("\n").findIndex((r) => r.startsWith(RUBRIK));
  if (start < 0) throw new Error(`design.md: hittade inte avsnittet "${RUBRIK}"`);
  const rader = text.split("\n").slice(start + 1);
  const slut = rader.findIndex((r) => r.startsWith("### "));
  return rader.slice(0, slut < 0 ? undefined : slut).join("\n");
}

/** Det citerade efter `fore` i avsnittet: **"…"** eller *"…"*. */
function citatEfter(fore: string, namn: string): string {
  const s = avsnittet();
  const i = s.indexOf(fore);
  if (i < 0) throw new Error(`design.md, "${RUBRIK}": hittade inte "${fore}" (${namn})`);
  const m = /^\s*\*{1,2}"([^"]+)"\*{1,2}/.exec(s.slice(i + fore.length));
  if (!m) throw new Error(`design.md, "${RUBRIK}": inget citat efter "${fore}" (${namn})`);
  return m[1];
}

/** Bekraftelseradens forsta mening. */
export const kvittotArSparat = () => citatEfter("står en grön bekräftelserad:", "bekräftelseraden");
/** Hon bytte bostad i en annan flik medan hon fyllde i kvittot. */
export const kvittotArSparatI = (adress: string) => citatEfter("Raden börjar då med", "beskedet om den andra bostaden").replace("Provgatan 1", adress);
/** Markeringen vid avlasta falt. */
export const avlastMarkering = () => citatEfter("märks vid etiketten med", "Avläst-markeringen");
/** Exemplet i leverantorsfaltet. */
export const leverantorExempel = () => citatEfter("utom exemplet i leverantörsfältet:", "leverantörens exempel");
