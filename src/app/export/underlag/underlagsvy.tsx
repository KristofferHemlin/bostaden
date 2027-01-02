// Fliken Underlag (docs/design.md, "Fliken Underlag", beslutat av Kristoffer
// 2026-12-31): det hon har sparat, sammanstallt for en forsaljning, och
// nedladdningen. Har kan man sluta: inget pa sidan vantar pa svar.
// Deklarationsforslaget ar ett erbjudande sist, och valet gors dar.

import Link from "next/link";
import { BetaMarke } from "@/components/beta-marke";
import { OppenLista } from "@/components/oppen-lista";
import {
  Bekraftelseruta,
  Kort,
  Meddelanderuta,
  PRIMARKNAPP_KLASS,
  SEKUNDARKNAPP_KLASS,
  Skarm,
} from "@/components/skarm";
import type { Deklaration } from "@/doman/deklarationer";
import { bostadHeader } from "@/lib/bostad-header";
import { deklarationensRubrik } from "@/lib/deklaration-text";
import type { Deklarationsvy } from "@/lib/deklarationer";
import { formateraKronor, formateraKronorEllerStreck } from "@/lib/format";
import { forslagetsVag } from "@/lib/forslagets-vag";
import { medUrsprung } from "@/lib/kvitto-ursprung";
import { formateraAndel } from "@/lib/samagande";
import { forslagetsForstaSida, medTillbaka, underlagetsAdress } from "@/lib/tillbaka";
import * as T from "@/lib/underlag-text";
import { byggUnderlaget, type Underlagskvitto, type Underlagsvy } from "@/lib/underlaget";
import { INSTALLNINGARNA } from "../svarsvag";
import { BorjaForslaget } from "../forslag/borja";
import { AvslutaForslaget } from "../forslag/avsluta";
import { LaddaNerUnderlaget } from "./ladda-ner";

const LANK_KLASS =
  "-my-3 whitespace-nowrap py-3 font-granssnitt text-sm font-medium text-text-primar underline underline-offset-2 hover:text-accent-mork";

