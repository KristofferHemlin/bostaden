// Startsidans kort for varje deklaration med fragor kvar (docs/design.md,
// "Startsidans kort för deklarationer", 2026-12-10, och "Översikten, ny
// form", 2026-12-13): rubriken och laget som i listan over deklarationer,
// framstegsraden, och en rad per obesvarad fraga med "Svara →", hogst tre.
// Finns fler leder en sista rad till checklistan. Inga belopp, och kortet
// forsvinner nar deklarationen ar klar. Star fler kort ovanfor bostadskortet
// blir det kompakt – det byggs i src/app/page.tsx.
//
// En fraga med en egen sida leder dit; en som besvaras pa checklistans rad
// leder till checklistan.

import Link from "next/link";
import { Kort, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { SVARA_PA_FRAGORNA } from "@/lib/sald-bostad-text";
import type { Deklaration } from "@/doman/deklarationer";
import { SVARA, deklarationensRubrik, fragansRadtext, lageText } from "@/lib/deklaration-text";
import { STARTSIDAN_ALLA, STARTSIDAN_UNDERRAD } from "@/lib/foreningstal-text";
import { deklarationensAdress } from "@/lib/tillbaka";
import { hogarnasAdress } from "@/lib/hogar";
import type { Svarsvag } from "@/app/export/checklista";

const HOGST = 3;

/** "5 av 8 besvarade" (docs/design.md, "Översikten, ny form"). */
export function besvaradeText(d: Pick<Deklaration, "fragor">): string {
  const besvarade = d.fragor.filter((f) => f.besvarad).length;
  return `${besvarade} av ${d.fragor.length} besvarade`;
}

/** Deklarationerna med fragor kvar, den aldsta forsaljningen forst
 *  (docs/design.md, "Översikten, ny form") – en per deklaration, aldrig
 *  ihopslagna, eftersom varje forsaljning har sina egna svar. */
export function deklarationerMedFragorKvar(ds: readonly Deklaration[]): Deklaration[] {
  return ds
    .filter((d) => d.lage === "fragor_kvar")
    .sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0));
}

/** Ett deklarationskort som star ensamt ovanfor bostadskortet: framstegsraden,
 *  hogst tre fragor med "Svara →" och "Alla frågor". Star fler kort dar blir
 *  det kompakt (src/app/page.tsx). */
export function StartsidansDeklaration({
  d,
  delad,
  vag,
  primar = false,
}: {
  d: Deklaration;
  delad: boolean;
  vag: (f: Deklaration["fragor"][number]) => Svarsvag;
  /** Skarmens orange element: slutforsaljningens kort nar bostaden ar sald
   *  (docs/design.md, "En såld bostad", 2026-12-15). */
  primar?: boolean;
}) {
  const checklistan = deklarationensAdress(d);
  // Kvitton utan hog sorteras i deklarationens hogar, alla pa en gang
  // (src/app/export/hogar): de blir en rad, och kortets knapp leder dit sa
  // lange nagot ar kvar att sortera (docs/design.md, "Startsidans kort för
  // deklarationer" och "En såld bostad", beslutat av Kristoffer 2026-12-21).
  const attSortera = antalAttSortera(d);
  const obesvarade = d.fragor.filter((f) => !f.besvarad && !arHogfraga(f));
  const forsta = d.fragor.findIndex((f) => !f.besvarad);
  const hogradenForst = forsta >= 0 && arHogfraga(d.fragor[forsta]);
  return (
    <Kort>
      <section className="p-4" data-startsidans-deklaration={d.slag}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-granssnitt text-base font-medium text-text-primar">{deklarationensRubrik(d)}</h2>
          <span className="whitespace-nowrap font-granssnitt text-sm font-medium text-accent">{lageText(d)}</span>
        </div>
        <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar" data-framsteg="">
          {besvaradeText(d)}. {STARTSIDAN_UNDERRAD}
        </p>
        <ul className="mt-2 divide-y divide-linje border-t border-linje">
          {attSortera > 0 && hogradenForst ? <Hograd antal={attSortera} href={hogarnasAdress(d)} /> : null}
          {obesvarade.slice(0, attSortera > 0 ? HOGST - 1 : HOGST).map((f, i) => {
            const v = vag(f);
            const href = v.slag === "sida" ? v.href : checklistan;
            return (
              <li key={i} data-startsidans-fraga={f.nyckel}>
                <Link
                  href={href}
                  className="flex min-h-[44px] items-center justify-between gap-3 py-2 font-granssnitt text-sm hover:bg-yta-hover"
                >
                  <span className="min-w-0 text-text-primar">{fragansRadtext(f, delad)}</span>
                  <span className="whitespace-nowrap font-medium text-text-primar">
                    <span className="underline underline-offset-2">{SVARA}</span> <span aria-hidden>→</span>
                  </span>
                </Link>
              </li>
            );
          })}
          {attSortera > 0 && !hogradenForst ? <Hograd antal={attSortera} href={hogarnasAdress(d)} /> : null}
          {obesvarade.length > (attSortera > 0 ? HOGST - 1 : HOGST) ? (
            <li data-startsidans-alla="">
              <Link
                href={checklistan}
                className="flex min-h-[44px] items-center py-2 font-granssnitt text-sm font-medium text-text-primar underline underline-offset-2 hover:text-accent-mork"
              >
                {STARTSIDAN_ALLA}
              </Link>
            </li>
          ) : null}
        </ul>
        {primar && attSortera > 0 ? (
          <Link href={hogarnasAdress(d)} className={`${PRIMARKNAPP_KLASS} mt-4`} data-fortsatt-med-kvittona="">
            {FORTSATT_MED_KVITTONA}
          </Link>
        ) : primar ? (
          <Link href={checklistan} className={`${PRIMARKNAPP_KLASS} mt-4`} data-svara-pa-fragorna="">
            {SVARA_PA_FRAGORNA}
          </Link>
        ) : null}
      </section>
    </Kort>
  );
}

export const FORTSATT_MED_KVITTONA = "Fortsätt med kvittona";

/** "3 kvitton kvar att lägga i en hög" – raden som ersätter en fråga per kvitto. */
export function attSorteraText(antal: number): string {
  return `${antal === 1 ? "1 kvitto" : `${antal} kvitton`} kvar att lägga i en hög`;
}

function Hograd({ antal, href }: { antal: number; href: string }) {
  return (
    <li data-startsidans-fraga="hogar">
      <Link
        href={href}
        className="flex min-h-[44px] items-center justify-between gap-3 py-2 font-granssnitt text-sm hover:bg-yta-hover"
      >
        <span className="min-w-0 text-text-primar">{attSorteraText(antal)}</span>
        <span className="whitespace-nowrap font-medium text-text-primar">
          <span className="underline underline-offset-2">{SVARA}</span> <span aria-hidden>→</span>
        </span>
      </Link>
    </li>
  );
}

function arHogfraga(f: Deklaration["fragor"][number]): boolean {
  return f.nyckel === "kvitto" && f.kvittofraga?.skal === "utan_hog";
}

/** Deklarationens obesvarade kvitton utan hog – de som sorteras i dess
 *  hogar, slutforsaljningens eller en delforsaljnings. */
export function antalAttSortera(d: Pick<Deklaration, "fragor">): number {
  return d.fragor.filter((f) => !f.besvarad && arHogfraga(f)).length;
}
