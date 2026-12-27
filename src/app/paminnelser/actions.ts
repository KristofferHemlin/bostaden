"use server";

// Svaren om paminnelserna (beslutat av Kristoffer 2026-12-27). Alla galler den
// inloggade sjalv och tar inget anvandar-id.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { rapporteraFel } from "@/lib/feltrapportering";
import { arGiltigtId } from "@/lib/giltigt-id";
import { markeraArketVisat, sparaSvaret, tolkaSvar } from "@/lib/paminnelser/val";
import { prisma } from "@/lib/prisma";
import { kravAnvandare } from "@/lib/session";
import { VALKOMST_KAKA, VALKOMST_KAKA_SEKUNDER } from "@/lib/valkomst";

/** Fragan i arket och reglaget i Inställningar. */
export async function svaraOmMejlen(p: { svar: "ja" | "nej"; kalla: "ark" | "installningar" }): Promise<{ ok: boolean }> {
  const { id } = await kravAnvandare();
  const svar = p.svar === "ja" ? "ja" : "nej";
  try {
    await sparaSvaret({ anvandareId: id, svar, kalla: p.kalla === "ark" ? "ark" : "installningar" });
    return { ok: true };
  } catch (fel) {
    rapporteraFel(fel, { sida: "paminnelser", anrop: "svaraOmMejlen", anvandareId: id });
    return { ok: false };
  }
}

/** Registreringens sista steg: sparar och leder till valkomstrutan. */
export async function svaraISteg3(_foreg: { fel: boolean }, formData: FormData): Promise<{ fel: boolean }> {
  const { id } = await kravAnvandare();
  const svar = tolkaSvar(String(formData.get("svar") ?? ""));
  if (svar === null) return { fel: true };
  try {
    await sparaSvaret({ anvandareId: id, svar, kalla: "registrering" });
  } catch (fel) {
    rapporteraFel(fel, { sida: "registrera/paminnelser", anrop: "svaraISteg3", anvandareId: id });
    return { fel: true };
  }
  (await cookies()).set(VALKOMST_KAKA, "1", {
    maxAge: VALKOMST_KAKA_SEKUNDER,
    path: "/",
    sameSite: "lax",
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
  });
  redirect("/");
}

/** Arket efter ett sparat kvitto visas en enda gang, ocksa for den som stanger
 *  det utan att svara. */
export async function arketHarVisats(): Promise<void> {
  const { id } = await kravAnvandare();
  try {
    await markeraArketVisat(id);
  } catch (fel) {
    rapporteraFel(fel, { sida: "paminnelser", anrop: "arketHarVisats", anvandareId: id });
  }
}

/** "Det är redan gjort" pa kortet Dags att deklarera. */
export async function deklarationenArGjord(bostadIder: string[]): Promise<{ ok: boolean }> {
  const { id } = await kravAnvandare();
  const ider = (Array.isArray(bostadIder) ? bostadIder : []).filter((b) => typeof b === "string" && arGiltigtId(b));
  try {
    const mina = await prisma.medlemskap.findMany({
      where: { anvandare_id: id, bostad_id: { in: ider } },
      select: { bostad_id: true },
    });
    for (const { bostad_id } of mina) {
      await prisma.deklarationskort_klart.upsert({
        where: { anvandare_id_bostad_id: { anvandare_id: id, bostad_id } },
        create: { anvandare_id: id, bostad_id },
        update: {},
      });
    }
    return { ok: mina.length > 0 };
  } catch (fel) {
    rapporteraFel(fel, { sida: "paminnelser", anrop: "deklarationenArGjord", anvandareId: id });
    return { ok: false };
  }
}
