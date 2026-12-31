"use client";

// Adressen i toppraden, och vaxlaren (docs/design.md, "Att äga flera
// bostäder" och "Att lägga till en bostad").
//
// Sedan 2026-12-14 ar adressen en knapp med en liten nedatpil ocksa med en
// enda bostad: sist i listan star "Lägg till en bostad", och den ska ga att
// hitta for den som har en. Utan lista (ingen bostad, eller utanfor appen)
// ar adressen en lank till oversikten som forut.
//
// Listan visar adress och upplatelseform, den aktiva markerad, inga belopp.
// Salda bostader star sist bland bostaderna med "Såld {datum}" i stallet for
// upplatelseformen. Den lags ovanpa sidan
// (position absolute under adressen, med ett tackande lager bakom) – toppraden
// fälls inte ihop och innehallet under flyttar sig inte. Escape och ett klick
// utanfor stanger; piltangenterna gar mellan raderna. Ingen webblasardialog.
//
// Listan kommer fran rot-layouten (BostadsvalProvider) sa att pilen syns direkt.
// Nar den oppnas hamtas den igen: layouten renderas inte om vid navigering
// inom appen, och en annan flik kan ha bytt aktiv bostad sedan dess.
//
// Toppraden spanner hela bredden pa skrivbord; listan ar fast bredd fran
// adressens vanstra kant och arver inte innehallets 680px.
//
// Pa telefon ar listan ett ark nedifran sedan 2026-12-13 (docs/design.md,
// "Översikten, ny form"): rubriken "Dina bostäder", husikonerna fran
// registreringen, adress och upplatelseform och en gron bock pa den aktiva.
// Samma element och samma tangentbordsstyrning – bara placeringen skiljer,
// och den satts med brytpunkten sm, samma som toppradens flikar.

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  type KeyboardEvent,
  type ReactNode,
  createContext,
  useActionState,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { bytBostad, hamtaBostadsval, type BytBostadResultat } from "@/app/bostadsval/actions";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { Flerbostadshus, Villa } from "@/components/bostadsikoner";
import { LOGOTYP_SOKVAG } from "@/lib/kontakt";
import { nyBostadHref, ordnaBostader, type Bostadsval } from "@/lib/bostader";

export interface Bostadslista {
  aktivId: string;
  bostader: Bostadsval[];
}

const Kontext = createContext<Bostadslista | null>(null);

/** Satts i rot-layouten. `varde` ar null for den som inte har nagon bostad. */
export function BostadsvalProvider({
  varde,
  children,
}: {
  varde: Bostadslista | null;
  children: ReactNode;
}) {
  return <Kontext.Provider value={varde}>{children}</Kontext.Provider>;
}

/** Har den aktiva bostaden en forsaljning att visa underlag for? Fliken
 *  Underlag finns bara da (docs/design.md, "Fliken Underlag"). */
export function useHarForsaljning(): boolean {
  const lista = useContext(Kontext);
  return lista?.bostader.find((b) => b.id === lista.aktivId)?.harForsaljning === true;
}

export const UPPLATELSEFORM: Record<Bostadsval["upplatelseform"], string> = {
  bostadsratt: "Bostadsrätt",
  fastighet: "Villa eller radhus",
};

/** Raden sist i vaxlaren och i installningarnas kort (docs/design.md, "Att
 *  lägga till en bostad"). */
export const LAGG_TILL_BOSTAD = "Lägg till en bostad";
export const LAGG_TILL_BOSTAD_UNDERRAD = "Till exempel om du har köpt en ny";

/** Underraden for en sald bostad, i stallet for upplatelseformen. */
export function saldText(datum: string): string {
  return `Såld ${datum}`;
}

/** Ikonrutan for "Lägg till en bostad": streckad kant och ett plus. Samma
 *  storlek som husikonerna. Dekor. */
export function LaggTillIkon() {
  return (
    <span
      aria-hidden
      className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border-[1.5px] border-dashed border-sand-mork text-text-sekundar"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" className="h-4 w-4">
        <path d="M12 5v14M5 12h14" />
      </svg>
    </span>
  );
}

function Logotyp() {
  return <img src={LOGOTYP_SOKVAG} alt="" aria-hidden className="h-6 w-auto shrink-0 sm:h-7" />;
}

