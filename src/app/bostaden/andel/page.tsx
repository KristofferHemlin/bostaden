// Andelsfragan, fran startsidans kort och fran exportvyns "Ange ägarandelen"
// (docs/design.md, "Ägarandelen frågas från startsidan" och "Ägarandelen
// har inget förval"). Fran exportvyn gar vagen tillbaka dit.

import { Fragehuvud } from "@/components/fragehuvud";
import { nummerUrTillbaka } from "@/lib/fragans-nummer";
import { Skarm } from "@/components/skarm";
import { UPPGIFTENS_TEXT } from "@/lib/bostadsuppgifter";
import { forslagetsBakatlank } from "@/lib/forsaljningsnamn";
import { tolkaTillbaka } from "@/lib/tillbaka";
import { AndelFormular } from "../formular";
import { TILL_OVERSIKTEN, lasFragesidan } from "../sida";

export const metadata = { title: "Ägarandelen" };

export const dynamic = "force-dynamic";

export default async function AndelSida({
  searchParams,
}: {
  searchParams: Promise<{ fran?: string; tillbaka?: string }>;
}) {
  const { bostadId, anvandareId, bostadsnamn, egenAndel } = await lasFragesidan();
  const sok = await searchParams;
  const franExport = sok?.fran === "export";
  // Fran deklarationsforslagets fraga: tillbaka dit efter svaret.
  const tillbaka = franExport ? tolkaTillbaka(sok?.tillbaka) : null;
  const nummer = nummerUrTillbaka(tillbaka);
  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={UPPGIFTENS_TEXT.agarandel.fraga}
      bakLank={franExport ? await forslagetsBakatlank(tillbaka, bostadId, anvandareId) : TILL_OVERSIKTEN}
      huvud={nummer ? <Fragehuvud {...nummer} /> : null}
    >
      <AndelFormular
        forval={egenAndel === null ? "" : String(egenAndel).replace(".", ",")}
        franExport={franExport}
        tillbaka={tillbaka}
      />
    </Skarm>
  );
}
