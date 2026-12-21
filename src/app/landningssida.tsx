// Landningssidan (docs/design.md, Landningssidan): det den som inte ar inloggad
// moter pa "/". Skriven for en framling som sokt pa "far man dra av renovering
// vid forsaljning" och aldrig hort talas om Kvittobo. Ombyggd 2026-12-12 efter
// designforslaget "Startsidan som saljer".
//
// All text star i src/innehall/landningssida.ts, ordagrant som i design.md,
// och tester/landningssida.test.ts jamfor det som renderas med design.md.
// Elementen som bar en lydelse ar markta data-lydelse, i sidans ordning; ett
// data-lydelse="lista" ar en rad sma etiketter som i design.md skrivs pa en
// rad, atskilda av " · ".
//
// Rubrikerna: varje avsnitt har en h2 som ar sokfrasen (beslut 2026-12-12).
// Dar forslaget hade en liten overrubrik och en stor saljande rad ar det den
// lilla som ar h2, och den stora ett stycke. Sidan har exakt ett h1.
//
// Ingenting far sta mellan toppraden och hjaltens knapp utom raden om vem
// sidan ar for, rubriken och ingressen. Hela knappen ska ligga inom 700 px vid
// 390 px bredd och synas vid 1280 × 800 (docs/design.md, "Landningssidans
// luft"); tester/landningssida-layout.test.ts mater i Chrome. Telefonen
// ligger efter knappen i DOM:en, sa den kan aldrig hamna ovanfor den.
//
// Ren server-komponent utom raknaren och den klistrade knappen. All text ar
// riktig text i HTML, raknarens forvalda utfall inraknat, och den
// strukturerade datan skrivs ut har.

import { aretISverige } from "@/lib/datum";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  AVSLUTNING,
  FORBATTRINGSUTGIFT,
  GUIDE_UNDER_SVARET,
  GUIDERNA_BANDET,
  HJALTEN,
  KVITTON_FORSVINNER,
  MENYN,
  MENYNS_GUIDER,
  PRISRAD,
  PRISRAD_KORT,
  RAKNAREN,
  SA_FUNGERAR,
  VANLIGA_FRAGOR,
  VEM_STAR_BAKOM,
} from "@/innehall/landningssida";
import { Guidekort } from "@/components/guide-sida";
import { GUIDER } from "@/innehall/guider";
import { LOGOTYP_SOKVAG, TJANSTENS_NAMN } from "@/lib/kontakt";
import { jsonForSkript, landningssidansSchema } from "@/lib/landningssida-schema";
import { webbadress } from "@/lib/webbadress";
import { KlistradKnapp } from "./landningssida-klister";
import { LANDNINGSKNAPP_KLASS, Pil } from "./landningssida-knapp";
import { Raknare } from "./landningssida-raknare";
import { Telefonen } from "./landningssida-telefon";

/** Sidans bredd och textens matt (docs/design.md, "Sidans sektioner ska
 *  synas som sektioner"): banden tar 1152 px, brodtext aldrig mer an 680. */
const SPALT = "mx-auto w-full max-w-[1152px] px-5";
const SMAL_SPALT = "mx-auto w-full max-w-[680px] px-5 lg:px-0";
const TEXTENS_MATT = "max-w-[680px]";

type Yta = "upphojd" | "bas" | "mork";
const YTANS_KLASS: Record<Yta, string> = {
  upphojd: "bg-yta-upphojd",
  bas: "bg-yta-bas",
  mork: "bg-text-primar",
};

// Overrubriken: liten, versaler, orange – pa morkt band --sand.
const overrad = (yta: Yta) =>
  `mb-3 ${TEXTENS_MATT} font-granssnitt text-sm font-semibold uppercase tracking-[0.06em] ${yta === "mork" ? "text-sand" : "text-accent"}`;
// Den stora raden, i Fraunces.
const storRad = (yta: Yta) =>
  `text-balance font-rubrik text-[28px] font-semibold leading-[1.12] sm:text-[32px] lg:text-[40px] ${yta === "mork" ? "text-yta-upphojd" : "text-text-primar"}`;
const ingress = (yta: Yta) =>
  `mt-3.5 ${TEXTENS_MATT} font-granssnitt text-lg ${yta === "mork" ? "text-linje" : "text-text-sekundar"}`;