export function UnderlagSkarm({ vy, d, nySald = false }: { vy: Deklarationsvy; d: Deklaration; nySald?: boolean }) {
  const { bostadsnamn } = bostadHeader(vy.underlag.bostad);
  const u = byggUnderlaget(vy, d);
  const flera = vy.deklarationer.length > 1;
  const antal = u.per_ar.reduce((s, a) => s + a.kvitton.length, 0);
  const alla = antal + u.inte_med.length + u.utan_belopp.length;
  const andra = d.slag === "slut" ? "/forsaljning" : `/export/delforsaljning/${d.id}/datum-pris`;
  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={flera ? deklarationensRubrik(d, true) : T.UNDERLAG}
      bakLank={flera ? { href: "/export", text: T.UNDERLAG } : undefined}
      egnaKort
    >
      {/* Bara direkt efter "Markera som såld": gront betyder nagot som just
          hant. */}
      {nySald ? <Bekraftelseruta>{T.SALD_RAD}</Bekraftelseruta> : null}

      <Kort>
        <dl className="divide-y divide-linje px-4" data-kopt-salt="">
          <Uppgift
            namn={u.kopt.andel === null ? T.KOPT : `${T.KOPT} ${formateraAndel(u.kopt.andel)}`}
            under={u.kopt.datum}
            varde={u.kopt.pris}
            lank={u.kopt.pris === null ? { href: INSTALLNINGARNA, text: T.LAGG_TILL_PRISET } : null}
          />
          <Uppgift
            namn={u.salt.andel === null ? T.SALT : `${T.ANDELEN_SALD} ${formateraAndel(u.salt.andel)}`}
            under={u.salt.pris === null ? u.salt.datum : `${u.salt.datum} · ${formateraKronor(u.salt.pris)}`}
            extra={u.salt.kopare ? T.saltTill(u.salt.kopare) : null}
            varde={null}
            lank={{ href: medTillbaka(andra, underlagetsAdress(d)), text: "Ändra" }}
          />
        </dl>
      </Kort>

      <Kort>
        <section className="px-4 pb-1 pt-4" data-underlagets-kvitton="">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-rubrik text-lg text-text-primar">{T.KVITTON_OCH_FAKTUROR}</h2>
            {alla > 0 ? (
              <Link href="/kostnad" className={LANK_KLASS}>
                {T.VISA_ALLA_KVITTON}
              </Link>
            ) : null}
          </div>
          {alla === 0 ? (
            <p className="pb-3 pt-2 font-granssnitt text-sm text-text-sekundar">{T.INGA_KVITTON_RAD}</p>
          ) : (
            <dl className="mt-1">
              {u.per_ar.map((a) => (
                <div key={a.ar ?? "utan"} className="flex items-start justify-between gap-3 border-b border-linje py-3" data-ar="">
                  <dt className="font-granssnitt text-base text-text-primar">
                    {a.ar ?? T.UTAN_DATUM}
                    <span className="mt-0.5 block text-sm text-text-sekundar">{T.antalKvitton(a.kvitton.length)}</span>
                  </dt>
                  <dd className="whitespace-nowrap font-rubrik text-base tabular-nums text-text-primar">
                    {formateraKronor(a.belopp)}
                  </dd>
                </div>
              ))}
              <div className="flex items-baseline justify-between gap-3 py-3" data-totalt="">
                <dt className="font-rubrik text-lg text-text-primar">{T.TOTALT}</dt>
                <dd className="whitespace-nowrap font-rubrik text-lg tabular-nums text-text-primar">
                  {formateraKronor(u.totalt)}
                </dd>
              </div>
            </dl>
          )}
          <Upplysningar u={u} bostadId={vy.underlag.bostad.id} />
        </section>
      </Kort>

      <LaddaNerUnderlaget
        bostadId={vy.underlag.bostad.id}
        forsaljning={d.id}
        klart={`${underlagetsAdress(d)}?nedladdat=1`}
        text={T.LADDA_NER}
        className={PRIMARKNAPP_KLASS}
      />

      <ForslagsKort vy={vy} d={d} harKvitton={alla > 0} />
    </Skarm>
  );
}

function Uppgift({
  namn,
  under,
  extra = null,
  varde,
  lank,
}: {
  namn: string;
  under: string;
  extra?: string | null;
  varde: number | null;
  lank: { href: string; text: string } | null;
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <dt className="min-w-0 font-granssnitt text-base text-text-primar">
        {namn}
        <span className="mt-0.5 block text-sm tabular-nums text-text-sekundar">{under}</span>
        {extra ? <span className="mt-0.5 block break-words text-sm text-text-sekundar">{extra}</span> : null}
      </dt>
      <dd className="whitespace-nowrap font-rubrik text-base tabular-nums text-text-primar">
        {varde !== null ? (
          formateraKronor(varde)
        ) : lank ? (
          <Link href={lank.href} className={`${LANK_KLASS} inline-block`}>
            {lank.text}
          </Link>
        ) : null}
      </dd>
    </div>
  );
}

/** Kvittona utanfor summan, ett tryck bort med sitt skal (Kristoffer
 *  2027-01-01). */
function InteMed({ u, bostadId }: { u: Underlagsvy; bostadId: string }) {
  return (
    <OppenLista
      id={`inte-med:${bostadId}:${u.deklaration.id}`}
      rubrik={T.inteMedRad(u.inte_med.length)}
      rubrikKlass={SUMMARY_KLASS}
      data-utanfor-summan=""
    >
      <Kvittorader kvitton={u.inte_med} fran={underlagetsAdress(u.deklaration)} medSkal />
    </OppenLista>
  );
}

const SUMMARY_KLASS = "-my-3 cursor-pointer py-3 font-medium text-text-primar underline underline-offset-2";

