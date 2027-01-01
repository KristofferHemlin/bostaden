// Kvittots skarm (docs/design.md, "Ett kvitto ar en skarm, inte tva"): lasläge
// och andringslage pa SAMMA rutt – rutten /redigera finns inte langre.
// Lasläget ar alltid utgangspunkten, sidan oppnas aldrig redigerbar. En dampad
// "Ändra" i sammanfattningens horn (i <KvittoKort>) gor sammanfattningen till
// ett formular med Spara och Avbryt PA PLATS, ingen navigering – se den
// filens kommentar for hela vaxlingen.
//
// Bilagan ligger overst i bagge lagena, i stor forhandsvisning
// (<Bilagor storForhandsvisning>). Ingen egen rubrik ovanfor:
// <Skarm> far ingen `rubrik`-prop har. Anteckningen ar ingen rubrik over
// bilden – den inleder i stallet sjalva sammanfattningen, tillsammans med
// belopp, datum och leverantor, och faller tillbaka pa leverantoren nar den
// saknas.
//
// Ingen statusrad, ingen projektrad, ingen prick: oklassificerad ar det
// normala tillstandet och kan vara det i aratal – att marka det som en brist
// motsager hela produkten. Ar kvittot kopplat till en gruppering visas den
// som en dampad rad med namnet; ar det inte kopplat visas ingen rad alls.
// Detsamma galler ett eventuellt privat belopp.
//
// Delar flera personer bostaden star vem som lade in kvittot som en dampad rad
// (docs/design.md, "Samagande – medlemskapet") – aldrig for en ensam agare,
// och aldrig for ett aldre kvitto dar uppgiften saknas.

import { notFound, redirect } from "next/navigation";
import { KvittoKort } from "./kvitto-kort";
import { tillbakansNamn } from "@/lib/forsaljningsnamn";
import { kvittotsBakatlank, tolkaUrsprung } from "@/lib/kvitto-ursprung";
import { Skarm } from "@/components/skarm";
import { bostadHeader } from "@/lib/bostad-header";
import { medForsakring, tillDomanKostnad } from "@/lib/doman-fran-db";
import { bidragAvgarRad, forsakringAvgarRad, raknasMedRad } from "@/lib/kvittolista";
import { arBortvalt, avrunda, erhalletBidragForKostnad, forsakringForKostnad, privatBelopp } from "@/doman/berakningar";
import { lasarenFran } from "@/lib/agarperioder";
import { foreLasarensEgetKop, innehavsgranser, raknasInteIUnderlaget } from "@/lib/raknas-inte-i-underlaget";
import { listaKostnadsbilagor } from "@/lib/lagring/bilagor";
import { enkelPrivatUppdelning } from "@/lib/kostnadsuppdelning";
import {
  formateraKronor,
  sparadDag,
  orenTillFalt,
  rotRadILaslage,
} from "@/lib/format";
import { kvittodatumNotis } from "@/lib/kvittodatum-notis";
import type { Metadata } from "next";
import { arGiltigtId } from "@/lib/giltigt-id";
import { hamtaProjektnamn, hamtaProjektval } from "@/lib/projektnamn";
import { prisma } from "@/lib/prisma";
import { upphovsrad } from "@/lib/samagande";
import { hamtaSorteringsurval, sorteringenGaller } from "@/lib/deklarationsforslag";
import { antalMedlemmar, kravBostad } from "@/lib/session";

export const dynamic = "force-dynamic";

// Sidans titel ar kvittots namn – samma som rubriken i lasläget
// (anteckningen, annars leverantoren), sa att tva oppna kvitton gar att skilja
// at. Samma uppslag som sidan: bara i den aktiva bostaden.
//
// Finns kvittot inte kastar ocksa metadatan notFound(), inte en reservtitel.
// Next 15 stralar metadata separat fran sidan: en lyckad generateMetadata
// skriver sin titel over 404-sidans en stund efter att den visats, och
// fliken stod pa "Kvitto – Kvittobo" over en sida som sa att kvittot inte
// finns (uppmatt 2026-10-23). Titeln antydde da att det lag ett kvitto dar.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!arGiltigtId(id)) notFound();
  const { bostadId } = await kravBostad();
  const k = await prisma.kostnad.findFirst({
    where: { id, bostad_id: bostadId },
    select: { anteckning: true, leverantor: true },
  });
  if (!k) notFound();
  return { title: k.anteckning?.trim() || k.leverantor?.trim() || "Kvitto" };
}

