"use client";

// Bjud in fran Installningar (docs/design.md, "Bjud in från Inställningar";
// beslutat av Kristoffer 2026-12-18). Samma formular som steget Bjud in en
// delägare, med den egna andelen som falt, kortet overst som foljer falten,
// och Avbryt och Klar tillbaka till installningarna.

import { useRouter } from "next/navigation";
import { Andelskort, InbjudanRubrik } from "@/app/bostaden/formular";
import { BJUD_IN_KNAPP, DIN_ANDEL, SkapaInbjudan } from "@/app/installningar/dela-bostaden";

export function BjudInFranInstallningar({
  egenAndel,
  andra,
  kopeskillingOren,
  tilltradesdatum,
}: {
  /** Andelen ur Förvärvet; null nar den inte ar angiven – faltet borjar tomt. */
  egenAndel: number | null;
  /** De andra medlemmarna och de vantande inbjudningarna, med sina andelar:
   *  en rad var i kortet, och andelarna i Resten och i rutan over 100 %. */
  andra: { epost: string; andel: number | null }[];
  kopeskillingOren: number | null;
  tilltradesdatum: string | null;
}) {
  const router = useRouter();
  const fler = andra.length > 0;
  return (
    <SkapaInbjudan
      egenAndel={egenAndel}
      ovriga={andra.map((a) => a.andel)}
      egenAndelFalt
      flerDelagare={fler}
      avbrytText="Avbryt"
      kopeskillingOren={kopeskillingOren}
      tilltradesdatum={tilltradesdatum}
      kort={(a) => (
        <Andelskort egen={a.egen} inbjuden={a.inbjuden} ovriga={a.ovriga} andra={andra} text={DIN_ANDEL} />
      )}
      ovanfor={<InbjudanRubrik rubrik={BJUD_IN_KNAPP} alla={fler} />}
      onKlar={() => router.push("/installningar")}
    />
  );
}
