"use server";

// Steg 4: fraga 7, skicket vid forsaljningen, per atgard (produktspec 4.1,
// 4.4). Stalls forst har – i skillnad fran fraga 6 (skick_forvarv), som
// klassificeringsgenomgangen redan satter. Bara atgarder med en
// reparationsdel (atgardstyp = "utbytt") behover svaret; se
// behoverSkickForsaljning i src/doman/fragetradet.ts for urvalet.
//
// En atgard i taget, precis som genomgangens fas 2: sparaSkickForsaljning
// redirectar tillbaka till /forsaljning/skick, som da hamtar en atgard
// farre. Flodet ar darmed avbrytbart och gar att ta vid – ingenting kravs i
// en foljd.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { tolkaSkickForvarv } from "@/doman/fragetradet";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { egnaSkickfragor, sparaEgetSkick } from "@/lib/agarperioder";

export interface SkickForsaljningResultat {
  fel?: string;
}

function revalideraSkickvyer(projektId: string): void {
  revalidatePath("/");
  revalidatePath("/export");
  revalidatePath("/forsaljning");
  revalidatePath("/forsaljning/skick");
  revalidatePath("/projekt");
  revalidatePath(`/projekt/${projektId}`);
}

export async function sparaSkickForsaljning(
  _foreg: SkickForsaljningResultat,
  formData: FormData,
): Promise<SkickForsaljningResultat> {
  const { bostadId, anvandareId } = await kravBostad();

  const projektId = String(formData.get("projekt_id") ?? "");

  // Samma "0".."5"-tolkning som fraga 6 – formatet ar identiskt, bara
  // tidpunkten skiljer (produktspec 4.4, skickskalan).
  const skickForsaljning = tolkaSkickForvarv(
    String(formData.get("skick_forsaljning") ?? ""),
  );
  // Skicket den dag hon kopte sin andel – bara for den som kopt in sig, och
  // bara nar formularet fragade det (CLAUDE.md, "Delägare som fick sina
  // andelar vid olika tillfällen").
  const fragarEget = formData.get("fragar_eget") === "1";
  const skickEget = tolkaSkickForvarv(String(formData.get("skick_eget_forvarv") ?? ""));

  try {
    const projekt = await prisma.projekt.findFirst({
      where: { id: projektId, bostad_id: bostadId },
      select: { atgardstyp: true, skick_forsaljning: true },
    });
    if (!projekt) return { fel: "Projektet hittades inte." };
    if (projekt.atgardstyp !== "utbytt") {
      return { fel: "Det här projektet har ingen reparationsdel att bedöma." };
    }
    const behoverForsaljning = projekt.skick_forsaljning === null;
    if (fragarEget) {
      const egna = await egnaSkickfragor(bostadId, anvandareId);
      if (egna.egetForvarv === null) {
        return { fel: "Du har ägt din andel sedan tillträdet, så skicket då är redan besvarat." };
      }
      if (skickEget === null) return { fel: "Ange skicket när du köpte din andel, 0–5." };
    }
    if (behoverForsaljning && skickForsaljning === null) {
      return { fel: "Ange skicket vid försäljningen, 0–5." };
    }
    if (!behoverForsaljning && !fragarEget) {
      return { fel: "Skicket vid försäljningen är redan bedömt för det här projektet." };
    }

    await prisma.$transaction(async (tx) => {
      if (behoverForsaljning && skickForsaljning !== null) {
        await tx.projekt.update({
          where: { id: projektId },
          // Skickbedomningen ar ett svar som klassificeringen: den satter
          // "Besvarat av" (docs/design.md, "Samagande – medlemskapet").
          data: { skick_forsaljning: skickForsaljning, klassificerad_av: anvandareId },
        });
      }
      if (fragarEget && skickEget !== null) {
        await sparaEgetSkick(tx, { projektId, anvandareId, skick: skickEget });
      }
    });
  } catch (fel) {
    return {
      fel: serverfelMeddelande(fel, {
        sida: "forsaljning/skick",
        anrop: "sparaSkickForsaljning",
        anvandareId,
      }),
    };
  }

  revalideraSkickvyer(projektId);
  redirect("/forsaljning/skick");
}
