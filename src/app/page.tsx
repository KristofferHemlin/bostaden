// Startskarmen (docs/design.md, "Översikten, ny form", beslutat 2026-12-13).
// Tva lagen:
//
//   * Tom databas: forstaskarmen – rubrik som uppmaning, ett par meningar om
//     varfor kvitton ska sparas, och "Lägg till kvitto". Ingen rundtur, inga
//     pahittade siffror.
//   * Med innehall: hogst tva kort ovanfor bostadskortet (fler fälls ihop i
//     en samlad rad), bostadskortet med de tre talen, "Lägg till kvitto",
//     projekten och de sex senaste kvittona.
//
// Startskarmen har ingen synlig sidrubrik: den aktiva fliken heter redan
// "Oversikt". Innehallet borjar direkt under toppraden.
//
// Ingen inmatning har – bara lasning. All berakning bor i src/doman.
//
// Utan session visas i stallet landningssidan (docs/design.md, Landningssidan).
// Ingen inloggad ser den nagonsin; ingen utloggad nar startskarmen.

import { INGA_KVITTON_RAD, ingaKvittonRubrik } from "@/lib/sald-bostad-text";
import type { Metadata } from "next";
import Link from "next/link";
import {
  Avdelningsrubrik,
  Bekraftelseruta,
  Kort,
  Listrad,
  PRIMARKNAPP_KLASS,
  Skarm,
} from "@/components/skarm";
import { UtkastRaderaKnapp } from "@/app/kostnad/utkast-radera";
import { inlagtArsbelopp, samlatBelopp } from "@/doman/berakningar";
import { atgardKategoriText } from "@/doman/fragetradet";
import { bostadHeader } from "@/lib/bostad-header";
import { hamtaBostadsdata } from "@/lib/doman-fran-db";
import { projektarTextKarta } from "@/lib/projektar";
import { arTomtUtkast, INTE_TOMT_UTKAST } from "@/lib/tomt-utkast";
import { formateraKronor, sparadDag } from "@/lib/format";
import { aretISverige } from "@/lib/datum";
import { avgarForKvitto, bilagemarke } from "@/lib/kvittolista";
import { innehavsgranser, listradensTillstand, raknasInteRad } from "@/lib/raknas-inte-i-underlaget";
import { prisma } from "@/lib/prisma";
import { Landningssida } from "@/app/landningssida";
import {
  HJALTEBILDENS_ALT,
  LANDNINGSSIDANS_BESKRIVNING,
  LANDNINGSSIDANS_TITEL,
} from "@/innehall/landningssida";
import { TJANSTENS_NAMN } from "@/lib/kontakt";
import { hamtaAnvandare, kravBostad } from "@/lib/session";
import { utestaendeInbjudningar } from "@/lib/inbjudan";
import { AnslutKnapp } from "@/app/inbjudan/anslut-knapp";
import { cookies } from "next/headers";
import { Valkomstruta } from "@/components/valkomstruta";
import { VALKOMST_KAKA } from "@/lib/valkomst";
import { Inbjudningskort } from "@/app/inbjudan/inbjudningskort";
import { VantandeInbjudan } from "@/app/inbjudan/vantande-inbjudan";
import { svarsvagFor } from "@/app/export/svarsvag";
import {
  StartsidansDeklaration,
  besvaradeText,
  deklarationerMedFragorKvar,
  antalAttSortera,
  attSorteraText,
} from "@/app/startsidans-deklarationer";
import { hogarnasAdress } from "@/lib/hogar";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { deklarationensRubrik, fragorKvar } from "@/lib/deklaration-text";
import { deklarationensAdress } from "@/lib/tillbaka";
import { antalKvittonUtanProjekt, raknasInteMedIder } from "@/doman/genomgang";
import {
  KVITTON_UTAN_PROJEKT_RAD,
  kvittonUtanProjektText,
  visasKvittonUtanProjekt,
} from "@/app/kostnad/kvitton-utan-projekt";
import {
  UPPGIFTENS_SOKVAG,
  UPPGIFTENS_TEXT,
  nastaUppgift,
  type Bostadssvar,
  type Bostadsuppgift,
} from "@/lib/bostadsuppgifter";
import { namnUrEpost } from "@/lib/initialer";
import { KortenOverst, type PostOverst } from "@/components/oversikt/korten-overst";
import { LetarRad, NyBostadRad, TillagdRad } from "@/components/oversikt/ny-bostad";
import { harOsaldBostadUtom } from "@/lib/bostader";
import { lasSparadSokning, sparaSteget } from "@/lib/bostadstips/lagring";
import { Avatar, Ikonruta, KompaktKort } from "@/components/oversikt/kompakt";
import { Bostadskort } from "@/components/oversikt/bostadskort";
import { KlarDeklarationKort } from "@/components/oversikt/klar-deklaration";
import {
  kvittonUtanBeloppRad,
  kvittonUtanBeloppRubrik,
  kvittonUtanBeloppSokvag,
  visasKvittonUtanBelopp,
} from "@/lib/kvitton-utan-belopp";
import { Kvittorad } from "@/components/kvittorad";
import { hamtaSparatKvitto } from "@/components/kvitto/sparat-kvitto";
import { SparatKvittoRad } from "@/components/kvitto/sparat-kvitto-rad";
import {
  ChecklistaIkon,
  CirkeldiagramIkon,
  DokumentIkon,
  HusKronorIkon,
  KameraIkon,
  MappPlusIkon,
} from "@/components/oversiktsikoner";

