// Steg 7: markera bostaden som sald med datum och pris. Exporten (/export)
// kraver att detta ar gjort. Flodet ar identiskt for bostadsratt och fastighet.
//
// Skickfragan per reparation (fraga 7, skick_forsaljning) satts inte har –
// har satts bara sjalva forsaljningsdatumet och priset. Actionen redirectar
// till /forsaljning/skick, som staller fragan for varje atgard som behover
// den (produktspec 4.1, CLAUDE.md "Vid markering som sald").

import type { Metadata } from "next";
import { AngraForsaljningen } from "./angra";
import { ForsaljningForm } from "./form";
import { Meddelanderuta, Skarm } from "@/components/skarm";
import { bostadHeader } from "@/lib/bostad-header";
import { sparadDag } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { deklarationensAdress, tolkaTillbaka } from "@/lib/tillbaka";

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
  const { bostadId } = await kravBostad();
  // Fran en rad i en deklarations checklista (src/lib/tillbaka.ts): dit
  // efter sparandet, och tillbakalanken leder dit.
  const tillbaka = tolkaTillbaka((await searchParams).tillbaka);
  const delad = (await prisma.medlemskap.count({ where: { bostad_id: bostadId } })) > 1;

  const bostad = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
  });
  const { bostadsnamn } = bostadHeader(bostad);

  const redanSald = bostad.forsaljningsdatum !== null;
  // Andrade uppgifter leder tillbaka till deklarationen (docs/design.md,
  // "Ändrade försäljningsuppgifter leder tillbaka till deklarationen",
  // Kristoffer 2026-12-12), och rutan lovar bara datum och pris.
  // En osald bostad nas fran Deklaration och Oversikt, bada flikar: ingen
  // tillbakalank, eftersom flikraden alltid ligger inom rackhall
  // (docs/design.md, Navigation; fynd 11 i testrundan 2026-12-21).
  const bakLank = tillbaka
    ? { href: tillbaka, text: "Deklaration" }
    : redanSald
      ? { href: deklarationensAdress({ slag: "slut" }), text: "Deklaration" }
      : undefined;

  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={redanSald ? "Försäljningsuppgifter" : "Markera som såld"}
      bakLank={bakLank}
    >
      <div className="border-b border-linje p-5">
        <Meddelanderuta>
          {redanSald
            ? "Bostaden är markerad som såld. Här ändrar du datum och pris."
            : "När bostaden är såld kan du hämta deklarationsunderlaget."}
        </Meddelanderuta>
      </div>
      <ForsaljningForm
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
