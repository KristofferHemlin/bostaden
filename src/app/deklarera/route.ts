// "Öppna deklarationen" i mejlet och pa kortet Dags att deklarera. Bostaden
// hon salde ar ofta inte den hon har oppen – hon har flyttat – sa vagen gor
// den aktiv forst. Vilken det ar avgors har, ur hennes medlemskap; adressen bar
// inget id. Valet ar en preferens och inte en behorighet (src/app/bostadsval/
// actions.ts), och darfor far en GET gora det.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { attDeklarera } from "@/lib/paminnelser/val";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { deklarationensAdress } from "@/lib/tillbaka";

export async function GET(): Promise<never> {
  const { anvandareId, bostadId } = await kravBostad();
  const salda = await attDeklarera(anvandareId);
  if (salda.length === 0) redirect("/export");
  if (!salda.some((b) => b.id === bostadId)) {
    await prisma.anvandare.update({ where: { id: anvandareId }, data: { aktiv_bostad_id: salda[0].id } });
    revalidatePath("/", "layout");
  }
  redirect(deklarationensAdress({ slag: "slut" }));
}
