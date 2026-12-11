"use server";

// Svaren om bostadsrattens foreningstal (CLAUDE.md, "Bostadsrättens
// föreningstal"; docs/design.md, "Föreningens tal"): fonden vid forsaljningen,
// fonden vid kopet och kapitaltillskotten. "Jag vet inte än" sparar ingenting.
//
// Inget id fran formularet avgor vart ett svar gar, utom ett tillskott som
// tas bort – och det provas mot bostaden.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { datumIso, idagISverige } from "@/lib/datum";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { oreFranKronor } from "@/lib/format";
import { hamtaForeningslage } from "@/lib/foreningstal";
import { tolkaFondsvar } from "@/lib/foreningstal-svar";
import {
  FOND_FORSALJNING_FOR_STOR,
  FOND_KOP_FOR_STOR,
  JA_UTAN_TILLSKOTT,
  TILLSKOTT_UTAN_BELOPP,
  TILLSKOTT_UTAN_BETALDAG,
} from "@/lib/foreningstal-text";
import { arGiltigtId } from "@/lib/giltigt-id";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { tolkaTillbaka } from "@/lib/tillbaka";
import { flodetsAdress, tolkaHoppade, type Foreningsfraga } from "./flodet";

export interface ForeningssvarResultat {
  fel?: string;
  /** Vilket falt felet galler, nar det galler ett. */
  falt?: "belopp" | "betaldag";
  sparat?: boolean;
}

function omladda() {
  revalidatePath("/");
  revalidatePath("/export");
  revalidatePath("/export/forsaljning");
  revalidatePath("/installningar");
  revalidatePath("/bostaden/kapitaltillskott");
}

/** Vart ett svar leder: tillbaka till checklistan, till installningarna,
 *  eller vidare i flodet. `paRaden` stannar kvar. */
function vidare(formData: FormData, hoppa?: Foreningsfraga): never | ForeningssvarResultat {
  if (formData.get("pa_raden") === "1") return { sparat: true };
  const tillbaka = tolkaTillbaka(formData.get("tillbaka"));
  if (tillbaka) redirect(tillbaka);
  if (formData.get("fran") === "installningar") redirect("/installningar");
  const hoppade = tolkaHoppade(formData.get("hoppade"));
  redirect(flodetsAdress(hoppa ? [...hoppade, hoppa] : hoppade));
}

export async function sparaFond(
  _foreg: ForeningssvarResultat,
  formData: FormData,
): Promise<ForeningssvarResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const vilken = formData.get("vilken") === "kop" ? "kop" : "forsaljning";
  const val = String(formData.get("val") ?? "");
  if (val === "vet_inte") return vidare(formData, vilken === "kop" ? "fond_kop" : "fond_forsaljning");

  const lage = await hamtaForeningslage(bostadId, anvandareId);
  if (!lage.bostadsratt) return { fel: "Frågan gäller bara en bostadsrätt." };
  const svar = tolkaFondsvar(
    val,
    String(formData.get("belopp") ?? ""),
    vilken === "kop"
      ? { tak: lage.kopetsPris, takFel: FOND_KOP_FOR_STOR }
      : { tak: lage.forsaljningspris, takFel: FOND_FORSALJNING_FOR_STOR },
  );
  if ("fel" in svar) return { fel: svar.fel };
  try {
    if (vilken === "forsaljning") {
      if (lage.forsaljningsdatum === null) return { fel: "Försäljningen hittades inte." };
      await prisma.bostad.update({ where: { id: bostadId }, data: { inre_fond_forsaljning: BigInt(svar.varde) } });
    } else if (lage.fondKopPa.slag === "kop") {
      await prisma.agarperiod.update({
        where: { id: lage.fondKopPa.periodId },
        data: { inre_fond_kop: BigInt(svar.varde) },
      });
    } else {
      await prisma.bostad.update({ where: { id: bostadId }, data: { inre_fond_kop: BigInt(svar.varde) } });
    }
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "foreningen", anrop: "sparaFond", anvandareId }) };
  }
  omladda();
  return vidare(formData);
}

/** Ett nytt tillskott i listan. Svaret om listan ar komplett rors inte. */
export async function laggTillTillskott(
  _foreg: ForeningssvarResultat,
  formData: FormData,
): Promise<ForeningssvarResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const belopp = oreFranKronor(String(formData.get("belopp") ?? ""));
  if (belopp === null || !(belopp > 0)) return { fel: TILLSKOTT_UTAN_BELOPP, falt: "belopp" };
  const betaldag = String(formData.get("betaldag") ?? "").trim();
  // datumIso ger "" for ett ofullstandigt datum, sa en tom betaldag maste
  // provas for sig – annars ar "" lika med "".
  if (betaldag === "" || datumIso(betaldag.slice(0, 4), betaldag.slice(5, 7), betaldag.slice(8, 10)) !== betaldag) return { fel: TILLSKOTT_UTAN_BETALDAG, falt: "betaldag" };
  try {
    const bostad = await prisma.bostad.findUniqueOrThrow({ where: { id: bostadId }, select: { upplatelseform: true } });
    if (bostad.upplatelseform !== "bostadsratt") return { fel: "Frågan gäller bara en bostadsrätt." };
    await prisma.kapitaltillskott.create({
      data: { bostad_id: bostadId, belopp: BigInt(belopp), betaldag: new Date(`${betaldag}T00:00:00Z`) },
    });
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "foreningen", anrop: "laggTillTillskott", anvandareId }) };
  }
  omladda();
  return { sparat: true };
}

export async function taBortTillskott(formData: FormData): Promise<void> {
  const { bostadId } = await kravBostad();
  const id = String(formData.get("id") ?? "");
  if (!arGiltigtId(id)) return;
  await prisma.kapitaltillskott.deleteMany({ where: { id, bostad_id: bostadId } });
  omladda();
}

/**
 * Svaret pa fragan om tillskotten: "Nej" (inga poster) eller "Det är alla"
 * (med poster). Svaret ar ett datum – listan ar komplett fram till det – och
 * datumet ar idag, eller forsaljningsdatumet om det skulle ligga senare.
 * "Ja" utan poster avvisas.
 */
export async function sparaTillskottSvar(
  _foreg: ForeningssvarResultat,
  formData: FormData,
): Promise<ForeningssvarResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const val = String(formData.get("val") ?? "");
  if (val === "vet_inte") return vidare(formData, "kapitaltillskott");
  const lage = await hamtaForeningslage(bostadId, anvandareId);
  if (!lage.bostadsratt) return { fel: "Frågan gäller bara en bostadsrätt." };
  const antal = lage.tillskott.length;
  if (val === "ja" && antal === 0) return { fel: JA_UTAN_TILLSKOTT };
  if (val === "nej" && antal > 0) return { fel: "Ta bort tillskotten först, eller välj Det är alla." };
  if (val !== "nej" && val !== "alla" && val !== "ja") return { fel: "Välj ett svar." };
  const idag = idagISverige();
  const till = lage.forsaljningsdatum !== null && lage.forsaljningsdatum > idag ? lage.forsaljningsdatum : idag;
  try {
    await prisma.bostad.update({
      where: { id: bostadId },
      data: { kapitaltillskott_komplett_till: new Date(`${till}T00:00:00Z`) },
    });
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "foreningen", anrop: "sparaTillskottSvar", anvandareId }) };
  }
  omladda();
  return vidare(formData);
}
