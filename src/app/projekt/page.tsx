// Projektlistan finns inte langre: hogarna ersatte den 2026-12-21 (beslutat
// av Kristoffer, alternativ A). Adressen leder dit, sa att ett bokmarke inte
// ger 404.

import { redirect } from "next/navigation";
import { HOGARNAS_ADRESS } from "@/lib/hogar";
import { kravBostad } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ProjektlistaSida() {
  await kravBostad();
  redirect(HOGARNAS_ADRESS);
}
