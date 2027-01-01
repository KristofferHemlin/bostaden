// Steg 4: fraga 7 stalls har, en atgard i taget, for varje projekt med
// atgardstyp = "utbytt" och skick_forsaljning annu obesvarad
// (behoverSkickForsaljning, src/doman/fragetradet.ts). Rena
// grundforbattringar har ingen reparationsdel och hoppas over helt –
// skicket saknar da betydelse (produktspec 4.1).
//
// Sidan kravs sald: utan forsaljningsdatum finns inget "nar du sålde
// bostaden" att jamfora mot, och /forsaljning ar da fortfarande sidan som
// efterfragar sjalva datumet.
//
// Redan bedomda atgarder visas inte alls – listan blir kortare varje gang,
// precis som klassificeringsgenomgangens fas 2 – och flodet gar darmed att
// avbryta och ta vid: att markera bostaden som sald kravs inte att svara pa
// allt i en foljd.

import Link from "next/link";
import { redirect } from "next/navigation";
import { SkickForsaljningFlode } from "./skick-forsaljning-flode";
import { PRIMARKNAPP_KLASS, Skarm } from "@/components/skarm";
import { behoverSkickForsaljning } from "@/doman/fragetradet";
import { bostadHeader } from "@/lib/bostad-header";
import { slutforslagPagar } from "@/lib/deklarationsforslag";
import { prisma } from "@/lib/prisma";
import { FORSALJNINGSSTEG_SIDA, nastaForsaljningssteg } from "@/doman/forsaljningsflode";
import { hamtaForsaljningslage } from "@/lib/forsaljningsflode";
import { iKvittonasArsordning, projektarTextKarta } from "@/lib/projektar";
import { kravBostad } from "@/lib/session";
import { nummerUrTillbaka } from "@/lib/fragans-nummer";
import { forslagetsBakatlank } from "@/lib/forsaljningsnamn";
import { bakatFranFragan, tolkaTillbaka } from "@/lib/tillbaka";
import { TILL_FORSLAGET } from "@/lib/underlag-text";
import { projektSkickfraganGaller } from "@/lib/skickfragan";
import { lasarensSkickForvarv } from "@/doman/skick-vid-kop";
import { hamtaLasarensKop, lasarensKopstillfalle } from "@/lib/skick-vid-kop";

export const metadata = { title: "Skick vid försäljningen" };

export const dynamic = "force-dynamic";

