// Kvittoraden (docs/design.md, "Kvittosidorna, ny form"): samma rad i
// kvittolistan, "Senaste kvitton" pa oversikten och projektets kvittolista.
// En komponent, sa att de tre inte kan glida isar.
//
//   * Till vanster en ikonruta som visar bilagan – ett dokument i gron kontur
//     pa --yta-nedsankt nar kvittot ar bifogat, ett dokument med snedstreck pa
//     ljust tegel (--fel-yta) nar det saknas, och en orange prick for ett
//     utkast. Formen bar beskedet, fargen forstarker det.
//   * Mitt: vad det gallde (hogst tva rader) och under det "{leverantör} ·
//     {datum}", dar datumet aldrig bryts. Ingen kursiv.
//   * Hoger: beloppet i Fraunces.
//   * Avdragsraderna ("varav ROT … avgår" och deras slakt) under raden i
//     kvittolistan och projektet, med "{x} räknas med" sist pa den sista av
//     dem i --text-klart. Pa oversikten, som inte har avdragsrader, star
//     "räknas med" i stallet under beloppet.
//   * Tillstanden (fore tilltradet, efter forsaljningen, hor inte till
//     bostaden) star under raden och dampar beloppet.

import Link from "next/link";
import type { ReactNode } from "react";
import { IKONRUTA_KLASS } from "@/components/oversiktsikoner";
import { forsakringAvgarRad, privatAvgarRad, rotAvgarRad } from "@/lib/kvittolista";

export const KOMPLETTERA = "Komplettera uppgifterna";

export interface Avdrag {
  rot?: number | null;
  forsakring?: number | null;
  privat?: number | null;
  /** "{x} räknas med", ur berakningen. Null ger ingen text. */
  raknasMed?: string | null;
}

