"use client";

// Tva rader pa oversikten (docs/design.md, "Att lägga till en bostad",
// beslutat 2026-12-14):
//
//   * TillagdRad – den grona raden efter att en bostad lagts till, i samma
//     form som raden efter ett sparat kvitto. Krysset doljer den och tar bort
//     parametrarna ur adressen, sa att den inte kommer tillbaka vid en
//     omladdning.
//   * NyBostadRad – fragan om en ny bostad pa en sald bostads oversikt: en
//     rad med streckad kant i den samlade radens form, utan orange knapp, med
//     en pil och ett kryss. Raden leder till formularet; krysset sparas pa
//     hennes medlemskap i den har bostaden.

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { stangNyBostadRaden, type TaBortBostadResultat } from "@/app/bostader/actions";
import { LaggTillIkon } from "@/components/bostadsvaxlare";
import { HogerpilIkon } from "@/components/oversiktsikoner";
import { FALTFEL_KLASS } from "@/components/skarm";
import { NY_BOSTAD_FRAGA, NY_BOSTAD_FRAGA_RAD, tillagdText } from "@/lib/bostader";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";

function Kryss() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" aria-hidden className="h-5 w-5">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function TillagdRad({ ny, tidigare }: { ny: string; tidigare: string }) {
  const [visas, setVisas] = useState(true);
  const router = useRouter();
  const sokvag = usePathname();
  if (!visas) return null;
  return (
    <div
      role="status"
      data-bostad-tillagd=""
      className="flex items-start gap-3 rounded-lg bg-bg-klart px-3 py-3 font-granssnitt text-sm text-text-klart"
    >
      <p className="min-w-0 flex-1">{tillagdText(ny, tidigare)}</p>
      <button
        type="button"
        aria-label="Stäng"
        onClick={() => {
          setVisas(false);
          router.replace(sokvag, { scroll: false });
        }}
        className="-my-2 -mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-bg-klart"
      >
        <Kryss />
      </button>
    </div>
  );
}

const START: TaBortBostadResultat = {};

export function NyBostadRad({ bostadId }: { bostadId: string }) {
  const [resultat, stang, pagar] = useActionState(stangNyBostadRaden, START);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  // Sparat: raden gar bort har direkt, och oversikten revalideras utan den.
  if (resultat.klar) return null;
  return (
    <div data-ny-bostad-rad="">
      <div className="flex items-center gap-1 rounded-[14px] border border-dashed border-sand-mork">
        <Link
          href="/bostader/ny"
          className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 rounded-[14px] p-3.5 pr-1 text-left outline-none transition-colors hover:bg-yta-nedsankt focus-visible:ring-2 focus-visible:ring-text-primar"
        >
          <LaggTillIkon />
          <span className="min-w-0 flex-1 font-granssnitt">
            <span className="block text-base font-semibold text-text-primar">{NY_BOSTAD_FRAGA}</span>
            <span className="mt-0.5 block text-sm text-text-sekundar">{NY_BOSTAD_FRAGA_RAD}</span>
          </span>
          <HogerpilIkon className="h-5 w-5 shrink-0 text-text-primar" />
        </Link>
        <form
          action={stang}
          onSubmit={hanteraSubmit}
          className="shrink-0 pr-2"
        >
          <input type="hidden" name="bostad_id" value={bostadId} />
          <button
            type="submit"
            disabled={pagar}
            aria-label="Stäng"
            className="grid h-11 w-11 place-items-center rounded-full text-text-sekundar hover:bg-yta-nedsankt hover:text-text-primar disabled:opacity-60"
          >
            <Kryss />
          </button>
        </form>
      </div>
      {resultat.fel ? <p role="alert" className={`mt-1.5 ${FALTFEL_KLASS}`}>{resultat.fel}</p> : null}
    </div>
  );
}
