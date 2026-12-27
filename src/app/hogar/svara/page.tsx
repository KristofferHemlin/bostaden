// Svaren for de valda kvittona (./hog-flode.tsx). Valet kommer ur adressen,
// `k` en gang per kvitto. Bara kvitton i bostaden som annu inte ligger i en
// hog godtas – ett id fran en annan bostad finns inte i listan och valjs
// inte. Ar inget kvar leder sidan tillbaka till listan.

import { redirect } from "next/navigation";
import { HogFlode } from "./hog-flode";
import { HOGARNAS_ADRESS, namnForHog, tolkaHogarnasAdress, tolkaHogflodetsRetur } from "@/lib/hogar";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { bakatFranFragan, tolkaTillbaka } from "@/lib/tillbaka";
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
  const [kvitton, medlemmar, bostad] = await Promise.all([
    hamtaValbaraKvitton(bostadId),
    prisma.medlemskap.count({ where: { bostad_id: bostadId } }),
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
  ]);
  const urval = kvitton.filter((k) => valda.has(k.id));
  // `tillbaka` deklarationens fragor, nar hon kom fran en fraga om kvittot
  // (Kristoffer 2026-12-27); `d` en delforsaljnings id; `tillbaka` kvittots
  // sida, nar hon borjade dar. Allt annat ger hogarna.
  const hogarna =
    tolkaTillbaka(sok.tillbaka) ??
    (typeof sok.d === "string" ? tolkaHogarnasAdress(`${HOGARNAS_ADRESS}/${sok.d}`) : null) ??
    tolkaHogflodetsRetur(sok.tillbaka) ??
    HOGARNAS_ADRESS;
  if (urval.length === 0) redirect(hogarna);
  // Stäng leder till deklarationen, inte till fragan i taget: den oppnar
  // sorteringen igen sa lange fragan ar obesvarad (fynd 2, testrundan
  // 2026-12-27). Ett sparat svar leder fortfarande till fragan i taget.
  const stang = bakatFranFragan(hogarna);
  // Namnet som sparas om hon inte byter det: samma kvitton, i samma ordning,
  // som sparandet (./actions.ts, laggIHog).
  const namnKallor = await prisma.kostnad.findMany({
    where: { id: { in: urval.map((k) => k.id) }, bostad_id: bostadId },
    select: { anteckning: true, leverantor: true },
    orderBy: [{ dokumentdatum: "asc" }, { id: "asc" }],
  });
  return (
    <div className="min-h-screen w-full bg-yta-bas">
      <HogFlode kvitton={urval} flerAgare={medlemmar > 1} hogarna={hogarna} stang={stang} namnForslag={namnForHog(namnKallor)}
        upplatelseform={bostad.upplatelseform}
      />
    </div>
  );
}
