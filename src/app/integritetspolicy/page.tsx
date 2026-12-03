// Integritetspolicyn som egen sida (produktspec avsnitt 14, "Integritetspolicyn").
// Nas UTAN inloggning – lagd till i OSKYDDADE_PREFIX i
// src/lib/oskyddade-sokvagar.ts – sa att den gar att lasa innan kontot skapas.
// Texten ligger i src/innehall/integritetspolicy.md; sidan ritas av
// src/components/juridisk-text.tsx, som anvandarvillkoren delar.

import { JuridiskText } from "@/components/juridisk-text";

export const metadata = {
  title: "Integritetspolicy",
};

export default function IntegritetspolicySida() {
  return <JuridiskText fil="integritetspolicy.md" />;
}