/** Kvittona daterade efter forsaljningen, medan fragan om arbetet ar
 *  obesvarad: ett ensamt namns vid namn, flera star ett tryck bort
 *  (Kristoffer 2027-01-01). */
function DateradeEfter({ u, bostadId }: { u: Underlagsvy; bostadId: string }) {
  const fran = underlagetsAdress(u.deklaration);
  const k = u.daterat_efter[0];
  if (u.daterat_efter.length === 1)
    return (
      <span data-daterat-efter="">
        <Link
          href={medUrsprung(`/kostnad/${k.id}`, fran)}
          className="-my-3 inline-block max-w-full break-words py-3 font-medium text-text-primar underline underline-offset-2 hover:text-accent-mork"
        >
          {k.namn}, {formateraKronor(k.kostnad)}
        </Link>
        {T.efterNamnet()}
      </span>
    );
  return (
    <OppenLista
      id={`efter:${bostadId}:${u.deklaration.id}`}
      rubrik={T.dateradeEfter(u.daterat_efter.length)}
      rubrikKlass={SUMMARY_KLASS}
      data-daterat-efter=""
    >
      <Kvittorader kvitton={u.daterat_efter} fran={fran} />
      <p className="mt-3">{T.avdragOmFore(u.daterat_efter.length)}</p>
    </OppenLista>
  );
}

function Kvittorader({ kvitton, fran, medSkal = false }: { kvitton: Underlagskvitto[]; fran: string; medSkal?: boolean }) {
  return (
      <ul className="mt-3 divide-y divide-linje border-y border-linje">
        {kvitton.map((k) => {
          const under = [k.leverantor === k.namn ? null : k.leverantor, k.datum].filter(Boolean).join(" · ");
          return (
            <li key={k.id} className="flex items-start justify-between gap-3 py-3">
              <span className="min-w-0 break-words">
                <Link
                  href={medUrsprung(`/kostnad/${k.id}`, fran)}
                  className="-my-3 inline-block py-3 text-base text-text-primar underline underline-offset-2 hover:text-accent-mork"
                >
                  {k.namn}
                </Link>
                {under ? <span className="block tabular-nums">{under}</span> : null}
                {medSkal && k.notering ? <span className="block">{k.notering}</span> : null}
              </span>
              <span className="shrink-0 whitespace-nowrap font-rubrik text-base tabular-nums text-text-sekundar">
                {formateraKronorEllerStreck(medSkal ? k.belopp : k.kostnad)}
              </span>
            </li>
          );
        })}
      </ul>
  );
}

/** Det som inte ar med i summan sags dar summan star, en rad per skal. */
function Upplysningar({ u, bostadId }: { u: Underlagsvy; bostadId: string }) {
  const rader = [
    u.inte_med.length > 0 ? <InteMed key="inte" u={u} bostadId={bostadId} /> : null,
    u.utan_belopp.length > 0 ? (
      <span key="utan">
        {T.utanBeloppRad(u.utan_belopp.length)}{" "}
        <Link
          href={`/kostnad/nytt?utkast=${u.utan_belopp[0].id}&fran=${encodeURIComponent(underlagetsAdress(u.deklaration))}`}
          className="-my-3 inline-block py-3 font-medium text-text-primar underline underline-offset-2"
        >
          {T.FYLL_I}
        </Link>
      </span>
    ) : null,
    u.daterat_efter.length > 0 ? <DateradeEfter key="efter" u={u} bostadId={bostadId} /> : null,
    u.delad && u.per_ar.length > 0 ? <span key="delad">{T.GALLER_HELA_BOSTADEN}</span> : null,
    u.fran !== null ? <span key="fran">{T.koptInSigRad(u.fran)}</span> : null,
  ].filter((r) => r !== null);
  if (rader.length === 0) return null;
  return (
    <ul className="space-y-2 pb-3 font-granssnitt text-sm text-text-sekundar" data-inte-med="">
      {rader.map((r) => (
        <li key={r.key}>{r}</li>
      ))}
    </ul>
  );
}

