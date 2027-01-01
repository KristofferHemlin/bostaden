"use server";

// Frågor om bostaden (produktspec 4.1): första ägaren, och ombildningen när
// den är aktuell. En egen sida, nådd från två ställen – först av allt i
// försäljningsflödet, och från underlaget när ett tal kräver svaren. Var hon
// hamnar efteråt beror på varifrån hon kom:
//
//   * från underlaget (fran=export): tillbaka dit
//   * direkt efter ägarandelen (fran=andel): till översikten, dit
//     andelsfrågan annars hade lett
//   * efter ett projekt med ett byte (fran=projekt): dit sparandet annars
//     hade lett – projektlistan, eller projektets sida när det ändrades
//     (CLAUDE.md, Skickskalan, beslutat 2026-12-03)
//   * i försäljningsflödet: nästa steg som gäller bostaden
//     (src/doman/forsaljningsflode.ts)
//   * annars, för en osåld bostad: underlaget, som är det enda som väntar
//
// Ordningen i försäljningsflödet är oförändrad: datum → de här frågorna →
// skick → samma del → andel → underlag.

import { bytBostadFel } from "@/lib/sidans-bostad";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { BostadsfragorResultat } from "@/components/bostadsfragor-formular";
import { skrivBostadsfragor } from "@/lib/bostadsfragor-lagring";
import { nastaSidaIForsaljningen } from "@/lib/forsaljningsflode";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { tolkaTillbaka } from "@/lib/tillbaka";
import { tolkaNastaEfterProjekt } from "@/lib/fragor-efter-projekt";

export async function sparaFragorOmBostaden(
  _foreg: BostadsfragorResultat,
  formData: FormData,
): Promise<BostadsfragorResultat> {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };

  const utfall = await skrivBostadsfragor(bostadId, formData, {
    sida: "bostaden/fragor",
    anrop: "sparaFragorOmBostaden",
    anvandareId,
    egenAndel: agarandel,
  });
  if (utfall) return utfall;

  revalidatePath("/export");
  revalidatePath("/installningar");
  revalidatePath("/forsaljning", "layout");

  // Bara de kända värdena – `nasta` är formulärdata, och ett okänt värde får
  // aldrig styra en omdirigering.
  const nasta = formData.get("nasta");
  if (nasta === "export") redirect("/export");
  // En deklarations adress: tillbaka till dess checklista (src/lib/tillbaka.ts).
  const tillbaka = tolkaTillbaka(nasta);
  if (tillbaka) redirect(tillbaka);
  if (nasta === "oversikt") {
    revalidatePath("/");
    redirect("/");
  }
  const efterProjekt = tolkaNastaEfterProjekt(nasta);
  if (efterProjekt) {
    revalidatePath("/hogar");
    const projekt =
      efterProjekt.projektId === null
        ? null
        : await prisma.projekt.findFirst({
            where: { id: efterProjekt.projektId, bostad_id: bostadId },
            select: { id: true },
          });
    if (projekt) {
      revalidatePath(`/projekt/${projekt.id}`);
      redirect(`/projekt/${projekt.id}`);
    }
    redirect("/hogar");
  }
  const { forsaljningsdatum } = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
    select: { forsaljningsdatum: true },
  });
  if (forsaljningsdatum === null) redirect("/export");
  redirect(await nastaSidaIForsaljningen(bostadId, anvandareId, "bostadsfragor"));
}
