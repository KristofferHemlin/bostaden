// Kapitaltillskotten som lista (docs/design.md, "Föreningens tal"), utanfor
// forsaljningsflodet: fran deklarationens checklista, som den leder tillbaka
// till, och fran installningarnas kort Bostaden.

import { redirect } from "next/navigation";
import { Skarm } from "@/components/skarm";
import { kapitaltillskottBesvarat } from "@/doman/foreningstal";
import { bostadHeader } from "@/lib/bostad-header";
import { idagISverige } from "@/lib/datum";
import { hamtaForeningslage } from "@/lib/foreningstal";
import { KORT_TILLSKOTT } from "@/lib/foreningstal-text";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { tolkaTillbaka } from "@/lib/tillbaka";
import { TillskottLista } from "@/app/forsaljning/foreningen/tillskott-lista";

export const metadata = { title: KORT_TILLSKOTT };

export const dynamic = "force-dynamic";

export default async function KapitaltillskottSida({
  searchParams,
}: {
  searchParams: Promise<{ tillbaka?: string; fran?: string }>;
}) {
  const { bostadId, anvandareId } = await kravBostad();
  const [bostad, lage] = await Promise.all([
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
    hamtaForeningslage(bostadId, anvandareId),
  ]);
  if (!lage.bostadsratt) redirect("/installningar");
  const sok = await searchParams;
  const tillbaka = tolkaTillbaka(sok.tillbaka);
  const fran = tillbaka ? null : "installningar";
  const { bostadsnamn } = bostadHeader(bostad);
  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={KORT_TILLSKOTT}
      bakLank={tillbaka ? { href: tillbaka, text: "Deklaration" } : { href: "/installningar", text: "Inställningar" }}
    >
      <TillskottLista
        tillskott={lage.tillskott}
        tilltradesdatum={lage.tilltradesdatum}
        forsaljningsdatum={lage.forsaljningsdatum}
        besvarad={kapitaltillskottBesvarat(lage.komplettTill, lage.forsaljningsdatum ?? idagISverige())}
        iFlodet={false}
        tillbaka={tillbaka}
        fran={fran}
      />
    </Skarm>
  );
}
