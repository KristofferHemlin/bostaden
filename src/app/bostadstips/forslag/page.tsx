// Forslagssidan (docs/design.md, "Bostadstips efter försäljningen", beslutat
// 2026-12-16): ett kort som sammanfattar sokningen, tre sekundarknappar – en
// per sajt – och "Ändra svaren". Ingen orange knapp: ingen av sajterna ar den
// ratta.
//
// Sokningen kommer ur adressen, och utan den ur hennes sparade svar. Knapparna
// leder till /bostadstips/till/[sajt], som sparar klicket och skickar vidare
// till lanken som raknas fram i src/lib/bostadstips/lankar.ts. De oppnas med
// rel="noopener noreferrer", sa att ingen hanvisning foljer med. Saknas en
// sokning hor hon hemma i fragorna.

import Link from "next/link";
import { redirect } from "next/navigation";
import { Kort, SEKUNDARKNAPP_KLASS, Skarm } from "@/components/skarm";
import { bostadHeader } from "@/lib/bostad-header";
import { lasSparadSokning, sparaSteget } from "@/lib/bostadstips/lagring";
import {
  ANDRA_SVAREN,
  FORSLAG_RUBRIK,
  KNAPP_BONEO,
  KNAPP_BOOLI,
  KNAPP_HEMNET,
  KNAPPARNAS_RAD,
  klickLank,
  sammanfattning,
  tillParametrar,
  tolkaParametrar,
} from "@/lib/bostadstips/sokning";
import { kastaVanligtDatabasfel } from "@/lib/databas-fel";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";

export const metadata = { title: FORSLAG_RUBRIK };

export const dynamic = "force-dynamic";

function Utpil() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="ml-2 h-4 w-4 shrink-0">
      <path d="M7 17L17 7M9 7h8v8" />
    </svg>
  );
}

export default async function ForslagSida({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parametrar = await searchParams;
  const { anvandareId, bostadId } = await kravBostad();
  const sokning = tolkaParametrar(parametrar) ?? (await lasSparadSokning(anvandareId, bostadId));
  if (!sokning) redirect("/bostadstips");
  await sparaSteget(anvandareId, bostadId, "forslag_visade");

  let bostad;
  try {
    bostad = await prisma.bostad.findUniqueOrThrow({
      where: { id: bostadId },
      select: { adress: true, upplatelseform: true },
    });
  } catch (fel) {
    kastaVanligtDatabasfel(fel, { sida: "bostadstips/forslag", anrop: "bostaden", anvandareId });
  }
  const { bostadsnamn } = bostadHeader(bostad);
  const { kommuner, rad } = sammanfattning(sokning);
  const knappar = [
    { text: KNAPP_HEMNET, href: klickLank("hemnet", sokning) },
    { text: KNAPP_BOOLI, href: klickLank("booli", sokning) },
    { text: KNAPP_BONEO, href: klickLank("boneo", sokning) },
  ];

  return (
    <Skarm bostadsnamn={bostadsnamn} rubrik={FORSLAG_RUBRIK} bakLank={{ href: "/", text: "Översikt" }} egnaKort>
      <Kort className="p-5">
        <p className="font-rubrik text-xl text-text-primar" data-sokningens-kommuner="">
          {kommuner}
        </p>
        <p className="mt-1 font-granssnitt text-sm text-text-sekundar" data-sokningens-rad="">
          {rad}
        </p>
        <div className="mt-5 flex flex-col gap-2">
          {knappar.map((k) => (
            <a key={k.text} href={k.href} target="_blank" rel="noopener noreferrer" className={SEKUNDARKNAPP_KLASS}>
              {k.text}
              <Utpil />
            </a>
          ))}
        </div>
        <p className="mt-3 font-granssnitt text-sm text-text-sekundar">{KNAPPARNAS_RAD}</p>
      </Kort>
      <Link
        href={`/bostadstips?${tillParametrar(sokning)}`}
        className="inline-flex min-h-[44px] items-center self-start px-1 font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar"
      >
        {ANDRA_SVAREN}
      </Link>
    </Skarm>
  );
}
