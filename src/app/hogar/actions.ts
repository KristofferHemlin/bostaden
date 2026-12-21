"use server";

// Att lagga kvitton i en hog (src/lib/hogar.ts). Hogen ar ett projekt som
// appen skapar och namnger: samma action, samma tolkning av fragetradet och
// samma transaktion som nar ett projekt skapas i projektflodet, sa att
// svaren och darmed talen blir exakt desamma. Det enda som skiljer ar att
// namnet kommer ur kvittona i stallet for ur en fraga.

import { revalidatePath } from "next/cache";
import { skapaProjekt, type SkapaProjektResultat } from "@/app/projekt/actions";
import { kvittoGarAttKoppla } from "@/doman/kvittokoppling";
import { tillDomanKostnad } from "@/lib/doman-fran-db";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { arGiltigtId } from "@/lib/giltigt-id";
import { HOGARNAS_ADRESS, namnForHog, tolkaHogflodetsRetur } from "@/lib/hogar";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";

function valdaIder(formData: FormData): string[] {
  return [...new Set(formData.getAll("kostnad_ider").map(String).filter(arGiltigtId))];
}

/** Lagger de valda kvittona i en hog: ett projekt med svaren. */
export async function laggIHog(_foreg: SkapaProjektResultat, formData: FormData): Promise<SkapaProjektResultat> {
  const { bostadId } = await kravBostad();
  const ider = valdaIder(formData);
  if (ider.length === 0) return { fel: "Välj minst ett kvitto." };
  const kvitton = await prisma.kostnad.findMany({
    where: { id: { in: ider }, bostad_id: bostadId },
    include: { rader: { include: { fordelningar: true } } },
    orderBy: [{ dokumentdatum: "asc" }, { id: "asc" }],
  });
  if (kvitton.length !== ider.length) return { fel: "Ett av kvittona hittades inte. Ladda om sidan och välj igen." };
  // Ett kvitto som redan ligger i en hog, eller ar arkiverat, gar inte att
  // lagga i en till. Projektflodet hoppar over det; har skulle hogen da bli
  // utan det, eller tom.
  if (!kvitton.every((k) => kvittoGarAttKoppla(tillDomanKostnad(k)))) {
    return { fel: "Ett av kvittona hann ändras. Ladda om sidan och välj igen." };
  }
  const data = new FormData();
  for (const [k, v] of formData.entries()) if (k !== "namn" && k !== "tillbaka") data.append(k, v);
  data.set("namn", namnForHog(kvitton));
  // Tillbaka dit hon kom fran: hogarna, en delforsaljnings hogar eller
  // kvittots sida (src/lib/hogar.ts).
  const hogarna = tolkaHogflodetsRetur(formData.get("hogarna")) ?? HOGARNAS_ADRESS;
  data.delete("hogarna");
  data.set("tillbaka", hogarna);
  const resultat = await skapaProjekt(_foreg, data);
  if (resultat.skapat) {
    revalidatePath(hogarna);
    revalidatePath(HOGARNAS_ADRESS);
  }
  return resultat;
}

export interface RaknasInteResultat {
  fel?: string;
  klar?: boolean;
}

/**
 * "Inget av det, det hör inte till bostaden" for de valda kvittona: samma svar
 * som "Räkna inte med det" (CLAUDE.md, "Kvittona efter försäljningen"), pa
 * flera kvitton at gangen. Bara kvitton utan nagot i ett projekt – ett kvitto
 * som delvis ligger i en hog besvaras dar.
 */
export async function raknaInteMedKvittona(_foreg: RaknasInteResultat, formData: FormData): Promise<RaknasInteResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const ider = valdaIder(formData);
  if (ider.length === 0) return { fel: "Välj minst ett kvitto." };
  try {
    const kvitton = await prisma.kostnad.findMany({
      where: { id: { in: ider }, bostad_id: bostadId, arkiverad: false },
      include: { rader: { include: { fordelningar: true } } },
    });
    const utanHog = kvitton
      .filter((k) => k.rader.every((r) => r.fordelningar.every((f) => f.projekt_id === null)))
      .map((k) => k.id);
    if (utanHog.length !== ider.length) {
      return { fel: "Ett av kvittona hann ändras. Ladda om sidan och välj igen." };
    }
    const { count } = await prisma.kostnad.updateMany({
      where: { id: { in: utanHog }, bostad_id: bostadId, arkiverad: false },
      data: { raknas_inte_med: true },
    });
    if (count !== ider.length) {
      return { fel: "Ett av kvittona hann ändras. Ladda om sidan och välj igen." };
    }
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "hogar", anrop: "raknaInteMedKvittona", anvandareId }) };
  }
  revalidatePath(tolkaHogflodetsRetur(formData.get("hogarna")) ?? HOGARNAS_ADRESS);
  revalidatePath(HOGARNAS_ADRESS);
  revalidatePath("/export/forsaljning");
  revalidatePath("/kostnad");
  revalidatePath("/");
  return { klar: true };
}