/** Ett band i fullbredd. Rubriken (h2) ar sokfrasen; se filens inledning. */
function Band({
  yta,
  children,
  smal = false,
  doljKlister = false,
}: {
  yta: Yta;
  children: ReactNode;
  smal?: boolean;
  doljKlister?: boolean;
}) {
  return (
    <section
      data-band={yta}
      data-dolj-klister={doljKlister ? "" : undefined}
      className={`w-full ${YTANS_KLASS[yta]} ${yta === "mork" ? "text-yta-bas" : "text-text-primar"}`}
    >
      <div data-spalt="" className={`${smal ? SMAL_SPALT : SPALT} py-[72px] lg:py-[104px]`}>
        {children}
      </div>
    </section>
  );
}

/** Sokfrasen som liten overrubrik, och den stora raden som ett stycke. */
function RubrikMedStorRad({ id, rubrik, stor, yta }: { id: string; rubrik: string; stor: string; yta: Yta }) {
  return (
    <>
      <h2 id={id} className={overrad(yta)}>
        {rubrik}
      </h2>
      <p data-lydelse="" className={storRad(yta)}>
        {stor}
      </p>
    </>
  );
}

/** Kort i appens formsprak: alltid motsatt yta mot sitt band. */
const KORT = "rounded-[22px] border border-linje";

