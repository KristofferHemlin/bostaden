import "server-only";
// Kvittona som gar att hamta till ett projekt: de som har nagot kvar att
// koppla, utom de som redan hor till projektet (docs/design.md, "Ett delvis
// kopplat kvitto"). Ett utkast utan rader gar inte, och kvitton som inte hor
// till bostaden ar inte med. Senaste forst, som
// kvittolistan. Delas av projektskapandets sista steg och "Välj bland dina kvitton"
// pa ett befintligt projekt (docs/design.md, "Att lägga kvitton till ett
// projekt som redan finns") – samma urval pa bada stallena.

import type { ValbartKvitto } from "@/components/kvitto-kryssruta";
import { avrunda, privatBelopp } from "@/doman/berakningar";
import {
  beloppOmKopplade,
  betaltOmKoppladeOavrundat,
  friAndel,
  harRotOmKopplade,
  kvittoGarAttKoppla,
  kvittotsDelar,
  kvittotsValbaraDelar,
  type DelarFor,
  type ValdaDelar,
} from "@/doman/kvittokoppling";
import { delvisKoppladRad } from "@/lib/delvis-kopplat";
import { tillDomanKostnad } from "@/lib/doman-fran-db";
import { sparadDag } from "@/lib/format";
import { delAv, kvittoradText, raknasMedText } from "@/lib/kvittolista";
import { kvittovalId } from "@/lib/kvittoval";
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
    .flatMap(({ rad: k, doman }) => {
      const datum = k.dokumentdatum ?? k.betaldatum;
      const text = kvittoradText({ anteckning: k.anteckning, leverantor: k.leverantor });
      const rubrik = text.namn ?? "Kvitto";
      // Ett kvitto som aldrig raknas sager det i stallet for "räknas med"
      // (docs/design.md, "Ett kvitto före tillträdet räknas inte med
      // någonstans").
      const raknasInte = raknasInteRad(doman, granser);
      const gemensamt = (delar: ValdaDelar) => {
        const for_: DelarFor = () => delar;
        const betalt = betaltOmKoppladeOavrundat([doman], for_);
        return {
          kostnadId: k.id,
          privat: delar === null ? privatBelopp(doman) : 0,
          // Det kvittot bidrar med till projektets belopp om det valjs – for
          // merkostnadens grans innan nagot skickats. Servern raknar om.
          bidrag: beloppOmKopplade([doman], for_),
          rot: harRotOmKopplade([doman], for_),
          // Det hon betalade, efter ROT – for forsakringsfragans grans
          // (CLAUDE.md, 2026-12-09), och talet raden visar. Servern raknar om.
          betalt,
          raknas: raknasInte ?? raknasMedText(avrunda(betalt)),
          sortering: datum ? datum.getTime() : 0,
        };
      };
      // En faktura som delats upp ar en rad per del, och hon svarar for en i
      // taget (docs/design.md, "En faktura för flera arbeten").
      const delar = kvittotsValbaraDelar(doman).filter((r) => r.id && kvittoGarAttKoppla(doman, projektId, new Set([r.id])));
      if (delar.length > 0) {
        return [...delar]
          .sort((a, b) => b.belopp - a.belopp || a.artikel.localeCompare(b.artikel, "sv"))
          .map((r) => ({
            ...gemensamt(new Set([r.id!])),
            id: kvittovalId(k.id, r.id),
            rubrik: r.artikel,
            anteckning: true,
            underrad: delAv(rubrik),
            belopp: Math.round(r.belopp * friAndel(r)),
          }));
      }
      if (!kvittoGarAttKoppla(doman, projektId)) return [];
      // Ett delvis kopplat kvitto sager vad som redan hor till andra projekt
      // och vad som laggs till har, i stallet for "räknas med", som galler
      // hela kvittot (docs/design.md, "Ett delvis kopplat kvitto").
      const hos = kvittotsDelar(doman);
      const allt = gemensamt(null);
      return [
        {
          ...allt,
          id: k.id,
          rubrik,
          anteckning: !!k.anteckning?.trim(),
          underrad: text.underrad,
          // Beloppet pa pappret, som overallt annars (docs/design.md, "Samma
          // belopp ska se likadant ut overallt").
          belopp: k.totalbelopp ?? 0,
          raknas:
            hos.projekt.length > 0 && raknasInte === null
              ? delvisKoppladRad(hos.hosAndra, hos.projekt.map((id) => projektnamn.get(id) ?? "ett annat projekt"), hos.fritt)
              : allt.raknas,
        },
      ];
    })
    .sort((a, b) => b.sortering - a.sortering)
    .map(({ sortering: _s, ...k }) => k);
}
