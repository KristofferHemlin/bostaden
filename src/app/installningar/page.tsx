// Installningssidan (docs/design.md, "Installningssidan"): fyra kort i
// lasläge – Bostaden, Förvärvet, Tillgång, Ditt konto. Sjalva kort- och
// redigeringslogiken ligger i ./kort.tsx (klientkomponent); den har filen
// laser bara ihop data fran databasen. Nas via kugghjulet i navigationen.

import { hamtaAndelar } from "@/lib/andelar";
import { bostadHeader } from "@/lib/bostad-header";
import { sparadDag } from "@/lib/format";
import { lasBostadsfragor } from "@/doman/bostadsfragor";
import { prisma } from "@/lib/prisma";
import { kravAnvandare, kravBostad } from "@/lib/session";
import { Skarm } from "@/components/skarm";
import { tillbakaFranInstallningar } from "@/lib/installningar-fran";
import { InstallningarKort } from "./kort";
import { hamtaAgarperioder, saljarenAvKopet } from "@/lib/agarperioder";

export const metadata = { title: "Inställningar" };

export const dynamic = "force-dynamic";

export default async function InstallningarSida({
  searchParams,
}: {
  searchParams: Promise<{ fran?: string }>;
}) {
  // Bakatlanken leder till fliken hon kom fran och namnger den – fran
  // oversikten, eller utan ?fran=, visas ingen (src/lib/installningar-fran.ts).
  const bakLank = tillbakaFranInstallningar((await searchParams).fran);
  const anvandare = await kravAnvandare();
  const { bostadId, agarandel } = await kravBostad();
  const [bostad, andelar, perioder, tillskott] = await Promise.all([
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
    hamtaAndelar(bostadId),
    hamtaAgarperioder(bostadId, anvandare.id),
    prisma.kapitaltillskott.findMany({ where: { bostad_id: bostadId }, select: { belopp: true } }),
  ]);
  // Den som kopt in sig: hennes kop ar den forsta perioden, och den enda
  // kopperiod en inbjudan ger (docs/design.md, "Den som köpt in sig ser sitt
  // eget köp först", 2026-12-05).
  const forsta = perioder[0];
  const kop =
    forsta?.forvarvssatt === "kop" && forsta.id
      ? {
          datum: forsta.fran,
          prisOren: forsta.inkopspris,
          kopkostnaderOren: forsta.kopkostnader ?? null,
          saljare: await saljarenAvKopet(forsta.id),
        }
      : null;
  const { bostadsnamn } = bostadHeader(bostad);
  const arBostadsratt = bostad.upplatelseform === "bostadsratt";

  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik="Inställningar"
      bakLank={bakLank}
      egnaKort
    >
      <InstallningarKort
        bostaden={{
          adress: bostad.adress ?? "",
          ort: bostad.ort ?? "",
          platsId: bostad.place_id ?? "",
          lat: bostad.latitud != null ? bostad.latitud.toString() : "",
          lng: bostad.longitud != null ? bostad.longitud.toString() : "",
          upplatelseform: bostad.upplatelseform,
          identifiering: bostad.identifiering ?? "",
          // Med decimalkomma, som hon skriver den: 72,5 – inte 72.5.
          storlek: bostad.storlek != null ? bostad.storlek.toString().replace(".", ",") : "",
          kapitaltillskott: arBostadsratt
            ? {
                antal: tillskott.length,
                summa: tillskott.reduce((a, t) => a + Number(t.belopp), 0),
                besvarad: bostad.kapitaltillskott_komplett_till != null,
              }
            : null,
          sald: bostad.forsaljningsdatum != null,
        }}
        forvarvet={{
          tilltradesdatum: sparadDag(bostad.tilltradesdatum),
          kopeskillingOren: bostad.kopeskilling,
          kopkostnaderOren: bostad.kopkostnader,
          arBostadsratt,
          agarandelProcent: agarandel,
          bostadsfragor: lasBostadsfragor(bostad),
          inreFondKop: arBostadsratt
            ? { oren: forsta?.forvarvssatt === "kop" && forsta.id ? (forsta.inre_fond_kop ?? null) : bostad.inre_fond_kop === null ? null : Number(bostad.inre_fond_kop) }
            : null,
          kop,
        }}
        tillgang={{
          medlemmar: andelar.medlemmar
            .map((m) => ({ epost: m.epost, du: m.anvandareId === anvandare.id, andel: m.andel }))
            .sort((a, b) => Number(b.du) - Number(a.du)),
          inbjudningar: andelar.inbjudningar.map((i) => ({
            id: i.id,
            epost: i.epost,
            andel: i.andel,
            franDig: i.inbjudenAv === anvandare.id,
          })),
        }}
        bostadsnamn={bostadsnamn}
      />
    </Skarm>
  );
}
