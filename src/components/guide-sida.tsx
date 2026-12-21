// En publik guide under /guider (src/innehall/guider.ts). Nas UTAN inloggning
// och ar sokbar (src/lib/publika-sidor.ts). Samma skal som de juridiska
// texterna (src/components/juridisk-text.tsx): toppraden med ordmarket och en
// upphojd yta i appens kolumn, inte <Skarm>, som antar en inloggad bostad.
//
// Sidan bar en Article i strukturerad data, sa att en sokmotor vet vad den
// handlar om, vem som star bakom och nar den senast kontrollerades.

import Link from "next/link";
import type { Metadata } from "next";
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

/** Sidans bredd och textens matt, som pa startsidan (docs/design.md, "Sidans
 *  sektioner ska synas som sektioner"): 1152 px for sidan, 680 for brodtext. */
const SIDANS_SPALT = "mx-auto w-full max-w-[1152px] px-5";
const LANK = "underline underline-offset-2 hover:text-text-primar";

/** Startsidans topprad och sidfot runt guiderna, sa att de hor till sajten
 *  och inte ser ut som en del av appen (docs/design.md, "Guiderna"). */
export function GuideSkal({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen w-full bg-yta-bas font-granssnitt">
      <header className={`${SIDANS_SPALT} flex items-center justify-between py-4`}>
        <Link href="/" className="flex items-center gap-2.5 font-rubrik text-xl font-semibold text-text-primar">
          <img src={LOGOTYP_SOKVAG} alt="" width={30} height={32} className="h-8 w-[30px]" />
          {TJANSTENS_NAMN}
        </Link>
        <div className="flex items-center gap-7">
          <Link href="/guider" className="-my-3 hidden py-3 text-[15px] text-text-sekundar hover:text-text-primar md:block">
            Guider
          </Link>
          <Link
            href="/login"
            className="relative inline-flex min-h-[36px] items-center rounded-full border border-sand-mork bg-yta-upphojd px-4 text-[15px] font-medium text-text-primar transition-colors after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] hover:bg-yta-nedsankt"
          >
            Logga in
          </Link>
        </div>
      </header>
      <main className={`${SIDANS_SPALT} pb-16 pt-6 lg:pt-12`}>{children}</main>
      <footer className="border-t border-linje py-8 text-sm text-text-sekundar">
        <div className={`${SIDANS_SPALT} flex flex-wrap justify-between gap-x-6 gap-y-3`}>
          <span>{TJANSTENS_NAMN}</span>
          <span className="flex flex-wrap gap-x-2">
            <Link href="/guider" className={LANK}>
              Guider
            </Link>
            <span aria-hidden>·</span>
            <Link href="/integritetspolicy" className={LANK}>
              Integritetspolicy
            </Link>
            <span aria-hidden>·</span>
            <Link href="/villkor" className={LANK}>
              Användarvillkor
            </Link>
            <span aria-hidden>·</span>
            <Link href="/login" className={LANK}>
              Logga in
            </Link>
          </span>
        </div>
      </footer>
    </div>
  );
}

/** Ett mjukt bindestreck i sammansättningen "förbättrings-utgift", så att rubriken
 *  kan brytas där i stället för att rinna ut ur en smal skärm. Uppmätt
 *  2026-12-21: "förbättringsutgifterna" i 30 px är 339 px brett vid 320 px
 *  skärmbredd, mot en spalt på 280. Bara i rubriken, aldrig i sidans titel. */
export function medAvstavning(text: string): string {
  return text.replace(/förbättringsutgift/g, "förbättrings\u00ADutgift");
}

