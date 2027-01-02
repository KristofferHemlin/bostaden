// Bekraftelseraden efter att ett nytt kvitto sparats (docs/design.md,
// "Kvittosidorna, ny form"): pa sidan hon kom ifran, i samma form som
// oversiktens bekraftelse. "Kvittot är sparat." foljt av vad det gallde och
// beloppet, en lank till kvittot och ett kryss som stanger raden.
//
// Sidan slar upp kvittot har och ritar raden sjalv (SparatKvittoRad), sa att
// ingen asynkron komponent hamnar i tradet. Kvittot slas upp i den inloggades
// bostader; ett id som inte finns dar ger ingen rad alls.
//
// Bytte hon bostad i en annan flik medan hon fyllde i kvittot sparas det i den
// bostad formularet visades for, men hon kommer till den som ar oppen nu. Da
// sager raden vilken bostad kvittot ligger i, utan lank: kvittots sida finns
// bara i den oppna bostaden (docs/design.md, "Tillbaka dit hon kom ifrån").

import { prisma } from "@/lib/prisma";
import { bostadHeader } from "@/lib/bostad-header";
import { formateraKronor } from "@/lib/format";
import { arGiltigtId } from "@/lib/giltigt-id";

export interface SparatKvittoVy {
  /** null nar kvittot ligger i en annan bostad an den oppna. */
  href: string | null;
  /** Bostaden kvittot ligger i, nar det inte ar den oppna. */
  annanBostad: string | null;
  vad: string;
  belopp: string;
}

export async function hamtaSparatKvitto(
  kostnadId: string | undefined,
  bostadId: string,
  anvandareId: string,
): Promise<SparatKvittoVy | null> {
  if (!kostnadId || !arGiltigtId(kostnadId)) return null;
  const k = await prisma.kostnad.findFirst({
    where: { id: kostnadId, bostad: { medlemskap: { some: { anvandare_id: anvandareId } } } },
    select: {
      id: true,
      bostad_id: true,
      bostad: { select: { adress: true, upplatelseform: true } },
      anteckning: true, leverantor: true, totalbelopp: true,
    },
  });
  if (!k || k.totalbelopp === null) return null;
  const iDenOppna = k.bostad_id === bostadId;
  return {
    href: iDenOppna ? `/kostnad/${k.id}` : null,
    annanBostad: iDenOppna ? null : bostadHeader(k.bostad).bostadsnamn,
    vad: k.anteckning?.trim() || k.leverantor?.trim() || "Kvitto",
    belopp: formateraKronor(k.totalbelopp),
  };
}
