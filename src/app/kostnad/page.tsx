// Kvittolistan – malet for "Kvitton" i toppmenyn. Alla bostadens kvitton och
// fakturor, grupperade per kalenderar (docs/design.md, Kvittolistan): troskeln
// galler per ar och aren ar helt skilda at i underlaget, sa en lista dar aren
// gloser samman doljer produktens viktigaste struktur.
//
// Raderna visar anteckningen som huvudtext med leverantor och datum dampat
// under – exakt samma presentation som pa startskarmen. Aret bestams av
// betaldatum och ingenting annat; kvitton utan betaldatum hamnar i en egen
// grupp "Utan betaldatum" sist och i ingen arssumma (docs/design.md,
// Listrader och Kvittolistan).
//
// Entiteten heter fortfarande `kostnad` i kod och rutter (docs/design.md,
// "Ordval i granssnittet") – bara det anvandaren moter byter till "kvitto".
//
// Ingangen till projektet ligger HAR, inte pa startskarmen (docs/design.md,
// Kvittolistan): ett kort overst i listan som sager vad talen saknar sa lange
// kvitton inte hor till nagot projekt, och som leder till Skapa projekt.
// Kvittolistan ar dar man gar for att se sina kvitton, och det ar dar man
// marker att nagra inte hor till nagot.
//
// Varje rad bar ett bilagemarke sist pa den kursiva statusraden, i tva
// lagen: bilaga finns eller saknas (produktspec 4.7: underlaget ar svagare
// utan kvitto, och appen ska saga det; docs/design.md, "Kvittoraden ska gå
// att skilja från nästa"). Det ar ett faktum om posten, inte en bedomning av
// underlagsstyrka – den funktionen (baslinjen) togs bort ur produkten, se
// docs/design.md, Kvittolistan. Utkast far ingen egen markering: de flaggas
// redan som ofullstandiga.

import Link from "next/link";
import { UtkastRaderaKnapp } from "./utkast-radera";
import { ChevronNed, Kort, PRIMARKNAPP_KLASS, Skarm } from "@/components/skarm";
import { Kvittorad } from "@/components/kvittorad";
import { hamtaSparatKvitto } from "@/components/kvitto/sparat-kvitto";
import { SparatKvittoRad } from "@/components/kvitto/sparat-kvitto-rad";
import { PaminnelseArk } from "@/components/paminnelser/fraga-ark";
import { fraganAterstar, lasMejlval } from "@/lib/paminnelser/val";
import { KameraIkon } from "@/components/oversiktsikoner";
import { arUtkast } from "@/doman/berakningar";
import { antalKvittonUtanProjekt, raknasInteMedIder } from "@/doman/genomgang";
import { KvittonUtanProjektKort, SORTERA_KVITTONA, visasIKvittolistan } from "@/app/kostnad/kvitton-utan-projekt";
import type { Kostnad } from "@/doman/typer";
import { bostadHeader } from "@/lib/bostad-header";
import { medForsakring, tillDomanKostnad } from "@/lib/doman-fran-db";
import { formateraKronor, sparadDag } from "@/lib/format";
import {
  arssummaSomRaknasInte,
  HOR_INTE_TILL_BOSTADEN,
  innehavsgranser,
  raknasInteIUnderlaget,
  listradensTillstand,
  varavRaknasInteText,
} from "@/lib/raknas-inte-i-underlaget";
import {
  antalKvittonText,
  arssektionerHopfallda,
  avgarForKvitto,
  BILAGA_FINNS,
  BILAGA_SAKNAS,
  grupperaPerAr,
} from "@/lib/kvittolista";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { arTomtUtkast, INTE_TOMT_UTKAST } from "@/lib/tomt-utkast";

export const metadata = { title: "Kvitton" };


export const dynamic = "force-dynamic";

