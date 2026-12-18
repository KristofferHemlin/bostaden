// Steget Bjud in en delägare (docs/design.md, samma rubrik). "Spara
// ägarandelen" leder hit under 100 %, med andelen redan sparad och visad
// overst.
// Ett erbjudande, aldrig ett krav: "Inte nu" lamnar ingenting halvt, och
// kortet pa startsidan kommer inte tillbaka for en utebliven inbjudan.
//
// Nas den utan att erbjudandet galler – andelen ar 100 % eller obesvarad, eller
// nagon annan har redan bostaden – gar sidan vidare dit flodet annars leder.

import { redirect } from "next/navigation";
import { Skarm } from "@/components/skarm";
import { erbjudandetGaller, nastaSidan } from "@/lib/bostadsuppgifter";
import { sparadDag } from "@/lib/format";
import { Inbjudningserbjudande } from "../formular";
import { TILL_OVERSIKTEN, lasFragesidan } from "../sida";

export const metadata = { title: "Bjud in" };

export const dynamic = "force-dynamic";

export default async function BjudInSida({
  searchParams,
}: {
  searchParams: Promise<{ fran?: string }>;
}) {
  const { bostad, bostadsnamn, egenAndel, andraFinns } = await lasFragesidan();
  const franExport = (await searchParams)?.fran === "export";
  const svar = { kopeskilling: bostad.kopeskilling, agarandel: egenAndel };
  // Efter erbjudandet: nasta obesvarade fraga, eller oversikten.
  const dit = franExport ? "/export" : nastaSidan(svar);
  if (egenAndel === null || !erbjudandetGaller(egenAndel, andraFinns)) redirect(dit);

  return (
    // Sidans enda h1 ar stegets rubrik, inne i erbjudandet: den forsvinner
    // med formularet nar inbjudan ar skapad.
    <Skarm
      bostadsnamn={bostadsnamn}
      bakLank={franExport ? { href: "/export", text: "Deklaration" } : TILL_OVERSIKTEN}
      egnaKort
    >
      <Inbjudningserbjudande
        egenAndel={egenAndel}
        dit={dit}
        kopeskillingOren={bostad.kopeskilling === null ? null : Number(bostad.kopeskilling)}
        tilltradesdatum={sparadDag(bostad.tilltradesdatum)}
      />
    </Skarm>
  );
}
