"use server";

// Avstangningen fran ett mejl, utan inloggning: nyckeln i lanken ar slumpad per
// mejl och kan bara stanga av paminnelserna, inget annat. Svaret sager aldrig
// vem nyckeln hor till.

import { rapporteraFel } from "@/lib/feltrapportering";
import { arGiltigtId } from "@/lib/giltigt-id";
import { stangAvMedNyckel } from "@/lib/paminnelser/val";

export async function stangAvPaminnelserna(nyckel: string): Promise<{ ok: boolean }> {
  if (typeof nyckel !== "string" || !arGiltigtId(nyckel)) return { ok: false };
  try {
    return { ok: await stangAvMedNyckel(nyckel) };
  } catch (fel) {
    rapporteraFel(fel, { sida: "avstangning", anrop: "stangAvPaminnelserna" });
    return { ok: false };
  }
}
