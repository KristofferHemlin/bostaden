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
import { medTillbaka, tolkaTillbaka } from "@/lib/tillbaka";
import { lasarensKop, projektLasarenAgde } from "@/lib/agarperioder";
import { sparaSkickVidKop } from "@/lib/skick-vid-kop";

export interface SkickForsaljningResultat {
  fel?: string;
}

function revalideraSkickvyer(projektId: string): void {
  revalidatePath("/");
  revalidatePath("/export");
  revalidatePath("/forsaljning");
  revalidatePath("/forsaljning/skick");
  revalidatePath("/hogar");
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
  if (skickForsaljning === null) {
    return { fel: "Ange skicket vid försäljningen, 0–5." };
  }
  // Skicket vid hennes eget kop, nar det fragades pa samma kort (CLAUDE.md,
  // "Skicket när var och en köpte").
  const kopText = formData.get("skick_kop");
  const skickKop = kopText === null ? null : tolkaSkickForvarv(String(kopText));
  if (kopText !== null && skickKop === null) {
    return { fel: "Ange skicket när du köpte, 0–5." };
  }

  try {
    const projekt = await prisma.projekt.findFirst({
      where: { id: projektId, bostad_id: bostadId },
      select: { atgardstyp: true, skick_forsaljning: true, skick_forvarv: true },
    });
    if (!projekt) return { fel: "Arbetet hittades inte." };
    if (projekt.atgardstyp !== "utbytt") {
      return { fel: "Det här arbetet har ingen reparationsdel att bedöma." };
    }
    // Ett projekt fran fore hennes tilltrade ar inte hennes att svara pa –
    // samma urval som sidan (src/lib/agarperioder.ts, projektLasarenAgde).
    const agda = await projektLasarenAgde(bostadId, anvandareId, [projektId]);
    if (agda !== null && !agda.has(projektId)) {
      return { fel: "Det här arbetet är från före din tid, så skicket svarar en annan delägare på." };
    }
    // Ett andrat svar kommer fran "Ändra" i deklarationen; annars ar ett
    // svar som redan finns ett dubbelinskick (docs/design.md, 2026-12-23).
    if (projekt.skick_forsaljning !== null && formData.get("andra") !== "1" && skickKop === null) {
      return { fel: "Skicket vid försäljningen är redan bedömt för det här arbetet." };
    }

    const koptIn = (await lasarensKop(bostadId, anvandareId)) !== null;
    await prisma.$transaction(async (tx) => {
      await tx.projekt.update({
        where: { id: projektId },
        // Skickbedomningen ar ett svar som klassificeringen: den satter
        // "Besvarat av" (docs/design.md, "Samagande – medlemskapet").
        data: {
          skick_forsaljning: skickForsaljning,
          klassificerad_av: anvandareId,
          // Bostadens svar, fran den som fick sin andel nar bostaden koptes.
          ...(skickKop !== null && !koptIn ? { skick_forvarv: skickKop } : {}),
        },
      });
      if (skickKop !== null && koptIn) {
        await sparaSkickVidKop(tx, { projektId, anvandareId, skick: skickKop });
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
  const tillbaka = tolkaTillbaka(formData.get("tillbaka"));
  // Ett andrat svar leder tillbaka till deklarationen direkt.
  if (formData.get("andra") === "1") redirect(tillbaka ?? "/export");
  // Fran en rad i checklistan: kvar i skickfragorna med vagen tillbaka
  // (src/lib/tillbaka.ts).
  // Raknarens namnare foljer med (./page.tsx).
  const av = Number(formData.get("av"));
  const bas = Number.isInteger(av) && av > 0 && av < 100 ? `/forsaljning/skick?av=${av}` : "/forsaljning/skick";
  redirect(medTillbaka(bas, tillbaka));
}
