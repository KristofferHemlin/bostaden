// Projektets sida (docs/design.md, "Projektsidorna, ny form"): ett huvudkort
// med vad projektet raknas som, namnet, delen, aret och summan; en ruta nar
// nagot vantar pa ett svar; och tre delar i egna kort – Frågorna, Kvittona,
// Vad och var – var och en med sin egen Ändra som leder till en kort skarm
// med bara sin del ("Projektsidan ändras i delar"). Ingenting pa sidan gar
// att skriva i. Räknas som ar harlett och star utan Ändra.
//
// Delar flera personer bostaden star vem som besvarade fragorna som en dampad
// rad (docs/design.md, "Samagande – medlemskapet"): den som svarar forst
// bestammer, och den andra ska kunna se vem det var.

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  Kort,
  PRIMARKNAPP_KLASS,
  SANDKNAPP_KLASS,
  SEKUNDARKNAPP_KLASS,
  Skarm,
} from "@/components/skarm";
import { KameraIkon } from "@/components/oversiktsikoner";
import { Utfallbar } from "@/components/utfallbar";
import { Faktarad as Rad, FAKTARUTA_KLASS } from "@/components/faktarad";
import { ProjektetsKvittorad } from "./kvittorad";
import { hamtaSparatKvitto } from "@/components/kvitto/sparat-kvitto";
import { SparatKvittoRad } from "@/components/kvitto/sparat-kvitto-rad";
import { projektSumma } from "@/doman/berakningar";
import { projektarTextKarta } from "@/lib/projektar";
import {
  merkostnadBehoverBekraftas,
  projektetsBelopp,
} from "@/doman/atgardsberakning";
import { BOSTADSDEL_RAD, bostadsdelText } from "@/doman/bostadsdel";
import { antalKvittonText, arbetetsAvdragsRad, arbetetsRaknasMedRad } from "@/lib/kvittolista";
import { obesvaratIProjektet } from "@/lib/projektets-svar";
import { ATGARDSTYP_TEXT, SKICK_KOP_INTE_BESVARAT, SKICK_KOP_TEXT, SKICK_ORD } from "@/doman/fragetradet";
import { lasarensSkickForvarv } from "@/doman/skick-vid-kop";
import { hamtaLasarensKop, lasarensKopstillfalle } from "@/lib/skick-vid-kop";
import { gjortForutFor } from "@/lib/samma-del-sortering";
import { GJORT_FORUT } from "@/doman/samma-del";
import { BYT_NAMN, HOGENS_NAMN, hogFor } from "@/lib/hogar";
import {
  merkostnadUpplysning,
} from "@/doman/regeltext";

import { bostadHeader } from "@/lib/bostad-header";
import { tillDomanKostnad, tillDomanProjekt } from "@/lib/doman-fran-db";
import { fordelaForsakring, forsakringBehoverBekraftas, projektetsBetalda } from "@/doman/forsakring";
import { FORSAKRING_ANDRAD } from "@/lib/forsakring-formdata";
import { formateraKronor, sparadDag } from "@/lib/format";
import { innehavsgranser, projektSummaSomRaknasInte, varavRaknasInteText } from "@/lib/raknas-inte-i-underlaget";
import type { Metadata } from "next";
import { Fragment, type ReactNode } from "react";
import { arGiltigtId } from "@/lib/giltigt-id";
import { efterSpara } from "@/lib/kvitto-ursprung";
import { projektnamnKarta } from "@/doman/genomgang";
import { hamtaProjektnamn } from "@/lib/projektnamn";
import { hamtaValbaraKvitton } from "@/lib/valbara-kvitton";
import { prisma } from "@/lib/prisma";
import { upphovsrad } from "@/lib/samagande";
import { antalMedlemmar, kravBostad } from "@/lib/session";

export const dynamic = "force-dynamic";