/** Erbjudandet, eller vagen tillbaka till ett forslag hon borjat pa. */
function ForslagsKort({ vy, d, harKvitton }: { vy: Deklarationsvy; d: Deklaration; harKvitton: boolean }) {
  const pagar = vy.forslag.get(d.id) === "pagar";
  const klart = pagar && d.kvar === 0;
  const redan = d.lage === "redan_deklarerad";
  const avslutat = vy.forslag.get(d.id) === "avslutad" && !redan;
  return (
    <Kort>
      <section className="p-4" data-deklarationsforslag={pagar ? "pagar" : "ej_startad"}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="font-rubrik text-lg text-text-primar">{redan ? T.DEKLARATIONSFORSLAG : pagar || avslutat ? T.DITT_FORSLAG : T.FA_ETT_FORSLAG}</h2>
          <BetaMarke />
        </div>
        <p className="mt-2 font-granssnitt text-sm text-text-sekundar">
          {redan
            ? T.REDAN_DEKLARERAD_RAD
            : klart
              ? T.FORSLAGET_KLART_RAD
              : pagar
                ? T.SVAREN_SPARADE
                : avslutat
                  ? T.SVAREN_SPARADE_AVSLUTAT
                  : harKvitton
                    ? T.FA_ETT_FORSLAG_RAD
                    : T.FA_ETT_FORSLAG_RAD_UTAN_KVITTON}
        </p>
        {avslutat ? (
          <BorjaForslaget forsaljning={d.id} text={T.FORTSATT} knappKlass={`${SEKUNDARKNAPP_KLASS} mt-4`} />
        ) : (
          <Link href={pagar ? forslagetsVag(d) : forslagetsForstaSida(d)} className={`${SEKUNDARKNAPP_KLASS} mt-4`}>
            {redan ? T.ANDRA_SVARET : klart ? T.VISA_BELOPPEN : pagar ? T.FORTSATT : T.KOM_IGANG}
          </Link>
        )}
        {pagar ? <AvslutaForslaget forsaljning={d.id} /> : null}
      </section>
    </Kort>
  );
}

/** Efter nedladdningen: vad filen innehaller, och vad den inte gor. */
export function NedladdatSkarm({ vy, d, antalFiler }: { vy: Deklarationsvy; d: Deklaration; antalFiler: number }) {
  const { bostadsnamn } = bostadHeader(vy.underlag.bostad);
  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={vy.deklarationer.length > 1 ? deklarationensRubrik(d, true) : T.UNDERLAG}
      bakLank={{ href: underlagetsAdress(d), text: T.UNDERLAG }}
      egnaKort
    >
      <Bekraftelseruta>{T.NEDLADDAT}</Bekraftelseruta>
      <Kort>
        <section className="p-4" data-i-filen="">
          <h2 className="font-rubrik text-lg text-text-primar">{T.I_FILEN}</h2>
          <ul className="mt-1 divide-y divide-linje">
            <li className="py-3 font-granssnitt text-base text-text-primar">
              {T.SAMMANSTALLNING}
              <span className="mt-0.5 block text-sm text-text-sekundar">{T.SAMMANSTALLNING_RAD}</span>
            </li>
            {antalFiler > 0 ? (
              <li className="py-3 font-granssnitt text-base text-text-primar">
                {T.KVITTON_OCH_FAKTUROR}
                <span className="mt-0.5 block text-sm text-text-sekundar">{T.filernaRad(antalFiler)}</span>
              </li>
            ) : null}
          </ul>
          <p className="mt-2 font-granssnitt text-sm text-text-sekundar">{T.INTE_RAKNAT}</p>
        </section>
      </Kort>
      <Meddelanderuta>{T.SPARA_FILEN}</Meddelanderuta>
      <LaddaNerUnderlaget bostadId={vy.underlag.bostad.id} forsaljning={d.id} klart={null} text={T.LADDA_NER_IGEN} className={SEKUNDARKNAPP_KLASS} />
    </Skarm>
  );
}