interface KvittoRad {
  id: string;
  /** Ett utkast som varken har bilaga eller ifyllt falt – soptunnan fragar
   *  inte da (src/lib/bilageborttagning.ts). Falskt for sparade kvitton. */
  tomtUtkast: boolean;
  namn: string;
  /** Namnet ar anteckningen – far tva rader. */
  anteckning: boolean;
  leverantor: string | null;
  /** Bilagan i ikonrutan (docs/design.md, "Kvittosidorna, ny form"): ett
   * faktum om posten, ocksa pa ett kvitto som inte hor till bostaden.
   * Undefined pa ett utkast, som har pricken. */
  bilaga: { finns: boolean; etikett: string } | undefined;
  /** Det som avgar och vad som blir kvar – ROT, forsakring, privat del och
   * "… räknas med" – i ett objekt, sa att ett nytt falt i avgarForKvitto
   * inte kan tappas har i tysthet. */
  avgar: ReturnType<typeof avgarForKvitto>;
  /** Tillstandet pa en egen rad, eller undefined: "Hör inte till
   *  bostaden" eller "Daterat före tillträdet · räknas inte i underlaget".
   *  Beloppet dampas da. */
  tillstand: string | undefined;
  utkast: boolean;
  /** Bilagor sparade pa kostnaden – avgor om utkastets soptunna fragar. */
  antalBilagor: number;
  belopp: string | undefined;
  href: string;
  /** Kvittots eget datum (betaldatum, dokumentdatum som reserv) – visas pa
   * raden och ANVANDS for sorteringen inom arsgruppen, aldrig for aret. */
  datum: string | null;
  /** Domanens kostnad: avgor aret (kostnadensAr) och vad som raknas i
   * arsrubriken (summeraInlagt), via grupperaPerAr. */
  kostnad: Kostnad;
}

