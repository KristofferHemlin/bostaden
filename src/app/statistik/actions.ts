"use server";

// Losenordet till statistiken (src/lib/bostadstips/statistikatkomst.ts).
// Hon maste vara inloggad, som pa varje sida i appen. Ett fel losenord svarar
// forst efter en sekund, sa att det inte gar att prova manga i rad.
//
// Har skickas ocksa provmejlen, alltid till den inloggades egen adress.

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FEL_LOSENORD, STATISTIK_KAKA, STATISTIK_KAKA_SEKUNDER, kakanStammer, nyckelForLosenord } from "@/lib/bostadstips/statistikatkomst";
import { rapporteraFel } from "@/lib/feltrapportering";
import { MEJLETS_MAL } from "@/lib/paminnelser/mejl";
import type { Mejlsort } from "@/lib/paminnelser/regler";
import { skickaProv } from "@/lib/paminnelser/utskick";
import { kravAnvandare } from "@/lib/session";

export interface Losenordssvar {
  fel?: string;
}

const VANTAN_MS = 1000;

export async function loggaInTillStatistiken(_forra: Losenordssvar, formData: FormData): Promise<Losenordssvar> {
  await kravAnvandare();
  const givet = formData.get("losenord");
  const varde = typeof givet === "string" ? nyckelForLosenord(givet) : null;
  if (varde === null) {
    await new Promise((klar) => setTimeout(klar, VANTAN_MS));
    return { fel: FEL_LOSENORD };
  }
  (await cookies()).set(STATISTIK_KAKA, varde, {
    maxAge: STATISTIK_KAKA_SEKUNDER,
    path: "/statistik",
    sameSite: "strict",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
  redirect("/statistik");
}

export interface Provsvar {
  fel?: string;
}

const PROVET_GICK_INTE = "Mejlet gick inte att skicka. Försök igen om en stund.";

export async function skickaProvmejl(_forra: Provsvar, formData: FormData): Promise<Provsvar> {
  const { id } = await kravAnvandare();
  const sort = formData.get("mejl");
  if (!kakanStammer((await cookies()).get(STATISTIK_KAKA)?.value)) redirect("/statistik");
  if (typeof sort !== "string" || !Object.hasOwn(MEJLETS_MAL, sort)) return { fel: PROVET_GICK_INTE };
  try {
    if (!(await skickaProv(id, sort as Mejlsort))) return { fel: PROVET_GICK_INTE };
  } catch (fel) {
    rapporteraFel(fel, { sida: "statistik", anrop: "skickaProv", anvandareId: id });
    return { fel: PROVET_GICK_INTE };
  }
  revalidatePath("/statistik");
  return {};
}
