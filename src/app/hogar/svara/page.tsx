// Svaren for de valda kvittona (./hog-flode.tsx). Valet kommer ur adressen,
// `k` en gang per kvitto. Bara kvitton i bostaden som annu inte ligger i en
// hog godtas – ett id fran en annan bostad finns inte i listan och valjs
// inte. Ar inget kvar leder sidan tillbaka till listan.

import { redirect } from "next/navigation";
import { HogFlode } from "./hog-flode";
import { HOGARNAS_ADRESS, tolkaHogarnasAdress, tolkaHogflodetsRetur } from "@/lib/hogar";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { hamtaValbaraKvitton } from "@/lib/valbara-kvitton";

export const metadata = { title: "Sortera kvitton" };

export const dynamic = "force-dynamic";

export default async function SvaraForHogSida({
  searchParams,
}: {
  searchParams: Promise<{ k?: string | string[]; d?: string; tillbaka?: string }>;
}) {
  const { bostadId } = await kravBostad();
  const sok = await searchParams;
  const valda = new Set(Array.isArray(sok.k) ? sok.k : sok.k ? [sok.k] : []);
  const [kvitton, medlemmar] = await Promise.all([
    hamtaValbaraKvitton(bostadId),
    prisma.medlemskap.count({ where: { bostad_id: bostadId } }),
  ]);
  const urval = kvitton.filter((k) => valda.has(k.id));
  // `d` ar en delforsaljnings id; `tillbaka` kvittots sida, nar hon borjade
  // dar. Allt annat ger hogarna.
  const hogarna =
    (typeof sok.d === "string" ? tolkaHogarnasAdress(`${HOGARNAS_ADRESS}/${sok.d}`) : null) ??
    tolkaHogflodetsRetur(sok.tillbaka) ??
    HOGARNAS_ADRESS;
  if (urval.length === 0) redirect(hogarna);
  return (
    <div className="min-h-screen w-full bg-yta-bas">
      <HogFlode kvitton={urval} flerAgare={medlemmar > 1} hogarna={hogarna} />
    </div>
  );
}
