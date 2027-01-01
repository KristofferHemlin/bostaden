"use server";

// Valet av ett deklarationsforslag (CLAUDE.md, "Deklarationsförslaget är ett
// val"). Valet ar lasarens eget: raden skrivs med hennes id, och forsaljningen
// slas upp bland hennes egna, sa att en annan bostads eller en annan
// delagares id inte skriver nagot. Inget svar andras av att borja eller
// avsluta, utom ett: den som borjar pa en sald andel hon markerat som
// deklarerad har den inte deklarerad an.

import { bytBostadFel } from "@/lib/sidans-bostad";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { avslutaForslag, startaForslag } from "@/lib/deklarationsforslag";
import { forslagetsVag } from "@/lib/forslagets-vag";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { underlagetsAdress } from "@/lib/tillbaka";

export interface ForslagResultat {
  fel?: string;
}

const OKAND = "Försäljningen hittades inte.";

export async function startaForslaget(_foreg: ForslagResultat, formData: FormData): Promise<ForslagResultat> {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  const forsaljning = String(formData.get("forsaljning") ?? "");
  let dit: string;
  try {
    const fore = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
    const d = fore.deklarationer.find((x) => x.id === forsaljning);
    if (!d) return { fel: OKAND };
    await prisma.$transaction(async (tx) => {
      await startaForslag(tx, { anvandareId, bostadId, forsaljning: d.id });
      if (d.slag === "del") {
        await tx.agarperiod.updateMany({
          where: { id: d.id, bostad_id: bostadId, anvandare_id: anvandareId, forvarvssatt: "salde_del" },
          data: { redan_deklarerad: false },
        });
      }
    });
    // Fragorna kan ha andrats av svaret ovan.
    const efter = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
    dit = forslagetsVag(efter.deklarationer.find((x) => x.id === d.id) ?? d);
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "export/forslag", anrop: "startaForslaget", anvandareId }) };
  }
  revalidatePath("/", "layout");
  redirect(dit);
}

export async function avslutaForslaget(_foreg: ForslagResultat, formData: FormData): Promise<ForslagResultat> {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const bytt = bytBostadFel(formData, bostadId);
  if (bytt) return { fel: bytt };
  const forsaljning = String(formData.get("forsaljning") ?? "");
  let dit: string;
  try {
    const vy = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
    const d = vy.deklarationer.find((x) => x.id === forsaljning);
    if (!d) return { fel: OKAND };
    await avslutaForslag(prisma, { anvandareId, bostadId, forsaljning: d.id });
    dit = underlagetsAdress(d);
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "export/forslag", anrop: "avslutaForslaget", anvandareId }) };
  }
  revalidatePath("/", "layout");
  redirect(dit);
}
