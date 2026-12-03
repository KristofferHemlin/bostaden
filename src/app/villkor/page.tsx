// Anvandarvillkoren som egen sida (produktspec avsnitt 14, "Användarvillkoren").
// Nas UTAN inloggning – lagd till i OSKYDDADE_PREFIX i
// src/lib/oskyddade-sokvagar.ts – eftersom de godkanns nar kontot skapas och
// maste ga att lasa innan dess. Texten ligger i src/innehall/anvandarvillkor.md.

import { JuridiskText } from "@/components/juridisk-text";

export const metadata = {
  title: "Användarvillkor",
};

export default function VillkorSida() {
  return <JuridiskText fil="anvandarvillkor.md" />;
}
