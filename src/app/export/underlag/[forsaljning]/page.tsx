// Underlaget for en forsaljning (docs/design.md, "Fliken Underlag").
// `forsaljning` ar "forsaljning" eller lasarens egen agarperiod for en sald
// andel; nagon annans id ger 404. Efter nedladdningen (?nedladdat=1) visar
// sidan vad filen innehaller.

import { notFound, redirect } from "next/navigation";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { UNDERLAG } from "@/lib/underlag-text";
import { byggUnderlaget, underlagetsKvitton } from "@/lib/underlaget";
import { NedladdatSkarm, UnderlagSkarm } from "../underlagsvy";

export const metadata = { title: UNDERLAG };

export const dynamic = "force-dynamic";

export default async function UnderlagSida({
  params,
  searchParams,
}: {
  params: Promise<{ forsaljning: string }>;
  searchParams: Promise<{ nedladdat?: string }>;
}) {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const { forsaljning } = await params;
  const vy = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
  const slut = forsaljning === "forsaljning";
  const d = vy.deklarationer.find((x) => (slut ? x.slag === "slut" : x.slag === "del" && x.id === forsaljning));
  if (!d) {
    // Forsaljningen ar borttagen: fliken finns inte langre, och en gammal
    // lank leder till oversikten.
    if (slut) redirect("/export");
    notFound();
  }
  if ((await searchParams).nedladdat !== "1") return <UnderlagSkarm vy={vy} d={d} />;
  const antalFiler = await prisma.bilaga.count({
    where: {
      uppladdning_bekraftad: true,
      kostnad: { bostad_id: bostadId, id: { in: underlagetsKvitton(byggUnderlaget(vy, d)) } },
    },
  });
  return <NedladdatSkarm vy={vy} d={d} antalFiler={antalFiler} />;
}