export const dynamic = "force-dynamic";

// Inloggad heter sidan "Översikt", som fliken. Utloggad far landningssidan
// sin metadata (docs/design.md, "Sidans metadata"): titel och beskrivning
// skrivna for ett sokresultat, och hjaltebilden som delningsbild.
// Ett eget openGraph ersatter rotens helt, darfor star siteName och de andra
// har igen. hamtaAnvandare ar cachad per begaran.
//
// Titlarna ar `absolute` med flit: rotlayoutens mall galler bara sidor i
// segmenten UNDER den, inte den har sidan som delar segment med den.
// Uppmatt 2026-10-23: fliken hette "Dra av renovering vid försäljning" utan
// "– Kvittobo", och den inloggade oversikten har av samma skal hetat bara
// "Översikt".
export async function generateMetadata(): Promise<Metadata> {
  if (await hamtaAnvandare()) return { title: { absolute: `Översikt – ${TJANSTENS_NAMN}` } };
  return {
    title: { absolute: `${LANDNINGSSIDANS_TITEL} – ${TJANSTENS_NAMN}` },
    description: LANDNINGSSIDANS_BESKRIVNING,
    alternates: { canonical: "/" },
    openGraph: {
      title: `${LANDNINGSSIDANS_TITEL} – ${TJANSTENS_NAMN}`,
      description: LANDNINGSSIDANS_BESKRIVNING,
      siteName: TJANSTENS_NAMN,
      locale: "sv_SE",
      type: "website",
      url: "/",
      images: [
        { url: "/delningsbild-landningssida.jpg", width: 1200, height: 630, alt: HJALTEBILDENS_ALT },
      ],
    },
  };
}

