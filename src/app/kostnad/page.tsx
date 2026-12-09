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
import { Pilkort } from "@/components/pilkort";
import { ChevronNed, Kort, Listrad, PRIMARKNAPP_KLASS, Skarm } from "@/components/skarm";
import { arUtkast } from "@/doman/berakningar";
import { arOklassificerad } from "@/doman/genomgang";
import type { Kostnad } from "@/doman/typer";
import { bostadHeader } from "@/lib/bostad-header";
import { medForsakring, tillDomanKostnad } from "@/lib/doman-fran-db";
import { formateraKronor, sparadDag } from "@/lib/format";
import {
  arssummaSomRaknasInte,
  HOR_INTE_TILL_BOSTADEN,
  innehavsgranser,
  raknasInteIUnderlaget,
  raknasInteRad,
  varavRaknasInteText,
} from "@/lib/raknas-inte-i-underlaget";
import {
  antalKvittonText,
  arssektionerHopfallda,
  avgarForKvitto,
  bilagemarke,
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
  /** Namnet ar anteckningen – far tva rader i Listrad. */
  anteckning: boolean;
  status: string;
  /** Bilagemarkets lage och etikett (produktspec 4.7), eller undefined pa en
   * rad som visar ett tillstand. Ett faktum om posten, som belopp och datum –
   * ingen bedomning av underlagsstyrka (den togs bort ur produkten, se
   * docs/design.md). */
  bilaga: { finns: boolean; etikett: string } | undefined;
  /** Det som avgar och vad som blir kvar – ROT, privat del och "… räknas
   * med" – sprids rakt in i Listrad, som pa startskarmen. Inga falt for sig:
   * da kan ett nytt falt i avgarForKvitto inte tappas har i tysthet
   * (docs/design.md, Listrader: inga undantag per skarm). */
  avgar: ReturnType<typeof avgarForKvitto>;
  /** Tillstandet pa en egen rad, eller undefined: "Hör inte till
   *  bostaden" eller "Daterat före tillträdet · räknas inte i underlaget".
   *  Beloppet dampas da. */
  tillstand: string | undefined;
  atgard: boolean;
  utkast: boolean;
  /** Bilagor sparade pa kostnaden – avgor om utkastets soptunna fragar. */
  antalBilagor: number;
  belopp: string | undefined;
  href: string;
  bild: { src: string; alt: string } | undefined;
  /** Kvittots eget datum (betaldatum, dokumentdatum som reserv) – ANVANDS
   * BARA for sorteringen inom arsgruppen, aldrig for aret. */
  datum: string | null;
  /** Domanens kostnad: avgor aret (kostnadensAr) och vad som raknas i
   * arsrubriken (summeraInlagt), via grupperaPerAr. */
  kostnad: Kostnad;
}

