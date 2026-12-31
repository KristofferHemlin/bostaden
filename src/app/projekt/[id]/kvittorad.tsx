// En kvittorad i ett projekt – samma rad pa projektets sida och pa skarmen
// Kvittona (docs/design.md, "Kvittoraden ser likadan ut på Kvittona som på
// projektsidan": det ar samma rad). En komponent, sa att de inte kan glida
// isar; 2026-11-19 tappade Kvittona kursiven och bilagemarket en skarm bort.
//
// Samma rad som i kvittolistan och Senaste kvitton (docs/design.md,
// "Anteckningen får två rader där den är radens huvudtext"): anteckningen
// overst pa tva rader, leverantor och datum dampat under. Saknas anteckning
// ar leverantoren huvudtext och andraraden bara datumet.

import { Kvittorad } from "@/components/kvittorad";
import { beloppForKostnad, rotForBelopp } from "@/doman/berakningar";
import { vadKvittotVantarPa } from "@/doman/genomgang";
import type { Kostnad } from "@/doman/typer";
import { formateraKronor, sparadDag } from "@/lib/format";
import { BILAGA_FINNS, BILAGA_SAKNAS } from "@/lib/kvittolista";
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
  original: KvittoradKalla;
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
  const notering = original.anteckning?.trim();
  const leverantor = original.leverantor?.trim();
  const datumRad = original.dokumentdatum ?? original.betaldatum;
  const datum = datumRad ? sparadDag(datumRad) : null;
  const vantarPaBelopp = vadKvittotVantarPa(k) === "belopp";
  return (
    <Kvittorad
      // Till kvittot, som i kvittolistan – dar ratta man ett belopp utan att
      // leta upp kvittot via Kvitton. Tillbaka hit efter Spara.
      href={`/kostnad/${k.id}?fran=/projekt/${projektId}`}
      namn={notering || leverantor || "Kvitto"}
      anteckning={!!notering}
      leverantor={leverantor ?? null}
      datum={datum}
      vantarPaBelopp={vantarPaBelopp}
      utkastText="Utkast · komplettera uppgifterna"
      // Bilagan i ikonrutan, som i kvittolistan och pa oversikten
      // (docs/design.md, "Kvittosidorna, ny form").
      bilaga={
        vantarPaBelopp
          ? undefined
          : original._count.bilagor > 0
            ? { finns: true, etikett: BILAGA_FINNS }
            : { finns: false, etikett: BILAGA_SAKNAS }
      }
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
      underStatus={tillstand === "utan_datum" ? "Saknar datum – räknas när datumet är ifyllt" : undefined}
      atgard={!arkiverad && !k.dokumentdatum}
      // Beloppet pa pappret, inte det ROT-reducerade bidraget (docs/design.md,
      // "Samma belopp ska se likadant ut overallt"). Dampat via tillstandet.
      belopp={formateraKronor(beloppForKostnad(k, projektId))}
      // ROT och forsakring som avgar fran just den har delen av kvittot
      // (docs/design.md, Listrader och "Försäkringsärendet"). Ingen "räknas
      // med": det talet finns bara for hela kvittot, och raden visar
      // projektets del av det.
      avdrag={
        arkiverad
          ? undefined
          : {
              rot: rotForBelopp(k, beloppForKostnad(k, projektId)),
              forsakring: k.forsakring?.[projektId] ?? null,
            }
      }
    />
  );
}
