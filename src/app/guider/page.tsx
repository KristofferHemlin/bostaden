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
      <h1 className="font-rubrik text-[28px] font-semibold leading-tight text-text-primar">{GUIDERNAS_SIDA.titel}</h1>
      <p className="mt-3 text-lg leading-relaxed text-text-sekundar">{GUIDERNAS_SIDA.ingress}</p>
      <div className="mt-6 space-y-2.5">
        {GUIDER.map((g) => (
          <Guidekort key={g.sokvag} guide={g} />
        ))}
      </div>
      <p className="mt-6 text-sm text-text-sekundar">{GUIDERNAS_SIDA.vem} {FRISKRIVNING}</p>
    </GuideSkal>
  );
}