export default async function KvittolistaSida() {
  const { bostadId } = await kravBostad();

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

  // Ingangen till genomgangen: antal kvitton som varken ar arkiverade eller
  // kopplade till en hog. Kortet visas forst nar de ar tva eller fler
  // (docs/design.md, Kvittolistan): ett kort som fyller skarmens topp for en
  // enda post ar tyngre an vad posten ar vard. Medvetet val – med ett kvar kan
  // talen vara ungefarliga utan att nagot sager det.
  const antalOklassificerade = kostnadRader.filter((k) =>
    arOklassificerad(tillDomanKostnad(k)),
  ).length;

  // Varje kvitto bar sin del av projektens forsakringsersattning, sa att
  // "varav försäkringen" och "räknas med" stammer med projektsidan (CLAUDE.md,
  // 2026-12-09).
  const domanKostnader = new Map(
    (await medForsakring(bostadId, kostnadRader.map(tillDomanKostnad))).map((k) => [k.id, k]),
  );

  const rader = kostnadRader.map((k): KvittoRad => {
    const utkast = arUtkast(k);
    const notering = k.anteckning?.trim();
    const leverantor = k.leverantor?.trim();
    const datumRad = k.betaldatum ?? k.dokumentdatum;
    const datum = datumRad ? sparadDag(datumRad) : null;

    // Samma andrarad som pa startskarmen: leverantor och datum dampat under
    // anteckningen. Saknas anteckning ar leverantoren huvudtext och andraraden
    // bara datumet.
    let status: string;
    let atgard = false;
    if (utkast) {
      status = "Utkast · komplettera uppgifterna";
      atgard = true;
    } else if (notering) {
      status = [leverantor, datum].filter(Boolean).join(" · ");
    } else {
      status = datum ?? "";
    }

    const forstaBilaga = k.bilagor[0];
    const kostnad = domanKostnader.get(k.id)!;
    return {
      id: k.id,
      namn: notering || leverantor || "Kvitto",
      anteckning: !!notering,
      status,
      bilaga: bilagemarke({ arkiverad: k.arkiverad, utkast, antalBilagor: k._count.bilagor }),
      // Raden behaller fakturans totalbelopp – summan pa pappret – och visar
      // ROT-avdraget under, sa att arsrubriken (efter ROT) gar att rakna ihop
      // av raderna (docs/design.md, Listrader).
      // Ett kvitto som inte hor till bostaden: ingenting raknas, sa ingen
      // ROT-rad och ingen privatrad (docs/design.md, "Raden visar tillståndet
      // i stället för talet"). Tillstandet star pa en egen rad under
      // leverantor och datum.
      // Ett kvitto daterat fore tilltradet raknas aldrig och bar sitt
      // tillstand: samma rad som projektsidan, ROT-raden kvar (beloppet ingar
      // i arsrubriken), ingen "räknas med" och ett dampat belopp
      // (docs/design.md, "Ett kvitto före tillträdet räknas inte med någonstans").
      avgar: k.arkiverad
        ? { rot: 0, forsakring: 0, privat: 0, raknasMed: null }
        : avgarForKvitto(kostnad, raknasInteIUnderlaget(kostnad, granser)),
      tillstand: k.arkiverad ? HOR_INTE_TILL_BOSTADEN : (raknasInteRad(kostnad, granser) ?? undefined),
      atgard,
      utkast,
      antalBilagor: k._count.bilagor,
      // Soptunnans fraga hor till raden (src/lib/bilageborttagning.ts). Listan
      // visar inga tomma utkast (INTE_TOMT_UTKAST ovan), men regeln laser
      // raden sjalv i stallet for att lita pa urvalet.
      tomtUtkast: utkast && arTomtUtkast({ ...k, antalBilagor: k._count.bilagor }),
      belopp: utkast ? undefined : formateraKronor(k.totalbelopp ?? 0),
      href: utkast ? `/kostnad/nytt?utkast=${k.id}` : `/kostnad/${k.id}`,
      bild:
        utkast && forstaBilaga
          ? { src: `/bilaga/${forstaBilaga.id}?variant=visning`, alt: "Kvittobild" }
          : undefined,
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

  return (
    // Tre block med sidans bakgrund emellan, inte ett kort (docs/design.md,
    // Kvittolistan): kortet till fragorna, knappen och listan ar tre olika
    // saker och sag ut som en nar de delade kort. Luft och ytbyte, inte
    // linjer – samma grepp som landningssidans avsnitt.
    <Skarm bostadsnamn={bostadsnamn} rubrik="Kvitton" egnaKort>
      {kostnadRader.length === 0 ? (
        <Kort className="p-5">
          <p className="font-rubrik text-lg text-text-primar">
            Lägg till ditt första kvitto
          </p>
          <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
            Fånga kvittot medan det är färskt. Resten kan vänta – kvittot ligger
            kvar här tills du hinner berätta vad du gjort.
          </p>
          <Link href="/kostnad/nytt" className={`${PRIMARKNAPP_KLASS} mt-4`}>
            Lägg till kvitto
          </Link>
        </Kort>
      ) : (
        <>
          {/* Ingangen till projektet – ett kort i samma form som andelskortet
              pa startskarmen, FORE knappen (docs/design.md, Kvittolistan).
              Hela kortet leder till Skapa projekt och sager konsekvensen,
              inte uppmaningen: rubriken namnger ett tillstand, inte en
              uppgift. Faller bort vid noll och vid ett enda kvitto utan
              projekt, och da ligger knappen overst. */}
          {antalOklassificerade >= 2 ? (
            <Link href="/projekt/nytt" className="block">
              <Pilkort
                rubrik={`${antalOklassificerade} kvitton utan projekt`}
                rad="Tills du berättat vad de gällde är talen i ditt underlag ungefärliga."
              />
            </Link>
          ) : null}
          {/* Primarknappen fore listan – som pa startskarmen
              (docs/design.md, Kvittolistan). Listan kan bli hundratals rader
              och knappen ska inte krava att man scrollar forbi dem. Lag
              under listan till 2026-11-09. Kortet ovan ar inte listan, sa
              att det star forst bryter inte mot regeln. */}
          {/* Knappen star direkt pa sidans bakgrund, inte i ett kort
              (docs/design.md, Kvittolistan): ett kort runt en knapp ar en ram
              runt nagot som redan har en egen form. */}
          <div>
            <Link href="/kostnad/nytt" className={PRIMARKNAPP_KLASS}>
              Lägg till kvitto
            </Link>
          </div>

          {/* Varje ar ar en utfallbar sektion, och hela rubrikraden ar
              kontrollen (docs/design.md, Kvittolistan och "Utfällbara
              sektioner"). <details> haller laget i webblasaren utan att det
              sparas nagonstans – nasta besok borjar i serverns lage igen.
              "Utan betaldatum" star sist och falls som ett ar sedan
              2026-11-16 – till dess stod den alltid oppen och utan kontroll,
              och lastes darfor som vald bland de hopfallda aren. */}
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
              // Utan betaldatum falls som ett ar, med samma rubrikrad och pil:
              // fyra avdelare dar tre beter sig lika och en inte gor det
              // laste den fjarde som vald (uppmatt 2026-11-16).
              const etikett = grupp.ar === null ? `Utan betaldatum · ${antal}` : `${grupp.ar} · ${antal}`;
              // Det av summan som aldrig raknas: kvitton daterade fore
              // tilltradet, i summans eget matt (docs/design.md, "Årsrubriken
              // säger vad som inte räknas"). Under etiketten, som projektlistans
              // varav under namnet, och synligt aven hopfallt.
              const raknasInte =
                grupp.ar === null
                  ? 0
                  : arssummaSomRaknasInte(
                      grupp.poster.map((p) => p.kostnad),
                      granser,
                    );
              return (
                <details key={grupp.ar ?? "utan-betaldatum"} open={!hopfallda} className="group">
                  {/* Arsrubrik: egen rad pa --yta-nedsankt med artalet och
                      antalet kvitton till vanster, summan hogerstalld. En
                      hopfalld rubrik ar allt hon har att ga pa, och antalet
                      sager om aret ar vart att oppna.
                      Samma yta oppen som stangd (docs/design.md,
                      Kvittolistan): chevronen sager att den ar oppen.
                      Hovringsytan galler bara enheter som kan hovra –
                      future.hoverOnlyWhenSupported i tailwind.config.ts. */}
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 border-b border-linje bg-yta-nedsankt px-4 py-2 outline-none transition-colors hover:bg-yta-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-text-primar [&::-webkit-details-marker]:hidden">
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
        <Listrad
          key={r.id}
          namn={r.namn}
          anteckning={r.anteckning}
          status={r.status}
          kursivStatus
          bilaga={r.bilaga}
          {...r.avgar}
          tillstand={r.tillstand}
          atgard={r.atgard}
          belopp={r.belopp}
          beloppDampat={r.tillstand !== undefined}
          href={r.href}
          bild={r.bild}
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