export default async function SkickForsaljningSida({
  searchParams,
}: {
  searchParams: Promise<{ tillbaka?: string; projekt?: string; av?: string }>;
}) {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const sok = await searchParams;
  // Fran en rad i en deklarations checklista: dit efter svaren, inte vidare
  // i forsaljningsflodet (docs/design.md, Deklarationsresan, 2026-12-05).
  const tillbaka = tolkaTillbaka(sok.tillbaka);
  // "Ändra" vid ett besvarat skick: samma fraga for just det projektet, med
  // svaret valt (docs/design.md, Kristoffer 2026-12-23).
  const andraProjekt = typeof sok.projekt === "string" ? sok.projekt : null;

  const bostad = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
  });
  if (bostad.forsaljningsdatum === null) redirect("/forsaljning");
  // Fragan hor till deklarationsforslaget (CLAUDE.md, "Deklarationsförslaget
  // är ett val"): utan ett ar sidan underlaget.
  if (!(await slutforslagPagar(bostadId, anvandareId))) redirect("/export");
  const { bostadsnamn } = bostadHeader(bostad);

  // Bostadsfragorna kommer fore skicket (produktspec 4.1): utan dem gar det
  // inte att veta om reparationsgrenen ar slackt. Ar den det stalls fragan
  // inte alls, och flodet gar vidare till nasta steg – aven nar atgarder
  // saknar svar, eftersom inget svar kan andra deras tal.
  const lage = await hamtaForsaljningslage(bostadId, anvandareId);
  if (!lage.bostadsfragorBesvarade) redirect(FORSALJNINGSSTEG_SIDA.bostadsfragor);
  const nasta = tillbaka ?? FORSALJNINGSSTEG_SIDA[nastaForsaljningssteg("skick", lage)];
  if (lage.reparationsgrenenSlackt) redirect(nasta);

  // Skicket vid hennes eget forvarv (CLAUDE.md, "Skicket när var och en
  // köpte"): saknas det fragas efter det forst, pa samma kort.
  const [lasarensKop, kop] = await Promise.all([
    hamtaLasarensKop(bostadId, anvandareId),
    lasarensKopstillfalle(bostadId, anvandareId),
  ]);
  const allaKandidater = await prisma.projekt.findMany({
    where: { bostad_id: bostadId, atgardstyp: "utbytt" },
    // Skapad_at bara som andra nyckel: ordningen ar kvittonas ar, nedan.
    orderBy: { skapad_at: "asc" },
    select: {
      id: true,
      namn: true,
      ar: true,
      atgardstyp: true,
      skick_forvarv: true,
      skick_forsaljning: true,
    },
  });
  // Bara projekt som raknas for henne (src/doman/skickfragan.ts): ett
  // reparationsunderlag kvar efter tidsgranserna, tilltradet och troskeln.
  // Ett projekt fran fore hennes tilltrade har 0 % for henne och faller bort
  // med dem – hennes svar skulle avgora nagon annans avdrag (CLAUDE.md,
  // "Skicket gäller alla som ägde bostaden när arbetet gjordes").
  const galler = await projektSkickfraganGaller(bostadId, anvandareId, agarandel, allaKandidater.map((p) => p.id));
  const kandidater = allaKandidater
    .filter((p) => galler.has(p.id))
    .map((p) => ({ ...p, skick_forvarv: lasarensSkickForvarv(p, lasarensKop) }));
  // Aret bredvid atgarden ur dess kvitton, inte etiketten projekt.ar
  // (docs/design.md, "Årtalet bredvid en åtgärd räknas ur dess kvitton"):
  // etiketten sattes nar projektet skapades och foljer inte med nar kvitton
  // flyttas, och skickflodet visade "Slipade golven · 2026" for ett kvitto
  // fran 2020. Samma harledning som projektlistan (src/lib/projektar.ts).
  const kvitton = await prisma.kostnad.findMany({
    where: {
      bostad_id: bostadId,
      rader: { some: { fordelningar: { some: { projekt_id: { in: kandidater.map((p) => p.id) } } } } },
    },
    select: {
      dokumentdatum: true,
      betaldatum: true,
      rader: { select: { fordelningar: { select: { projekt_id: true } } } },
    },
  });
  const arText = projektarTextKarta(kandidater, kvitton);

  if (andraProjekt !== null) {
    const p = kandidater.find((x) => x.id === andraProjekt && x.skick_forsaljning !== null);
    if (!p) redirect(tillbaka ?? "/export");
    return (
      <Skarm bostadsnamn={bostadsnamn} egnaKort>
        <SkickForsaljningFlode
          atgarder={[{ id: p.id, namn: p.namn, arText: arText.get(p.id) ?? null, skickForvarv: p.skick_forvarv, forval: p.skick_forsaljning }]}
          antal={1}
          besvarade={0}
          bak={await forslagetsBakatlank(tillbaka, bostadId, anvandareId)}
          tillbaka={tillbaka}
          andra
          kop={kop}
          nasta={{ href: tillbaka ?? "/export", text: TILL_FORSLAGET }}
          nummer={null}
        />
      </Skarm>
    );
  }
  // I kvittonas ordning, inte etikettens: aret star bredvid varje atgard.
  const atgarder = iKvittonasArsordning(kandidater, kvitton)
    .filter((p) => behoverSkickForsaljning(p) || p.skick_forvarv === null)
    .map((p) => ({
      id: p.id,
      namn: p.namn,
      arText: arText.get(p.id) ?? null,
      skickForvarv: p.skick_forvarv,
      forval: p.skick_forsaljning,
    }));
  // Raknaren sager var hon ar, inte hur mycket som ar kvar (docs/design.md,
  // "En räknare säger var hon är"). Namnaren ar de atgarder som saknade svar
  // nar hon borjade (beslutat av Kristoffer 2026-12-27; till dess alla
  // atgarder fragan galler, sa ett obesvarat av tre visade "3 av 3"). Den
  // foljer med i adressen, `av`, eftersom varje svar sparas och sidan hamtar
  // en atgard farre – med atgarder.length som namnare gick raknaren 1 av 8,
  // 1 av 7, 1 av 6.
  const angivetAv = Number(sok.av);
  const antal = Number.isInteger(angivetAv) && angivetAv >= atgarder.length && angivetAv < 100 ? angivetAv : atgarder.length;
  const besvarade = antal - atgarder.length;
  // Numret i hela forslaget nar hon kom fran fragorna i taget, annars i de har
  // fragorna (docs/design.md, "En räknare på alla frågor").
  const nummer = nummerUrTillbaka(tillbaka) ?? { nr: 1, av: antal };

  // Efter skickfragorna: nasta steg som galler bostaden – samma del, nar den
  // kan andra ett tal, och agarandelen nar den inte ar bekraftad
  // (src/doman/forsaljningsflode.ts). Ar allt bedomt och nasta steg ett av
  // dem gar sidan dit direkt; ar det underlaget stannar den pa sitt slut.
  if (atgarder.length === 0 && (tillbaka || nasta !== FORSALJNINGSSTEG_SIDA.export)) redirect(nasta);

  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={atgarder.length === 0 ? "Skick vid försäljningen" : undefined}
      bakLank={atgarder.length === 0 ? await forslagetsBakatlank(tillbaka, bostadId, anvandareId) : undefined}
      egnaKort={atgarder.length > 0}
    >
      {atgarder.length === 0 ? (
        <div className="p-5">
          <p className="font-rubrik text-lg text-text-primar">
            Inget mer att bedöma
          </p>
          <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
            Allt som behöver det har fått sitt skick vid försäljningen bedömt.
            Projekt du svarar på frågorna om senare dyker upp här om de
            behöver samma bedömning.
          </p>
          <Link href="/export" className={`${PRIMARKNAPP_KLASS} mt-4`}>
            {TILL_FORSLAGET}
          </Link>
        </div>
      ) : (
        <SkickForsaljningFlode
          atgarder={atgarder}
          antal={antal}
          besvarade={besvarade}
          bak={await forslagetsBakatlank(tillbaka, bostadId, anvandareId)}
          tillbaka={tillbaka}
          kop={kop}
          nummer={nummer}
          nasta={
            // Fran en fraga i taget till listan over fragorna: fragan i taget
            // hade oppnat den hon hoppade over igen.
            tillbaka || nasta === FORSALJNINGSSTEG_SIDA.export
              ? { href: tillbaka ? bakatFranFragan(tillbaka) : nasta, text: TILL_FORSLAGET }
              : { href: nasta, text: "Nästa fråga" }
          }
        />
      )}
    </Skarm>
  );
}
