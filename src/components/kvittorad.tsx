// Kvittoraden (docs/design.md, "Kvittosidorna, ny form"): samma rad i
// kvittolistan, "Senaste kvitton" pa oversikten och projektets kvittolista.
// En komponent, sa att de tre inte kan glida isar.
//
//   * Till vanster en ikonruta som visar bilagan – ett dokument i gron kontur
//     pa --yta-nedsankt nar kvittot ar bifogat, ett dokument med snedstreck pa
//     ljust tegel (--fel-yta) nar det saknas, och en orange prick for ett
//     utkast. Formen bar beskedet, fargen forstarker det.
//   * Mitt: vad det gallde (hogst tva rader), leverantoren, och "{x} räknas
//     med" – talet efter alla avdrag (raknasMedIListan). Vad som dragits av,
//     och datumet, star pa kvittots egen sida (Kristoffer 2027-01-01).
//   * Hoger: kvittots summa i Fraunces.
//   * Ett kvitto som inte raknas bar sitt tillstand i stallet for talet, och
//     beloppet dampas.

import Link from "next/link";
import type { ReactNode } from "react";
import { IKONRUTA_KLASS } from "@/components/oversiktsikoner";

export const KOMPLETTERA = "Komplettera uppgifterna";

export function Kvittorad({
  href,
  namn,
  anteckning,
  leverantor,
  vantarPaBelopp,
  utkastText = KOMPLETTERA,
  bilaga,
  belopp,
  raknasMed,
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
  /** Kvittot saknar belopp och ar inte bortvalt (vadKvittotVantarPa): pricken,
   *  och raden ber om uppgifterna. */
  vantarPaBelopp: boolean;
  /** Andra raden nar kvittot vantar pa sitt belopp. */
  utkastText?: string;
  /** Utelamnad nar kvittot vantar pa sitt belopp, som har pricken i stallet. */
  bilaga?: { finns: boolean; etikett: string };
  belopp?: string;
  /** "{x} räknas med" (raknasMedIListan), eller null nar det inte raknas. */
  raknasMed?: string | null;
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
        {vantarPaBelopp || visadLeverantor ? (
          <p className="mt-0.5 break-words font-granssnitt text-sm text-text-sekundar" data-andra-raden="">
            {vantarPaBelopp ? utkastText : visadLeverantor}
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
        {raknasMed && !tillstand && !underStatus && !vantarPaBelopp ? (
          <p className="mt-0.5 font-granssnitt text-sm text-text-klart" data-raknas-med="">
            <RaknasMed text={raknasMed} />
          </p>
        ) : null}
      </div>
      {belopp ? (
        <div className="shrink-0 text-right">
          <p
            className={`whitespace-nowrap font-rubrik text-base tabular-nums ${tillstand ? "text-text-sekundar" : "text-text-primar"}`}
          >
            {belopp}
          </p>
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