export default async function Oversikt({
  searchParams,
}: {
  searchParams: Promise<{ ansluten?: string; sparat?: string; tillagd?: string; ny?: string }>;
}) {
  // hamtaAnvandare ar cachad per begaran (rot-layouten har redan kallat den)
  // och gor inga databasanrop utan session.
  const anvandare = await hamtaAnvandare();
  if (!anvandare) return <Landningssida />;

  const { anvandareId, bostadId, agarandel, antalBostader, bostader } = await kravBostad();
  // Efter en accepterad inbjudan (src/app/inbjudan/actions.ts): appen sager
  // vilken bostad man nu tittar pa, och var de andra finns (docs/design.md,
  // "Att äga flera bostäder"). Annars accepterar man och ingenting syns handa.
  const sok = await searchParams;
  const nyssAnsluten = sok?.ansluten === "1";
  // Efter ett sparat kvitto, nar hon kom harifran (docs/design.md,
  // "Kvittosidorna, ny form").
  const sparatKvitto = await hamtaSparatKvitto(sok?.sparat, bostadId);
  // Efter en tillagd bostad (src/app/bostader/actions.ts, docs/design.md "Att
  // lägga till en bostad"): den nya ar aktiv, och raden namnger den som var
  // aktiv innan. Bada id:na maste vara hennes bostader – annars ingen rad.
  const tidigareBostad =
    sok?.ny === bostadId && sok?.tillagd !== bostadId
      ? (bostader.find((b) => b.id === sok?.tillagd) ?? null)
      : null;
  // Inbjudningar till den inloggades adress (docs/design.md, "Att bjuda in en
  // delagare"): de visas har oavsett hur hen kom hit, med en knapp att
  // ansluta. Den som redan har en bostad behaller den – den nya blir aktiv
  // och den gamla nas i vaxlaren ("Att äga flera bostäder"). Inbjudningar
  // till en bostad hen redan ar medlem i visas inte (se utestaendeInbjudningar).
  const inbjudningar = await utestaendeInbjudningar(anvandare.epost, anvandare.id);
  const { bostad, kostnader, projektRader, kostnadRader } = await hamtaBostadsdata(bostadId);
  // Samma arstext som projektlistan och projektsidan (projektarTextKarta).
  const projektar = projektarTextKarta(projektRader, kostnadRader);
  // Inbjudningar FRAN den har bostaden som annu inte besvarats: en kompakt
  // rad hogt upp, ett pastaende och ingen uppmaning. Besvarade inbjudningar
  // visas inte – vilka som har tillgang hor hemma i installningarna.
  const vantandeInbjudningar = await prisma.inbjudan.findMany({
    where: { bostad_id: bostadId, status: "utestaende" },
    orderBy: { skapad_at: "asc" },
    // Har lanken mejlats? Raden sager det (docs/design.md, "Inbjudningsmejlet").
    select: { id: true, epost: true, _count: { select: { mejl: true } } },
  });

  const { bostadsnamn } = bostadHeader(bostad);

  // Deklarationerna (docs/design.md, "Deklarationsresan"). Fore all
  // forsaljning finns ingen, och inget kort.
  const dekl = await hamtaDeklarationerna(bostadId, anvandare.id, agarandel);

  // De sex senast tillagda kvittona for listan – egen lasning eftersom domanens
  // kostnadstyp inte bar leverantor, anteckning eller dokumentdatum. Antal
  // kvitton lases separat: listan ar kapad till sex.
  const [senasteKvitton, antalKvitton, utanBelopp] = await Promise.all([
    prisma.kostnad.findMany({
      // Tomma utkast visas inte bland de sex senaste (src/lib/tomt-utkast.ts).
      where: { bostad_id: bostadId, arkiverad: false, ...INTE_TOMT_UTKAST },
      // Sorterad pa nar kvittot lades in, inte pa kvittots datum
      // (docs/design.md, Listrader): jobbet ar att bekrafta att det just
      // sparade kvittot kom med.
      orderBy: { skapad_at: "desc" },
      take: 6,
      select: {
        id: true,
        leverantor: true,
        anteckning: true,
        totalbelopp: true,
        betaldatum: true,
        dokumentdatum: true,
        skapad_at: true,
        // Soptunnans fraga hor till raden: tomt eller inte avgors av samma
        // falt som tomt-utkast-regeln laser (src/lib/tomt-utkast.ts).
        utkast_belopp: true,
        rot_utnyttjat: true,
        // Svaret "Räkna inte med det" ger raden sitt tillstand.
        raknas_inte_med: true,
        // Soptunnan pa ett utkast fragar nar det har bilagor
        // (src/lib/bilageborttagning.ts).
        _count: { select: { bilagor: true } },
      },
    }),
    prisma.kostnad.count({
      where: { bostad_id: bostadId, arkiverad: false, ...INTE_TOMT_UTKAST },
    }),
    // Kvitton som saknar belopp: utkast som inte ar tomma, samma urval som
    // Återstår (docs/design.md, "Kvitton som saknar belopp går först i nästa
    // steg"). Senast tillagda forst, och id:t racker for lanken.
    prisma.kostnad.findMany({
      where: { bostad_id: bostadId, arkiverad: false, totalbelopp: null, ...INTE_TOMT_UTKAST },
      orderBy: [{ skapad_at: "desc" }, { id: "asc" }],
      select: { id: true },
    }),
  ]);

  // Aret i Stockholm, inte i UTC (CLAUDE.md, "Ett datum utan sin tidszon är
  // inte en dag"). Provat i tester/nyarsnatten-startskarmen.test.ts.
  const VISAT_AR = aretISverige();

  // "Utgifter {ar}" ar summan av allt som lagts in i ar, klassificerat eller
  // ej – det som lagts in, inte ett avdrag (docs/design.md, Metrikblock).
  const inlagt = inlagtArsbelopp({ kostnader }, VISAT_AR);
  // "Utgifter totalt": allt som lagts in pa bostaden, oavsett ar, datum och
  // klassificering (docs/design.md, Metrikblock).
  const samlat = samlatBelopp({ kostnader });

  // Samma tal som knuffen pa deklarationen (antalKvittonUtanProjekt, 2026-12-20).
  const antalUtanProjekt = antalKvittonUtanProjekt(kostnader, raknasInteMedIder(kostnadRader));
  const domanKostnadPerId = new Map(kostnader.map((k) => [k.id, k]));

  const tomt = kostnader.length === 0;

  // Registreringen satter kakan nar bostaden sparats; rutan tar bort den
  // (docs/design.md, "Välkomstrutan efter registreringen").
  const valkomst = (await cookies()).get(VALKOMST_KAKA)?.value === "1";

  // Slutforsaljningen: bostadskortet blir gront nar bostaden ar sald, och nar
  // deklarationen ar klar star dess tal i ett eget kort med "Öppna
  // underlaget" som skarmens orange element (docs/design.md, "Översikten, ny
  // form").
  const saldDatum = bostad.forsaljningsdatum ? sparadDag(bostad.forsaljningsdatum) : null;
  const klarSlut = dekl.deklarationer.find((d) => d.slag === "slut" && d.lage === "klar") ?? null;
  // En sald bostad (docs/design.md, "En såld bostad", 2026-12-15 och
  // 2026-12-16): oversikten har ingen Lägg till kvitto – den finns pa fliken
  // Kvitton – och det orange elementet ar deklarationens.
  const sald = bostad.forsaljningsdatum !== null;

  // Fragan om en ny bostad (docs/design.md, "Att lägga till en bostad"): bara
  // nar slutforsaljningens deklaration ar klar, hon inte har nagon annan
  // bostad som inte ar sald. Raden har inget kryss (beslutat 2026-12-15) och
  // forsvinner nar en ny bostad lagts till.
  const visaNyBostadRad =
    bostad.forsaljningsdatum !== null && klarSlut !== null && !harOsaldBostadUtom(bostader, bostadId);
  // Raden for den som letar heter "Dina sökförslag" nar hon har sparade svar
  // for bostaden (docs/design.md, "Bostadstips efter försäljningen").
  const harSparadSokning = visaNyBostadRad ? (await lasSparadSokning(anvandareId, bostadId)) !== null : false;
  // Att hon sag raden raknas, en gang om dagen, som forsta steget i
  // bostadstipsens statistik (src/lib/bostadstips/statistik.ts).
  if (visaNyBostadRad) await sparaSteget(anvandareId, bostadId, "rad_visad");

  // Projektkortet: det hon gjort ska synas dar hon landar. Bara projekt vars
  // fragor ar besvarade, inga belopp. Aret ar kvittonas betaldatum, som pa
  // projektets sida (docs/design.md, "Startskärmen med innehåll").
  const senasteProjekt = projektRader
    .filter((p) => p.atgardstyp !== null)
    .sort((a, b) => b.skapad_at.getTime() - a.skapad_at.getTime())
    .slice(0, ANTAL_PROJEKT_PA_STARTSIDAN)
    .map((p) => ({
      id: p.id,
      namn: p.namn,
      status: [projektar.get(p.id), atgardKategoriText(p.atgardstyp, p.battre_kvalitet)]
        .filter(Boolean)
        .join(" · "),
    }));

  // Korten ovanfor bostadskortet (docs/design.md, "Översikten, ny form"), i
  // ordningen som avgor vilka tva som syns: deklarationer med fragor kvar,
  // den aldsta forsaljningen forst; inbjudan till mig; nasta steg; mina
  // vantande inbjudningar. Ar de fler an ett blir alla kompakta.
  const deklarationerKvar = deklarationerMedFragorKvar(dekl.deklarationer);
  // Efter forsaljningen ar kvitton utan projekt fragor i slutforsaljningens
  // deklaration och sorteras i hogarna; deklarationens kort leder dit
  // (docs/design.md, "Översikten, ny form", beslutat av Kristoffer
  // 2026-12-21). Nasta steg upprepar dem inte.
  const nastaStegForst = nastaStegFor(
    utanBelopp.map((k) => k.id),
    antalUtanProjekt,
    { kopeskilling: bostad.kopeskilling, agarandel },
  );
  const nastaSteg = nastaStegForst?.slag === "kvitton" && sald ? null : nastaStegForst;
  const antalOverst =
    deklarationerKvar.length + inbjudningar.length + (nastaSteg ? 1 : 0) + vantandeInbjudningar.length;
  const kompakt = antalOverst > 1;

  const poster: PostOverst[] = [
    ...deklarationerKvar.map((d) => ({
      nyckel: `deklaration-${d.id}`,
      sammanfattning: `${deklarationensRubrik(d)}, ${fragorKvar(d.kvar)}`,
      innehall: kompakt ? (
        <KompaktKort
          href={antalAttSortera(d) > 0 ? hogarnasAdress(d) : deklarationensAdress(d)}
          ikon={
            <Ikonruta>
              <ChecklistaIkon />
            </Ikonruta>
          }
          rubrik={deklarationensRubrik(d)}
          rad={antalAttSortera(d) > 0 ? attSorteraText(antalAttSortera(d)) : `${fragorKvar(d.kvar)} · ${besvaradeText(d)}`}
          data={{ "data-startsidans-deklaration": d.slag }}
        />
      ) : (
        <StartsidansDeklaration
          d={d}
          delad={dekl.fakta.delad}
          vag={svarsvagFor(d, dekl)}
          primar={sald && d.slag === "slut"}
        />
      ),
    })),
    ...inbjudningar.map((vy) => ({
      nyckel: `inbjudan-${vy.id}`,
      sammanfattning: `Inbjudan från ${vy.inbjudarEpost ? namnUrEpost(vy.inbjudarEpost) : "en delägare"}`,
      innehall: kompakt ? (
        <KompaktKort
          href={`/inbjudan/${vy.id}`}
          ikon={<Avatar epost={vy.inbjudarEpost} />}
          rubrik={`Inbjudan från ${vy.inbjudarEpost ? namnUrEpost(vy.inbjudarEpost) : "en delägare"}`}
          rad={vy.bostadsnamn}
          data={{ "data-inbjudan-till-mig": "" }}
        />
      ) : (
        <div data-inbjudan-till-mig="">
          <Kort className="p-5">
            <div className="flex items-start gap-3">
              <Avatar epost={vy.inbjudarEpost} />
              <div className="min-w-0 flex-1">
                <Inbjudningskort vy={vy}>
                  {/* Sekundar: "Lägg till kvitto" behaller orange pa startskarmen. */}
                  <AnslutKnapp inbjudanId={vy.id} sekundar />
                </Inbjudningskort>
              </div>
            </div>
          </Kort>
        </div>
      ),
    })),
    ...(nastaSteg
      ? [
          {
            nyckel: `nasta-${nastaSteg.slag}`,
            sammanfattning: nastaSteg.sammanfattning,
            innehall: <NastaStegKort steg={nastaSteg} />,
          },
        ]
      : []),
    ...vantandeInbjudningar.map((i) => ({
      nyckel: `vantande-${i.id}`,
      sammanfattning: `${namnUrEpost(i.epost)} har inte svarat`,
      innehall: <VantandeInbjudan id={i.id} epost={i.epost} mejlad={i._count.mejl > 0} />,
    })),
  ];

  const laggTillKvitto = (
    <Link href="/kostnad/nytt?fran=/" className={`${PRIMARKNAPP_KLASS} gap-2`}>
      <KameraIkon />
      Lägg till kvitto
    </Link>
  );

  return (
    // egnaKort: pa oversikten hor bostadskortet och listorna hemma i OLIKA
    // kort med luft emellan (docs/design.md, "Genomgaende struktur").
    // Ingen sidrubrik: den aktiva fliken heter redan "Oversikt".
    <Skarm bostadsnamn={bostadsnamn} egnaKort>
      {/* Valkomstrutan, en gang, direkt efter registreringen
          (src/lib/valkomst.ts). */}
      {valkomst ? <Valkomstruta /> : null}
      {/* Ingen synlig sidrubrik (se ovan), men sidan har en: utan den har en
          skarmlasare ingen titel att meddela nar sidan oppnas. Forstaskarmen
          har en synlig rubrik i stallet. */}
      {!tomt || sald ? <h1 className="sr-only">Översikt</h1> : null}
      {/* Bekraftelsen efter anslutning raknas inte bland korten overst: den
          ar tillfallig (docs/design.md, "Översikten, ny form"). */}
      {/* Efter ett sparat kvitto, nar hon kom harifran (docs/design.md,
          "Kvittosidorna, ny form"). Tillfallig, som bekraftelsen nedan. */}
      {sparatKvitto ? <SparatKvittoRad {...sparatKvitto} /> : null}
      {tidigareBostad ? <TillagdRad ny={bostadsnamn} tidigare={tidigareBostad.namn} /> : null}
      {nyssAnsluten ? (
        <Bekraftelseruta>
          Du tittar nu på {bostadsnamn}.
          {antalBostader > 1
            ? antalBostader > 2
              ? " Dina andra bostäder når du genom att trycka på adressen högst upp."
              : " Din andra bostad når du genom att trycka på adressen högst upp."
            : null}
        </Bekraftelseruta>
      ) : null}
      {klarSlut ? <KlarDeklarationKort slut={klarSlut} vy={dekl} /> : null}
      {/* Under deklarationskortet, och utanfor de hogst tva korten ovanfor
          bostadskortet. */}
      {visaNyBostadRad ? <NyBostadRad /> : null}
      {/* Raden for den som letar visas och forsvinner med raden ovanfor
          (docs/design.md, "Bostadstips efter försäljningen"). */}
      {visaNyBostadRad ? <LetarRad sparad={harSparadSokning} /> : null}
      <KortenOverst poster={poster} />
      {tomt && sald ? (
        // Forstaskarmen ar for den som ska borja samla kvitton, inte for den
        // som redan har salt. Kortet star bara tills deklarationen ar klar:
        // da sager deklarationskortet samma sak (docs/design.md, "En såld
        // bostad", 2026-12-15 och 2026-12-16).
        klarSlut ? null : (
          <Kort>
            <section className="p-5" data-sald-utan-kvitton="">
              <h2 className="font-rubrik text-lg text-text-primar">{ingaKvittonRubrik(bostadsnamn)}</h2>
              <p className="mt-2 font-granssnitt text-sm text-text-sekundar">{INGA_KVITTON_RAD}</p>
            </section>
          </Kort>
        )
      ) : tomt ? (
        <Forstaskarmen />
      ) : (
        <>
          <Bostadskort
            samlat={samlat}
            ar={VISAT_AR}
            arsbelopp={inlagt}
            antalKvitton={antalKvitton}
            saldDatum={saldDatum}
          />

          {/* Direkt under bostadskortet, och skarmens enda orange element.
              En sald bostad har den inte: da ar det orange elementet
              deklarationens ("Svara på frågorna" eller "Öppna underlaget"),
              och kvitton laggs in fran fliken Kvitton (docs/design.md, "En
              såld bostad", 2026-12-16). */}
          {sald ? null : laggTillKvitto}

          {/* Projektkortet, mellan knappen och kvittolistan. Finns inga
              projekt visas det inte alls – ett tomt kort vore en paminnelse
              om nagot ogjort (docs/design.md, "Startskarmen med innehall"). */}
          {senasteProjekt.length > 0 ? (
            <Kort>
              <div className="flex items-start justify-between gap-3 border-b border-linje p-4">
                <h2 className="font-rubrik text-base text-text-primar">Projekt</h2>
                <Link
                  href="/projekt"
                  className="shrink-0 font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar"
                >
                  Visa alla
                </Link>
              </div>
              <div className="divide-y divide-linje">
                {senasteProjekt.map((p) => (
                  <Listrad key={p.id} href={`/projekt/${p.id}`} namn={p.namn} status={p.status} />
                ))}
              </div>
            </Kort>
          ) : null}

          <Kort>
            <div className="flex items-start justify-between gap-3 border-b border-linje p-4">
              <div>
                <h2 className="font-rubrik text-base text-text-primar">
                  Senaste kvitton
                </h2>
                <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar">
                  De sex senast tillagda
                </p>
              </div>
              <Link
                href="/kostnad"
                className="shrink-0 font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar"
              >
                Visa alla
              </Link>
            </div>

            {/* Tva rader per kvitto (docs/design.md, "Översikten, ny form"):
                bilagan i en ikonruta, anteckningen och "leverantör · datum",
                beloppet och vad det raknas med. Inga avdragsrader har. */}
            <div className="divide-y divide-linje">
              {senasteKvitton.map((k) => {
                const notering = k.anteckning?.trim();
                // Ett utkast: kvittot valt men uppgifterna inte ifyllda an.
                const utkast = k.totalbelopp === null;
                const domanKostnad = domanKostnadPerId.get(k.id);
                // Samma tillstand som kvittolistan: daterat fore tilltradet
                // eller efter forsaljningen raknas inte, och raden sager det.
                // Svaret "Räkna inte med det" likasa (2026-12-17); det andrar
                // inget tal, sa raknasAldrig foljer bara innehavet.
                const granser = innehavsgranser(bostad);
                const raknasAldrig = domanKostnad ? raknasInteRad(domanKostnad, granser) !== null : false;
                const raknasInteText = domanKostnad
                  ? listradensTillstand(domanKostnad, granser, k.raknas_inte_med === true)
                  : null;
                const datumRad = k.dokumentdatum ?? k.betaldatum;
                return (
                  <Kvittorad
                    key={k.id}
                    href={utkast ? `/kostnad/nytt?utkast=${k.id}&fran=/` : `/kostnad/${k.id}?fran=/`}
                    namn={notering || k.leverantor || "Utkast"}
                    anteckning={!!notering}
                    leverantor={k.leverantor}
                    datum={datumRad ? sparadDag(datumRad) : null}
                    utkast={utkast}
                    bilaga={bilagemarke({ arkiverad: false, utkast, antalBilagor: k._count.bilagor })}
                    belopp={utkast ? undefined : formateraKronor(k.totalbelopp ?? 0)}
                    // Bara vad kvittot raknas med, ur berakningen – inte
                    // avdragsraderna (docs/design.md, "Översikten, ny form").
                    raknasMedUnderBelopp={domanKostnad && !utkast ? avgarForKvitto(domanKostnad, raknasAldrig).raknasMed : null}
                    tillstand={raknasInteText}
                    slutknapp={
                      utkast ? (
                        <UtkastRaderaKnapp
                          kostnadId={k.id}
                          lage="ikon"
                          antalBilagor={k._count.bilagor}
                          tomt={arTomtUtkast({ ...k, antalBilagor: k._count.bilagor })}
                        />
                      ) : undefined
                    }
                  />
                );
              })}
            </div>
          </Kort>
        </>
      )}
    </Skarm>
  );
}

