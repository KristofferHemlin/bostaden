// Startsidans kort for varje deklaration med fragor kvar (docs/design.md,
// "Startsidans kort för deklarationer", 2026-12-10): rubriken och laget som i listan over
// deklarationer, en rad i sekundar ton, och en rad per obesvarad fraga med
// "Svara", hogst tre. Finns fler leder en sista rad till checklistan. Inga
// belopp, och kortet forsvinner nar deklarationen ar klar.
//
// En fraga med en egen sida leder dit; en som besvaras pa checklistans rad
// leder till checklistan.

import Link from "next/link";
import { Kort } from "@/components/skarm";
import type { Deklaration } from "@/doman/deklarationer";
import { SVARA, deklarationensRubrik, fragansRadtext, lageText } from "@/lib/deklaration-text";
import { STARTSIDAN_ALLA, STARTSIDAN_UNDERRAD } from "@/lib/foreningstal-text";
import { deklarationensAdress } from "@/lib/tillbaka";
import type { Svarsvag } from "@/app/export/checklista";

const HOGST = 3;

export function StartsidansDeklarationer({
  deklarationer,
  delad,
  svarsvag,
}: {
  deklarationer: readonly Deklaration[];
  delad: boolean;
  svarsvag: (d: Deklaration) => (f: Deklaration["fragor"][number]) => Svarsvag;
}) {
  const kvar = deklarationer.filter((d) => d.lage === "fragor_kvar");
  if (kvar.length === 0) return null;
  return (
    <>
      {kvar.map((d) => {
        const vag = svarsvag(d);
        const obesvarade = d.fragor.filter((f) => !f.besvarad);
        const checklistan = deklarationensAdress(d);
        return (
          <Kort key={d.id}>
            <section className="p-4" data-startsidans-deklaration={d.slag}>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-granssnitt text-base font-medium text-text-primar">{deklarationensRubrik(d)}</h2>
                <span className="whitespace-nowrap font-granssnitt text-sm font-medium text-accent">{lageText(d)}</span>
              </div>
              <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar">{STARTSIDAN_UNDERRAD}</p>
              <ul className="mt-2 divide-y divide-linje border-t border-linje">
                {obesvarade.slice(0, HOGST).map((f, i) => {
                  const v = vag(f);
                  const href = v.slag === "sida" ? v.href : checklistan;
                  return (
                    <li key={i} data-startsidans-fraga={f.nyckel}>
                      <Link
                        href={href}
                        className="flex min-h-[44px] items-center justify-between gap-3 py-2 font-granssnitt text-sm hover:bg-yta-hover"
                      >
                        <span className="min-w-0 text-text-primar">{fragansRadtext(f, delad)}</span>
                        <span className="whitespace-nowrap font-medium text-text-primar underline underline-offset-2">
                          {SVARA}
                        </span>
                      </Link>
                    </li>
                  );
                })}
                {obesvarade.length > HOGST ? (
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
            </section>
          </Kort>
        );
      })}
    </>
  );
}
