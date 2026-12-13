// Bekraftelseraden efter att ett nytt kvitto sparats (docs/design.md,
// "Kvittosidorna, ny form"): pa sidan hon kom ifran, i samma form som
// oversiktens bekraftelse. "Kvittot är sparat." foljt av vad det gallde och
// beloppet, en lank till kvittot och ett kryss som stanger raden.
//
// Sidan slar upp kvittot har och ritar raden sjalv (SparatKvittoRad), sa att
// ingen asynkron komponent hamnar i tradet. Kvittot slas upp i den inloggades
// bostad; ett id som inte finns dar ger ingen rad alls.

import { prisma } from "@/lib/prisma";
import { formateraKronor } from "@/lib/format";
import { arGiltigtId } from "@/lib/giltigt-id";

export interface SparatKvittoVy {
  href: string;
  vad: string;
  belopp: string;
}

export async function hamtaSparatKvitto(
  kostnadId: string | undefined,
  bostadId: string,
): Promise<SparatKvittoVy | null> {
  if (!kostnadId || !arGiltigtId(kostnadId)) return null;
  const k = await prisma.kostnad.findFirst({
    where: { id: kostnadId, bostad_id: bostadId },
    select: { id: true, anteckning: true, leverantor: true, totalbelopp: true },
  });
  if (!k || k.totalbelopp === null) return null;
  return {
    href: `/kostnad/${k.id}`,
    vad: k.anteckning?.trim() || k.leverantor?.trim() || "Kvitto",
    belopp: formateraKronor(k.totalbelopp),
  };
}
