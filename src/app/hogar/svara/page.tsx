// Svaren for de valda kvittona (./hog-flode.tsx). Valet kommer ur adressen,
// `k` en gang per kvitto. Bara kvitton i bostaden som annu inte ligger i en
// hog godtas – ett id fran en annan bostad finns inte i listan och valjs
// inte. Ar inget kvar leder sidan tillbaka till listan.

import { redirect } from "next/navigation";
import { HogFlode } from "./hog-flode";
import { HOGARNAS_ADRESS, SORTERA_KVITTON, namnForHog, namnkallor, tolkaHogarnasAdress, tolkaHogflodetsRetur } from "@/lib/hogar";
import { delaUppAdress } from "@/lib/dela-upp";
import { tolkaKvittoval } from "@/lib/kvittoval";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { Fragehuvud } from "@/components/fragehuvud";
import { tillbakansNamn } from "@/lib/forsaljningsnamn";
import { nummerUrTillbaka } from "@/lib/fragans-nummer";
import { Skarm } from "@/components/skarm";
import { bostadHeader } from "@/lib/bostad-header";
import { hamtaSorteringsurval } from "@/lib/deklarationsforslag";
import { lasarensKopstillfalle } from "@/lib/skick-vid-kop";
import { bakatFranFragan, tolkaTillbaka } from "@/lib/tillbaka";
import { hamtaValbaraKvitton, urvaletGaller } from "@/lib/valbara-kvitton";
import { nyaKvittonasSenaste, sorteringensKandidater } from "@/lib/samma-del-sortering";

export const metadata = { title: "Sortera kvitton" };

export const dynamic = "force-dynamic";

export default async function SvaraForHogSida({
  searchParams,
}: {
  searchParams: Promise<{ k?: string | string[]; d?: string; tillbaka?: string }>;
}) {
  const { bostadId, anvandareId } = await kravBostad();
  // Sorteringen finns bara i ett deklarationsforslag (CLAUDE.md, 2026-12-31).
  const sorteringsurval = await hamtaSorteringsurval(bostadId, anvandareId);
  if (sorteringsurval === null) redirect("/export");
  const sok = await searchParams;
  const { kostnadIder, delar } = tolkaKvittoval(Array.isArray(sok.k) ? sok.k : sok.k ? [sok.k] : []);
  const [galler, kvitton, kop, bostad] = await Promise.all([
    // Aldrig ett kvitto fran fore hennes kop, eller efter andelen hon salde.
    urvaletGaller(bostadId, kostnadIder, sorteringsurval),
    hamtaValbaraKvitton(bostadId),
    lasarensKopstillfalle(bostadId, anvandareId),
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
  ]);
  // Ett kvitto utan del i adressen ar hela kvittot; ar det delat ar det alla
  // delar som aterstar.
  const urval = kvitton.filter((k) => galler.has(k.kostnadId) && (delar(k.kostnadId)?.has(k.id.split(".")[1]) ?? true));
  // `tillbaka` deklarationens fragor, nar hon kom fran en fraga om kvittot
  // (Kristoffer 2026-12-27); `d` en delforsaljnings id; `tillbaka` kvittots
  // sida, nar hon borjade dar. Allt annat ger hogarna.
  const hogarna =
    tolkaTillbaka(sok.tillbaka) ??
    (typeof sok.d === "string" ? tolkaHogarnasAdress(`${HOGARNAS_ADRESS}/${sok.d}`) : null) ??
    tolkaHogflodetsRetur(sok.tillbaka) ??
    HOGARNAS_ADRESS;
  if (urval.length === 0) redirect(hogarna);
  // Stäng leder till deklarationen, inte till fragan i taget: den oppnar
  // sorteringen igen sa lange fragan ar obesvarad (fynd 2, testrundan
  // 2026-12-27). Ett sparat svar leder fortfarande till fragan i taget.
  const stang = bakatFranFragan(hogarna);
  const stangText = stang.startsWith("/kostnad/") ? "Kvittot" : await tillbakansNamn(stang, bostadId, anvandareId);
  // Namnet som sparas om hon inte byter det: samma kvitton, i samma ordning,
  // som sparandet (./actions.ts, laggIHog).
  const namnKallor = await prisma.kostnad.findMany({
    where: { id: { in: urval.map((k) => k.kostnadId) }, bostad_id: bostadId },
    select: {
      id: true,
      anteckning: true,
      leverantor: true,
      totalbelopp: true,
      rader: { select: { id: true, artikel: true, belopp: true } },
    },
  });
  // Dela upp finns bara nar hon svarar for ett enda kvitto som inte redan ar
  // delat eller delvis i ett arbete (docs/design.md, "En faktura för flera
  // arbeten").
  const enda = urval.length === 1 && urval[0].id === urval[0].kostnadId ? urval[0].kostnadId : null;
  const valdaDelar = tolkaKvittoval(urval.map((k) => k.id));
  // Fragan om samma del (CLAUDE.md, "Beslutet: en fråga när arbetet
  // sorteras", 2026-12-29).
  const [kandidater, nyttSenast] = await Promise.all([
    sorteringensKandidater(bostadId, anvandareId),
    nyaKvittonasSenaste(bostadId, valdaDelar.kostnadIder),
  ]);
  const nummer = nummerUrTillbaka(hogarna);
  return (
    <Skarm bostadsnamn={bostadHeader(bostad).bostadsnamn} bakLank={{ href: stang, text: stangText }}
      huvud={nummer ? <Fragehuvud {...nummer} /> : null}
      egnaKort
    >
      <h1 className="sr-only">{SORTERA_KVITTON}</h1>
      <HogFlode kvitton={urval} kop={kop} hogarna={hogarna} namnForslag={namnForHog(namnkallor(namnKallor, valdaDelar.delar))}
        delaUpp={enda ? delaUppAdress(enda, hogarna) : null}
        upplatelseform={bostad.upplatelseform}
        sammaDel={{ kandidater, nyttSenast }}
      />
    </Skarm>
  );
}
