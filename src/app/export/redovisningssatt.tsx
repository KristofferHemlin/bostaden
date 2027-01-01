"use client";

// Kortet "Det här förs till K6" överst i exportvyn for en delagare med en
// andel under 100 % (docs/design.md, "Två sätt att redovisa"). Skatteverket later delagare fylla i gemensamma
// belopp och sin andel i procent, eller bara sin egen del. Visades bara den
// egna delen fick den som valde gemensamma belopp sin andel avdragen tva
// ganger.
//
// Bara visning: talen kommer fardiga ur src/doman/blankett.ts. Valet sparas
// inte, men det foljer med till "Visa kvittona bakom beloppen" i adressen,
// ?satt=egen (forbattring 23, 2026-12-09): RedovisningssattVal delar valet
// mellan kortet och lanken, och kortet laser adressen nar sidan oppnas.
//
// I en klar deklaration (docs/design.md, "Deklarationsresan") star kortet
// overst for alla, med forsaljningspris, forsaljningsutgifter och inkopspris
// fore rutorna. De foljer vaxeln. Utan andel att vaxla med – en ensam agare –
// finns ingen vaxel och ett tal per rad.

import { INGA_FORBATTRINGAR } from "@/lib/sald-bostad-text";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { Kort, Meddelanderuta } from "@/components/skarm";
import type { Blankettnamn, RutaPaTvaSatt } from "@/doman/blankett";
import { PRELIMINART } from "@/lib/aterstar";
import { formateraKronor, formateraKronorEllerStreck } from "@/lib/format";
import { formateraAndel } from "@/lib/samagande";
import { DELFORS_FORLUST, DELFORS_VINST, olikaTillfallenText } from "@/lib/agarperioder-text";
import { ResultatetsDelKort } from "./resultatets-del";
import {
  RESULTAT_FORLUST_BOSTADSRATT,
  RESULTAT_VINST_BOSTADSRATT,
  UNDER_KORTET_BOSTADSRATT,
} from "@/lib/foreningstal-text";
import { resultatet as raknaResultatet, type Satt, type TvaTal } from "@/lib/slutforsaljningens-tal";
import { RUTA4_NAMN, RUTA5_NAMN, detHarForsTill, RAD_FORSALJNINGSPRIS, RAD_FORSALJNINGSUTGIFTER, RAD_INKOPSPRIS } from "@/lib/deklaration-text";

export type { TvaTal } from "@/lib/slutforsaljningens-tal";

/** Adressens satt=egen ar Bara min andel; allt annat ar det forvalda. */
const PARAMETER = "satt";
const EGEN = "egen";
function sattIAdressen(sok: { get(namn: string): string | null } | null): Satt {
  return sok?.get(PARAMETER) === EGEN ? "minAndel" : "gemensamt";
}

const Valet = createContext<[Satt, (s: Satt) => void] | null>(null);

/** Delar valet mellan kortet och lanken till kvittona pa samma sida. */
export function RedovisningssattVal({ children }: { children: ReactNode }) {
  const sok = useSearchParams();
  const tillstand = useState<Satt>(() => sattIAdressen(sok));
  return <Valet.Provider value={tillstand}>{children}</Valet.Provider>;
}

/** En lank mellan deklarationen och kvittonas sida, med valet i adressen:
 *  dit med "Visa kvittona bakom beloppen", tillbaka med "← Försäljningen".
 *  Beslutat av Kristoffer 2026-12-09, at bada hallen. */