// Hur manga projekt kortet visar (docs/design.md, "Startskärmen med
// innehåll": de tre senast skapade).
const ANTAL_PROJEKT_PA_STARTSIDAN = 3;

type NastaSteg =
  | { slag: "utan_belopp"; ider: string[]; sammanfattning: string }
  | { slag: "kvitton"; antal: number; sammanfattning: string }
  | { slag: Bostadsuppgift; sammanfattning: string };

/** Nasta steg, ett i taget (docs/design.md, "Översikten, ny form"): N kvitton
 *  som saknar belopp, annars N
 *  kvitton utan projekt, annars kopeskillingen, annars agarandelen. */
function nastaStegFor(utanBelopp: string[], antalUtanProjekt: number, svar: Bostadssvar): NastaSteg | null {
  // Kvitton som saknar belopp gar forst, fran ett (docs/design.md, 2026-12-15).
  if (visasKvittonUtanBelopp(utanBelopp.length)) {
    return { slag: "utan_belopp", ider: utanBelopp, sammanfattning: kvittonUtanBeloppRubrik(utanBelopp.length) };
  }
  if (visasKvittonUtanProjekt(antalUtanProjekt)) {
    return { slag: "kvitton", antal: antalUtanProjekt, sammanfattning: kvittonUtanProjektText(antalUtanProjekt) };
  }
  const uppgift = nastaUppgift(svar);
  if (!uppgift) return null;
  return { slag: uppgift, sammanfattning: NASTA_STEG_SAMMANFATTNING[uppgift] };
}

