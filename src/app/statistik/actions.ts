"use server";

// Losenordet till statistiken (src/lib/bostadstips/statistikatkomst.ts).
// Hon maste vara inloggad, som pa varje sida i appen. Ett fel losenord svarar
// forst efter en sekund, sa att det inte gar att prova manga i rad.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FEL_LOSENORD, STATISTIK_KAKA, STATISTIK_KAKA_SEKUNDER, nyckelForLosenord } from "@/lib/bostadstips/statistikatkomst";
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
