// Atkomsten till statistiken (beslutat av Kristoffer 2026-12-16): ett
// hardkodat losenord. Koden har inte losenordet i klartext, bara ett kontrolltal:
//
//   nyckel        = scrypt(losenord, SALT)
//   KONTROLLTAL   = sha256(nyckel)
//
// Ratt losenord ger nyckeln, och nyckeln ar kakans varde. En kaka provas med
// sha256(kaka) == KONTROLLTAL. Den som laser repot ser kontrolltalet men kan
// varken rakna fram losenordet (scrypt ar langsam med flit) eller en giltig
// kaka (den kraver nyckeln, som kraver losenordet).
//
// Byta losenord: rakna fram ett nytt salt och kontrolltal med
//   node -e 'const c=require("crypto");const s=c.randomBytes(16).toString("hex");const k=c.scryptSync(process.argv[1],s,32);console.log(s,c.createHash("sha256").update(k).digest("hex"))' 'NYTT LÖSENORD'
// och skriv in dem har. Alla kakor slutar da galla.

import "server-only";
import { createHash, scryptSync, timingSafeEqual } from "node:crypto";

const SALT = "6fa1170948268c9b9e958776235b2ab0";
const KONTROLLTAL = "039270cb4a44dbffcc723d7f87b755eb7221e8a157cb1d0dd3fc5cf039d9e2ad";

export const STATISTIK_KAKA = "kvittobo_statistik";
export const FEL_LOSENORD = "Fel lösenord.";
export const STATISTIK_KAKA_SEKUNDER = 30 * 24 * 60 * 60;

function stammerMotKontrolltalet(nyckelHex: string): boolean {
  const x = createHash("sha256").update(Buffer.from(nyckelHex, "hex")).digest();
  return timingSafeEqual(x, Buffer.from(KONTROLLTAL, "hex"));
}

/**
 * Kakans varde om losenordet ar ratt, annars null. Kakan ar nyckeln, som
 * bara gar att fa fram ur losenordet.
 */
export function nyckelForLosenord(givet: string): string | null {
  const nyckel = scryptSync(givet, SALT, 32).toString("hex");
  return stammerMotKontrolltalet(nyckel) ? nyckel : null;
}

/** Sant nar kakan ar giltig. */
export function kakanStammer(varde: string | undefined): boolean {
  if (typeof varde !== "string" || !/^[0-9a-f]{64}$/.test(varde)) return false;
  return stammerMotKontrolltalet(varde);
}
