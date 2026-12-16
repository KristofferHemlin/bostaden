// Fragorna for den som letar efter nasta bostad (docs/design.md, "Bostadstips
// efter försäljningen", beslutat 2026-12-16). Samma ram som "Lägg upp din nya
// bostad": Avbryt overst, rubrik, en rad och ett kort, utan flikar. Avbryt
// leder till oversikten.
//
// Nas fran raden pa oversikten och fran "Ändra svaren" pa forslagssidan, som
// skickar med svaren i adressen. Utan svar i adressen ar fragorna forifyllda
// med hennes sparade svar for bostaden, om hon har nagra. Sidan laser
// dessutom den aktiva bostadens adress och forsaljningspris, till hjalptexten
// under priset.

import { Ram } from "@/app/registrera/ram";
import { Fragor } from "./fragor";
import { bostadHeader } from "@/lib/bostad-header";
import { FRAGOR_RUBRIK, FRAGOR_SIDTITEL, FRAGOR_UNDERRAD, prisHjalp, tolkaParametrar } from "@/lib/bostadstips/sokning";
import { lasSparadSokning, sparaSteget } from "@/lib/bostadstips/lagring";
import { kastaVanligtDatabasfel } from "@/lib/databas-fel";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";

export const metadata = { title: FRAGOR_SIDTITEL };

export const dynamic = "force-dynamic";

export default async function BostadstipsSida({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const parametrar = await searchParams;
  const { anvandareId, bostadId } = await kravBostad();
  await sparaSteget(anvandareId, bostadId, "fragor_oppnade");

  let bostad;
  try {
    bostad = await prisma.bostad.findUniqueOrThrow({
      where: { id: bostadId },
      select: { adress: true, upplatelseform: true, forsaljningspris: true },
    });
  } catch (fel) {
    kastaVanligtDatabasfel(fel, { sida: "bostadstips", anrop: "bostaden", anvandareId });
  }
  const { bostadsnamn } = bostadHeader(bostad);
  const hjalp = bostad.forsaljningspris !== null ? prisHjalp(bostadsnamn, Number(bostad.forsaljningspris)) : null;

  // Svaren fran forslagssidan, nar hon vill andra dem, annars de sparade.
  // Utan nagot av dem ar allt tomt.
  const forifyllt = tolkaParametrar(parametrar) ?? (await lasSparadSokning(anvandareId, bostadId)) ?? {
    kommunkoder: [],
    typer: [],
    rumMin: null,
    rumMax: null,
    prisFran: null,
    prisTill: null,
  };

  return (
    <Ram sidofalt={null} avbryt="/">
      <header className="mb-5">
        <h1 className="font-rubrik text-[28px] leading-tight text-text-primar">{FRAGOR_RUBRIK}</h1>
        <p className="mt-1.5 font-granssnitt text-sm text-text-sekundar">{FRAGOR_UNDERRAD}</p>
      </header>
      <div className="rounded-xl border border-linje bg-yta-upphojd p-5 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0">
        <Fragor forifyllt={{ ...forifyllt, kommunkoder: [...forifyllt.kommunkoder], typer: [...forifyllt.typer] }} prisHjalp={hjalp} />
      </div>
    </Ram>
  );
}
