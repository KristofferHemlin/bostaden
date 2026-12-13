// En kvittorad pa oversikten (docs/design.md, "Översikten, ny form"):
//
//   * Till vanster en ikon i en rundad ruta som visar bilagan – ett dokument i
//     gron kontur pa --yta-nedsankt nar kvittot ar bifogat, ett dokument med
//     snedstreck pa ljust tegel (--fel-yta) nar det saknas. Formen bar
//     beskedet, fargen forstarker det (docs/design.md, bilagemarket).
//   * Mitt: anteckningen (hogst tva rader) och under den "{leverantör} ·
//     {datum}", dar datumet aldrig bryts.
//   * Hoger: beloppet i Fraunces och under det, i --text-klart, "{x} räknas
//     med" nar nagot dragits av. Avdragsraderna ("varav ROT … avgår" och deras
//     slakt) visas inte har, bara i kvittolistan och pa kvittot.
//   * Tillstandsraderna (fore tilltradet, efter forsaljningen) star kvar under
//     raden och dampar beloppet.
//   * Utkast: orange prick i ikonrutan, "Komplettera uppgifterna" och
//     soptunnan.
//
// Egen komponent och inte Listrad: Listrad bar avdragsraderna i sig sjalv
// (sa att ingen lista kan glomma dem), och oversikten ar det enda stallet dar
// de med flit inte visas.

import Link from "next/link";
import type { ReactNode } from "react";
import { IKONRUTA_KLASS } from "@/components/oversiktsikoner";

export const KOMPLETTERA = "Komplettera uppgifterna";

export function OversiktensKvittorad({
  href,
  namn,
  anteckning,
  leverantor,
  datum,
  utkast,
  bilaga,
  belopp,
  raknasMed,
  tillstand,
  slutknapp,
}: {
  href: string;
  namn: string;
  /** Namnet ar anteckningen: tva rader. Annars en. */
  anteckning: boolean;
  /** Leverantoren pa andra raden, nar namnet ar anteckningen. */
  leverantor: string | null;
  datum: string | null;
  utkast: boolean;
  /** Utelamnad for ett utkast, som har pricken i stallet. */
  bilaga?: { finns: boolean; etikett: string };
  belopp?: string;
  raknasMed?: string | null;
  tillstand?: string | null;
  slutknapp?: ReactNode;
}) {
  // Leverantoren star pa andra raden bara nar anteckningen ar namnet – annars
  // ar leverantoren redan namnet.
  const visadLeverantor = anteckning ? leverantor : null;
  const rad = (
    <Link
      href={href}
      data-oversiktens-kvitto=""
      className="flex min-w-0 flex-1 items-start gap-3 p-4 transition-colors hover:bg-yta-hover"
    >
      <Ikonen utkast={utkast} bilaga={bilaga} />
      <div className="min-w-0 flex-1">
        <p
          className={`${anteckning ? "line-clamp-2 break-words" : "truncate"} font-granssnitt text-base text-text-primar`}
        >
          {namn}
        </p>
        <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar" data-andra-raden="">
          {utkast ? (
            KOMPLETTERA
          ) : (
            <>
              {visadLeverantor}
              {visadLeverantor && datum ? " · " : null}
              {datum ? <span className="whitespace-nowrap">{datum}</span> : null}
            </>
          )}
        </p>
        {tillstand ? (
          <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar" data-tillstand="">
            {tillstand}
          </p>
        ) : null}
      </div>
      {belopp ? (
        // w-min: spalten blir lika bred som beloppet, som aldrig bryts, och
        // "{x} räknas med" bryts i stallet i tva delar under det – talet och
        // "räknas med", var for sig hela. Utan det tog raden sin bredd fran
        // anteckningen, som da bröts mitt i ord ("Badrumsrenover ing") –
        // sett i skarmbilderna 2026-12-13. Minsta bredden ger "räknas med"
        // plats under ett kort belopp. Från sm ryms raden hel.
        <div className="w-min min-w-[6rem] shrink-0 text-right sm:w-auto">
          <p
            className={`whitespace-nowrap font-rubrik text-base tabular-nums ${tillstand ? "text-text-sekundar" : "text-text-primar"}`}
          >
            {belopp}
          </p>
          {raknasMed && !tillstand ? (
            <p className="mt-0.5 font-granssnitt text-sm text-text-klart" data-raknas-med="">
              <RaknasMed text={raknasMed} />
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

function Ikonen({ utkast, bilaga }: { utkast: boolean; bilaga?: { finns: boolean; etikett: string } }) {
  if (utkast || !bilaga) {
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