/** Vad nasta steg ar, i den samlade raden. */
const NASTA_STEG_SAMMANFATTNING: Record<Bostadsuppgift, string> = {
  kopeskilling: "Köpeskillingen saknas",
  agarandel: "Din ägarandel saknas",
};

const NASTA_STEG = "Nästa steg";

/** Etiketten "NÄSTA STEG" ovanfor kortet, och kortet med sin ikon. Kortets
 *  texter ar desamma som forut (src/app/kostnad/kvitton-utan-projekt.tsx,
 *  src/lib/bostadsuppgifter.ts). */
function NastaStegKort({ steg }: { steg: NastaSteg }) {
  const kort =
    steg.slag === "utan_belopp" ? (
      <KompaktKort
        href={kvittonUtanBeloppSokvag(steg.ider)}
        ikon={
          <Ikonruta>
            <DokumentIkon />
          </Ikonruta>
        }
        rubrik={kvittonUtanBeloppRubrik(steg.ider.length)}
        rad={kvittonUtanBeloppRad(steg.ider.length)}
        data={{ "data-kvitton-utan-belopp": "" }}
      />
    ) : steg.slag === "kvitton" ? (
      <KompaktKort
        href="/projekt/nytt"
        ikon={
          <Ikonruta>
            <MappPlusIkon />
          </Ikonruta>
        }
        rubrik={kvittonUtanProjektText(steg.antal)}
        rad={KVITTON_UTAN_PROJEKT_RAD}
        data={{ "data-kvitton-utan-projekt": "" }}
      />
    ) : (
      <KompaktKort
        href={UPPGIFTENS_SOKVAG[steg.slag]}
        ikon={<Ikonruta>{steg.slag === "kopeskilling" ? <HusKronorIkon /> : <CirkeldiagramIkon />}</Ikonruta>}
        rubrik={UPPGIFTENS_TEXT[steg.slag].fraga}
        rad={UPPGIFTENS_TEXT[steg.slag].rad}
        data={{ "data-fragekort": "" }}
      />
    );
  return (
    <div className="flex flex-col gap-2" data-nasta-steg="">
      <Avdelningsrubrik className="px-1">{NASTA_STEG}</Avdelningsrubrik>
      {kort}
    </div>
  );
}

