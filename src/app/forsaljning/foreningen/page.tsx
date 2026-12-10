// Steget Foreningen i forsaljningsflodet (docs/design.md, "Föreningens tal"):
// bara for en bostadsratt, efter andelen och fore deklarationen. En skarm per
// fraga – fonden vid forsaljningen, fonden vid kopet, kapitaltillskotten – och
// en besvarad fraga hoppas over, liksom en hon svarat "Jag vet inte än" pa.

import { redirect } from "next/navigation";
import { Skarm } from "@/components/skarm";
import { bostadHeader } from "@/lib/bostad-header";
import { foreningensFragorBesvarade, hamtaForeningslage } from "@/lib/foreningstal";
import { STEGETS_RUBRIK } from "@/lib/foreningstal-text";
import { nastaSidaIForsaljningen } from "@/lib/forsaljningsflode";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { FondSvar } from "./fond-svar";
import { nastaForeningsfraga, tolkaHoppade } from "./flodet";
import { TillskottLista } from "./tillskott-lista";

export const metadata = { title: STEGETS_RUBRIK };

export const dynamic = "force-dynamic";

export default async function ForeningenSida({
  searchParams,
}: {
  searchParams: Promise<{ hoppade?: string }>;
}) {
  const { bostadId, anvandareId } = await kravBostad();
  const [bostad, lage] = await Promise.all([
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
    hamtaForeningslage(bostadId, anvandareId),
  ]);
  if (bostad.forsaljningsdatum === null) redirect("/forsaljning");
  const sok = await searchParams;
  const hoppade = tolkaHoppade(sok.hoppade);
  const fraga = lage.bostadsratt ? nastaForeningsfraga(foreningensFragorBesvarade(lage), hoppade) : null;
  if (fraga === null) redirect(await nastaSidaIForsaljningen(bostadId, anvandareId, "foreningen"));

  const { bostadsnamn } = bostadHeader(bostad);
  const hoppadeText = hoppade.join(",");
  return (
    <Skarm bostadsnamn={bostadsnamn} rubrik={STEGETS_RUBRIK} bakLank={{ href: "/export", text: "Deklaration" }}>
      {fraga === "kapitaltillskott" ? (
        <TillskottLista
          tillskott={lage.tillskott}
          tilltradesdatum={lage.tilltradesdatum}
          forsaljningsdatum={lage.forsaljningsdatum}
          besvarad={false}
          iFlodet
          hoppade={hoppadeText}
        />
      ) : (
        <FondSvar
          key={fraga}
          vilken={fraga === "fond_kop" ? "kop" : "forsaljning"}
          varde={fraga === "fond_kop" ? lage.inreFondKop : lage.inreFondForsaljning}
          kopteIn={lage.fondKopPa.slag === "kop"}
          hoppade={hoppadeText}
        />
      )}
    </Skarm>
  );
}