function Bock({ liten = false }: { liten?: boolean }) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full bg-bg-klart font-bold text-text-klart ${
        liten ? "h-4 w-4 text-[10px]" : "mt-0.5 h-5 w-5 text-xs"
      }`}
    >
      ✓
    </span>
  );
}

function Prisrad({ fet, text, mork = false }: { fet: string; text: string; mork?: boolean }) {
  return (
    <p data-lydelse="" className={`font-granssnitt text-sm ${mork ? "text-linje" : "text-text-sekundar"}`}>
      <b className={`font-semibold ${mork ? "text-yta-upphojd" : "text-text-primar"}`}>{fet}</b> {text}
    </p>
  );
}

export function Landningssida() {
  return (
    <div className="min-h-screen w-full overflow-x-clip bg-yta-bas font-granssnitt text-text-primar">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonForSkript(landningssidansSchema(webbadress())) }}
      />

      {/* Toppraden: ordmarket, menyn och Logga in pa en rad. Menyn syns fran
          surfplattans brytpunkt (md:) – vid 375 px rymmer raden tva saker. */}
      <header className={`${SPALT} flex items-center justify-between py-4`}>
        <a href="#" className="flex items-center gap-2.5 font-rubrik text-xl font-semibold text-text-primar">
          <img src={LOGOTYP_SOKVAG} alt="" width={30} height={32} className="h-8 w-[30px]" />
          {TJANSTENS_NAMN}
        </a>
        <div className="flex items-center gap-7">
          <nav aria-label="Sidans delar" data-meny="" className="hidden items-center gap-7 md:flex">
            {MENYN.map((m) => (
              <a
                key={m.mal}
                href={`#${m.mal}`}
                className="-my-3 py-3 font-granssnitt text-[15px] text-text-sekundar hover:text-text-primar"
              >
                {m.text}
              </a>
            ))}
            <Link
              href={MENYNS_GUIDER.sokvag}
              className="-my-3 py-3 font-granssnitt text-[15px] text-text-sekundar hover:text-text-primar"
            >
              {MENYNS_GUIDER.text}
            </Link>
          </nav>
          {/* En knapp med kant, aldrig orange: den orange ar sidans arende.
              ::after drar ut tryckytan till 44 px. */}
          <Link
            href="/login"
            className="relative inline-flex min-h-[36px] items-center rounded-full border border-sand-mork bg-yta-upphojd px-4 font-granssnitt text-[15px] font-medium text-text-primar transition-colors after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] hover:bg-yta-nedsankt"
          >
            Logga in
          </Link>
        </div>
      </header>

      <main>
        {/* Hjalten. Pa telefon staplat, texten forst; fran lg: telefonen till
            hoger. Ligger mot overkanten, aldrig vertikalt centrerad. */}
        <div
          className={`${SPALT} grid gap-10 pb-14 pt-3 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-16 lg:pb-[88px] lg:pt-6`}
        >
          <div>
            <p
              data-lydelse=""
              className="mb-4 inline-flex items-center gap-2 rounded-full border border-linje bg-yta-upphojd py-1 pl-2 pr-3 font-granssnitt text-sm font-medium text-text-sekundar"
            >
              <i aria-hidden className="block h-2 w-2 rounded-full bg-text-klart" />
              {HJALTEN.forVem}
            </p>
            <h1
              data-lydelse=""
              className="text-balance font-rubrik text-[32px] font-semibold leading-[1.06] tracking-[-0.01em] text-text-primar sm:text-[40px] xl:text-[48px]"
            >
              {HJALTEN.rubrikForsta}{" "}
              <span className="bg-[linear-gradient(transparent_62%,var(--sand)_62%,var(--sand)_92%,transparent_92%)] px-[0.08em] font-medium [box-decoration-break:clone]">
                {HJALTEN.rubrikAndra}
              </span>
            </h1>
            <p data-lydelse="" className="mt-4 max-w-[34em] font-granssnitt text-[17px] text-text-sekundar lg:text-lg">
              {HJALTEN.ingress}
            </p>
            <div className="mt-7 flex flex-col items-stretch gap-2.5 min-[560px]:items-start">
              <Link href="/registrera" data-hjaltens-knapp="" data-lydelse="" className={LANDNINGSKNAPP_KLASS}>
                {HJALTEN.knapp}
                <Pil />
              </Link>
              <Prisrad {...PRISRAD} />
            </div>
            <ul className="mt-7 grid gap-2.5 font-granssnitt text-[15px] text-text-sekundar">
              {HJALTEN.bevis.map((b) => (
                <li key={b} data-lydelse="" className="flex items-start gap-2.5">
                  <Bock />
                  {b}
                </li>
              ))}
            </ul>
          </div>

          <Telefonen />
        </div>

        {/* 1. Raknaren */}
        <Band yta="upphojd">
          <RubrikMedStorRad id={RAKNAREN.id} rubrik={RAKNAREN.rubrik} stor={RAKNAREN.stor} yta="upphojd" />
          <p data-lydelse="" className={ingress("upphojd")}>
            {RAKNAREN.ingress}
          </p>
          <Raknare />
        </Band>

        {/* 2. Sa fungerar Kvittobo: tre steg med sma skarmar */}
        <Band yta="bas">
          <RubrikMedStorRad id={SA_FUNGERAR.id} rubrik={SA_FUNGERAR.rubrik} stor={SA_FUNGERAR.stor} yta="bas" />
          <ol className="mt-10 grid gap-[18px] lg:grid-cols-3 lg:gap-[22px]">
            {SA_FUNGERAR.steg.map((s, i) => (
              <li key={s.rubrik} data-kort="" className={`${KORT} flex flex-col gap-3 bg-yta-upphojd p-6`}>
                <span
                  aria-hidden
                  className="grid h-[34px] w-[34px] place-items-center rounded-full bg-sand font-rubrik text-[15px] font-semibold text-text-primar"
                >
                  {i + 1}
                </span>
                <h3 data-lydelse="" className="font-rubrik text-[22px] font-semibold leading-tight">
                  {s.rubrik}
                </h3>
                <p data-lydelse="" className="font-granssnitt text-base text-text-sekundar">
                  {s.text}
                </p>
                <div aria-hidden className="mt-auto rounded-[14px] border border-linje bg-yta-bas p-3 font-granssnitt text-[13px]">
                  <LitenSkarm steg={i} />
                </div>
              </li>
            ))}
          </ol>
        </Band>

        {/* 3. Varfor kvitton forsvinner: tidslinjen pa morkt band */}
        <Band yta="mork">
          <RubrikMedStorRad
            id={KVITTON_FORSVINNER.id}
            rubrik={KVITTON_FORSVINNER.rubrik}
            stor={KVITTON_FORSVINNER.stor}
            yta="mork"
          />
          <ol className="mt-11 grid md:grid-cols-4">
            {KVITTON_FORSVINNER.tidslinje.map((t, i, alla) => {
              const sist = i === alla.length - 1;
              return (
                <li key={t.nar} className="relative pb-7 pl-[34px] md:pb-0 md:pl-0 md:pr-6 md:pt-[34px]">
                  {/* Linjen till nasta steg och pricken */}
                  {!sist ? (
                    <span
                      aria-hidden
                      className="absolute bottom-[-8px] left-[7px] top-2 w-0.5 bg-[color-mix(in_srgb,var(--yta-upphojd)_15%,transparent)] md:bottom-auto md:left-0 md:right-[-8px] md:top-[11px] md:h-0.5 md:w-auto"
                    />
                  ) : null}
                  <span
                    aria-hidden
                    className={`absolute left-0 top-1 h-4 w-4 rounded-full border-2 ${
                      sist ? "border-accent-ljus bg-accent-ljus" : "border-sand bg-text-primar"
                    }`}
                  />
                  <p data-lydelse="" className="font-rubrik text-[26px] font-semibold text-yta-upphojd">
                    {t.nar}
                  </p>
                  <p data-lydelse="" className="mt-1 font-granssnitt text-base text-linje">
                    {t.text}
                  </p>
                  <span
                    aria-hidden
                    data-bleknar={i}
                    className="mt-2.5 inline-block -rotate-2 rounded-[3px] bg-yta-upphojd px-2.5 py-2 font-mono text-xs leading-snug text-text-primar"
                    style={{ opacity: [1, 0.7, 0.35, 0.08][i], filter: ["none", "none", "blur(0.6px)", "blur(1px)"][i] }}
                  >
                    KAKEL &amp; KLINKER
                    <br />
                    148 000,00
                  </span>
                </li>
              );
            })}
          </ol>
          <p data-lydelse="" className="mt-9 max-w-[28em] font-rubrik text-[22px] font-medium text-yta-upphojd lg:text-[28px]">
            {KVITTON_FORSVINNER.slutsats}
          </p>
        </Band>

        {/* 4. Reglerna: h2 ar sjalv den stora raden */}
        <Band yta="upphojd">
          <p data-lydelse="" className={overrad("upphojd")}>
            {FORBATTRINGSUTGIFT.overrad}
          </p>
          <h2 id={FORBATTRINGSUTGIFT.id} className={storRad("upphojd")}>
            {FORBATTRINGSUTGIFT.rubrik}
          </h2>
          <div className="mt-9 grid gap-3.5 md:grid-cols-2">
            {FORBATTRINGSUTGIFT.kort.map((k) => (
              <div key={k.rubrik} data-kort="" className={`${KORT} bg-yta-bas p-[22px]`}>
                <h3 data-lydelse="" className="mb-1.5 font-rubrik text-[19px] font-semibold">
                  {k.rubrik}
                </h3>
                <p data-lydelse="" className="font-granssnitt text-base text-text-sekundar">
                  {k.text}
                </p>
                {k.exempel.length > 0 ? (
                  <ul data-lydelse="lista" aria-label="Exempel" className="mt-3 flex flex-wrap gap-1.5">
                    {k.exempel.map((e) => (
                      <li
                        key={e}
                        className="rounded-full border border-linje bg-yta-upphojd px-2.5 py-1 font-granssnitt text-[13px]"
                      >
                        {e}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </Band>

        {/* 5. Vem star bakom, och trygghetsrutorna */}
        <Band yta="bas">
          <RubrikMedStorRad id={VEM_STAR_BAKOM.id} rubrik={VEM_STAR_BAKOM.rubrik} stor={VEM_STAR_BAKOM.stor} yta="bas" />
          <p data-lydelse="" className={ingress("bas")}>
            {VEM_STAR_BAKOM.text}
          </p>
          <div className="mt-9 grid gap-3.5 md:grid-cols-2 lg:grid-cols-4">
            {VEM_STAR_BAKOM.trygghet.map((t) => (
              <div key={t.rubrik} data-kort="" className="rounded-[18px] border border-linje bg-yta-upphojd p-5">
                <h3 data-lydelse="" className="mb-1.5 font-rubrik text-lg font-semibold">
                  {t.rubrik}
                </h3>
                <p data-lydelse="" className="font-granssnitt text-[15px] text-text-sekundar">
                  {t.text}
                </p>
              </div>
            ))}
          </div>
        </Band>

        {/* 6. Vanliga fragor: fallbara, samma sju svar och samma FAQPage */}
        <Band yta="upphojd" smal>
          <h2 id={VANLIGA_FRAGOR.id} className={storRad("upphojd")}>
            {VANLIGA_FRAGOR.rubrik}
          </h2>
          <div className="mt-7 border-t border-linje">
            {VANLIGA_FRAGOR.fragor.map(({ fraga, svar }) => (
              <details key={fraga} data-fraga="" className="group border-b border-linje">
                <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-4 px-0.5 py-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-text-primar [&::-webkit-details-marker]:hidden">
                  <h3 className="font-granssnitt text-lg font-medium text-text-primar">{fraga}</h3>
                  <span
                    aria-hidden
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-sand-mork text-lg leading-none transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
                  >
                    +
                  </span>
                </summary>
                <p data-svar="" className="max-w-[40em] px-0.5 pb-[22px] font-granssnitt text-base text-text-sekundar">
                  {svar}
                </p>
                {GUIDE_UNDER_SVARET[fraga] && (
                  <p className="-mt-3 px-0.5 pb-[22px] font-granssnitt text-base">
                    <Link
                      href={GUIDE_UNDER_SVARET[fraga].sokvag}
                      data-guidelank=""
                      className="font-medium text-text-primar underline underline-offset-[3px] hover:text-accent-mork"
                    >
                      {GUIDE_UNDER_SVARET[fraga].text}
                    </Link>
                  </p>
                )}
              </details>
            ))}
          </div>
        </Band>

        {/* 7. Guiderna: efter fragorna, pa bakgrunden, med guidekorten */}
        <Band yta="bas">
          <RubrikMedStorRad id={GUIDERNA_BANDET.id} rubrik={GUIDERNA_BANDET.rubrik} stor={GUIDERNA_BANDET.stor} yta="bas" />
          <p data-lydelse="" className={ingress("bas")}>
            {GUIDERNA_BANDET.ingress}
          </p>
          <div className="mt-9 grid gap-3.5 md:grid-cols-3">
            {GUIDER.map((g) => (
              <Guidekort key={g.sokvag} guide={g} />
            ))}
          </div>
          <p className="mt-6 font-granssnitt text-base">
            <Link
              href="/guider"
              data-lydelse=""
              className="font-medium text-text-primar underline underline-offset-[3px] hover:text-accent-mork"
            >
              {GUIDERNA_BANDET.alla}
            </Link>
          </p>
        </Band>

        {/* 8. Slutet: morkt och centrerat */}
        <Band yta="mork" smal doljKlister>
          <div className="text-center">
            <h2 id={AVSLUTNING.id} className={storRad("mork")}>
              {AVSLUTNING.rubrik}
            </h2>
            <p data-lydelse="" className={`${ingress("mork")} mx-auto`}>
              {AVSLUTNING.text}
            </p>
            <div className="mt-7 flex flex-col items-stretch gap-2.5 min-[560px]:items-center">
              <Link href="/registrera" data-lydelse="" className={LANDNINGSKNAPP_KLASS}>
                {HJALTEN.knapp}
                <Pil />
              </Link>
              <Prisrad {...PRISRAD_KORT} mork />
            </div>
          </div>
        </Band>
      </main>

      <footer data-dolj-klister="" className="pb-[120px] pt-8 font-granssnitt text-sm text-text-sekundar md:pb-10">
        <div className={`${SPALT} flex flex-wrap justify-between gap-x-6 gap-y-3`}>
          <span>© {aretISverige()} {TJANSTENS_NAMN}</span>
          <span className="flex flex-wrap gap-x-2">
            <Link href="/guider" className="underline hover:text-text-primar">
              Guider
            </Link>
            <span aria-hidden>·</span>
            <Link href="/integritetspolicy" className="underline hover:text-text-primar">
              Integritetspolicy
            </Link>
            <span aria-hidden>·</span>
            <Link href="/villkor" className="underline hover:text-text-primar">
              Användarvillkor
            </Link>
            <span aria-hidden>·</span>
            <Link href="/login" className="underline hover:text-text-primar">
              Logga in
            </Link>
          </span>
        </div>
      </footer>

      <KlistradKnapp />
    </div>
  );
}

/** Stegens sma skarmar, i appens formsprak och med appens egna ord. */
function LitenSkarm({ steg }: { steg: number }) {
  const rad = "flex justify-between gap-2 border-t border-linje py-[5px] first:border-t-0";
  if (steg === 0)
    return (
      <>
        <div className={rad}>
          <span className="text-text-sekundar">Leverantör</span>
          <b className="font-semibold">Bygghandeln</b>
        </div>
        <div className={rad}>
          <span className="text-text-sekundar">Datum</span>
          <b className="font-semibold">2026-11-03</b>
        </div>
        <div className={rad}>
          <span className="text-text-sekundar">Belopp</span>
          <b className="whitespace-nowrap font-semibold">12 450 kr</b>
        </div>
      </>
    );
  if (steg === 1)
    return (
      <>
        <p className="mb-2 font-medium">Satte du in något nytt, eller bytte du ut något som fanns?</p>
        <div className="grid grid-cols-2 gap-1.5 text-center">
          <span className="rounded-[10px] border border-linje bg-yta-upphojd p-2">Det är nytt</span>
          <span className="rounded-[10px] border border-text-primar bg-text-primar p-2 text-yta-upphojd">
            Jag bytte ut något som fanns
          </span>
        </div>
      </>
    );
  return (
    <>
      <div className={rad}>
        <span className="text-text-sekundar">Förbättringsutgifter</span>
        <b className="whitespace-nowrap font-semibold">284 450 kr</b>
      </div>
      <div className="mt-2 flex items-baseline justify-between rounded-[10px] bg-bg-klart px-3 py-2.5 text-text-klart">
        <span>Klart att föra in</span>
        <b className="font-rubrik text-lg">✓</b>
      </div>
    </>
  );
}
