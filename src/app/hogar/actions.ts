"use server";

// Att lagga kvitton i en hog (src/lib/hogar.ts). Hogen ar ett projekt som
// appen skapar och namnger: samma action, samma tolkning av fragetradet och
// samma transaktion som nar ett projekt skapas i projektflodet, sa att
// svaren och darmed talen blir exakt desamma. Det enda som skiljer ar att
// namnet kommer ur kvittona i stallet for ur en fraga.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { skapaProjekt, type SkapaProjektResultat } from "@/app/projekt/actions";
import { bostadensAndel } from "@/doman/berakningar";
import { arVald, friAndel, kvittoGarAttKoppla } from "@/doman/kvittokoppling";
import { avdragensFel } from "@/lib/kostnadsformular";
import { tillDomanKostnad } from "@/lib/doman-fran-db";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { tolkaKvittoval } from "@/lib/kvittoval";
import { HOGARNAS_ADRESS, namnForHog, namnkallor, tolkaHogflodetsRetur } from "@/lib/hogar";
import { hamtaSorteringsurval } from "@/lib/deklarationsforslag";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { urvaletGaller } from "@/lib/valbara-kvitton";

/** Lagger de valda kvittona i en hog: ett projekt med svaren. */
export async function laggIHog(_foreg: SkapaProjektResultat, formData: FormData): Promise<SkapaProjektResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const { kostnadIder: ider, delar } = tolkaKvittoval(formData.getAll("kostnad_ider"));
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
  if (!kvitton.every((k) => kvittoGarAttKoppla(tillDomanKostnad(k), undefined, delar(k.id)))) {
    return { fel: "Ett av kvittona hann ändras. Ladda om sidan och välj igen." };
  }
  if ((await urvaletGaller(bostadId, ider, await hamtaSorteringsurval(bostadId, anvandareId))).size !== ider.length) {
    return { fel: "Ett av kvittona hann ändras. Ladda om sidan och välj igen." };
  }
  const data = new FormData();
  for (const [k, v] of formData.entries()) if (k !== "namn" && k !== "tillbaka") data.append(k, v);
  // Namnet hon skrev under "Byt namn", annars forslaget ur kvittona
  // (docs/design.md, "Sortera kvittona", 2026-12-23).
  data.set("namn", namnForHog(namnkallor(kvitton, delar), String(formData.get("namn") ?? "")));
  // Tillbaka dit hon kom fran: hogarna, en delforsaljnings hogar eller
  // kvittots sida (src/lib/hogar.ts).
  const hogarna = tolkaHogflodetsRetur(formData.get("hogarna")) ?? HOGARNAS_ADRESS;
  data.delete("hogarna");
  data.set("tillbaka", hogarna);
  const resultat = await skapaProjekt(_foreg, data);
  if (!resultat.skapat) return resultat;
  revalidatePath(hogarna);
  revalidatePath(HOGARNAS_ADRESS);
  // Vidare med en omdirigering harifran, inte med ett svar som flodet
  // skickar vidare pa. Svaret pa en action renderar om sidan den kom fran,
  // och /hogar/svara skickar till hogarna nar kvittona inte langre ar
  // osorterade. Den omdirigeringen hann fore flodets, sa att fragorna om
  // bostaden efter det forsta bytet aldrig kom (fynd 1, testrundan
  // 2026-12-21, sett i svaret pa sparandet).
  redirect(resultat.nasta ?? hogarna);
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
  const { kostnadIder: ider, delar } = tolkaKvittoval(formData.getAll("kostnad_ider"));
  if (ider.length === 0) return { fel: "Välj minst ett kvitto." };
  try {
    if ((await urvaletGaller(bostadId, ider, await hamtaSorteringsurval(bostadId, anvandareId))).size !== ider.length) {
      return { fel: "Ett av kvittona hann ändras. Ladda om sidan och välj igen." };
    }
    const kvitton = await prisma.kostnad.findMany({
      where: { id: { in: ider }, bostad_id: bostadId, arkiverad: false },
      include: { rader: { include: { fordelningar: true } } },
    });
    // En del av en delad faktura: bara den hor inte till bostaden. Delen
    // markeras som privat, samma svar som "Hörde inte till bostaden" pa
    // kvittot, och resten ligger kvar att sortera. ROT hor till bostadens del
    // (CLAUDE.md, steg 1), sa avdraget maste rymmas i det som blir kvar.
    const medDelar = kvitton.filter((k) => delar(k.id) !== null);
    for (const k of medDelar) {
      const doman = tillDomanKostnad(k);
      if (!kvittoGarAttKoppla(doman, undefined, delar(k.id))) {
        return { fel: "Ett av kvittona hann ändras. Ladda om sidan och välj igen." };
      }
      const nyBas = doman.rader.reduce((s, r) => s + (arVald(r, delar(k.id)) ? 0 : r.belopp * bostadensAndel(r)), 0);
      const avdragsfel = avdragensFel({ bas: nyBas, harPrivatDel: true, rot: k.rot_utnyttjat ?? 0, forsakring: 0 });
      if (avdragsfel) return { fel: avdragsfel.fel };
    }
    const helaKvitton = kvitton.filter((k) => delar(k.id) === null);
    const utanHog = helaKvitton
      .filter((k) => k.rader.every((r) => r.fordelningar.every((f) => f.projekt_id === null)))
      .map((k) => k.id);
    if (utanHog.length + medDelar.length !== ider.length) {
      return { fel: "Ett av kvittona hann ändras. Ladda om sidan och välj igen." };
    }
    const count = await prisma.$transaction(async (tx) => {
      for (const k of medDelar) {
        await tx.radfordelning.createMany({
          data: tillDomanKostnad(k)
            .rader.filter((r) => arVald(r, delar(k.id)))
            .map((r) => ({ kostnadsrad_id: r.id!, projekt_id: null, privat: true, andel: friAndel(r) })),
        });
      }
      if (utanHog.length === 0) return 0;
      const { count } = await tx.kostnad.updateMany({
        where: { id: { in: utanHog }, bostad_id: bostadId, arkiverad: false },
        data: { raknas_inte_med: true },
      });
      return count;
    });
    if (count !== utanHog.length) {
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
