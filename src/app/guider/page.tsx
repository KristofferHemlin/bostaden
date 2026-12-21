// Guidernas forstasida: en lank per guide (src/innehall/guider.ts). Sokbar och
// nas utan inloggning, som guiderna sjalva.

import type { Metadata } from "next";
import { GuideSkal, Guidekort } from "@/components/guide-sida";
import { FRISKRIVNING, GUIDER, GUIDERNAS_SIDA } from "@/innehall/guider";
import { TJANSTENS_NAMN } from "@/lib/kontakt";

export const metadata: Metadata = {
  title: GUIDERNAS_SIDA.titel,
  description: GUIDERNAS_SIDA.beskrivning,
  alternates: { canonical: GUIDERNAS_SIDA.sokvag },
  openGraph: {
    title: `${GUIDERNAS_SIDA.titel} – ${TJANSTENS_NAMN}`,
    description: GUIDERNAS_SIDA.beskrivning,
    siteName: TJANSTENS_NAMN,
    locale: "sv_SE",
    type: "website",
    url: GUIDERNAS_SIDA.sokvag,
    images: [{ url: "/delningsbild.jpg", width: 1200, height: 630, alt: TJANSTENS_NAMN }],
  },
};

export default function GuiderSida() {
  return (
    <GuideSkal>
      <div className="max-w-[760px]">
        <h1 className="text-balance font-rubrik text-[30px] font-semibold leading-[1.12] text-text-primar sm:text-[36px] lg:text-[44px]">
          {GUIDERNAS_SIDA.titel}
        </h1>
        <p className="mt-4 text-[19px] leading-relaxed text-text-sekundar lg:text-[21px]">{GUIDERNAS_SIDA.ingress}</p>
      </div>
      <div className="mt-8 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {GUIDER.map((g) => (
          <Guidekort key={g.sokvag} guide={g} />
        ))}
      </div>
      <p className="mt-8 max-w-[680px] text-sm text-text-sekundar">
        {GUIDERNAS_SIDA.vem} {FRISKRIVNING}
      </p>
    </GuideSkal>
  );
}
