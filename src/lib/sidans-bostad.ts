// Har den aktiva bostaden bytts i en annan flik sedan formularet visades?
// Ett formular som skriver pa den aktiva bostaden sager vilken bostad det
// visades for (src/components/sidans-bostad.tsx), och servern avvisar i
// stallet for att spara pa den andra. Saknas faltet ar sidan laddad fore
// 2027-01-01, och da galler den aktiva.

import { BYTT_BOSTAD } from "@/lib/underlag-text";

export const SIDANS_BOSTAD = "sidans_bostad";

export function bytBostadFel(formData: FormData, aktivBostadId: string): string | null {
  const sidans = formData.get(SIDANS_BOSTAD);
  return typeof sidans === "string" && sidans !== "" && sidans !== aktivBostadId ? BYTT_BOSTAD : null;
}