export default async function KvittolistaSida({
  searchParams,
}: {
  searchParams: Promise<{ sparat?: string }>;
}) {
  const { sparat } = await searchParams;
  const { anvandareId, bostadId } = await kravBostad();

  const [bostad, kostnadRader] = await Promise.all([
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
    // Tomma utkast visas inte och raknas inte i "N kvitton utan projekt"
    // (src/lib/tomt-utkast.ts).
    prisma.kostnad.findMany({
      where: { bostad_id: bostadId, ...INTE_TOMT_UTKAST },
      include: {
        bilagor: {
          select: { id: true },
          orderBy: { skapad_at: "asc" },
          take: 1,
        },
        rader: { include: { fordelningar: true } },
        // Soptunnan pa ett utkast fragar nar det har bilagor
        // (src/lib/bilageborttagning.ts). `bilagor` ovan ar kapad till en.
        _count: { select: { bilagor: true } },
      },
      orderBy: [{ skapad_at: "desc" }],
    }),
  ]);
  const { bostadsnamn } = bostadHeader(bostad);
  const granser = innehavsgranser(bostad);
  const sparatKvitto = await hamtaSparatKvitto(sparat, bostadId);
  // Fragan om paminnelser, en gang, for den som inte har svarat – samma som pa
  // oversikten.
  const fraga = sparatKvitto && bostad.forsaljningsdatum === null ? fraganAterstar(await lasMejlval(anvandareId)) : false;

  // Ingangen till genomgangen: antal kvitton som varken ar arkiverade eller
  // kopplade till en hog. Kortet visas forst nar de ar tva eller fler
  // (docs/design.md, Kvittolistan): ett kort som fyller skarmens topp for en
  // enda post ar tyngre an vad posten ar vard. Medvetet val – med ett kvar kan
  // talen vara ungefarliga utan att nagot sager det.
  // Sedan 2026-12-20 utom kvitton med svaret "Räkna inte med det" – samma tal
  // som knuffen pa deklarationen (antalKvittonUtanProjekt).
  const antalOklassificerade = antalKvittonUtanProjekt(kostnadRader.map(tillDomanKostnad), raknasInteMedIder(kostnadRader));

  // Varje kvitto bar sin del av projektens forsakringsersattning, sa att
  // "varav försäkringen" och "räknas med" stammer med projektsidan (CLAUDE.md,
  // 2026-12-09).
  const domanKostnader = new Map(
    (await medForsakring(bostadId, kostnadRader.map(tillDomanKostnad))).map((k) => [k.id, k]),
  );

  const rader = kostnadRader.map((k): KvittoRad => {
    const utkast = arUtkast(k);
    const notering = k.anteckning?.trim();
    const leverantor = k.leverantor?.trim() || null;
    const datumRad = k.dokumentdatum ?? k.betaldatum;
    const datum = datumRad ? sparadDag(datumRad) : null;
    const kostnad = domanKostnader.get(k.id)!;
    return {
      id: k.id,
      namn: notering || leverantor || "Kvitto",
      anteckning: !!notering,
      leverantor,
      bilaga: utkast
        ? undefined
        : k._count.bilagor > 0
          ? { finns: true, etikett: BILAGA_FINNS }
          : { finns: false, etikett: BILAGA_SAKNAS },
      // Raden behaller fakturans totalbelopp – summan pa pappret – och visar
      // avdragen under, sa att arsrubriken (efter ROT) gar att rakna ihop av
      // raderna (docs/design.md, Listrader). Ett kvitto som inte hor till
      // bostaden: ingenting raknas, sa inga avdragsrader. Ett kvitto daterat
      // fore tilltradet raknas aldrig: avdragsraderna star kvar (beloppet
      // ingar i arsrubriken), men ingen "räknas med" och dampat belopp.
      avgar: k.arkiverad
        ? { rot: 0, forsakring: 0, privat: 0, raknasMed: null }
        : avgarForKvitto(kostnad, raknasInteIUnderlaget(kostnad, granser)),
      // Svaret "Räkna inte med det" bar samma form: raden slutar saga
      // "räknas med" (docs/design.md, Kvittona efter försäljningen, 2026-12-17).
      tillstand: k.arkiverad
        ? HOR_INTE_TILL_BOSTADEN
        : (listradensTillstand(kostnad, granser, k.raknas_inte_med === true) ?? undefined),
      utkast,
      antalBilagor: k._count.bilagor,
      // Soptunnans fraga hor till raden (src/lib/bilageborttagning.ts). Listan
      // visar inga tomma utkast (INTE_TOMT_UTKAST ovan), men regeln laser
      // raden sjalv i stallet for att lita pa urvalet.
      tomtUtkast: utkast && arTomtUtkast({ ...k, antalBilagor: k._count.bilagor }),
      belopp: utkast ? undefined : formateraKronor(k.totalbelopp ?? 0),
      href: utkast ? `/kostnad/nytt?utkast=${k.id}&fran=/kostnad` : `/kostnad/${k.id}`,
      datum,
      kostnad,
    };
  });

  // Aret ar betaldatumets (docs/design.md, Listrader): utan betaldatum hamnar
  // kvittot under "Utan betaldatum" sist och i ingen arssumma. Inom gruppen
  // sorteras pa kvittots eget datum, nyast forst – ALDRIG insattningsordning
  // (docs/design.md, Kvittolistan).
  const sorterade = grupperaPerAr(rader);
  // Hopfallda nar listan ar lang och spanner flera ar (docs/design.md,
  // Kvittolistan). Avgors pa servern vid varje besok och sparas aldrig, sa
  // sidan oppnas i samma lage varje gang.
  // "Utan betaldatum" ar en avdelare som aren och raknas med dem: den falls
  // som ett ar (docs/design.md, "Avdelaren Utan betaldatum fälls som ett år").
  const hopfallda = arssektionerHopfallda(rader.length, sorterade.length);

  const laggTill = (
    <Link href="/kostnad/nytt?fran=/kostnad" className={`${PRIMARKNAPP_KLASS} gap-2 sm:w-auto`}>
      <KameraIkon />
      Lägg till kvitto
    </Link>
  );

  return (
    // Block med sidans bakgrund emellan, inte ett kort (docs/design.md,
    // Kvittolistan): rubriken och knappen, kortet om kvitton utan projekt och
    // listan ar olika saker och sag ut som en nar de delade kort.
    <Skarm bostadsnamn={bostadsnamn} egnaKort>
      {/* Rubriken med antalet till hoger, och den orange knappen under – pa
          datorn till hoger om rubriken (docs/design.md, "Kvittosidorna, ny
          form"). Knappen star direkt pa sidans bakgrund, inte i ett kort. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-1">
        <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3 sm:justify-start">
          <h1 className="font-rubrik text-xl text-text-primar sm:text-2xl">Kvitton</h1>
          {kostnadRader.length > 0 ? (
            <span className="font-granssnitt text-sm text-text-sekundar" data-antal-kvitton="">
              {antalKvittonText(kostnadRader.length)}
            </span>
          ) : null}
        </div>
        {kostnadRader.length > 0 ? <div className="w-full sm:w-auto">{laggTill}</div> : null}
      </div>
      {/* Efter ett sparat kvitto, nar hon kom harifran (docs/design.md,
          "Kvittosidorna, ny form"). */}
      {sparatKvitto ? <SparatKvittoRad {...sparatKvitto} /> : null}
      {fraga ? <PaminnelseArk fran="kvitto" /> : null}
      {kostnadRader.length === 0 ? (
        <Kort className="p-5">
          <p className="font-rubrik text-lg text-text-primar">
            Lägg till ditt första kvitto
          </p>
          <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
            Fånga kvittot medan det är färskt. Resten kan vänta – kvittot ligger
            kvar här tills du hinner berätta vad du gjort.
          </p>
          <div className="mt-4">{laggTill}</div>
        </Kort>
      ) : (
        <>
          {/* Ingangen till projektet: ett kompakt kort med ikon, utan
              etiketten "Nästa steg" (docs/design.md, "Kvittosidorna, ny
              form"). Faller bort vid noll och vid ett enda kvitto utan
              projekt. */}
          <KvittonUtanProjektKort antal={antalOklassificerade} visas={visasIKvittolistan} />
          {/* Ingangen till sorteringen nar kortet ovan inte visas (fliken
              Högar togs bort 2026-12-21, beslutat av Kristoffer): en tyst
              lank ovanfor listan, som inte ror raderna. */}
          {!visasIKvittolistan(antalOklassificerade) ? (
            <div className="-my-1 flex justify-end px-1">
              <Link
                href="/hogar"
                className="inline-flex min-h-[44px] items-center font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar"
              >
                {SORTERA_KVITTONA}
              </Link>
            </div>
          ) : null}

          {/* Varje ar ar en utfallbar sektion, och hela rubrikraden ar
              kontrollen. <details> haller laget i webblasaren utan att det
              sparas nagonstans – nasta besok borjar i serverns lage igen.
              "Utan datum" star sist och falls som ett ar. */}
          {/* Listblocket. Den sista sektionens nedre linje skulle ligga dikt an
              mot kortets egen ram och ge en dubbel linje; -mb-px lagger den
              under ramen, dar overflow-hidden klipper den. */}
          <Kort className="[&>:last-child]:-mb-px">
            {sorterade.map((grupp) => {
              const antal = antalKvittonText(grupp.poster.length);
              // Samma tal som "Inlagt {ar}" (docs/design.md, Listrader): utan
              // privat del, efter ROT. Utkast och arkiverade bidrar inte.
              const summa = (
                <span className="font-rubrik text-sm tabular-nums text-text-primar">
                  {formateraKronor(grupp.summa)}
                </span>
              );
              const etikett = grupp.ar === null ? `Utan datum · ${antal}` : `${grupp.ar} · ${antal}`;
              // Det av summan som aldrig raknas: kvitton daterade fore
              // tilltradet, i summans eget matt (docs/design.md, "Årsrubriken
              // säger vad som inte räknas"). Synligt aven hopfallt.
              const raknasInte =
                grupp.ar === null
                  ? 0
                  : arssummaSomRaknasInte(
                      grupp.poster.map((p) => p.kostnad),
                      granser,
                    );
              return (
                <details key={grupp.ar ?? "utan-datum"} open={!hopfallda} className="group">
                  {/* Arsrubrik: artalet och antalet till vanster, summan
                      hogerstalld. Ett hopfallt ar ar en ljus rad pa
                      --yta-upphojd, ett oppet har sin rubrik pa
                      --yta-nedsankt (docs/design.md, "Kvittosidorna, ny
                      form"). Hovringsytan galler bara enheter som kan hovra. */}
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 border-b border-linje bg-yta-upphojd px-4 py-2 outline-none transition-colors hover:bg-yta-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-text-primar group-open:bg-yta-nedsankt [&::-webkit-details-marker]:hidden">
                    <span className="flex min-w-0 flex-col">
                      <span className="font-rubrik text-sm text-text-primar">{etikett}</span>
                      {raknasInte > 0 ? (
                        <span data-arsrubrik-varav="" className="mt-0.5 font-granssnitt text-sm text-text-sekundar">
                          {varavRaknasInteText(raknasInte)}
                        </span>
                      ) : null}
                    </span>
                    <span className="flex items-center gap-2">
                      {summa}
                      <ChevronNed className="h-5 w-5 shrink-0 text-text-sekundar transition-transform group-open:rotate-180" />
                    </span>
                  </summary>
                  <Kvittorader poster={grupp.poster} />
                </details>
              );
            })}
          </Kort>
        </>
      )}
    </Skarm>
  );
}

/** En sektions kvittorader – samma rader i varje sektion, ocksa "Utan
 *  betaldatum". */
function Kvittorader({ poster }: { poster: KvittoRad[] }) {
  return (
    <div className="divide-y divide-linje border-b border-linje">
      {poster.map((r) => (
        <Kvittorad
          key={r.id}
          href={r.href}
          namn={r.namn}
          anteckning={r.anteckning}
          leverantor={r.leverantor}
          datum={r.datum}
          utkast={r.utkast}
          utkastText="Utkast · komplettera uppgifterna"
          bilaga={r.bilaga}
          belopp={r.belopp}
          avdrag={r.avgar}
          tillstand={r.tillstand}
          slutknapp={
            r.utkast ? (
              <UtkastRaderaKnapp
                kostnadId={r.id}
                lage="ikon"
                antalBilagor={r.antalBilagor}
                tomt={r.tomtUtkast}
              />
            ) : undefined
          }
        />
      ))}
    </div>
  );
}
