// Registreringens sista steg: fragan om paminnelser (beslutat av Kristoffer
// 2026-12-27). En egen sida och inte ett steg i formularet, eftersom svaret
// kraver en session: den som ska bekrafta sin adress forst har ingen nar
// bostaden sparas, och oversikten leder henne hit nar hon loggat in
// (mejlval.steg3). Visas en gang; lamnar hon den utan att svara
// fragar vi inte igen, och hon slar pa mejlen under Inställningar.

import { redirect } from "next/navigation";
import { lasMejlval, markeraSteg3Visat } from "@/lib/paminnelser/val";
import { kravBostad } from "@/lib/session";
import { Ram } from "../ram";
import { Paminnelsesteg } from "./steg";

export const metadata = { title: "Mejl från Kvittobo" };

export const dynamic = "force-dynamic";

export default async function PaminnelserSida() {
  const { anvandareId } = await kravBostad();
  const val = await lasMejlval(anvandareId);
  if (val.svar !== null) redirect("/");
  if (val.steg3Vantar) await markeraSteg3Visat(anvandareId);
  return (
    <Ram sidofalt="paminnelser">
      <Paminnelsesteg />
    </Ram>
  );
}
