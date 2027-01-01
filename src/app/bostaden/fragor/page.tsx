// Frågor om bostaden (produktspec 4.1; docs/design.md, Exportvyn). Samma två
// frågor och samma lydelser från alla tre ingångarna: försäljningsflödet, där
// de ställs först av allt, underlaget, som väntar på svaren också under
// ägandet, och direkt efter ägarandelen. Sidan heter inte försäljning – en sida som heter så och frågar den
// som inte sålt säger fel sak om varför den finns.
//
// Redan givna svar visas som valda, så att sidan också går att använda för att
// rätta dem.

import { redirect } from "next/navigation";
import { BostadsfragorFormular } from "@/components/bostadsfragor-formular";
import { Fragehuvud } from "@/components/fragehuvud";
import { nummerUrTillbaka } from "@/lib/fragans-nummer";
import { Skarm } from "@/components/skarm";
import { lasBostadsfragor } from "@/doman/bostadsfragor";
import { bostadHeader } from "@/lib/bostad-header";
import { forslagPagar } from "@/lib/deklarationsforslag";
import { prisma } from "@/lib/prisma";
import { forslagetsBakatlank } from "@/lib/forsaljningsnamn";
import { tolkaTillbaka } from "@/lib/tillbaka";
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
  const { bostadId, anvandareId } = await kravBostad();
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
  const projektId =
    franProjekt && sok?.projekt && arGiltigtId(sok.projekt)
      ? ((
          await prisma.projekt.findFirst({
            where: { id: sok.projekt, bostad_id: bostadId },
            select: { id: true },
          })
        )?.id ?? null)
      : null;
  // Fragan hor till deklarationsforslaget (CLAUDE.md, "Deklarationsförslaget
  // är ett val"): utan ett leder sidan dit hon annars hade kommit.
  if (!(await forslagPagar(bostadId, anvandareId))) {
    redirect(projektId ? `/projekt/${projektId}` : franProjekt ? "/kostnad" : franAndel ? "/" : "/export");
  }

  const nummer = nummerUrTillbaka(tillbaka);
  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik="Frågor om bostaden"
      bakLank={
        franAndel
          ? TILL_OVERSIKTEN
          : franProjekt
            ? { href: "/kostnad", text: "Kvitton" }
            : await forslagetsBakatlank(tillbaka, bostadId, anvandareId)
      }
      huvud={nummer ? <Fragehuvud {...nummer} /> : null}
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