export default async function KostnadSida({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  /** `fran`: varifran kvittot oppnades, sa att tillbakalanken leder dit
   *  (src/lib/kvitto-ursprung.ts). */
  searchParams: Promise<{ fran?: string | string[] }>;
}) {
  const { id } = await params;
  const { fran } = await searchParams;
  // Ett id som inte ar en uuid finns inte – "finns inte", inte felgransen
  // (src/lib/giltigt-id.ts).
  if (!arGiltigtId(id)) notFound();
  const { bostadId, anvandareId } = await kravBostad();

  const [kostnad, bostad, projektRader, medlemmar, sorteringsurval, kopteFran] = await Promise.all([
    prisma.kostnad.findFirst({
      where: { id, bostad_id: bostadId },
      include: {
        rader: { include: { fordelningar: { include: { projekt: true } } } },
        skapare: { select: { id: true, epost: true } },
      },
    }),
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId } }),
    prisma.projekt.findMany({
      where: { bostad_id: bostadId },
      orderBy: [{ ar: "desc" }, { skapad_at: "asc" }],
      select: { id: true, namn: true, ar: true },
    }),
    antalMedlemmar(bostadId),
    // Sorteringen – arbetet kvittot hor till och fragan vad det gallde – syns
    // bara medan lasaren har ett deklarationsforslag pa gang (docs/design.md,
    // "Deklarationsförslaget").
    hamtaSorteringsurval(bostadId, anvandareId),
    lasarenFran(bostadId, anvandareId),
  ]);
  if (!kostnad) notFound();
  const dag = kostnad.dokumentdatum ?? kostnad.betaldatum;
  const sorteras = sorteringenGaller(sorteringsurval, dag ? sparadDag(dag) : null);

  // En hog utan namn heter som i fas 1 – i "Hör till" och i valet "Koppla
  // till projekt" (src/doman/genomgang.ts, projektnamnKarta).
  const projektnamn = await hamtaProjektnamn(bostadId, projektRader);
  // Namnformen – namn och ar ur kvittona – som projektlistan visar den
  // (src/lib/projektnamn.ts, hamtaProjektval).
  const projekt = await hamtaProjektval(bostadId, projektRader);

  // Ett utkast har inga uppgifter att visa – dess plats ar kompletteringsformularet.
  if (kostnad.totalbelopp === null) redirect(`/kostnad/nytt?utkast=${kostnad.id}`);

  const { bostadsnamn } = bostadHeader(bostad);
  const bilagor = await listaKostnadsbilagor(kostnad.id);

  // Grupperingen (om nagon) – bara namnet, ingen kategori, ingen status.
  const grupperingar = [
    ...new Map(
      kostnad.rader
        .flatMap((r) => r.fordelningar)
        .filter((f) => f.projekt)
        .map((f) => [f.projekt!.id, { id: f.projekt!.id, namn: projektnamn.get(f.projekt!.id) ?? f.projekt!.namn }]),
    ).values(),
  ];

  // Arbeten dar kvittot ar det enda: de tas bort med kvittot
  // (src/lib/tomma-arbeten.ts), och fragan innan sager det (beslutat av
  // Kristoffer 2026-12-27).
  const forsvinnerMed = (
    await Promise.all(
      grupperingar.map(async (g) => {
        const andra = await prisma.radfordelning.count({
          where: { projekt_id: g.id, kostnadsrad: { kostnad_id: { not: kostnad.id }, kostnad: { bostad_id: bostadId } } },
        });
        return andra === 0 ? g.namn : null;
      }),
    )
  ).filter((n): n is string => n !== null);

  const anteckning = kostnad.anteckning?.trim();
  // Utkast har redirectats bort ovan – har ar leverantor, datum och belopp satta.
  // Kvittots datum avgor aret (CLAUDE.md, "Datumen"). Ett aldre kvitto med
  // bara ett betaldatum har det som datum. Saknas bada star "–".
  const datumDag = kostnad.dokumentdatum ?? kostnad.betaldatum;
  const datum = datumDag ? sparadDag(datumDag) : null;

  // Kvittodatum utanfor innehavet (docs/design.md).
  const kvittodatumNotisText = datum
    ? kvittodatumNotis(datum, {
        inkopsdatum: sparadDag(bostad.inkopsdatum),
        forsaljningsdatum: bostad.forsaljningsdatum
          ? sparadDag(bostad.forsaljningsdatum)
          : null,
      }, kostnad.arbete_fore_forsaljning)
    : null;
  // Sammanfattningens ledande rad: anteckningen, annars leverantoren
  // (docs/design.md, "Kvittots detaljvy").
  const sammanfattningsnamn = anteckning || kostnad.leverantor || "Kvitto";

  // Kvittots delar av projektens forsakringsersattning (CLAUDE.md, 2026-12-09).
  const [domanKostnad] = await medForsakring(bostadId, [tillDomanKostnad(kostnad)]);
  // Styr vilka falt andringslaget slapper fram – samma villkor som
  // redigeraKostnad. Se kommentaren i kvitto-kort.tsx.
  const privatDel = enkelPrivatUppdelning(domanKostnad);

  const kopplatProjektId =
    kostnad.rader
      .flatMap((r) => r.fordelningar)
      .find((f) => !f.privat && f.projekt_id)?.projekt_id ?? "";

  const bakLank = kvittotsBakatlank(tolkaUrsprung(Array.isArray(fran) ? fran[0] : fran));
  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      bakLank={{ ...bakLank, text: await tillbakansNamn(bakLank.href, bostadId, anvandareId, bakLank.text) }}
      // Varje kort har sin egen ram; en till runt om gav tva kanter.
      egnaKort
    >
      <KvittoKort
        kostnadId={kostnad.id}
        bilagor={bilagor}
        raknasInte={arBortvalt(domanKostnad)}
        projekt={projekt}
        sorteras={sorteras}
        lasVarden={{
          huvudrad: {
            leverantor: kostnad.leverantor?.trim() || null,
            datum,
          },
          sammanfattningsnamn,
          belopp: formateraKronor(kostnad.totalbelopp),
          rot: rotRadILaslage(kostnad.rot_utnyttjat),
          datum: datum ?? "–",
          leverantor: kostnad.leverantor ?? "–",
          kvittodatumNotisText,
          grupperingar: sorteras ? grupperingar : [],
          forsvinnerMed,
          delas: medlemmar > 1,
          foreDittKop:
            !raknasInteIUnderlaget(domanKostnad, innehavsgranser(bostad)) &&
            foreLasarensEgetKop(domanKostnad, innehavsgranser(bostad, kopteFran)),
          // Kvittots hela privata del, hur den an delats – samma tal som
          // listorna visar (src/doman/berakningar.ts, privatBelopp). Inte
          // privatfaltets enkla form: ett kvitto delat fran /dela pa flera
          // projekt visade annars "räknas med" utan den privata delen
          // (uppmatt i produktionen 2026-12-08).
          // "varav försäkringen … kr, avgår": summan av kvittots delar i alla
          // projekt (docs/design.md, "Försäkringsärendet").
          forsakring: forsakringAvgarRad(avrunda(forsakringForKostnad(domanKostnad))) ?? null,
          bidrag: bidragAvgarRad(avrunda(erhalletBidragForKostnad(domanKostnad))) ?? null,
          privatbelopp: (() => {
            const privat = privatBelopp(domanKostnad); // 0 for ett utkast
            return privat > 0 ? formateraKronor(privat) : null;
          })(),
          // Vad kvittot raknas med, nar nagot dragits av (src/lib/kvittolista.ts).
          // Aldrig for ett kvitto fore tilltradet: det raknas inte alls.
          raknasMed: raknasMedRad(
            domanKostnad,
            raknasInteIUnderlaget(domanKostnad, innehavsgranser(bostad)),
          ),
          tillagtAv: upphovsrad("Tillagt", kostnad.skapare, anvandareId, medlemmar),
          // Inte nagon rad i nagot projekt, och inget som redan haller det
          // utanfor underlaget (fore tilltradet, arbete efter forsaljningen,
          // arkiverat): da raknas det inte, och sidan fragar vad det gallde
          // (CLAUDE.md, "Kvittona efter försäljningen").
          utanProjekt:
            sorteras &&
            !arBortvalt(domanKostnad) &&
            kopplatProjektId === "" &&
            !raknasInteIUnderlaget(domanKostnad, innehavsgranser(bostad))
              ? {
                  projekt: projekt.map((p) => ({ id: p.id, namn: p.namn, underrad: p.arText })),
                }
              : null,
        }}
        redigeraVarden={{
          leverantor: kostnad.leverantor ?? "",
          totalbelopp: orenTillFalt(kostnad.totalbelopp),
          totalbeloppVisning: kostnad.totalbelopp,
          dokumentdatum: datum ?? "",
          projektId: kopplatProjektId,
          rotUtnyttjat:
            kostnad.rot_utnyttjat !== null
              ? orenTillFalt(kostnad.rot_utnyttjat)
              : "",
          anteckning: kostnad.anteckning ?? "",
        }}
        kopeskilling={bostad.kopeskilling === null ? null : Number(bostad.kopeskilling)}
        innehav={{
          inkopsdatum: sparadDag(bostad.inkopsdatum),
          forsaljningsdatum: bostad.forsaljningsdatum
            ? sparadDag(bostad.forsaljningsdatum)
            : null,
        }}
        privatDel={
          privatDel
            ? {
                forvalt:
                  privatDel.privatbelopp > 0
                    ? orenTillFalt(privatDel.privatbelopp)
                    : "",
              }
            : null
        }
      />
    </Skarm>
  );
}