export function LankMedValet({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  const valet = useContext(Valet);
  const egen = valet?.[0] === "minAndel";
  return (
    <Link href={`${href}${egen ? `?${PARAMETER}=${EGEN}` : ""}`} className={className}>
      {children}
    </Link>
  );
}

/** "Visa kvittona bakom beloppen", med valet i adressen. */
export function VisaKvittonaLank({ className, children }: { className: string; children: ReactNode }) {
  return (
    <LankMedValet href="/export/forsaljning/kvitton" className={className}>
      {children}
    </LankMedValet>
  );
}

const SATTEN: { satt: Satt; text: string }[] = [
  { satt: "gemensamt", text: "Gemensamma belopp" },
  { satt: "minAndel", text: "Bara min andel" },
];

const TIPS: Record<Satt, string> = {
  gemensamt:
    "Skatteverket räknar ut din del av vinsten. Skriv inte in bara din del här, för då räknas andelen två gånger. Väljer du individuella belopp i deklarationen, tryck på Bara min andel.",
  minAndel:
    "Försäljningspris, försäljningsutgifter och inköpspris ska då också vara din del, inte hela bostadens.",
};

/** Forsta halvan av meningen under sidorna: har ligger inga rader ovanfor. */
const AVRUNDAT = "Avrundat uppåt till hela kronor – blanketten tar inte ören.";

/** Pa telefon star talet under sin etikett, pa varje rad: ett attasiffrigt
 *  belopp ryms inte bredvid den, och rader som bryts olika blir ojamna. Fran
 *  640 px star de bredvid varandra. */
const RAD = "flex flex-col gap-1 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3";

export function Redovisningssatt({
  blankett,
  andel,
  ruta4,
  ruta5,
  preliminart,
  olikaTillfallen,
  forsaljning,
  bostadsratt = false,
  utanKvitton = false,
}: {
  blankett: Blankettnamn;
  /** Andelen i procent, mer an 0 och under 100. Null: ingen vaxel – ett tal
   *  per rad, for den som ager hela bostaden. */
  andel: number | null;
  /** Null nar summan beror av ett svar som fattas: strecket, aldrig en gissning. */
  ruta4: RutaPaTvaSatt | null;
  /** Som ruta4. Utelamnad fore forsaljningen – sida 2 har da ingen summa. */
  ruta5?: RutaPaTvaSatt | null;
  /** Samma villkor som talen under sidorna (src/lib/aterstar.ts). */
  preliminart: boolean;
  /** Delagarna fick sina andelar vid olika tillfallen
   *  (src/doman/agarperioder.ts): da finns bara ett satt – egna belopp – och
   *  vaxeln doljs. `inkopspris` i oren, null nar det inte gar att veta. */
  olikaTillfallen?: { inkopspris: number | null };
  /** Forsaljningens tre tal, i en klar deklaration. */
  forsaljning?: { pris: TvaTal; utgifter: TvaTal; inkopspris: TvaTal };
  /** En bostadsratt (CLAUDE.md, "Bostadsrättens föreningstal"): resultatet ar
   *  fore foreningens tal, som Skatteverket forifyller ur foreningens
   *  kontrolluppgift. Raden sager det, meningen under kortet forklarar, och
   *  forklaringen av resultatet visas inte – talet ar inte det hon ska fora in. */
  bostadsratt?: boolean;
  /** Bostaden saknar kvitton: raden om att 0 kr ar ratt under talen
   *  (docs/design.md, "Utan kvitton säger den klara deklarationen att 0 kr
   *  är rätt", 2026-12-15). */
  utanKvitton?: boolean;
}) {
  const sok = useSearchParams();
  const delat = useContext(Valet);
  const lokalt = useState<Satt>(() => sattIAdressen(sok));
  const [valt, setSatt] = delat ?? lokalt;
  const utanVaxel = olikaTillfallen !== undefined || andel === null;
  const satt: Satt = utanVaxel ? "minAndel" : valt;
  const forsaljningsrader = forsaljning
    ? [
        { namn: RAD_FORSALJNINGSPRIS, tal: forsaljning.pris },
        { namn: RAD_FORSALJNINGSUTGIFTER, tal: forsaljning.utgifter },
        { namn: RAD_INKOPSPRIS, tal: forsaljning.inkopspris },
      ]
    : [];
  const rutor = [
    { nummer: "Ruta 4", namn: RUTA4_NAMN, ruta: ruta4 },
    ...(ruta5 === undefined ? [] : [{ nummer: "Ruta 5", namn: RUTA5_NAMN, ruta: ruta5 }]),
  ];
  const resultatet = forsaljning ? raknaResultatet(forsaljning, rutor.map((r) => r.ruta), satt) : null;
  return (
    <>
    <Kort>
      <section data-redovisningssatt={satt} className="p-4">
        <h2 className="font-rubrik text-lg text-text-primar">{detHarForsTill(blankett)}</h2>
        {utanVaxel ? null : (
          <>
        <p className="mt-1 font-granssnitt text-sm text-text-sekundar">
          Välj samma sätt som du väljer i deklarationen.
        </p>
        <div role="group" aria-label="Sätt att redovisa" className="mt-3 grid grid-cols-2 gap-2">
          {SATTEN.map((s) => (
            <button
              key={s.satt}
              type="button"
              aria-pressed={satt === s.satt}
              onClick={() => setSatt(s.satt)}
              className={`min-h-[44px] rounded-lg border-2 px-2 py-2 text-center font-granssnitt text-sm text-text-primar outline-none transition-colors focus-visible:ring-2 focus-visible:ring-text-primar focus-visible:ring-offset-2 focus-visible:ring-offset-yta-upphojd ${
                satt === s.satt ? "border-text-primar bg-yta-nedsankt" : "border-linje hover:border-text-dampad"
              }`}
            >
              {s.text}
            </button>
          ))}
        </div>
          </>
        )}

        <div className="mt-3 divide-y divide-linje">
          {forsaljningsrader.map(({ namn, tal }) => (
            <div key={namn} className={RAD} data-forsaljningsrad="">
              <span className="font-granssnitt text-sm text-text-sekundar">{namn}</span>
              <span className="whitespace-nowrap font-rubrik text-lg tabular-nums text-text-primar">
                {formateraKronorEllerStreck(tal[satt])}
              </span>
            </div>
          ))}
          {rutor.map(({ nummer, namn, ruta }) => (
            <div key={nummer} className={RAD}>
              {/* Rutans nummer bryts aldrig fran ordet (docs/design.md,
                  "Rutans nummer står aldrig ensamt"). */}
              <span data-blankettruta="" className="font-granssnitt text-sm text-text-sekundar">
                <span className="whitespace-nowrap">{nummer}</span> · {namn}
              </span>
              <span
                className={`whitespace-nowrap font-rubrik text-2xl tabular-nums ${
                  preliminart || ruta === null ? "text-text-sekundar" : "text-text-primar"
                }`}
              >
                {ruta === null ? (
                  formateraKronorEllerStreck(null)
                ) : (
                  <>
                    {preliminart ? (
                      <>
                        <span className="font-granssnitt text-sm">{PRELIMINART}</span>{" "}
                      </>
                    ) : null}
                    {formateraKronor(ruta[satt].belopp)}
                  </>
                )}
              </span>
            </div>
          ))}
          {satt === "gemensamt" && andel !== null ? (
            <div className={RAD}>
              <span className="font-granssnitt text-sm text-text-sekundar">Din andel att fylla i</span>
              <span className="whitespace-nowrap font-rubrik text-2xl tabular-nums text-text-primar">
                {formateraAndel(andel)}
              </span>
            </div>
          ) : null}
          {forsaljning ? <Resultatrad belopp={resultatet} bostadsratt={bostadsratt} /> : null}
        </div>
        {utanKvitton ? (
          <p className="mt-1 font-granssnitt text-sm text-text-sekundar" data-inga-forbattringar="">
            {INGA_FORBATTRINGAR}
          </p>
        ) : null}
        {forsaljning && bostadsratt ? (
          // Egen luft efter raden om 0 kr, av samma skal som efter
          // meningen om foreningens tal nedan: annars lases de som ett stycke.
          <p className={`${utanKvitton ? "mt-3" : "mt-1"} font-granssnitt text-sm text-text-sekundar`} data-foreningens-tal="">
            {UNDER_KORTET_BOSTADSRATT}
          </p>
        ) : null}
        {/* Egen luft efter meningen om foreningens tal (Kristoffer
            2026-12-11): utan den lastes de tva som ett stycke. */}
        {rutor.some(({ ruta }) => ruta?.[satt].avrundat) ? (
          <p className={`${forsaljning && bostadsratt ? "mt-3" : "mt-1"} font-granssnitt text-sm text-text-sekundar`}>{AVRUNDAT}</p>
        ) : null}
        {/* Egen luft ovanfor, sa att den inte hanger pa meningen om
            avrundningen: utan den lag tipset tatt mot sista raden. */}
        {olikaTillfallen || andel !== null ? (
          <div className="mt-3">
            <Meddelanderuta>
              {olikaTillfallen ? olikaTillfallenText(olikaTillfallen.inkopspris) : TIPS[satt]}
            </Meddelanderuta>
          </div>
        ) : null}
      </section>
    </Kort>
    {/* Forklaringen under kortet (docs/design.md, "Så räknar Skatteverket
        resultatet"): samma tal som resultatraden, pa det valda sattet. Inte
        for en bostadsratt, dar talet ar fore foreningens tal. */}
    {bostadsratt ? null : (
      <ResultatetsDelKort
        resultat={resultatet}
        gemensamt={satt === "gemensamt"}
        andel={andel}
        // Bara hennes andel: Bara min andel, eller egna belopp nar andelarna
        // kom vid olika tillfallen. En ensam agare har inget annat tal.
        egen={satt === "minAndel" && (olikaTillfallen !== undefined || andel !== null)}
        preliminart={preliminart}
      />
    )}
    </>
  );
}

/** Sista raden: Vinst eller Forlust, som delforsaljningens. */
function Resultatrad({ belopp, bostadsratt }: { belopp: number | null; bostadsratt: boolean }) {
  const forlust = belopp !== null && belopp < 0;
  return (
    <div className={RAD} data-resultat="">
      <span className="font-granssnitt text-sm text-text-primar">
        {bostadsratt
          ? forlust
            ? RESULTAT_FORLUST_BOSTADSRATT
            : RESULTAT_VINST_BOSTADSRATT
          : forlust
            ? DELFORS_FORLUST
            : DELFORS_VINST}
      </span>
      <span className="whitespace-nowrap font-rubrik text-2xl tabular-nums text-text-primar">
        {formateraKronorEllerStreck(belopp === null ? null : Math.abs(belopp))}
      </span>
    </div>
  );
}