export function Kvittorad({
  href,
  namn,
  anteckning,
  leverantor,
  datum,
  vantarPaBelopp,
  utkastText = KOMPLETTERA,
  bilaga,
  belopp,
  avdrag,
  raknasMedUnderBelopp,
  tillstand,
  underStatus,
  atgard = false,
  slutknapp,
}: {
  href: string;
  namn: string;
  /** Namnet ar anteckningen: tva rader. Annars en. */
  anteckning: boolean;
  /** Leverantoren pa andra raden, nar namnet ar anteckningen. */
  leverantor: string | null;
  datum: string | null;
  /** Kvittot saknar belopp och ar inte bortvalt (vadKvittotVantarPa): pricken,
   *  och raden ber om uppgifterna. */
  vantarPaBelopp: boolean;
  /** Andra raden nar kvittot vantar pa sitt belopp. */
  utkastText?: string;
  /** Utelamnad nar kvittot vantar pa sitt belopp, som har pricken i stallet. */
  bilaga?: { finns: boolean; etikett: string };
  belopp?: string;
  /** Avdragsraderna, med "räknas med" sist pa den sista (kvittolistan och
   *  projektet). */
  avdrag?: Avdrag;
  /** "räknas med" under beloppet (oversikten, som inte har avdragsrader). */
  raknasMedUnderBelopp?: string | null;
  tillstand?: string | null;
  /** En dampad rad om posten, t.ex. "Obetald – räknas i underlaget när den
   *  är betald". */
  underStatus?: string | null;
  /** En orange prick fore underStatus: nagot vantar pa henne. */
  atgard?: boolean;
  slutknapp?: ReactNode;
}) {
  // Leverantoren star pa andra raden bara nar anteckningen ar namnet – annars
  // ar leverantoren redan namnet.
  const visadLeverantor = anteckning ? leverantor : null;
  const avdragsrader = avdrag
    ? [rotAvgarRad(avdrag.rot ?? null), forsakringAvgarRad(avdrag.forsakring ?? null), privatAvgarRad(avdrag.privat ?? null)].filter(
        (r): r is string => !!r,
      )
    : [];
  const raknasMed = avdrag?.raknasMed && !tillstand ? avdrag.raknasMed : null;
  const rad = (
    <Link
      href={href}
      data-kvittorad=""
      className="flex min-w-0 flex-1 items-start gap-3 p-4 transition-colors hover:bg-yta-hover"
    >
      <Ikonen vantarPaBelopp={vantarPaBelopp} bilaga={bilaga} />
      <div className="min-w-0 flex-1">
        <p
          className={`${anteckning ? "line-clamp-2 break-words" : "truncate"} font-granssnitt text-base text-text-primar`}
        >
          {namn}
        </p>
        {vantarPaBelopp || visadLeverantor || datum ? (
          <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar" data-andra-raden="">
            {vantarPaBelopp ? (
              utkastText
            ) : (
              <>
                {visadLeverantor}
                {visadLeverantor && datum ? " · " : null}
                {datum ? <span className="whitespace-nowrap">{datum}</span> : null}
              </>
            )}
          </p>
        ) : null}
        {tillstand ? (
          <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar" data-tillstand="">
            {tillstand}
          </p>
        ) : null}
        {underStatus ? (
          <p className="mt-0.5 flex items-center gap-1.5 font-granssnitt text-sm text-text-sekundar">
            {atgard ? <span aria-hidden className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent" /> : null}
            {underStatus}
          </p>
        ) : null}
        {avdragsrader.map((text, i) => {
          const sist = Boolean(raknasMed) && i === avdragsrader.length - 1;
          // Punkten hör till avdraget: dess sista ord och " ·" hålls ihop med
          // ett vanligt mellanslag i en enhet som inte bryts, och "{x} räknas
          // med" är en egen enhet efter det. Ryms den inte flyttar den hel
          // till nästa rad, så att "räknas med" aldrig står ensamt och ingen
          // rad börjar med en punkt (live 2026-12-14, 375 px). Texten är
          // densamma som förut, " · " med vanliga mellanslag.
          const delning = sist ? text.lastIndexOf(" ") : -1;
          return (
            <p key={text} className="mt-0.5 font-granssnitt text-sm text-text-sekundar" data-avdragsrad="">
              {sist ? (
                <>
                  {delning > 0 ? `${text.slice(0, delning)} ` : null}
                  <span className="whitespace-nowrap">{`${text.slice(delning + 1)} ·`}</span>{" "}
                  {/* Inline-block flyttar enheten hel, och bryter inuti –
                      mellan beloppet och "räknas med", aldrig i beloppet –
                      bara när den är bredare än raden, som vid 320 px. */}
                  <span className="inline-block max-w-full text-text-klart" data-raknas-med="">
                    <RaknasMed text={raknasMed!} />
                  </span>
                </>
              ) : (
                text
              )}
            </p>
          );
        })}
        {raknasMed && avdragsrader.length === 0 ? (
          // Raknas med utan avdrag kan inte uppsta i dag, men talet ska inte
          // forsvinna om det gor det.
          <p className="mt-0.5 font-granssnitt text-sm text-text-klart" data-raknas-med="">
            <RaknasMed text={raknasMed} />
          </p>
        ) : null}
      </div>
      {belopp ? (
        // w-min: spalten blir lika bred som beloppet, som aldrig bryts, och
        // "{x} räknas med" under det bryts i tva delar i stallet. Utan det tog
        // raden sin bredd fran anteckningen, som da bröts mitt i ord –
        // sett i skarmbilderna 2026-12-13. Fran sm ryms raden hel.
        <div className={`${raknasMedUnderBelopp ? "w-min min-w-[6rem] sm:w-auto" : ""} shrink-0 text-right`}>
          <p
            className={`whitespace-nowrap font-rubrik text-base tabular-nums ${tillstand ? "text-text-sekundar" : "text-text-primar"}`}
          >
            {belopp}
          </p>
          {raknasMedUnderBelopp && !tillstand ? (
            <p className="mt-0.5 font-granssnitt text-sm text-text-klart" data-raknas-med="">
              <RaknasMed text={raknasMedUnderBelopp} />
            </p>
          ) : null}
        </div>
      ) : null}
    </Link>
  );
  if (!slutknapp) return rad;
  return (
    <div className="flex items-stretch">
      {rad}
      {slutknapp}
    </div>
  );
}

function Ikonen({ vantarPaBelopp, bilaga }: { vantarPaBelopp: boolean; bilaga?: { finns: boolean; etikett: string } }) {
  if (vantarPaBelopp || !bilaga) {
    return (
      <span aria-hidden className={`${IKONRUTA_KLASS} bg-yta-nedsankt`} data-utkastprick="">
        <span aria-hidden className="h-2 w-2 rounded-full bg-accent" />
      </span>
    );
  }
  const { finns, etikett } = bilaga;
  return (
    <span
      role="img"
      aria-label={etikett}
      title={etikett}
      data-bilaga={finns ? "finns" : "saknas"}
      className={`${IKONRUTA_KLASS} ${finns ? "bg-yta-nedsankt text-bilaga-finns" : "bg-fel-yta text-bilaga-saknas"}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="h-5 w-5"
      >
        <path d="M14 3v5h5" />
        <path d="M18 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8l6 6v10a2 2 0 0 1-2 2z" />
        {finns ? (
          <path d="M8.5 13h7M8.5 16.5h5" />
        ) : (
          <>
            {/* Ett bredare streck i rutans egen ton under snedstrecket, sa
                att det skar igenom konturen i stallet for att smalta ihop
                med den – samma grepp som bilagemarket i listorna. */}
            <path d="M4 4l16 16" strokeWidth={5} style={{ stroke: "var(--fel-yta)" }} />
            <path d="M4 4l16 16" strokeWidth={2} />
          </>
        )}
      </svg>
    </span>
  );
}

/** "{x} räknas med" i två delar som var för sig aldrig bryts. Texten är
 *  densamma – delarna skiljs av ett vanligt mellanslag. */
function RaknasMed({ text }: { text: string }) {
  const slut = " räknas med";
  if (!text.endsWith(slut)) return <>{text}</>;
  return (
    <>
      <span className="whitespace-nowrap">{text.slice(0, -slut.length)}</span>{" "}
      <span className="whitespace-nowrap">räknas med</span>
    </>
  );
}