/** Forstaskarmen (docs/design.md, "Förstaskärmen för en ny användare"):
 *  texterna ordagrant, en liten bild overst och numrerade rader under "Så
 *  fungerar det". */
function Forstaskarmen() {
  return (
    // Forstaskarmen: den som just skapat kontot vet inte varfor kvitton ska
    // sparas. Skarmen ska saga det, inte forutsatta det.
    <Kort className="p-5">
      <ForstaskarmensBild />
      {/* Sidans rubrik for en ny anvandare – det en skarmlasare meddelar nar
          sidan oppnas. */}
      <h1 className="mt-4 font-rubrik text-lg text-text-primar">
        Spara kvittona nu, dra av dem när du säljer
      </h1>
      <p className="mt-2 font-granssnitt text-sm text-text-sekundar">
        Renoveringar och förbättringar sänker vinstskatten den dag bostaden
        säljs, och ett kvitto är det enklaste beviset som finns. Kvitton
        bleknar och mejl försvinner – lägg in dem medan de finns kvar.
      </p>
      <Link href="/kostnad/nytt?fran=/" className={`${PRIMARKNAPP_KLASS} mt-5 gap-2`}>
        <KameraIkon />
        Lägg till kvitto
      </Link>

      {/* Tva rader om hur det gar till, i samma kort under knappen
          (docs/design.md, "Forstaskarmen for en ny anvandare"). Stort
          mellanrum upp till rubriken sa den inte lases som knappens
          underrubrik, tatt mellan raderna sa de lases som steg i en ordning.
          Numrerade med sma sandfargade cirklar sedan 2026-12-13. */}
      <div className="mt-8">
        <h2 className="font-granssnitt text-sm font-medium text-text-sekundar">
          Så fungerar det
        </h2>
        <ol className="mt-2 space-y-1.5">
          {SA_FUNGERAR_DET.map((rad, i) => (
            <li key={i} className="flex gap-2.5">
              <span
                aria-hidden
                className="mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full bg-sand font-granssnitt text-xs font-semibold text-text-primar"
              >
                {i + 1}
              </span>
              <p className="font-granssnitt text-sm text-text-sekundar">{rad}</p>
            </li>
          ))}
        </ol>
      </div>
    </Kort>
  );
}

