"use server";

// Andrar svaret om samma del for ett arbete (./page.tsx). Samma sparande som
// i sorteringen (src/lib/samma-del-sortering.ts), med det forra svaret for
// arbetet ersatt.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { arGiltigtId } from "@/lib/giltigt-id";
import { prisma } from "@/lib/prisma";
import { sparaSammaDelISorteringen, tolkaSammaDelISorteringen } from "@/lib/samma-del-sortering";
import { kravBostad } from "@/lib/session";

export interface AndraSammaDelResultat {
  fel?: string;
}

class SvaretGickInte extends Error {}

export async function andraSammaDel(
  _foreg: AndraSammaDelResultat,
  formData: FormData,
): Promise<AndraSammaDelResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const projektId = String(formData.get("projekt_id") ?? "");
  if (!arGiltigtId(projektId)) return { fel: "Arbetet hittades inte." };
  const svar = tolkaSammaDelISorteringen(formData);
  if (!svar) return { fel: "Svara ja eller nej." };
  const projekt = await prisma.projekt.findFirst({
    where: { id: projektId, bostad_id: bostadId },
    select: { id: true, namn: true, atgardstyp: true },
  });
  if (!projekt) return { fel: "Arbetet hittades inte." };
  if (projekt.atgardstyp !== "utbytt") return { fel: "Det här arbetet har ingen reparationsdel." };
  try {
    await prisma.$transaction(async (tx) => {
      const fel = await sparaSammaDelISorteringen(tx, {
        bostadId,
        anvandareId,
        projektId,
        nyttNamn: projekt.namn,
        svar,
        andra: true,
      });
      if (fel) throw new SvaretGickInte(fel.fel);
    });
  } catch (fel) {
    if (fel instanceof SvaretGickInte) return { fel: fel.message };
    return { fel: serverfelMeddelande(fel, { sida: "projekt/[id]/samma-del", anrop: "andraSammaDel", anvandareId }) };
  }
  revalidatePath(`/projekt/${projektId}`);
  revalidatePath("/projekt", "layout");
  revalidatePath("/export");
  revalidatePath("/hogar");
  redirect(`/projekt/${projektId}`);
}
