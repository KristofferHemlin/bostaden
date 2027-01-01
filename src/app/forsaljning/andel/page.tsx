// Bekraftelsen av agarandelen vid forsaljningen (docs/design.md, "Att bjuda in
// en delägare"): "ni har angett 50/50 – stämmer det?". I flodet "Markera som
// såld" efter datum och pris och fore skickfragorna; fran underlaget for den
// som annu inte bekraftat. Fragan stalls den vecka andelen betyder nagot,
// medan kopekontraktet ligger framme.
//
// Den som inte bekraftar stoppas inte: underlaget visar den lagrade andelen
// och sager att den inte ar bekraftad (src/app/export/page.tsx).

import { redirect } from "next/navigation";
import { BekraftaAndel } from "./form";
import { nastaFran } from "./nasta";
import { forslagetsBakatlank } from "@/lib/forsaljningsnamn";
import { tolkaTillbaka } from "@/lib/tillbaka";
import { Fragehuvud } from "@/components/fragehuvud";
import { nummerUrTillbaka } from "@/lib/fragans-nummer";
import { Skarm } from "@/components/skarm";
import { bostadHeader } from "@/lib/bostad-header";
import { hamtaAndelar } from "@/lib/andelar";
import { slutforslagPagar } from "@/lib/deklarationsforslag";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";

export const metadata = { title: "Ägarandelen" };

export const dynamic = "force-dynamic";

export default async function AndelSida({
  searchParams,
}: {
  searchParams: Promise<{ nasta?: string; tillbaka?: string }>;
}) {
  const { bostadId, anvandareId } = await kravBostad();
  const [bostad, andelar] = await Promise.all([
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
    hamtaAndelar(bostadId),
  ]);
  // Steget hor till forsaljningen – innan den finns ar andelen ett utgangsvarde.
  if (bostad.forsaljningsdatum === null) redirect("/forsaljning");
  // Fragan hor till deklarationsforslaget (CLAUDE.md, "Deklarationsförslaget
  // är ett val"): utan ett ar sidan underlaget.
  if (!(await slutforslagPagar(bostadId, anvandareId))) redirect("/export");

  const { bostadsnamn } = bostadHeader(bostad);
  const sok = await searchParams;
  const nasta = nastaFran(sok.nasta);
  const tillbaka = tolkaTillbaka(sok.tillbaka);
  const egen = andelar.medlemmar.find((m) => m.anvandareId === anvandareId);

  const nummer = nummerUrTillbaka(tillbaka);
  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik="Ägarandelen"
      // Utgangen ur flodet, som skickfragorna och samma del (docs/design.md,
      // "Inuti ett flöde heter utgången inte Avbryt alls"). Till 2026-12-08
      // fanns den bara fran underlaget, och steget i flodet saknade en vag ut.
      bakLank={await forslagetsBakatlank(tillbaka, bostadId, anvandareId)}
      huvud={nummer ? <Fragehuvud {...nummer} /> : null}
    >
      <BekraftaAndel
        egenAndel={egen?.andel ?? null}
        // Medlemmarna i den ordning de gick med, den inloggade markerad – fragan
        // namner andelarna i den ordningen ("50/50").
        medlemmar={andelar.medlemmar.map((m) => ({
          epost: m.epost,
          andel: m.andel,
          du: m.anvandareId === anvandareId,
        }))}
        inbjudningar={andelar.inbjudningar.map((i) => ({ epost: i.epost, andel: i.andel }))}
        nasta={nasta}
        tillbaka={tillbaka}
      />
    </Skarm>
  );
}
