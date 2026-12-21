// Guidernas forstasida: en lank per guide (src/innehall/guider.ts). Sokbar och
// nas utan inloggning, som guiderna sjalva.

import Link from "next/link";
import type { Metadata } from "next";
import { GuideSkal } from "@/components/guide-sida";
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
      <h1 className="font-rubrik text-2xl text-text-primar">{GUIDERNAS_SIDA.titel}</h1>
      <p className="mt-4 text-lg leading-relaxed text-text-primar">{GUIDERNAS_SIDA.ingress}</p>
      <ul className="mt-6 space-y-5">
        {GUIDER.map((g) => (
          <li key={g.sokvag}>
            <h2 className="font-rubrik text-lg text-text-primar">
              <Link href={g.sokvag} className="underline underline-offset-2 hover:text-accent-mork">
                {g.titel}
              </Link>
            </h2>
            <p className="mt-1 text-base leading-relaxed text-text-primar">{g.beskrivning}</p>
          </li>
        ))}
      </ul>
      <p className="mt-8 text-sm text-text-sekundar">{FRISKRIVNING}</p>
    </GuideSkal>
  );
}