function Adresstext({ children }: { children: ReactNode }) {
  // Raden ar ALLTID en rad – namnet far aldrig radbryta, och kapas med
  // ellips nar det inte ryms.
  return <span className="block truncate font-rubrik text-base text-text-primar sm:text-lg">{children}</span>;
}

export function ToppradAdress({ bostadsnamn }: { bostadsnamn: string }) {
  const lista = useContext(Kontext);

  if (!lista || lista.bostader.length < 1) {
    return (
      <Link
        href="/"
        aria-label="Till översikten"
        // 44 px hog utan att toppraden vaxer: -my-2.5 tar tillbaka py-2.5.
        className="-my-2.5 flex min-w-0 flex-1 items-center gap-2.5 rounded-sm py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-text-primar"
      >
        <Logotyp />
        <Adresstext>{bostadsnamn}</Adresstext>
      </Link>
    );
  }

  return <Vaxlare bostadsnamn={bostadsnamn} lista={lista} />;
}

const START: BytBostadResultat = {};

function Vaxlare({ bostadsnamn, lista }: { bostadsnamn: string; lista: Bostadslista }) {
  const [oppen, setOppen] = useState(false);
  const [aktuell, setAktuell] = useState(lista);
  const [resultat, action, pagar] = useActionState(bytBostad, START);
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  const knappRef = useRef<HTMLButtonElement>(null);
  const radRefs = useRef<(HTMLElement | null)[]>([]);
  const listId = useId();
  const sokvag = usePathname();
  // Osalda forst, salda sist (src/lib/bostader.ts).
  const ordnade = ordnaBostader(aktuell.bostader);

  // Layoutens lista kan ha andrats (en accepterad inbjudan revaliderar den).
  useEffect(() => setAktuell(lista), [lista]);

  // Fars hamtning nar listan oppnas. Misslyckas den star layoutens kvar.
  useEffect(() => {
    if (!oppen) return;
    let avbruten = false;
    hamtaBostadsval()
      .then((farsk) => {
        if (!avbruten && farsk) setAktuell(farsk);
      })
      .catch(() => {});
    return () => {
      avbruten = true;
    };
  }, [oppen]);

  // Fokus till den aktiva raden nar listan oppnas, sa att tangentbordet borjar
  // dar. Bara vid oppningen – inte igen nar den farska listan kommer.
  const aktuellRef = useRef(aktuell);
  aktuellRef.current = aktuell;
  useEffect(() => {
    if (!oppen) return;
    const { bostader, aktivId } = aktuellRef.current;
    radRefs.current[Math.max(0, ordnaBostader(bostader).findIndex((b) => b.id === aktivId))]?.focus();
  }, [oppen]);

  function stang({ fokusTillbaka }: { fokusTillbaka: boolean }) {
    setOppen(false);
    if (fokusTillbaka) knappRef.current?.focus();
  }

  function tangent(e: KeyboardEvent) {
    const rader = radRefs.current.filter((r): r is HTMLElement => r !== null);
    const nu = rader.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.preventDefault();
      stang({ fokusTillbaka: true });
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      rader[(nu + 1) % rader.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      rader[(nu - 1 + rader.length) % rader.length]?.focus();
    } else if (e.key === "Tab") {
      // Tab lamnar listan – da ska den inte bli kvar oppen bakom fokuset.
      setOppen(false);
    }
  }

  return (
    <div className="relative flex min-w-0 flex-1 items-center gap-2.5">
      <Link
        href="/"
        aria-label="Till översikten"
        className="flex min-h-[44px] shrink-0 items-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-text-primar"
      >
        <Logotyp />
      </Link>
      <button
        ref={knappRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={oppen}
        aria-controls={listId}
        onClick={() => setOppen((o) => !o)}
        className="flex min-h-[44px] min-w-0 items-center gap-1.5 rounded-sm text-left outline-none focus-visible:ring-2 focus-visible:ring-text-primar"
      >
        <Adresstext>{bostadsnamn}</Adresstext>
        <Nedatpil className={`h-4 w-4 shrink-0 text-text-sekundar transition-transform ${oppen ? "rotate-180" : ""}`} />
        <span className="sr-only">– byt bostad</span>
      </button>

      {oppen ? (
        <>
          {/* Klick utanfor stanger. Lagret tacker hela skarmen och dampar
              sidan lite, sa att listan syns ligga ovanpa – sidan bakom star
              still. */}
          <div
            aria-hidden
            onClick={() => stang({ fokusTillbaka: false })}
            className="fixed inset-0 z-40 bg-[color-mix(in_srgb,var(--text-primar)_20%,transparent)]"
          />
          <div
            id={listId}
            onKeyDown={tangent}
            data-bostadsvaljare=""
            className="fixed inset-x-0 bottom-0 z-50 overflow-hidden rounded-t-[22px] border border-linje bg-yta-upphojd pb-[env(safe-area-inset-bottom)] shadow-lg sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-2 sm:w-[min(360px,calc(100vw-2rem))] sm:rounded-xl sm:pb-0"
          >
            {/* Arkets handtag, bara pa telefon. Dekor. */}
            <span aria-hidden className="mx-auto mt-2.5 block h-1 w-10 rounded-full bg-linje sm:hidden" />
            <p className="px-4 pb-1 pt-3 font-rubrik text-lg text-text-primar sm:font-granssnitt sm:text-sm sm:text-text-sekundar">
              Dina bostäder
            </p>
            <form action={action} onSubmit={hanteraSubmit}>
              <ul>
                {ordnade.map((b, i) => {
                  const aktiv = b.id === aktuell.aktivId;
                  return (
                    <li key={b.id}>
                      <button
                        ref={(el) => {
                          radRefs.current[i] = el;
                        }}
                        // Den aktiva raden byter ingenting – den stanger bara.
                        type={aktiv ? "button" : "submit"}
                        name={aktiv ? undefined : "bostad_id"}
                        value={aktiv ? undefined : b.id}
                        onClick={aktiv ? () => stang({ fokusTillbaka: true }) : undefined}
                        disabled={pagar}
                        aria-current={aktiv ? "true" : undefined}
                        className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-left outline-none transition-colors hover:bg-yta-hover focus-visible:bg-yta-hover disabled:opacity-60"
                      >
                        {/* Husikonen, bara pa telefon (docs/design.md,
                            "Översikten, ny form": "På dator som förut"). */}
                        <span className="hidden shrink-0 max-sm:block">
                          {b.upplatelseform === "bostadsratt" ? <Flerbostadshus storlek={32} /> : <Villa storlek={32} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-granssnitt text-base text-text-primar">{b.namn}</span>
                          <span className="block font-granssnitt text-sm text-text-sekundar">
                            {b.saldDatum ? saldText(b.saldDatum) : UPPLATELSEFORM[b.upplatelseform]}
                          </span>
                        </span>
                        {aktiv ? (
                          <>
                            <Bock className="h-5 w-5 shrink-0 text-text-klart sm:text-text-primar" />
                            <span className="sr-only">(visas nu)</span>
                          </>
                        ) : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </form>
            {/* Sist: vagen till formularet for en ny bostad (docs/design.md,
                "Att lägga till en bostad"). En lank, inte en knapp i orange. */}
            <div className="pb-2">
              <Link
                ref={(el) => {
                  radRefs.current[ordnade.length] = el;
                }}
                href={nyBostadHref(sokvag)}
                data-lagg-till-bostad=""
                className="flex min-h-[56px] w-full items-center gap-3 px-4 py-2 text-left outline-none transition-colors hover:bg-yta-hover focus-visible:bg-yta-hover"
              >
                <LaggTillIkon />
                <span className="min-w-0 flex-1">
                  <span className="block font-granssnitt text-base text-text-primar">{LAGG_TILL_BOSTAD}</span>
                  <span className="block font-granssnitt text-sm text-text-sekundar">{LAGG_TILL_BOSTAD_UNDERRAD}</span>
                </span>
              </Link>
            </div>
            {resultat.fel ? (
              <p role="alert" className="px-4 pb-3 font-granssnitt text-sm text-accent">{resultat.fel}</p>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}

// Tunna linjeikoner, samma vikt som kugghjulet (src/components/toppnavigering.tsx).
function Nedatpil({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function Bock({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
