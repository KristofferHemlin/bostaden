// "Ändra" vid raden Gjort förut pa arbetets sida (docs/design.md, "Frågan om
// samma del i sorteringen"): samma fraga som i sorteringen, med svaret
// ifyllt, och tillbaka till arbetets sida.

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SammaDelAndraForm } from "./form";
import { Skarm } from "@/components/skarm";
import { projektnamnKarta } from "@/doman/genomgang";
import { bostadHeader } from "@/lib/bostad-header";
import { arGiltigtId } from "@/lib/giltigt-id";
import { prisma } from "@/lib/prisma";
import { kvittoDag } from "@/lib/projektar";
import { sorteringensKandidater } from "@/lib/samma-del-sortering";
import { sparadDag } from "@/lib/format";
import { kravBostad } from "@/lib/session";
import { GJORT_FORUT } from "@/doman/samma-del";

export const metadata: Metadata = { title: GJORT_FORUT };

export const dynamic = "force-dynamic";

export default async function SammaDelAndraSida({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!arGiltigtId(id)) notFound();
  const { bostadId, anvandareId } = await kravBostad();

  const [projekt, bostad, kostnadRader, medlemskap] = await Promise.all([
    prisma.projekt.findFirst({ where: { id, bostad_id: bostadId } }),
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
    prisma.kostnad.findMany({
      where: { bostad_id: bostadId },
      include: { rader: { include: { fordelningar: true } } },
    }),
    prisma.medlemskap.findFirst({
      where: { bostad_id: bostadId, anvandare_id: anvandareId },
      select: { samma_del_besvarad_for: true },
    }),
  ]);
  if (!projekt || projekt.atgardstyp !== "utbytt") notFound();

  const kandidater = await sorteringensKandidater(bostadId, anvandareId, { utom: id });
  const egna = kostnadRader.filter((k) => k.rader.some((r) => r.fordelningar.some((f) => f.projekt_id === id)));
  const datum = egna.map(kvittoDag);
  const nyttSenast =
    datum.length === 0 || datum.some((d) => d === null)
      ? null
      : datum.map((d) => sparadDag(d as Date)).reduce((m, d) => (d > m ? d : m));

  // Svaret som det star: de arbeten det har gjorde om, eller arbetet som
  // gjorde om det har.
  const ersatter = kandidater.map((k) => k.id);
  const lankade = await prisma.projekt.findMany({
    where: { bostad_id: bostadId, id: { in: ersatter }, gjordes_om_i: id, tidigare_gang_samma_del: true },
    select: { id: true },
  });
  const valda = [
    ...lankade.map((p) => p.id),
    ...(projekt.tidigare_gang_samma_del && projekt.gjordes_om_i && ersatter.includes(projekt.gjordes_om_i)
      ? [projekt.gjordes_om_i]
      : []),
  ];
  const besvarad = (medlemskap?.samma_del_besvarad_for ?? []).includes(id);
  const svar = valda.length > 0 ? ("ja" as const) : besvarad ? ("nej" as const) : ("" as const);

  return (
    <Skarm
      bostadsnamn={bostadHeader(bostad).bostadsnamn}
      rubrik={GJORT_FORUT}
      bakLank={{ href: `/projekt/${id}`, text: projektnamnKarta([projekt], kostnadRader).get(id) ?? projekt.namn }}
    >
      <SammaDelAndraForm
        projektId={id}
        kandidater={kandidater}
        nyttSenast={nyttSenast}
        initial={{ svar, valda, senast: null }}
      />
    </Skarm>
  );
}
