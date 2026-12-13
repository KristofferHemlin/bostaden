// Det som registreringen, inloggningen och Glomt losenordet delar
// (docs/design.md, "Registreringen efter designförslaget 2026-12-13" och
// Inloggningssidan): landningssidans ordmarke, knappar som ar 50 px hoga och
// falt som ar 48 px, och den centrerade ramen for inloggningen och
// aterstallningen.
//
// Matten ar i px och inte i rem: fran 640 px vaxer appens rem till 18 px
// (src/app/globals.css), och en knapp som ska vara 50 px hade da blivit 56.

import type { ReactNode } from "react";
import { LOGOTYP_SOKVAG, TJANSTENS_NAMN } from "@/lib/kontakt";

// Falten: 48 px, --yta-nedsankt i vila och --yta-upphojd med en ring pa 2 px i
// --text-primar nar de har fokus – det ljusaste appen har, eftersom
// bakgrunden aldrig ar vit. Ogiltigt ar som i INPUT_KLASS en kant INNANFOR i
// --accent, och fokus en ring UTANFOR (docs/design.md, "Fokus är en plats, ett
// fel är en dom"), sa att bada syns samtidigt.
export const VAGEN_IN_INPUT_KLASS =
  "h-[48px] w-full rounded-lg border-2 border-transparent bg-yta-nedsankt px-[12px] font-granssnitt text-base text-text-primar outline-none placeholder:text-text-dampad focus:bg-yta-upphojd focus:ring-2 focus:ring-text-primar aria-[invalid=true]:border-accent";

// Knapparna: helt rundade, 50 px hoga, kortets fulla bredd.
const KNAPP_BAS =
  "flex min-h-[50px] w-full items-center justify-center rounded-full px-5 font-granssnitt text-base font-medium transition-colors disabled:opacity-60";
export const VAGEN_IN_PRIMARKNAPP = `${KNAPP_BAS} border border-transparent bg-accent text-yta-upphojd hover:bg-accent-mork`;
// Sandknappen bar aldrig orange: en vag in, inte handlingen sidan finns for.
export const VAGEN_IN_SANDKNAPP = `${KNAPP_BAS} border border-sand-mork bg-sand text-text-primar hover:bg-sand-mork`;

// En textlank eller textknapp i --text-sekundar med 44 px tryckyta
// (docs/design.md, "Vad 44 px-regeln gäller").
export const VAGEN_IN_TEXTLANK =
  "inline-flex min-h-[44px] items-center font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar";

/** Landningssidans husmarke. Dekor: namnet star alltid bredvid eller under. */
export function Husmarke({ storlek = 32 }: { storlek?: number }) {
  // Bilden ar 30 × 32 – bredden foljer hojden.
  const bredd = Math.round((storlek * 30) / 32);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={LOGOTYP_SOKVAG}
      alt=""
      width={bredd}
      height={storlek}
      style={{ width: bredd, height: storlek }}
      className="shrink-0"
    />
  );
}

/**
 * Ordmarket – husmarket och "Kvittobo" i rubriktypsnittet – som en lank till
 * startsidan, samma som landningssidans topprad.
 */
export function Ordmarke({ ljus = false }: { ljus?: boolean }) {
  return (
    <a
      href="/"
      className={`flex min-h-[44px] items-center gap-2.5 font-rubrik text-xl font-semibold ${
        ljus ? "text-yta-upphojd" : "text-text-primar"
      }`}
    >
      <Husmarke />
      {TJANSTENS_NAMN}
    </a>
  );
}

/**
 * Ramen for inloggningen, Glomt losenordet och Nytt losenord: likadan pa
 * telefon och dator, ett centrerat kort och ingen delad skarm. Uppe till
 * vanster en textlank tillbaka (`tillbaka`), centrerat husmarket i 52 px,
 * rubriken i 28 px och raden under den.
 */
export function CentreradRam({
  tillbaka,
  rubrik,
  underrad,
  children,
}: {
  tillbaka: ReactNode;
  rubrik: string;
  underrad?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen w-full flex-col bg-yta-bas">
      <div className="px-4 pt-3 sm:px-6 sm:pt-4">{tillbaka}</div>
      <main className="mx-auto flex w-full max-w-[430px] flex-1 flex-col justify-center px-4 pb-14 pt-4">
        <header className="mb-6 flex flex-col items-center text-center">
          <Husmarke storlek={52} />
          <h1 className="mt-3 font-rubrik text-[28px] leading-tight text-text-primar">{rubrik}</h1>
          {underrad ? (
            <p className="mt-1.5 max-w-[340px] font-granssnitt text-sm text-text-sekundar">{underrad}</p>
          ) : null}
        </header>
        <div className="rounded-xl border border-linje bg-yta-upphojd p-5">{children}</div>
      </main>
    </div>
  );
}

// Vagen tillbaka uppe till vanster ("← Till startsidan") och "← Bakåt" i
// registreringen: text utan understrykning, pilen dold for uppläsare.
export const VAGEN_IN_TILLBAKA =
  "inline-flex min-h-[44px] items-center gap-1.5 font-granssnitt text-sm text-text-sekundar hover:text-text-primar";

export function Bakatpil() {
  return <span aria-hidden>←</span>;
}