// Sidans titel ar projektets namn – samma som rubriken. Samma uppslag som
// sidan: bara i den aktiva bostaden. Finns projektet inte kastar metadatan
// notFound() i stallet for en reservtitel – se samma stalle i
// src/app/kostnad/[id]/page.tsx for varfor.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!arGiltigtId(id)) notFound();
  const { bostadId } = await kravBostad();
  const p = await prisma.projekt.findFirst({
    where: { id, bostad_id: bostadId },
    select: { id: true, namn: true },
  });
  if (!p) notFound();
  // Ett projekt fran fore omlaggningen kan sakna namn; det heter da som sina
  // kvitton (docs/design.md, "Projekt som skapades före omläggningen").
  return { title: (await hamtaProjektnamn(bostadId, [p])).get(p.id) || "Projekt" };
}

export default async function ProjektSida({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sparat?: string }>;
}) {
  const { id } = await params;
  const { sparat } = await searchParams;
  // Ett id som inte ar en uuid finns inte – "finns inte", inte felgransen
  // (src/lib/giltigt-id.ts).
  if (!arGiltigtId(id)) notFound();
  const { bostadId, anvandareId } = await kravBostad();

  const projekt = await prisma.projekt.findFirst({
    where: { id, bostad_id: bostadId },
    include: {
      klassificerare: { select: { id: true, epost: true } },
      bostadsdelar: { select: { del: true, fritext: true } },
    },
  });
  // Hon sparade ett kvitto harifran, men har bytt bostad i en annan flik: ett
  // "Sidan finns inte" direkt efter Spara ser ut som att kvittot forsvann.
  // Oversikten sager vilken bostad det sparades i.
  if (!projekt && sparat && arGiltigtId(sparat)) redirect(efterSpara(null, sparat));
  if (!projekt) notFound();

  const bostad = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
  });
  const { bostadsnamn } = bostadHeader(bostad);
  const sparatKvitto = await hamtaSparatKvitto(sparat, bostadId, anvandareId);
  const flerAgare = (await antalMedlemmar(bostadId)) > 1;
  // Skicket vid hennes eget forvarv, och etiketten for hennes kop (CLAUDE.md,
  // "Skicket när var och en köpte"). Hon ser bara svaret for sitt kop.
  const [lasarensKop, kop] = await Promise.all([
    hamtaLasarensKop(bostadId, anvandareId),
    lasarensKopstillfalle(bostadId, anvandareId),
  ]);
  const skickForvarv = lasarensSkickForvarv(projekt, lasarensKop);
  // Fragan om samma del, besvarad i sorteringen eller vid forsaljningen
  // (docs/design.md, "Frågan om samma del i sorteringen").
  const gjortForut = projekt.atgardstyp === "utbytt" ? await gjortForutFor(bostadId, anvandareId, projekt) : null;

  const kostnadRader = await prisma.kostnad.findMany({
    where: {
      bostad_id: bostadId,
      rader: { some: { fordelningar: { some: { projekt_id: id } } } },
    },
    include: {
      rader: { include: { fordelningar: true } },
      _count: { select: { bilagor: true } },
    },
    orderBy: [{ dokumentdatum: "asc" }, { betaldatum: "asc" }],
  });
  // Kvittona bar sin del av projektets forsakringsersattning, sa att summan,
  // "varav" och raderna raknas pa samma tal (CLAUDE.md, 2026-12-09).
  const kostnader = fordelaForsakring(kostnadRader.map(tillDomanKostnad), [tillDomanProjekt(projekt)]);
  // Kvitton med nagot kvar att koppla, utom de som redan hor hit – lanken
  // "Välj bland dina kvitton" visas bara nar de finns.
  const antalValbara = (await hamtaValbaraKvitton(bostadId, id)).length;

  const oklassificerad = projekt.atgardstyp === null;
  // Samma ord som sorteringens rubriker (docs/design.md, "Sortera
  // kvittona", beslutat av Kristoffer 2026-12-21). Deklarationen och
  // underlaget behaller sina ord.
  const kategoriText = HOGENS_NAMN[hogFor(projekt)];
  // Reparationsdelen (och darmed skickfragorna) finns bara vid ett utbyte
  // (produktspec 4.1: en ren grundforbattring har inget "fore" att jamfora mot).
  const harReparationsdel = projekt.atgardstyp === "utbytt";
  // Merkostnaden som behover bekraftas igen (CLAUDE.md, steg 2) – fragan
  // stalls har, dar projektet visas, och svaret ges i redigeringen dar det
  // gamla svaret star forifyllt.
  const belopp = projektetsBelopp(kostnader, id);
  const granser = innehavsgranser(bostad);
  const varav = projektSummaSomRaknasInte(kostnader, id, granser);
  const besked = merkostnadBehoverBekraftas(tillDomanProjekt(projekt), belopp);
  const merkostnadFraga =
    besked === null ? null : merkostnadUpplysning(besked, projekt, belopp, "fraga");
  // Forsakringssvaret som behover bekraftas igen (CLAUDE.md, 2026-12-09).
  const forsakringAndrad =
    forsakringBehoverBekraftas(projekt, projektetsBetalda(kostnader, id)) !== null;
  const delText = bostadsdelText(projekt.bostadsdelar);
  const besvaratAv = oklassificerad
    ? null
    : upphovsrad(
        "Besvarat",
        projekt.klassificerare,
        anvandareId,
        await antalMedlemmar(bostadId),
      );

  const arText = projektarTextKarta([projekt], kostnadRader).get(id) ?? null;

  // Det som vantar pa henne – samma urval som projektlistan
  // (src/lib/projektets-svar.ts). Det star i en enda ruta under huvudkortet
  // och markeras inte ocksa under Frågorna (docs/design.md, "Projektsidorna,
  // ny form").
  const obesvarat = obesvaratIProjektet(tillDomanProjekt(projekt), kostnader);
  const merkostnadIRutan = obesvarat.some((o) => o.typ === "merkostnad");
  const forsakringIRutan = forsakringAndrad;
  const namn = projektnamnKarta([projekt], kostnadRader).get(id) ?? projekt.namn;
  const summa = kostnader.length > 0 ? formateraKronor(projektSumma(kostnader, projekt)) : null;
  // ROT och forsakringen var for sig: summan utan forsakringen ar kvittonas
  // efter ROT. Bara visning; talen ar beraknings egna.
  const utanForsakring = projektSumma(kostnader, { id, forsakringsersattning: null });
  const utanBidrag = projektSumma(kostnader, { id, forsakringsersattning: projekt.forsakringsersattning });
  const avdragsRad = oklassificerad
    ? undefined
    : arbetetsAvdragsRad(
        belopp,
        Math.round(belopp - utanForsakring),
        Math.round(utanForsakring - utanBidrag),
        Math.round(utanBidrag - projektSumma(kostnader, projekt)),
      );
  // Under namnet: delen, aret och antalet kvitton – det som saknas utelamnas.
  // Varje del ar ett eget element. Aret bar en etikett for uppläsaren, som
  // raden År hade: utan den ar ett ensamt "2025" bara ett tal.
  const metadelar: { nyckel: string; etikett?: string; text: string }[] = [
    ...(delText ? [{ nyckel: "del", text: delText }] : []),
    ...(arText ? [{ nyckel: "ar", etikett: "År", text: arText }] : []),
    ...(kostnader.length > 0 ? [{ nyckel: "antal", text: antalKvittonText(kostnader.length) }] : []),
  ];
  const fore = !bostad.forsaljningsdatum;

  // Kvittoraderna – hogst fyra syns, resten falls ut pa plats.
  const kvittorader = kostnader.map((k) => (
    <ProjektetsKvittorad
      key={k.id}
      kostnad={k}
      original={kostnadRader.find((x) => x.id === k.id)!}
      projektId={id}
      granser={granser}
    />
  ));
  const SYNLIGA_KVITTON = 4;

  // Svaren under Frågorna: tre syns, resten bakom "Visa alla svar".
  const synligaSvar = oklassificerad ? null : (
    <>
      <Rad etikett="Vad gjordes" varde={ATGARDSTYP_TEXT[projekt.atgardstyp!]} />
      {projekt.atgardstyp === "utbytt" ? (
        <Rad
          etikett="Kvalitet"
          varde={
            projekt.battre_kvalitet
              ? // En uppskjuten merkostnad ar inte 0 kr.
                projekt.merkostnad === null
                ? "Bättre"
                : `Bättre – merkostnad ${formateraKronor(projekt.merkostnad)}`
              : "Liknande som tidigare"
          }
        />
      ) : null}
      {/* Merkostnaden som inte gar att besvara an – projektet saknar
          belopp. Ingen prick: hon kan inte gora nagot at den har. */}
      {merkostnadFraga && !merkostnadIRutan ? (
        <p className="pt-1 text-text-sekundar">{merkostnadFraga}</p>
      ) : null}
      {harReparationsdel ? (
        <Rad
          etikett={SKICK_KOP_TEXT[kop].etikett}
          varde={
            skickForvarv !== null
              ? `${skickForvarv} – ${SKICK_ORD[skickForvarv]}`
              : SKICK_KOP_INTE_BESVARAT
          }
        />
      ) : null}
    </>
  );
  const doldaSvar = oklassificerad ? null : (
    <>
      {/* Fraga 8 nar den ar besvarad (docs/design.md, "Det hör hemma i
          Ändra projektet"). */}
      {projekt.motivering ? <Rad etikett="Hur vet du det?" varde={projekt.motivering} /> : null}
      {harReparationsdel ? (
        fore ? (
          // Fore forsaljningen kan fragan inte besvaras – dampad, ingen prick
          // (docs/design.md, "Projektsidorna, ny form").
          <Rad etikett="Skick vid försäljningen" varde="Frågas när du sålt" dampad />
        ) : (
          <Rad
            etikett="Skick vid försäljningen"
            varde={
              projekt.skick_forsaljning !== null
                ? `${projekt.skick_forsaljning} – ${SKICK_ORD[projekt.skick_forsaljning]}`
                : "Inte bekräftat än"
            }
            atgard={projekt.skick_forsaljning === null}
            // Vagen att rata ett givet svar (CLAUDE.md: varje tillstand ska
            // ha en vag ut).
            lank={
              projekt.skick_forsaljning !== null
                ? { href: `/projekt/${id}/redigera`, text: "Ändra" }
                : undefined
            }
          />
        )
      ) : null}
      {/* Markerad vid forsaljningen som en tidigare gang av samma del
          (CLAUDE.md, "Samma byggnadsdel reparerad två gånger"). Lanken ar
          vagen ut ur markeringen. */}
      {harReparationsdel && gjortForut !== null ? (
        <Rad etikett={GJORT_FORUT} varde={gjortForut} lank={{ href: `/projekt/${id}/samma-del`, text: "Ändra" }} />
      ) : null}
      {/* Forsakringssvaret (docs/design.md, "Försäkringsärendet"). Obesvarat
          ger ingen rad. */}
      {projekt.forsakringsersattning != null ? (
        <Rad
          etikett="Försäkringen"
          varde={
            projekt.forsakringsersattning > 0
              ? `Betalade ${formateraKronor(projekt.forsakringsersattning)}`
              : "Nej"
          }
        />
      ) : null}
      {/* Svaret fran deklarationsforslaget (docs/design.md, "Frågan om
          bidrag"). Ett nej ger ingen rad: fragan galler alla arbeten. */}
      {(projekt.erhallet_bidrag ?? 0) > 0 ? (
        <Rad etikett="Bidrag" varde={formateraKronor(projekt.erhallet_bidrag as number)} />
      ) : null}
      {besvaratAv ? <p className="pt-1 text-text-sekundar">{besvaratAv}</p> : null}
    </>
  );

  // Visa alla svar bara nar det finns nagot bakom.
  const harDoldaSvar =
    !!projekt.motivering ||
    harReparationsdel ||
    projekt.forsakringsersattning != null ||
    (projekt.erhallet_bidrag ?? 0) > 0 ||
    !!besvaratAv;

  return (
    <Skarm bostadsnamn={bostadsnamn} bakLank={{ href: "/kostnad", text: "Kvitton" }} egnaKort>
      {/* Efter ett sparat kvitto, nar hon kom harifran (docs/design.md,
          "Kvittosidorna, ny form"). */}
      {sparatKvitto ? <SparatKvittoRad {...sparatKvitto} /> : null}

      {/* Huvudkortet ersatter faktarutan (docs/design.md, "Projektsidorna,
          ny form"). Räknas som ar harlett ur svaren och far ingen Ändra. */}
      <Kort className="p-5">
        {/* Kort tar inga egna attribut; markeringen sitter pa innehallet. */}
        <div data-huvudkort="">
        {oklassificerad ? null : (
          // Etiketten for uppläsaren: synligt ar bara kategorin, dampad.
          <p className="font-granssnitt text-sm text-text-sekundar" data-raknas-som="">
            <span className="sr-only">Räknas som</span>
            <span>{kategoriText}</span>
          </p>
        )}
        {/* Ett tomt namn skrivs aldrig ut rakt av: ett projekt fran fore
            omlaggningen heter som sina kvitton (docs/design.md, "Projekt som
            skapades före omläggningen"). */}
        <h1 className="mt-1 break-words font-rubrik text-2xl text-text-primar">{namn}</h1>
        {/* Namnet andras i Vad och var (docs/design.md, "Sortera kvittona",
            2026-12-23). */}
        <Link
          href={`/projekt/${id}/vad-och-var`}
          className="-my-2 inline-flex min-h-[44px] items-center font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar"
          data-byt-namn=""
        >
          {BYT_NAMN}
        </Link>
        {metadelar.length > 0 ? (
          <p className="mt-1 font-granssnitt text-sm text-text-sekundar" data-metarad="">
            {metadelar.map((d, i) => (
              <Fragment key={d.nyckel}>
                {i > 0 ? " · " : null}
                {d.etikett ? <span className="sr-only">{d.etikett}</span> : null}
                <span>{d.text}</span>
              </Fragment>
            ))}
          </p>
        ) : null}
        <div className="mt-4 border-t border-linje pt-4">
          {summa ? (
            <>
              <p className="font-rubrik text-3xl tabular-nums text-text-primar" data-huvudsumma="">
                {summa}
              </p>
              {/* Ett projekt utan svar raknas inte med forran fragorna ar
                  besvarade, och rutan under sager det (docs/design.md,
                  "Projektsidorna, ny form"). */}
              {oklassificerad ? (
                <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar">på kvittona</p>
              ) : (
                <p className="mt-0.5 font-granssnitt text-sm text-text-klart" data-raknas-med="">{arbetetsRaknasMedRad(flerAgare)}</p>
              )}
              {/* Talet pa kvittona och vad som avgar, sa att summan har inte
                  ser ut som ett annat arbete an i sorteringen och andringen
                  (docs/design.md, "Projektets sida", 2026-12-23). */}
              {avdragsRad ? (
                <p className="mt-1 font-granssnitt text-sm text-text-sekundar" data-avdragsrad="">
                  {avdragsRad}
                </p>
              ) : null}
              {/* Summan krymper inte for ett kvitto som inte ger avdrag – det
                  ar kvar i fordelningens bas – men den sager hur mycket av den
                  som inte raknas (docs/design.md, "Och summan säger vad den
                  innehåller"). */}
              {varav > 0 ? (
                <p className="mt-1 font-granssnitt text-sm text-text-sekundar">{varavRaknasInteText(varav)}</p>
              ) : null}
            </>
          ) : (
            // Ett projekt utan kvitton har inget belopp – "0 kr" vore ett
            // matt tal (docs/design.md, Projektlistan).
            <p className="font-granssnitt text-sm text-text-sekundar">Inga kvitton än</p>
          )}
        </div>
        </div>
      </Kort>

      {/* En enda ruta for det som vantar pa ett svar, med dagens texter och
          lankar. */}
      {obesvarat.length > 0 ? (
        <div
          className="flex flex-col gap-3 rounded-xl border border-[color-mix(in_srgb,var(--accent-ljus)_35%,transparent)] bg-[color-mix(in_srgb,var(--accent-ljus)_12%,var(--yta-upphojd))] p-4 font-granssnitt text-sm text-text-primar"
          data-vantar-pa-svar=""
        >
          {oklassificerad ? (
            <>
              <p className="flex items-start gap-2">
                <Prick />
                <span>Frågorna om det här är inte besvarade än. Det tas med i underlaget när du svarat på dem.</span>
              </p>
              <Link href={`/projekt/${id}/redigera`} className={PRIMARKNAPP_KLASS}>
                Svara på frågorna
              </Link>
            </>
          ) : null}
          {merkostnadIRutan && merkostnadFraga ? (
            <p className="flex items-start gap-2">
              <Prick />
              <span>
                {merkostnadFraga}{" "}
                <Link href={`/projekt/${id}/redigera`} className="whitespace-nowrap underline underline-offset-2 hover:text-accent-mork">
                  {besked === "merkostnad_saknas" ? "Svara på frågan" : "Svara igen"}
                </Link>
              </span>
            </p>
          ) : null}
          {forsakringIRutan ? (
            <p className="flex items-start gap-2">
              <Prick />
              <span>
                {FORSAKRING_ANDRAD}{" "}
                <Link href={`/projekt/${id}/redigera`} className="whitespace-nowrap underline underline-offset-2 hover:text-accent-mork">
                  Svara på frågan
                </Link>
              </span>
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Delarna i ordningen Frågorna, Kvittona, Vad och var
          (docs/design.md, "Projektsidorna, ny form"). Utan svar finns inget
          att andra – vagen in ar rutan ovan. */}
      {oklassificerad ? null : (
        <ProjektDel titel="Frågorna" andra={`/projekt/${id}/redigera`}>
          {synligaSvar}
          {harDoldaSvar ? (
            <div className="flex flex-col">
              <Utfallbar visaText="Visa alla svar" doljText="Visa färre">
                <div className={FAKTARUTA_KLASS}>{doldaSvar}</div>
              </Utfallbar>
            </div>
          ) : null}
        </ProjektDel>
      )}

      <Kort>
        <section aria-label="Kvittona">
          {/* Summan hogerstalld fore Ändra – samma tal som projektlistan
              (projektSumma). Ändra leder till att lyfta ut ett kvitto och
              visas bara nar det finns ett. */}
          <DelHuvud
            titel="Kvittona"
            andra={kostnader.length > 0 ? `/projekt/${id}/kvitton/andra` : undefined}
            summa={summa ?? undefined}
            varav={varav > 0 ? varavRaknasInteText(varav) : undefined}
          />
          {kostnader.length === 0 ? (
            <p className="px-4 py-3 font-granssnitt text-sm text-text-sekundar">Inga kvitton i arbetet än.</p>
          ) : (
            <div className="mt-2 divide-y divide-linje border-t border-linje">
              {kvittorader.slice(0, SYNLIGA_KVITTON)}
              {kostnader.length > SYNLIGA_KVITTON ? (
                <div className="flex flex-col px-4">
                  <Utfallbar
                    visaText={`Visa ${kostnader.length - SYNLIGA_KVITTON} till`}
                    doljText="Visa färre"
                  >
                    <div className="-mx-4 divide-y divide-linje border-b border-linje">{kvittorader.slice(SYNLIGA_KVITTON)}</div>
                  </Utfallbar>
                </div>
              ) : null}
            </div>
          )}
          {/* Knapparna bryts aldrig: tva rader text i en rund knapp ser ut
              som tva knappar. Sidans luft minskas i stallet vid 390 px, och
              ryms de inte bredvid varandra (320 px) star de under varandra. */}
          {/* Sist tva knappar bredvid varandra (docs/design.md,
              "Projektsidorna, ny form"). Välj bland dina bara nar det finns
              nagot att valja; annars tar Lägg till kvitto hela bredden. En
              orange knapp per skarm: utan svar ar rutans Svara på frågorna
              den orange, och Lägg till kvitto ar sandfargad. */}
          <div className="flex flex-wrap gap-3 border-t border-linje p-4">
            <Link
              href={`/kostnad/nytt?fran=/projekt/${id}`}
              className={`${oklassificerad ? SANDKNAPP_KLASS : PRIMARKNAPP_KLASS} flex-1 gap-2 whitespace-nowrap !px-3 sm:!px-5`}
            >
              <KameraIkon />
              Lägg till kvitto
            </Link>
            {antalValbara > 0 ? (
              <Link href={`/projekt/${id}/kvitton`} className={`${SEKUNDARKNAPP_KLASS} flex-1 whitespace-nowrap !px-3 sm:!px-5`}>
                {/* Synligt "Välj bland dina" – knappen står bredvid Lägg till
                    kvitto. Uppläsaren hör hela namnet. */}
                Välj bland dina<span className="sr-only"> kvitton</span>
              </Link>
            ) : null}
          </div>
        </section>
      </Kort>

      <ProjektDel titel="Vad och var" andra={`/projekt/${id}/vad-och-var`}>
        {/* Namnet ar sidans rubrik och har ingen egen rad (docs/design.md,
            "Projektsidorna, ny form"). Bostadsdelen utelamnas nar fragan
            inte besvarats. */}
        {delText ? <Rad etikett={BOSTADSDEL_RAD} varde={delText} /> : null}
      </ProjektDel>
    </Skarm>
  );
}

function Prick() {
  return <span aria-hidden className="mt-[0.4em] inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent" data-atgardsprick="" />;
}

const ANDRA_KLASS =
  "font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar";

/**
 * En del av projektsidan i ett eget kort: rubrik till vanster och en dampad
 * Ändra i samma rad, som installningssidans kort. Utan andra-lank har delen
 * inget att andra.
 */
function ProjektDel({
  titel,
  andra,
  children,
}: {
  titel: string;
  andra?: string;
  children: ReactNode;
}) {
  return (
    <Kort>
      <section aria-label={titel}>
        <DelHuvud titel={titel} andra={andra} />
        {children ? <div className={`${FAKTARUTA_KLASS} p-4`}>{children}</div> : <div className="pb-4" />}
      </section>
    </Kort>
  );
}

/** En dels rubrikrad – en enda for alla tre delar, sa att de inte kan
 *  glida isar i form. Summan, nar den finns, star hogerstalld fore Ändra. */
function DelHuvud({
  titel,
  andra,
  summa,
  varav,
}: {
  titel: string;
  andra?: string;
  summa?: string;
  /** "varav … räknas inte", efter summan och dampad. */
  varav?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 px-4 pt-4">
      <h2 className="font-rubrik text-base text-text-primar">{titel}</h2>
      {summa || andra ? (
        <div className="flex items-baseline gap-3">
          {summa ? (
            <p className="text-right font-rubrik text-sm tabular-nums text-text-primar" data-projektsumma="">
              {summa}
              {varav ? <span className="font-granssnitt text-text-sekundar"> · {varav}</span> : null}
            </p>
          ) : null}
          {andra ? (
            <Link href={andra} className={ANDRA_KLASS}>
              Ändra
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
