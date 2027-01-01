// Markera bostaden som sald (docs/design.md, "Fliken Underlag"): bara dagen
// kopekontraktet skrevs under. Sedan oppnas Underlag. Allt annat – priset,
// skicket, andelen – fragas forst om hon valjer ett deklarationsforslag.
// Ar bostaden redan sald andras datum och pris har.

import type { Metadata } from "next";
import { AngraForsaljningen } from "./angra";
import { ForsaljningForm } from "./form";
import { Meddelanderuta, Skarm } from "@/components/skarm";
import { bostadHeader } from "@/lib/bostad-header";
import { sparadDag } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { forslagetsBakatlank } from "@/lib/forsaljningsnamn";
import { tolkaTillbaka, underlagetsAdress } from "@/lib/tillbaka";
import { OVERSIKT, UNDERLAG } from "@/lib/underlag-text";

export const dynamic = "force-dynamic";

// Sidans titel ar rubriken, som beror pa om bostaden redan ar sald.
export async function generateMetadata(): Promise<Metadata> {
  const { bostadId, anvandareId } = await kravBostad();
  const bostad = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
    select: { forsaljningsdatum: true },
  });
  return {
    title:
      bostad.forsaljningsdatum !== null
        ? "Försäljningsuppgifter"
        : "Markera som såld",
  };
}

export default async function ForsaljningSida({
  searchParams,
}: {
  searchParams: Promise<{ tillbaka?: string }>;
}) {
  const { bostadId, anvandareId } = await kravBostad();
  // Fran en rad i en deklarations checklista (src/lib/tillbaka.ts): dit
  // efter sparandet, och tillbakalanken leder dit.
  const tillbaka = tolkaTillbaka((await searchParams).tillbaka);
  const delad = (await prisma.medlemskap.count({ where: { bostad_id: bostadId } })) > 1;

  const bostad = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
  });
  const { bostadsnamn } = bostadHeader(bostad);

  const redanSald = bostad.forsaljningsdatum !== null;
  const bakLank = tillbaka
    ? await forslagetsBakatlank(tillbaka, bostadId, anvandareId)
    : redanSald
      ? { href: underlagetsAdress({ slag: "slut" }), text: UNDERLAG }
      : { href: "/", text: OVERSIKT };

  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={redanSald ? "Försäljningsuppgifter" : "Markera som såld"}
      bakLank={bakLank}
    >
      {redanSald ? (
        <div className="border-b border-linje p-5">
          <Meddelanderuta>Bostaden är markerad som såld. Här ändrar du datum och pris.</Meddelanderuta>
        </div>
      ) : null}
      {/* Egen nyckel per lage: nar forsaljningen tas bort stannar hon pa sidan,
          och utan nyckeln behaller faltet det borttagna datumet. */}
      <ForsaljningForm
        key={redanSald ? "sald" : "inte-sald"}
        forvaltDatum={
          bostad.forsaljningsdatum ? sparadDag(bostad.forsaljningsdatum) : ""
        }
        forvaltPrisOren={bostad.forsaljningspris}
        redanSald={redanSald}
        tillbaka={tillbaka}
        delad={delad}
      />
      {/* Langst ned, efter det som andras (docs/design.md, "En försäljning
          går att ta bort"). */}
      {redanSald ? <AngraForsaljningen /> : null}
    </Skarm>
  );
}
