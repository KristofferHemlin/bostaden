import "server-only";
// Kvittona som gar att hamta till ett projekt: de som har nagot kvar att
// koppla, utom de som redan hor till projektet (docs/design.md, "Ett delvis
// kopplat kvitto"). Ett utkast utan rader gar inte, och kvitton som inte hor
// till bostaden ar inte med. Senaste forst, som
// kvittolistan. Delas av projektskapandets sista steg och "Välj bland dina kvitton"
// pa ett befintligt projekt (docs/design.md, "Att lägga kvitton till ett
// projekt som redan finns") – samma urval pa bada stallena.

import type { ValbartKvitto } from "@/components/kvitto-kryssruta";
import { beloppOmKopplade, betaltOmKoppladeOavrundat, harRotOmKopplade, kvittoGarAttKoppla, kvittotsDelar } from "@/doman/kvittokoppling";
import { delvisKoppladRad } from "@/lib/delvis-kopplat";
import { tillDomanKostnad } from "@/lib/doman-fran-db";
import { sparadDag } from "@/lib/format";
import { avgarForKvitto, avgarRader, kvittoradText } from "@/lib/kvittolista";
import { innehavsgranser, raknasInteRad } from "@/lib/raknas-inte-i-underlaget";
import { sorteringenGaller, type Sorteringsurval } from "@/lib/deklarationsforslag";
import { prisma } from "@/lib/prisma";
import { hamtaProjektnamn } from "@/lib/projektnamn";
import { INTE_TOMT_UTKAST } from "@/lib/tomt-utkast";

/** `projektId` nar listan visas pa ett projekt som finns – kvitton som redan
 *  hor dit ar da inte med. Utan den: projektskapandets sista steg. */
/** Bara de av kvittona som deklarationsforslaget galler
 *  (src/lib/deklarationsforslag.ts, sorteringenGaller). */
export async function urvaletGaller(
  bostadId: string,
  ider: string[],
  urval: Sorteringsurval | null,
): Promise<Set<string>> {
  const rader = await prisma.kostnad.findMany({
    where: { id: { in: ider }, bostad_id: bostadId },
    select: { id: true, dokumentdatum: true, betaldatum: true },
  });
  return new Set(
    rader
      .filter((k) => {
        const dag = k.dokumentdatum ?? k.betaldatum;
        return sorteringenGaller(urval, dag ? sparadDag(dag) : null);
      })
      .map((k) => k.id),
  );
}

export async function hamtaValbaraKvitton(bostadId: string, projektId?: string): Promise<ValbartKvitto[]> {
  const [bostad, kostnadRader, projektRader] = await Promise.all([
    prisma.bostad.findUniqueOrThrow({ where: { id: bostadId }, select: { inkopsdatum: true, forsaljningsdatum: true } }),
    prisma.kostnad.findMany({
      where: { bostad_id: bostadId, ...INTE_TOMT_UTKAST },
      include: { rader: { include: { fordelningar: true } } },
    }),
    prisma.projekt.findMany({ where: { bostad_id: bostadId }, select: { id: true, namn: true } }),
  ]);
  const granser = innehavsgranser(bostad);
  const projektnamn = await hamtaProjektnamn(bostadId, projektRader);
  return kostnadRader
    .map((k) => ({ rad: k, doman: tillDomanKostnad(k) }))
    .filter(({ doman }) => kvittoGarAttKoppla(doman, projektId))
    .map(({ rad: k, doman }) => {
      const datum = k.dokumentdatum ?? k.betaldatum;
      const text = kvittoradText({
        anteckning: k.anteckning,
        leverantor: k.leverantor,
        datum: datum ? sparadDag(datum) : null,
      });
      return {
        id: k.id,
        rubrik: text.namn ?? "Kvitto",
        anteckning: !!k.anteckning?.trim(),
        underrad: text.underrad,
        // Beloppet pa pappret, som overallt annars (docs/design.md, "Samma
        // belopp ska se likadant ut overallt").
        belopp: k.totalbelopp ?? 0,
        // Det kvittot bidrar med till projektets belopp om det valjs – for
        // merkostnadens grans innan nagot skickats. Servern raknar om.
        bidrag: beloppOmKopplade([doman]),
        rot: harRotOmKopplade([doman]),
        // Det hon betalade for kvittot, efter ROT, om det valjs – for
        // forsakringsfragans grans (CLAUDE.md, 2026-12-09). Servern raknar om.
        betalt: betaltOmKoppladeOavrundat([doman]),
        // Hon valjer efter beloppet, sa det ar har skillnaden mellan kvittot
        // och det som raknas betyder mest.
        // Ett kvitto daterat fore tilltradet raknas aldrig, ocksa i ett
        // projekt: tillstandet forst, sedan avdragen utan "räknas med"
        // (docs/design.md, "Ett kvitto före tillträdet räknas inte med någonstans").
        // Ett delvis kopplat kvitto far en rad om vad som redan hor till
        // andra projekt och vad som laggs till har, i stallet for raderna om
        // ROT och "räknas med" – de galler hela kvittot och hade sagt ett
        // annat tal om vad som raknas (docs/design.md, "Ett delvis kopplat
        // kvitto"). En rad om att kvittot inte raknas alls star kvar forst.
        avgar: ((rad) => {
          const delar = kvittotsDelar(doman);
          if (delar.projekt.length > 0) {
            const namn = delar.projekt.map((id) => projektnamn.get(id) ?? "ett annat projekt");
            return [...(rad ? [rad] : []), delvisKoppladRad(delar.hosAndra, namn, delar.fritt)];
          }
          return rad ? [rad, ...avgarRader(avgarForKvitto(doman, true))] : avgarRader(avgarForKvitto(doman, false));
        })(raknasInteRad(doman, granser)),
        sortering: datum ? datum.getTime() : 0,
      };
    })
    .sort((a, b) => b.sortering - a.sortering)
    .map(({ sortering: _s, ...k }) => k);
}
