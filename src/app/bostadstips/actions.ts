"use server";

// Bostadstipsens tva serveratgarder (docs/design.md, "Bostadstips efter
// försäljningen", beslutat 2026-12-16): spara hennes svar nar hon trycker
// "Visa sökningen", och radera hennes svar och klick fran Inställningar.
// Bada arbetar pa den inloggade anvandaren och den bostad kravBostad() hittar
// via medlemskapet, och tar inget id.

import { revalidatePath } from "next/cache";
import { raderaBostadstips, sparaSokningen } from "@/lib/bostadstips/lagring";
import { tolkaParametrar } from "@/lib/bostadstips/sokning";
import { kravBostad } from "@/lib/session";

type Svar = { ok: true } | { ok: false };

/** Svaren som adressens parametrar, samma form som forslagssidan laser. */
export async function sparaSokning(parametrar: string): Promise<Svar> {
  const { anvandareId, bostadId } = await kravBostad();
  const q = new URLSearchParams(parametrar);
  const sokning = tolkaParametrar({
    k: q.getAll("k"),
    typ: q.get("typ") ?? undefined,
    rum: q.get("rum") ?? undefined,
    fran: q.get("fran") ?? undefined,
    till: q.get("till") ?? undefined,
  });
  if (!sokning) return { ok: false };
  await sparaSokningen(anvandareId, bostadId, sokning);
  revalidatePath("/");
  return { ok: true };
}

export async function raderaMinaBostadstips(): Promise<Svar> {
  const { anvandareId } = await kravBostad();
  await raderaBostadstips(anvandareId);
  revalidatePath("/");
  revalidatePath("/installningar");
  return { ok: true };
}
