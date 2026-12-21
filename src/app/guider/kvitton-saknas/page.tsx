// Publik guide (src/innehall/guider.ts). Sokbar: star i SOKBARA_SIDOR i
// src/lib/publika-sidor.ts och nas utan inloggning via "/guider" i
// src/lib/oskyddade-sokvagar.ts.

import { GuideSida, guidensMetadata } from "@/components/guide-sida";
import { KVITTON_SAKNAS } from "@/innehall/guider";

export const metadata = guidensMetadata(KVITTON_SAKNAS);

export default function KvittonSaknasSida() {
  return <GuideSida guide={KVITTON_SAKNAS} />;
}