export function GuideSida({ guide }: { guide: Guide }) {
  const andra = GUIDER.filter((g) => g.sokvag !== guide.sokvag);
  return (
    <GuideSkal>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonForSkript(guidensSchema(guide, webbadress())) }}
      />
      <article className="max-w-[1040px]">
        {/* Rubriken, det korta svaret som ingress och avsandaren: som en
            artikel, utan ram. Det korta svaret ar det en sokmotor citerar. */}
        <div className="max-w-[760px]">
          <p className="text-sm text-text-sekundar">
            <Link href="/guider" className={LANK}>
              Guider
            </Link>
          </p>
          <h1 className="mt-2 text-balance font-rubrik text-[30px] font-semibold leading-[1.12] text-text-primar sm:text-[36px] lg:text-[44px]">
            {medAvstavning(guide.titel)}
          </h1>
          <p data-kort-svar="" className="mt-4 text-[19px] leading-relaxed text-text-primar lg:text-[21px]">
            {guide.svar}
          </p>
          <p className="mt-4 text-sm text-text-dampad">
            {TJANSTENS_NAMN} · {lasminuter(guide)} min läsning · Kontrollerad mot Skatteverket{" "}
            <time dateTime={KONTROLLERAD}>{datumIText(KONTROLLERAD)}</time>
          </p>
        </div>

        {guide.foto ? <GuideFoto foto={guide.foto} /> : null}

        <div className="mt-8 max-w-[760px] lg:mt-12">
          <RegelbildVy bild={guide.regelbild} />

          <dl data-fakta="" className="mt-6 grid grid-cols-3 divide-x divide-linje border-y border-linje">
            {guide.fakta.map((f) => (
              <div key={f.galler} className="flex flex-col-reverse px-3 py-3 first:pl-0">
                <dt className="text-xs leading-snug text-text-sekundar sm:text-sm">{f.galler}</dt>
                <dd className="font-rubrik text-lg font-semibold tabular-nums text-text-primar sm:text-xl">{f.varde}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Pa stor skarm star innehallslistan i en egen spalt till vanster och
            foljer med; pa telefon star den ovanfor avsnitten. */}
        <div className="mt-10 lg:mt-14 lg:grid lg:grid-cols-[220px_minmax(0,680px)] lg:gap-14">
          <nav aria-label="Innehåll" className="lg:sticky lg:top-6 lg:self-start">
            <p className="text-xs font-semibold uppercase tracking-[0.06em] text-text-sekundar">Innehåll</p>
            <ul className="mt-2 border-y border-linje lg:border-b-0">
              {guide.avsnitt.map((a) => (
                <li key={a.rubrik} className="border-t border-linje first:border-t-0">
                  <a href={`#${ankare(a.rubrik)}`} className="block py-2 text-[15px] text-text-primar hover:text-accent-mork">
                    {a.rubrik}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            {guide.avsnitt.map((avsnitt) => (
              <section key={avsnitt.rubrik}>
                <h2
                  id={ankare(avsnitt.rubrik)}
                  className="mt-9 scroll-mt-4 font-rubrik text-xl font-semibold text-text-primar lg:text-2xl lg:[section:first-child>&]:mt-0"
                >
                  {avsnitt.rubrik}
                </h2>
                {avsnitt.block.map((block, i) => (
                  <BlockVy key={i} block={block} />
                ))}
              </section>
            ))}

            <section data-avslutning="" className="mt-12 rounded-[14px] bg-text-primar p-6 text-yta-bas">
              <h2 className="font-rubrik text-xl font-semibold text-yta-upphojd lg:text-2xl">Spara kvittot medan du har det</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-linje">
                {TJANSTENS_NAMN} sparar kvittona för det du lägger på bostaden och har underlaget klart den dag du säljer.
                Gratis, utan kort och utan bindning.
              </p>
              <Link href="/registrera" className={`${LANDNINGSKNAPP_LITEN_KLASS} mt-4`}>
                Spara ditt första kvitto
              </Link>
            </section>

            <section className="mt-8">
              <h2 className="font-rubrik text-lg font-semibold text-text-primar">Källor</h2>
              <ul className="mt-2 space-y-1 text-[15px] text-text-sekundar">
                {guide.kallor.map((k) => (
                  <li key={k.url}>
                    <a href={k.url} rel="noopener" className={LANK}>
                      {k.text}
                    </a>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-text-sekundar">{FRISKRIVNING}</p>
            </section>
          </div>
        </div>

        <nav aria-label="Fler guider" className="mt-14 border-t border-linje pt-8">
          <h2 className="font-rubrik text-xl font-semibold text-text-primar">Fler guider</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {andra.map((g) => (
              <Guidekort key={g.sokvag} guide={g} />
            ))}
          </div>
        </nav>
      </article>
    </GuideSkal>
  );
}
