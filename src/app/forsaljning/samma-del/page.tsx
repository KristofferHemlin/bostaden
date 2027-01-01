// Fragan om samma del av bostaden (CLAUDE.md, "Samma byggnadsdel reparerad
// två gånger"). Efter skickfragorna i forsaljningsflodet: hon har da just gatt
// igenom varje atgard med en reparationsdel, en i taget.
//
// Stalls bara nar svaret kan andra ett tal – minst tva atgarder med
// reparationsunderlag kvar efter steg 3, eller en markering som ligger kvar
// pa en av dem (src/doman/samma-del.ts). Annars gar sidan direkt till
// underlaget. Ett tidigare svar fylls i, sa att sidan ocksa ar stallet dar
// svaret andras – nas via Försäljningsuppgifter och fran underlaget.

import { redirect } from "next/navigation";
import { Fragehuvud } from "@/components/fragehuvud";
import { nummerUrTillbaka } from "@/lib/fragans-nummer";
import { Skarm } from "@/components/skarm";
import { bostadHeader } from "@/lib/bostad-header";
import { slutforslagPagar } from "@/lib/deklarationsforslag";
import { prisma } from "@/lib/prisma";
import { FORSALJNINGSSTEG_SIDA } from "@/doman/forsaljningsflode";
import { nastaSidaIForsaljningen } from "@/lib/forsaljningsflode";
import { hamtaSammaDelVy } from "@/lib/samma-del-vy";
import { SAMMA_DEL_RUBRIK } from "@/doman/samma-del";
import { kravBostad } from "@/lib/session";
import { forslagetsBakatlank } from "@/lib/forsaljningsnamn";
import { tolkaTillbaka } from "@/lib/tillbaka";
import { SammaDelFormular } from "./formular";

export const metadata = { title: SAMMA_DEL_RUBRIK };

export const dynamic = "force-dynamic";

export default async function SammaDelSida({
  searchParams,
}: {
  searchParams: Promise<{ tillbaka?: string }>;
}) {
  const { bostadId, anvandareId } = await kravBostad();
  // Fran en rad i en deklarations checklista (src/lib/tillbaka.ts).
  const tillbaka = tolkaTillbaka((await searchParams).tillbaka);

  const bostad = await prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } });
  if (bostad.forsaljningsdatum === null) redirect("/forsaljning");
  // Fragan hor till deklarationsforslaget (CLAUDE.md, "Deklarationsförslaget
  // är ett val"): utan ett ar sidan underlaget.
  if (!(await slutforslagPagar(bostadId, anvandareId))) redirect("/export");
  const { bostadsnamn } = bostadHeader(bostad);

  // Utan bostadsfragorna gar urvalet inte att rakna – de kommer forst i
  // flodet. Kan fragan inte andra ett tal gar sidan till nasta steg.
  const vy = await hamtaSammaDelVy(bostadId, anvandareId);
  if (!vy) redirect(FORSALJNINGSSTEG_SIDA.bostadsfragor);
  if (vy.status === "visas_inte") {
    redirect(tillbaka ?? (await nastaSidaIForsaljningen(bostadId, anvandareId, "samma_del")));
  }

  const nummer = nummerUrTillbaka(tillbaka);
  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={SAMMA_DEL_RUBRIK}
      bakLank={await forslagetsBakatlank(tillbaka, bostadId, anvandareId)}
      huvud={nummer ? <Fragehuvud {...nummer} /> : null}
    >
      <SammaDelFormular
        // Hoppa over gar dit ett svar hade gatt: tillbaka till checklistan hon
        // kom fran, annars nasta steg i forsaljningen – som skickfragans
        // (fyndet fran produktionen 2026-12-07: den gick alltid till /export).
        hoppaOver={tillbaka ?? (await nastaSidaIForsaljningen(bostadId, anvandareId, "samma_del"))}
        kandidater={vy.kandidater}
        besvarad={vy.besvarad}
        andrad={vy.status === "andrad"}
        tillbaka={tillbaka}
      />
    </Skarm>
  );
}
