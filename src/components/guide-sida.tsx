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
import { LANDNINGSKNAPP_LITEN_KLASS } from "@/app/landningssida-knapp";
import { GuideFoto, GuideIkon, RegelbildVy } from "@/components/guide-bilder";
import { FRISKRIVNING, GUIDER, KONTROLLERAD, ankare, lasminuter, type Block, type Guide } from "@/innehall/guider";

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
        <div data-exempel="" className="mt-4 rounded-xl border border-andel-kant bg-andel-yta p-4">
          <p className="text-sm font-semibold text-accent-mork">{block.rubrik}</p>
          <p className="mt-1 text-[15px] leading-relaxed text-text-primar">{block.text}</p>
          {block.resultat ? (
            <p className="mt-1.5 font-rubrik text-xl font-semibold tabular-nums text-text-primar">{block.resultat}</p>
          ) : null}
        </div>
      );
  }
}

/** Ett guidekort: rubrik, en mening och lastid. Pa guidelistan och, nar det byggs, pa startsidan. */
export function Guidekort({ guide }: { guide: Guide }) {
  return (
    <Link
      href={guide.sokvag}
      data-guidekort=""
      className="group flex gap-3 rounded-[14px] border border-linje bg-yta-upphojd px-4 pb-3 pt-3.5 transition-colors hover:bg-yta-hover"
    >
      <GuideIkon ikon={guide.ikon} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="block font-rubrik text-[17px] font-semibold leading-tight text-text-primar">{guide.titel}</span>
        <span className="mt-1 block text-[15px] leading-snug text-text-sekundar">{guide.kort}</span>
        <span className="mt-auto flex justify-between pt-2 text-sm text-text-dampad">
          <span>{lasminuter(guide)} min</span>
          <span aria-hidden className="font-semibold text-accent">
            Läs →
          </span>
        </span>
      </span>
    </Link>
  );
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
        {children}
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
          <Link href="/guider" className="underline underline-offset-2 hover:text-text-primar">
            Guider
          </Link>
        </p>
        <h1 className="mt-2 font-rubrik text-[28px] font-semibold leading-tight text-text-primar">{guide.titel}</h1>
        <p className="mt-2 text-sm text-text-dampad">
          {lasminuter(guide)} min · Kontrollerad mot Skatteverket{" "}
          <time dateTime={KONTROLLERAD}>{datumIText(KONTROLLERAD)}</time>
        </p>

        {guide.foto ? <GuideFoto foto={guide.foto} /> : null}

        <div data-kort-svar="" className="mt-5 rounded-xl border border-l-4 border-linje border-l-accent bg-yta-upphojd p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.06em] text-accent">Kort svar</p>
          <p className="mt-1.5 text-[17px] leading-relaxed text-text-primar">{guide.svar}</p>
        </div>

        <RegelbildVy bild={guide.regelbild} />

        <dl data-fakta="" className="mt-3 grid grid-cols-3 gap-2">
          {guide.fakta.map((f) => (
            <div key={f.galler} className="flex flex-col-reverse rounded-[10px] border border-linje bg-yta-upphojd px-2.5 py-2">
              <dt className="text-xs leading-snug text-text-sekundar">{f.galler}</dt>
              <dd className="font-rubrik text-lg font-semibold tabular-nums text-text-primar">{f.varde}</dd>
            </div>
          ))}
        </dl>

        <nav aria-label="Innehåll" className="mt-6 border-y border-linje">
          <ul>
            {guide.avsnitt.map((a) => (
              <li key={a.rubrik} className="border-t border-linje first:border-t-0">
                <a href={`#${ankare(a.rubrik)}`} className="block py-2 text-[15px] text-text-primar hover:text-accent-mork">
                  {a.rubrik}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {guide.avsnitt.map((avsnitt) => (
          <section key={avsnitt.rubrik}>
            <h2 id={ankare(avsnitt.rubrik)} className="mt-9 scroll-mt-4 font-rubrik text-xl font-semibold text-text-primar">
              {avsnitt.rubrik}
            </h2>
            {avsnitt.block.map((block, i) => (
              <BlockVy key={i} block={block} />
            ))}
          </section>
        ))}

        <section data-avslutning="" className="mt-10 rounded-[14px] bg-text-primar p-5 text-yta-bas">
          <h2 className="font-rubrik text-xl font-semibold text-yta-upphojd">Spara kvittot medan du har det</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-linje">
            {TJANSTENS_NAMN} sparar kvittona för det du lägger på bostaden och har underlaget klart den dag du säljer.
            Gratis, utan kort och utan bindning.
          </p>
          <Link href="/registrera" className={`${LANDNINGSKNAPP_LITEN_KLASS} mt-4`}>
            Spara ditt första kvitto
          </Link>
        </section>

        <section className="mt-6">
          <h2 className="font-rubrik text-lg font-semibold text-text-primar">Källor</h2>
          <ul className="mt-2 space-y-1 text-[15px] text-text-sekundar">
            {guide.kallor.map((k) => (
              <li key={k.url}>
                <a href={k.url} rel="noopener" className="underline underline-offset-2 hover:text-text-primar">
                  {k.text}
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-text-sekundar">{FRISKRIVNING}</p>
        </section>

        <nav aria-label="Fler guider" className="mt-8">
          <h2 className="font-rubrik text-lg font-semibold text-text-primar">Fler guider</h2>
          <div className="mt-3 space-y-2.5">
            {andra.map((g) => (
              <Guidekort key={g.sokvag} guide={g} />
            ))}
          </div>
        </nav>
      </article>
    </GuideSkal>
  );
}
