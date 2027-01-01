// "Öppna underlaget" i mejlet och pa oversiktens kort. Bostaden
// hon salde ar ofta inte den hon har oppen – hon har flyttat – sa vagen gor
// den aktiv forst. Mejlets lank bar inget id: da ar det bostaden hon salde
// forra aret. Kortets bar ett, som bara galler om hon ar medlem. Valet ar en preferens och inte en behorighet (src/app/bostadsval/
// actions.ts), och darfor far en GET gora det.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { attDeklarera, saldaUtanVal } from "@/lib/paminnelser/val";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { underlagetsAdress } from "@/lib/tillbaka";

export async function GET(begaran: Request): Promise<never> {
  const { anvandareId, bostadId } = await kravBostad();
  const vald = new URL(begaran.url).searchParams.get("bostad");
  const salda = vald ? (await saldaUtanVal(anvandareId)).filter((b) => b.id === vald) : await attDeklarera(anvandareId);
  if (salda.length === 0) redirect("/export");
  if (!salda.some((b) => b.id === bostadId)) {
    await prisma.anvandare.update({ where: { id: anvandareId }, data: { aktiv_bostad_id: salda[0].id } });
    revalidatePath("/", "layout");
  }
  redirect(underlagetsAdress({ slag: "slut" }));
}
