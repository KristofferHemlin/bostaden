// Sidramen for registreringen (docs/design.md, "Registreringen efter
// designförslaget 2026-12-13").
//
// Telefon: landningssidans topprad – ordmarket till vanster, som en lank till
// startsidan, och i steg 1 textlanken "Logga in" till hoger – och sedan
// innehallet i en kolumn.
//
// Dator (fran lg): skarmen delas i tva lika halvor. Vanster ett morkt falt med
// ordmarket, ett innehall som byter med steget och raden om var kvittona
// lagras; hoger formularet utan kort, hogst 400 px brett, och i steg 1 "Har du
// redan ett konto? Logga in" uppe till hoger.
//
// Lankarna till inloggningen tar adressen med sig i flikens tillstand, aldrig i
// URL:en (src/components/epost-lank.tsx).

import Link from "next/link";
import type { ReactNode } from "react";
import { AVBRYT_KLASS } from "@/components/kvitto/topprad";
import { EpostLank } from "@/components/epost-lank";
import { Ordmarke } from "@/components/vagen-in";

/** Vad det morka faltet pa dator sager. null: bara ordmarket och raden om
 *  lagringen – for sidor som inte ar ett av stegen. */
export type Sidofalt = "konto" | "bostad" | "paminnelser" | null;

export function Ram({
  sidofalt,
  loggaIn,
  avbryt,
  children,
}: {
  sidofalt: Sidofalt;
  /** Formularet for en ny bostad (docs/design.md, "Att lägga till en
   *  bostad"): "Avbryt" i stallet for ordmarket, till adressen har. Pa
   *  telefon i en topprad, pa dator overst i den hogra halvan. */
  avbryt?: string;
  /** Visar vagarna till inloggningen, med adressen att bara. Utelamnad:
   *  ingen vag dit (kontot finns redan). */
  loggaIn?: { epost: string };
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen w-full bg-yta-bas lg:grid lg:grid-cols-2">
      <MorktFalt sidofalt={sidofalt} />
      <div className="flex min-h-screen flex-col lg:bg-yta-upphojd">
        {avbryt ? (
          <header className="w-full border-b border-linje bg-yta-upphojd lg:border-0 lg:bg-transparent" data-topprad="">
            <div className="mx-auto flex w-full max-w-[430px] items-center px-4 py-1.5 lg:max-w-none lg:px-10 lg:py-6">
              <Link href={avbryt} className={AVBRYT_KLASS}>
                Avbryt
              </Link>
            </div>
          </header>
        ) : (
        <header className="mx-auto flex w-full max-w-[430px] items-center justify-between px-4 py-3 lg:max-w-none lg:justify-end lg:px-10 lg:py-6">
          <div className="lg:hidden">
            <Ordmarke />
          </div>
          {loggaIn ? (
            <>
              <EpostLank
                href="/login"
                epost={loggaIn.epost}
                className="inline-flex min-h-[44px] items-center font-granssnitt text-[15px] font-medium text-text-primar underline underline-offset-2 lg:hidden"
              >
                Logga in
              </EpostLank>
              <p className="hidden font-granssnitt text-sm text-text-sekundar lg:block">
                Har du redan ett konto?{" "}
                <EpostLank
                  href="/login"
                  epost={loggaIn.epost}
                  className="-my-3 inline-flex min-h-[44px] items-center font-semibold text-text-primar underline underline-offset-2"
                >
                  Logga in
                </EpostLank>
              </p>
            </>
          ) : null}
        </header>
        )}
        <main className={`mx-auto w-full max-w-[430px] px-4 pb-12 ${avbryt ? "pt-5" : "pt-1"} lg:my-auto lg:max-w-[400px] lg:px-0 lg:pb-20 lg:pt-0`}>
          {children}
        </main>
      </div>
    </div>
  );
}

const SIDOFALT = {
  konto: {
    rubrik: "Om några minuter sparar du ditt första kvitto.",
    rader: [
      ["Fota, så läser appen av det", "Belopp, datum och leverantör."],
      ["Inga skatteregler att kunna", "Frågorna kommer när det är dags."],
      ["Gratis", "Inget kort, ingen bindning."],
    ],
  },
  bostad: {
    rubrik: "Därför frågar vi om bostaden.",
    rader: [
      ["Nycklarna", "Datumet avgör vilka kvitton som räknas med."],
      ["Köpeskillingen", "Behövs för att räkna fram vinsten när du säljer."],
      ["Ingen skattefråga nu", "Ägarandelen och resten tar vi sedan, en sak i taget."],
    ],
  },
  paminnelser: {
    rubrik: "Det är lätt att glömma ett kvitto.",
    rader: [
      ["Vi påminner dig", "Så att kvittona kommer in medan du minns dem."],
      ["Stäng av när du vill", "Med ett tryck i mejlet eller under Inställningar."],
      ["Sedan är du klar", "Börja med kvittot du har närmast till hands."],
    ],
  },
} as const;

/** Det morka faltet pa dator. Dolt pa telefon, dar toppraden bar ordmarket. */
function MorktFalt({ sidofalt }: { sidofalt: Sidofalt }) {
  const innehall = sidofalt ? SIDOFALT[sidofalt] : null;
  return (
    <aside
      data-sidofalt={sidofalt ?? ""}
      className="relative hidden min-h-screen flex-col overflow-hidden bg-text-primar px-12 py-8 lg:flex xl:px-16"
    >
      {/* Den stora mjuka ljusa formen nere till hoger – dekor. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-40 -right-40 h-[520px] w-[520px] rounded-full bg-sand opacity-[0.14]"
      />
      <div className="relative">
        <Ordmarke ljus />
      </div>
      <div className="relative my-auto max-w-[440px] py-10">
        {innehall ? (
          <>
            <p className="font-rubrik text-[34px] leading-[1.15] text-yta-upphojd">
              {innehall.rubrik}
            </p>
            <ul className="mt-8 flex flex-col gap-5">
              {innehall.rader.map(([titel, rad]) => (
                <li key={titel} className="flex gap-3">
                  <span
                    aria-hidden
                    className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-bg-klart text-xs font-bold text-text-klart"
                  >
                    ✓
                  </span>
                  <span className="font-granssnitt">
                    <span className="block text-base font-semibold text-yta-upphojd">{titel}</span>
                    <span className="block text-sm text-linje">{rad}</span>
                  </span>
                </li>
              ))}
            </ul>
            {sidofalt === "konto" ? <SnettKvitto /> : null}
          </>
        ) : null}
      </div>
      <p className="relative font-granssnitt text-sm text-linje">
        Kvitton och bilder lagras inom EU.
      </p>
    </aside>
  );
}

/** Ett litet snett kvittokort – en bild av appen, dold for uppläsare. */
function SnettKvitto() {
  return (
    <div
      aria-hidden
      className="mt-10 w-[260px] -rotate-[4deg] rounded-[14px] bg-yta-upphojd px-4 py-3.5 font-granssnitt"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-text-primar">Nytt golv i hallen</span>
        <span className="text-sm tabular-nums text-text-primar">12 450 kr</span>
      </div>
      <p className="mt-1 text-sm text-text-klart">12 450 kr räknas med</p>
    </div>
  );
}
