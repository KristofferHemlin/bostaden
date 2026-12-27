// Frågor om bostaden (produktspec 4.1; docs/design.md, Exportvyn). Samma två
// frågor och samma lydelser från alla tre ingångarna: försäljningsflödet, där
// de ställs först av allt, underlaget, som väntar på svaren också under
// ägandet, och direkt efter ägarandelen. Sidan heter inte försäljning – en sida som heter så och frågar den
// som inte sålt säger fel sak om varför den finns.
//
// Redan givna svar visas som valda, så att sidan också går att använda för att
// rätta dem.

import { BostadsfragorFormular } from "@/components/bostadsfragor-formular";
import { Skarm } from "@/components/skarm";
import { lasBostadsfragor } from "@/doman/bostadsfragor";
import { bostadHeader } from "@/lib/bostad-header";
import { prisma } from "@/lib/prisma";
import { tolkaTillbaka } from "@/lib/tillbaka";
import { DEKLARATION_RUBRIK, delforsaljningensRubrik, slutforsaljningRubrik } from "@/lib/deklaration-text";
import { sparadDag } from "@/lib/format";
import { kravBostad } from "@/lib/session";
import { TILL_OVERSIKTEN } from "../sida";
import { nastaEfterProjekt } from "@/lib/fragor-efter-projekt";
import { arGiltigtId } from "@/lib/giltigt-id";
import { sparaFragorOmBostaden } from "./actions";

export const metadata = { title: "Frågor om bostaden" };

export const dynamic = "force-dynamic";

export default async function FragorOmBostadenSida({
  searchParams,
}: {
  searchParams: Promise<{ fran?: string; projekt?: string; tillbaka?: string }>;
}) {
  const { bostadId } = await kravBostad();
  const sok = await searchParams;
  const bostad = await prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } });
  const { bostadsnamn } = bostadHeader(bostad);
  const fran = sok?.fran;
  const franExport = fran === "export";
  // Fran en rad i en deklarations checklista: tillbaka dit, inte till listan
  // (docs/design.md, Deklarationsresan, 2026-12-05).
  const tillbaka = franExport ? tolkaTillbaka(sok?.tillbaka) : null;
  // Direkt efter agarandelen pa startsidan (docs/design.md, "Att de följer på
  // ägarandelen"): vagen tillbaka – och vidare efter svaret – ar oversikten,
  // dit andelsfragan annars hade lett. Andelen ar redan sparad, sa att ga
  // darifran ar att kliva ur kedjan, inte att tappa nagot.
  const franAndel = fran === "andel";
  // Efter ett projekt med ett byte (CLAUDE.md, Skickskalan, 2026-12-03):
  // tillbaka till projektlistan, och efter svaret dit sparandet annars hade
  // lett – projektets sida nar det andrades. Ett id som inte ar ett av
  // bostadens projekt ger listan.
  const franProjekt = fran === "projekt";
  // Tillbakalanken bar namnet pa deklarationen hon kom fran, "Försäljningen
  // {år}" eller "Delförsäljningen {år}" (beslutat av Kristoffer 2026-12-27;
  // till dess "Deklaration", fast den ledde till forsaljningen).
  const delId = tillbaka?.match(/^\/export\/(?:delforsaljning|svara)\/([0-9a-f-]{36})/)?.[1] ?? null;
  const delStart = delId
    ? (await prisma.agarperiod.findFirst({ where: { id: delId, bostad_id: bostadId }, select: { fran: true } }))?.fran
    : null;
  const deklarationensNamn = delStart
    ? delforsaljningensRubrik(Number(sparadDag(delStart).slice(0, 4)))
    : bostad.forsaljningsdatum && tillbaka && !delId
      ? slutforsaljningRubrik(Number(sparadDag(bostad.forsaljningsdatum).slice(0, 4)))
      : DEKLARATION_RUBRIK;
  const projektId =
    franProjekt && sok?.projekt && arGiltigtId(sok.projekt)
      ? ((
          await prisma.projekt.findFirst({
            where: { id: sok.projekt, bostad_id: bostadId },
            select: { id: true },
          })
        )?.id ?? null)
      : null;

  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik="Frågor om bostaden"
      bakLank={
        franAndel
          ? TILL_OVERSIKTEN
          : franProjekt
            ? { href: "/kostnad", text: "Kvitton" }
            : { href: tillbaka ?? "/export", text: deklarationensNamn }
      }
    >
      <BostadsfragorFormular
        action={sparaFragorOmBostaden}
        nasta={
          franExport
            ? (tillbaka ?? "export")
            : franAndel
              ? "oversikt"
              : franProjekt
                ? nastaEfterProjekt(projektId)
                : undefined
        }
        givna={lasBostadsfragor(bostad)}
      />
    </Skarm>
  );
}