// Texterna ordagrant ur docs/design.md, "Förstaskärmen för en ny användare".
// Mittenraden lod till 2026-11-16 "Skattefrågorna kommer senare, inte nu. Du
// svarar på dem när du vill, och senast när du säljer." – den gav henne lov
// att sluta.
const SA_FUNGERAR_DET = [
  "Fota kvittot eller ladda upp fakturan. Appen läser av belopp, datum och leverantör.",
  "Berätta vad du gjorde när du har tid. Kvitton som hörde ihop samlas i ett projekt, och några frågor om det gör talen i underlaget exakta.",
] as const;

/** Den lilla bilden overst i forstaskarmens kort: ett kvitto pa --yta-bas med
 *  en mjuk sandform. Dekor. */
function ForstaskarmensBild() {
  return (
    <div aria-hidden className="relative h-24 overflow-hidden rounded-lg bg-yta-bas">
      <span className="absolute -right-6 -top-10 h-32 w-32 rounded-full bg-sand opacity-60" />
      <span className="absolute -bottom-12 left-6 h-24 w-24 rounded-full bg-sand opacity-30" />
      <svg viewBox="0 0 64 80" className="absolute left-1/2 top-1/2 h-[72px] w-auto -translate-x-1/2 -translate-y-1/2 -rotate-6">
        <path
          d="M6 4h52v68l-6.5-4-6.5 4-6.5-4-6.5 4-6.5-4-6.5 4-6.5-4L6 72z"
          fill="var(--yta-upphojd)"
          stroke="var(--sand-mork)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="14" y="14" width="24" height="4" rx="2" fill="var(--text-primar)" />
        <rect x="14" y="26" width="36" height="2.5" rx="1.25" fill="var(--linje)" />
        <rect x="14" y="33" width="30" height="2.5" rx="1.25" fill="var(--linje)" />
        <rect x="14" y="40" width="34" height="2.5" rx="1.25" fill="var(--linje)" />
        <rect x="14" y="52" width="16" height="3" rx="1.5" fill="var(--text-sekundar)" />
        <rect x="36" y="51" width="14" height="5" rx="2.5" fill="var(--accent-ljus)" />
      </svg>
    </div>
  );
}
