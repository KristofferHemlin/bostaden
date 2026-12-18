// Bjud in fran Installningar (docs/design.md, "Bjud in från Inställningar";
// beslutat av Kristoffer 2026-12-18): en egen sida i samma form som steget
// Bjud in en delägare. Nas fran knappen i kortet Tillgang.
//
// Sidan skickar aldrig vidare for att nagon annan redan har bostaden eller en
// inbjudan finns: efter Skapa inbjudan revalideras sidan, och den visar da
// koden for inbjudan hon just skapade.

import { Skarm } from "@/components/skarm";
import { hamtaAndelar } from "@/lib/andelar";
import { bostadHeader } from "@/lib/bostad-header";
import { sparadDag } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { BjudInFranInstallningar } from "./formular";

export const metadata = { title: "Bjud in" };

export const dynamic = "force-dynamic";

export default async function BjudInFranInstallningarSida() {
  const { bostadId, anvandareId } = await kravBostad();
  const [bostad, andelar] = await Promise.all([
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
    hamtaAndelar(bostadId),
  ]);
  const egen = andelar.medlemmar.find((m) => m.anvandareId === anvandareId);
  // Ovriga medlemmar och vantande inbjudningar raknas in i Resten och i
  // rutan over 100 %, som i kortet Tillgang.
  // En rad var i kortet overst (docs/design.md, "När bostaden redan har
  // andra delägare"), i kortet Tillgangs ordning.
  const andra = [
    ...andelar.medlemmar
      .filter((m) => m.anvandareId !== anvandareId)
      .map((m) => ({ epost: m.epost, andel: m.andel })),
    ...andelar.inbjudningar.map((i) => ({ epost: i.epost, andel: i.andel })),
  ];

  return (
    // Sidans enda h1 ar rubriken, inne i formularet: den forsvinner med det
    // nar inbjudan ar skapad.
    <Skarm
      bostadsnamn={bostadHeader(bostad).bostadsnamn}
      bakLank={{ href: "/installningar", text: "Inställningar" }}
      egnaKort
    >
      <BjudInFranInstallningar
        egenAndel={egen?.andel ?? null}
        andra={andra}
        kopeskillingOren={bostad.kopeskilling === null ? null : Number(bostad.kopeskilling)}
        tilltradesdatum={sparadDag(bostad.tilltradesdatum)}
      />
    </Skarm>
  );
}
