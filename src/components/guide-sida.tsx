// En publik guide under /guider (src/innehall/guider.ts). Nas UTAN inloggning
// och ar sokbar (src/lib/publika-sidor.ts). Samma skal som de juridiska
// texterna (src/components/juridisk-text.tsx): toppraden med ordmarket och en
// upphojd yta i appens kolumn, inte <Skarm>, som antar en inloggad bostad.
//
// Sidan bar en Article i strukturerad data, sa att en sokmotor vet vad den
// handlar om, vem som star bakom och nar den senast kontrollerades.

import Link from "next/link";
import type { Metadata } from "next";
import { KOLUMN_KLASS } from "@/components/skarm";
import { LOGOTYP_SOKVAG, TJANSTENS_NAMN } from "@/lib/kontakt";
import { jsonForSkript } from "@/lib/landningssida-schema";
import { webbadress } from "@/lib/webbadress";
import { FRISKRIVNING, GUIDER, KONTROLLERAD, type Block, type Guide } from "@/innehall/guider";

/** Metadata for en guide: titeln fran mallen i rotlayouten, egen beskrivning och kanonisk adress. */
export function guidensMetadata(guide: Guide): Metadata {
  return {
    title: guide.titel,
    description: guide.beskrivning,
    alternates: { canonical: guide.sokvag },
    openGraph: {
      title: `${guide.titel} – ${TJANSTENS_NAMN}`,
      description: guide.beskrivning,
      siteName: TJANSTENS_NAMN,
      locale: "sv_SE",
      type: "article",
      url: guide.sokvag,
      images: [{ url: "/delningsbild.jpg", width: 1200, height: 630, alt: TJANSTENS_NAMN }],
    },
  };
}

export function guidensSchema(guide: Guide, bas: URL) {
  const adress = new URL(guide.sokvag, bas).toString();
  const utgivare = {
    "@type": "Organization",
    name: TJANSTENS_NAMN,
    url: new URL("/", bas).toString(),
    logo: new URL(LOGOTYP_SOKVAG, bas).toString(),
  };
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.titel,
    description: guide.beskrivning,
    inLanguage: "sv",
    dateModified: KONTROLLERAD,
    mainEntityOfPage: adress,
    url: adress,
    author: utgivare,
    publisher: utgivare,
    citation: guide.kallor.map((k) => k.url),
  };
}

/** Datumet som "21 december 2026". */
function datumIText(iso: string): string {
  return new Intl.DateTimeFormat("sv-SE", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

function BlockVy({ block }: { block: Block }) {
  switch (block.typ) {
    case "stycke":
      return <p className="mt-3 text-base leading-relaxed text-text-primar">{block.text}</p>;
    case "lista":
      return (
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-base leading-relaxed text-text-primar">
          {block.punkter.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      );
    case "exempel":
      return (
        <div className="mt-4 rounded-lg border border-linje bg-yta-bas p-4">
          <p className="text-sm font-medium text-text-primar">{block.rubrik}</p>
          <p className="mt-1 text-base leading-relaxed text-text-primar">{block.text}</p>
        </div>
      );
  }
}

/** Toppraden och den upphojda ytan, delade av guiderna och guidesidan. */
export function GuideSkal({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen w-full bg-yta-bas">
      <div className="w-full border-b border-linje bg-yta-upphojd">
        <div className={`${KOLUMN_KLASS} flex items-center gap-2.5 px-4 py-3`}>
          <Link href="/" className="flex items-center gap-2.5">
            <img src={LOGOTYP_SOKVAG} alt="" aria-hidden className="h-6 w-auto shrink-0 sm:h-7" />
            <span className="font-rubrik text-base text-text-primar sm:text-lg">{TJANSTENS_NAMN}</span>
          </Link>
        </div>
      </div>
      <main className={`${KOLUMN_KLASS} px-4 py-6 sm:py-10`}>
        <div className="overflow-hidden rounded-xl border border-linje bg-yta-upphojd p-5 sm:p-8">{children}</div>
      </main>
    </div>
  );
}

export function GuideSida({ guide }: { guide: Guide }) {
  const andra = GUIDER.filter((g) => g.sokvag !== guide.sokvag);
  return (
    <GuideSkal>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonForSkript(guidensSchema(guide, webbadress())) }}
      />
      <article>
        <p className="text-sm text-text-sekundar">
          <Link href="/guider" className="underline underline-offset-2">
            Guider
          </Link>
        </p>
        <h1 className="mt-2 font-rubrik text-2xl text-text-primar">{guide.titel}</h1>
        <p className="mt-4 text-lg leading-relaxed text-text-primar">{guide.svar}</p>

        {guide.avsnitt.map((avsnitt) => (
          <section key={avsnitt.rubrik}>
            <h2 className="mt-8 font-rubrik text-lg text-text-primar">{avsnitt.rubrik}</h2>
            {avsnitt.block.map((block, i) => (
              <BlockVy key={i} block={block} />
            ))}
          </section>
        ))}

        <section>
          <h2 className="mt-8 font-rubrik text-lg text-text-primar">Källor</h2>
          <ul className="mt-3 space-y-1.5 text-base text-text-primar">
            {guide.kallor.map((k) => (
              <li key={k.url}>
                <a href={k.url} rel="noopener" className="underline underline-offset-2 hover:text-accent-mork">
                  {k.text}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-text-sekundar">
            Kontrollerad mot Skatteverket <time dateTime={KONTROLLERAD}>{datumIText(KONTROLLERAD)}</time>.{" "}
            {FRISKRIVNING}
          </p>
        </section>

        <section className="mt-8 border-t border-linje pt-6">
          <h2 className="font-rubrik text-lg text-text-primar">Spara kvittona medan du har dem</h2>
          <p className="mt-2 text-base leading-relaxed text-text-primar">
            {TJANSTENS_NAMN} sparar kvittona för det du lägger på bostaden och har underlaget klart den dag du säljer.
            Gratis, utan kort och utan bindning.
          </p>
          <p className="mt-3">
            <Link href="/registrera" className="underline underline-offset-2 hover:text-accent-mork">
              Skapa ett konto
            </Link>
          </p>
        </section>

        <nav aria-label="Fler guider" className="mt-8">
          <h2 className="font-rubrik text-lg text-text-primar">Fler guider</h2>
          <ul className="mt-3 space-y-1.5 text-base">
            {andra.map((g) => (
              <li key={g.sokvag}>
                <Link href={g.sokvag} className="underline underline-offset-2 hover:text-accent-mork">
                  {g.titel}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </article>
    </GuideSkal>
  );
}
