// En kvittorad i ett projekt – samma rad pa projektets sida och pa skarmen
// Kvittona (docs/design.md, "Kvittoraden ser likadan ut på Kvittona som på
// projektsidan": det ar samma rad). En komponent, sa att de inte kan glida
// isar; 2026-11-19 tappade Kvittona kursiven och bilagemarket en skarm bort.
//
// Samma rad som i kvittolistan och Senaste kvitton (docs/design.md,
// "Anteckningen får två rader där den är radens huvudtext"): anteckningen
// overst pa tva rader, leverantor och datum dampat under. Saknas anteckning
// ar leverantoren huvudtext och andraraden bara datumet.

import { Listrad } from "@/components/skarm";
import { arUtkast, beloppForKostnad, rotForBelopp } from "@/doman/berakningar";
import type { Kostnad } from "@/doman/typer";
import { formateraKronor, sparadDag } from "@/lib/format";
import { bilagemarke } from "@/lib/kvittolista";
import {
  HOR_INTE_TILL_BOSTADEN,
  RAKNAS_INTE_EFTER_FORSALJNINGEN,
  RAKNAS_INTE_FORE_TILLTRADET,
  projektradensTillstand,
  type Innehavsgranser,
} from "@/lib/raknas-inte-i-underlaget";

/** Det ur databasraden som raden visar, utover domanens kostnad. */
export interface KvittoradKalla {
  anteckning: string | null;
  leverantor: string | null;
  betaldatum: Date | null;
  dokumentdatum: Date | null;
  arkiverad: boolean;
  _count: { bilagor: number };
}

export function ProjektetsKvittorad({
  kostnad: k,
  original,
  projektId,
  granser,
}: {
  kostnad: Kostnad;
  original: KvittoradKalla & Parameters<typeof arUtkast>[0];
  projektId: string;
  /** Bostadens tilltrade och forsaljning: ett kvitto utanfor dem ingar i
   *  projektets bas men inte i avdraget, och raden sager det. */
  granser: Innehavsgranser;
}) {
  // Kvittot ligger i fordelningens bas men nollas i steg 3 (docs/design.md,
  // "Ett kvitto som ingår i basen men inte i avdraget säger det på sin rad").
  // Leverantor och datum star kvar, som pa raden for "Hör inte till
  // bostaden" i kvittolistan – datumet ar det skalet handlar om. ROT-raden
  // star ocksa kvar: kvittot ar med i summan ovanfor, och utan den gar
  // summan inte att stamma av mot raderna.
  // Tillträdet avgor fore betalningen: ett obetalt kvitto fore tilltradet
  // raknas aldrig, och "Obetald – räknas … när den är betald" vore ett
  // lofte som inte halls (docs/design.md, "Obetald lovar något den inte kan
  // hålla").
  // Arkiverat avgor fore bada (docs/design.md, "Ett arkiverat kvitto i ett
  // projekt säger ingenting om att det är arkiverat"): det ingar inte i
  // summan, sa raden sager "Hör inte till bostaden" med dampat belopp och
  // utan ROT-rad – som i kvittolistan, dar ingenting raknas och inget finns
  // att dra av fran.
  const tillstand = projektradensTillstand(k, granser);
  const arkiverad = tillstand === "hor_inte_till_bostaden";
  const raknasInte = arkiverad || tillstand === "fore_tilltradet" || tillstand === "efter_forsaljningen";
  const notering = original.anteckning?.trim();
  const leverantor = original.leverantor?.trim();
  const datumRad = original.betaldatum ?? original.dokumentdatum;
  const datum = datumRad ? sparadDag(datumRad) : null;
  return (
    <Listrad
      namn={notering || leverantor || "Kvitto"}
      anteckning={!!notering}
      // Till kvittot, som i kvittolistan – dar ratta man ett belopp utan att
      // leta upp kvittot via Kvitton.
      href={`/kostnad/${k.id}`}
      status={notering ? [leverantor, datum].filter(Boolean).join(" · ") : (datum ?? "")}
      // Kursiv forsta rad och bilagemarket, som i kvittolistan och pa
      // startskarmen (docs/design.md, Kvittolistan). Samma villkor som dar:
      // utkast och kvitton som inte hor till bostaden bar inget marke.
      kursivStatus
      bilaga={bilagemarke({
        arkiverad: original.arkiverad,
        utkast: arUtkast(original),
        antalBilagor: original._count.bilagor,
      })}
      // Projektets summa raknar kvittot; det ar underlaget (exporten,
      // troskeln) som vantar pa betaldatumet.
      tillstand={
        arkiverad
          ? HOR_INTE_TILL_BOSTADEN
          : tillstand === "fore_tilltradet"
            ? RAKNAS_INTE_FORE_TILLTRADET
            : tillstand === "efter_forsaljningen"
              ? RAKNAS_INTE_EFTER_FORSALJNINGEN
              : undefined
      }
      underStatus={tillstand === "obetald" ? "Obetald – räknas i underlaget när den är betald" : undefined}
      atgard={!arkiverad && !k.betaldatum}
      // Beloppet pa pappret, inte det ROT-reducerade bidraget (docs/design.md,
      // "Samma belopp ska se likadant ut overallt").
      belopp={formateraKronor(beloppForKostnad(k, projektId))}
      beloppDampat={raknasInte}
      // ROT som avgar fran just den har delen av kvittot (docs/design.md,
      // Listrader: "ROT-raden hor till kvittoraden, overallt den visas").
      rot={arkiverad ? null : rotForBelopp(k, beloppForKostnad(k, projektId))}
      // Kvittots del av just det har projektets forsakringsersattning
      // (docs/design.md, "Försäkringsärendet").
      forsakring={arkiverad ? null : (k.forsakring?.[projektId] ?? null)}
    />
  );
}
