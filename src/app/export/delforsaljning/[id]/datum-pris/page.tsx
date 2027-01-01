// Delforsaljningens datum och pris (docs/design.md, "Delförsäljningens datum
// och pris"; CLAUDE.md, beslutat av Kristoffer 2026-12-05). Bara den som
// salde andelen har sidan: `id` ar hennes salde_del-period, och ett id som
// inte ar hennes ger 404 – kopet ar samma uppgift, men kopet andras inte har.

import { notFound } from "next/navigation";
import { Meddelanderuta, Skarm } from "@/components/skarm";
import { hamtaKopare } from "@/lib/agarperioder";
import { bostadHeader } from "@/lib/bostad-header";
import { DATUM_PRIS_RUBRIK, datumPrisIngress } from "@/lib/delforsaljning-andring";
import { formateraBeloppInmatning, sparadDag } from "@/lib/format";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { forslagetsBakatlank } from "@/lib/forsaljningsnamn";
import { tolkaTillbaka, underlagetsAdress } from "@/lib/tillbaka";
import { DatumPrisFormular } from "./formular";

export const metadata = { title: DATUM_PRIS_RUBRIK };

export const dynamic = "force-dynamic";

export default async function DatumPrisSida({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tillbaka?: string }>;
}) {
  const { bostadId, anvandareId } = await kravBostad();
  const { id } = await params;
  const tillbaka = tolkaTillbaka((await searchParams).tillbaka);
  const perioden = await prisma.agarperiod.findFirst({
    where: { id, bostad_id: bostadId, anvandare_id: anvandareId, forvarvssatt: "salde_del" },
    select: { id: true, fran: true, inbjudan_id: true },
  });
  if (!perioden || perioden.inbjudan_id === null) notFound();
  const [kopet, kopare, bostad] = await Promise.all([
    prisma.agarperiod.findFirst({
      where: { bostad_id: bostadId, inbjudan_id: perioden.inbjudan_id, forvarvssatt: "kop" },
      select: { inkopspris: true },
    }),
    hamtaKopare(bostadId, anvandareId),
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
  ]);
  const { bostadsnamn } = bostadHeader(bostad);
  const pris = kopet?.inkopspris == null ? "" : formateraBeloppInmatning(String(kopet.inkopspris / 100n));

  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={DATUM_PRIS_RUBRIK}
      bakLank={await forslagetsBakatlank(tillbaka ?? underlagetsAdress({ slag: "del", id: perioden.id }), bostadId, anvandareId)}
    >
      <div className="border-b border-linje p-5">
        <Meddelanderuta>{datumPrisIngress(kopare.get(perioden.id) ?? null)}</Meddelanderuta>
      </div>
      <DatumPrisFormular periodId={perioden.id} datum={sparadDag(perioden.fran)} pris={pris} tillbaka={tillbaka} />
    </Skarm>
  );
}
