// Att skapa ett projekt (docs/design.md, "Att skapa ett projekt";
// produktspec 2b, "Projektet, och frågorna"). Projektet skapas forst och
// kvittona hamtas till det: vad gjorde du, vilken del av bostaden,
// fragetradet, och sist vilka kvitton som horde hit. Ingenting sparas forran
// hon trycker Spara – se flode.tsx for hur det som skrivits ligger kvar om hon
// gar darifran.
//
// Bostadsfragorna stalls inte har: de galler bostaden, inte atgarden, och
// stalls vid forsaljningen (produktspec 4.1).

import { NyttProjektFlode } from "./flode";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { hamtaValbaraKvitton } from "@/lib/valbara-kvitton";
import { tolkaTillbakaFranProjekt } from "@/lib/tillbaka";

export const metadata = { title: "Berätta vad du gjort" };

export const dynamic = "force-dynamic";

export default async function NyttProjektSida({
  searchParams,
}: {
  /** `kvitto` och `tillbaka`: fran deklarationens kvittofraga eller kvittots
   *  sida (CLAUDE.md, "Kvittona efter försäljningen"). */
  searchParams: Promise<{ kvitto?: string; tillbaka?: string }>;
}) {
  const { bostadId } = await kravBostad();
  const sok = await searchParams;
  const tillbaka = tolkaTillbakaFranProjekt(sok.tillbaka);

  const [bostad, kvitton] = await Promise.all([
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
    // Kvitton som annu inte hor till nagot projekt (src/lib/valbara-kvitton.ts).
    hamtaValbaraKvitton(bostadId),
  ]);
  // Topprad med Avbryt och titeln i stallet for flikraden (docs/design.md,
  // "Projektsidorna, ny form"). Flodet ritar den, eftersom stegindikatorn
  // foljer dess steg.
  return (
    <div className="min-h-screen w-full bg-yta-bas">
      <NyttProjektFlode
        bostadId={bostadId}
        upplatelseform={bostad.upplatelseform}
        kvitton={kvitton}
        // Bara ett kvitto som gar att valja – ett id fran en annan bostad
        // finns inte i listan och valjs inte.
        forvalt={kvitton.some((k) => k.id === sok.kvitto) ? (sok.kvitto as string) : null}
        aterTill={tillbaka}
        flerAgare={(await prisma.medlemskap.count({ where: { bostad_id: bostadId } })) > 1}
      />
    </div>
  );
}
