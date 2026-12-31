// Installningssidan (docs/design.md, "Installningssidan"): fem kort i
// lasläge – Dina bostäder (sedan 2026-12-14, "Att lägga till en bostad"),
// Bostaden, Förvärvet, Tillgång, Ditt konto. Sjalva kort- och
// redigeringslogiken ligger i ./kort.tsx (klientkomponent); den har filen
// laser bara ihop data fran databasen. Nas via kugghjulet i navigationen.

import { hamtaAndelar } from "@/lib/andelar";
import { bostadHeader } from "@/lib/bostad-header";
import { sparadDag } from "@/lib/format";
import { lasBostadsfragor } from "@/doman/bostadsfragor";
import { prisma } from "@/lib/prisma";
import { harBostadstips } from "@/lib/bostadstips/lagring";
import { lasMejlval } from "@/lib/paminnelser/val";
import { kravAnvandare, kravBostad } from "@/lib/session";
import { Skarm } from "@/components/skarm";
import { tillbakaFranInstallningar } from "@/lib/installningar-fran";
import { InstallningarKort } from "./kort";
import { hamtaAgarperioder, hamtaMedlemmarnasKop, saljarenAvKopet } from "@/lib/agarperioder";
import { hurAndelenKomText } from "@/lib/agarperioder-text";
import { HOGSTA_ANDELSSUMMA, summeraAndelar } from "@/lib/samagande";

export const metadata = { title: "Inställningar" };

export const dynamic = "force-dynamic";

export default async function InstallningarSida({
  searchParams,
}: {
  searchParams: Promise<{ fran?: string }>;
}) {
  const anvandare = await kravAnvandare();
  const { bostadId, agarandel, bostader } = await kravBostad();
  // Bakatlanken leder till fliken hon kom fran och namnger den – fran
  // oversikten, eller utan ?fran=, visas ingen (src/lib/installningar-fran.ts).
  // Fliken Underlag finns bara nar nagot ar salt.
  const bakLank = tillbakaFranInstallningar(
    (await searchParams).fran,
    bostader.find((b) => b.id === bostadId)?.harForsaljning ?? false,
  );
  const [bostad, andelar, perioder, medlemmarnasKop, antalKvitton, harTips, mejlval] = await Promise.all([
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
    hamtaAndelar(bostadId),
    hamtaAgarperioder(bostadId, anvandare.id),
    hamtaMedlemmarnasKop(bostadId),
    // Alla tillstand – utkast och arkiverade raknas (docs/design.md, "Att
    // lägga till en bostad").
    prisma.kostnad.count({ where: { bostad_id: bostadId } }),
    // Raden som raderar bostadstipsen visas bara nar det finns nagot att
    // radera (docs/design.md, "Bostadstips efter försäljningen").
    harBostadstips(anvandare.id),
    lasMejlval(anvandare.id),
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
  // Raden "Ta bort bostaden för alltid" visas bara nar alla fyra villkoren
  // haller. Den andra bostaden ar den aldsta av hennes ovriga – samma som
  // servern gor aktiv (src/app/bostader/actions.ts).
  const annan = bostader.find((b) => b.id !== bostadId) ?? null;
  const taBort =
    antalKvitton === 0 && andelar.medlemmar.length === 1 && andelar.inbjudningar.length === 0 && annan
      ? { bostadId, adress: bostadsnamn, annan: annan.namn }
      : null;
  const arBostadsratt = bostad.upplatelseform === "bostadsratt";
  // Samma tva tal som kortet Tillgang visar (dela-bostaden.tsx): delad nar
  // nagon mer har bostaden, och summan over taket nar andelarna inte gar ihop.
  const delad = andelar.medlemmar.length > 1 || andelar.inbjudningar.length > 0;
  const andelarGarInteIhop =
    summeraAndelar([...andelar.medlemmar.map((m) => m.andel), ...andelar.inbjudningar.map((i) => i.andel)]) >
    HOGSTA_ANDELSSUMMA;
  // Raden under varje person: hur hon fick sin andel, ur agarperioderna.
  function hurText(anvandareId: string): string {
    const k = medlemmarnasKop.get(anvandareId);
    return hurAndelenKomText(
      k ? { ar: k.ar, saljare: k.saljareId === anvandare.id ? "du" : k.saljareEpost } : null,
    );
  }

  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik="Inställningar"
      // Vilken bostad sidan galler, under rubriken (docs/design.md,
      // "Inställningssidan, ny form").
      rubrikExtra={
        <p className="-mt-1 w-full font-granssnitt text-sm text-text-sekundar" data-galler="">
          {`Gäller ${bostadsnamn}`}
        </p>
      }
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
          sald: bostad.forsaljningsdatum != null,
        }}
        forvarvet={{
          inkopsdatum: sparadDag(bostad.inkopsdatum),
          kopeskillingOren: bostad.kopeskilling,
          kopkostnaderOren: bostad.kopkostnader,
          arBostadsratt,
          agarandelProcent: agarandel,
          bostadsfragor: lasBostadsfragor(bostad),
          kop,
          delad,
          andelarGarInteIhop,
        }}
        tillgang={{
          medlemmar: andelar.medlemmar
            .map((m) => ({ epost: m.epost, du: m.anvandareId === anvandare.id, andel: m.andel }))
            .sort((a, b) => Number(b.du) - Number(a.du)),
          hur: Object.fromEntries(andelar.medlemmar.map((m) => [m.epost, hurText(m.anvandareId)])),
          inbjudningar: andelar.inbjudningar.map((i) => ({
            id: i.id,
            epost: i.epost,
            andel: i.andel,
            franDig: i.inbjudenAv === anvandare.id,
          })),
          // Platshallaren i prisfaltet (docs/design.md, "Steget Bjud in en delägare").
          kopeskillingOren: bostad.kopeskilling === null ? null : Number(bostad.kopeskilling),
          inkopsdatum: sparadDag(bostad.inkopsdatum),
        }}
        bostadsnamn={bostadsnamn}
        saldDatum={bostad.forsaljningsdatum ? sparadDag(bostad.forsaljningsdatum) : null}
        bostader={{ lista: bostader, aktivId: bostadId }}
        taBort={taBort}
        harBostadstips={harTips}
        mejlenPa={mejlval.svar === "ja"}
      />
    </Skarm>
  );
}
