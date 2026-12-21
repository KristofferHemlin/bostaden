// Nytt projekt finns inte langre som egen ingang: hogarna ersatte det
// 2026-12-21 (beslutat av Kristoffer, alternativ A). Med ett kvitto leder
// adressen till fragorna for just det kvittot; annars till hogarna. Svarens
// sida tar bara emot kvitton i bostaden som annu inte ligger i en hog, och
// vagen tillbaka bara till hogarna eller kvittots sida.

import { redirect } from "next/navigation";
import { HOGARNAS_ADRESS, tolkaHogflodetsRetur } from "@/lib/hogar";
import { kravBostad } from "@/lib/session";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default async function NyttProjektSida({
  searchParams,
}: {
  searchParams: Promise<{ kvitto?: string; tillbaka?: string }>;
}) {
  await kravBostad();
  const { kvitto, tillbaka } = await searchParams;
  if (typeof kvitto !== "string" || !UUID.test(kvitto)) redirect(HOGARNAS_ADRESS);
  const retur = tolkaHogflodetsRetur(tillbaka);
  redirect(`${HOGARNAS_ADRESS}/svara?k=${kvitto}${retur ? `&tillbaka=${encodeURIComponent(retur)}` : ""}`);
}
