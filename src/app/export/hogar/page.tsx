// Kvittona i hogar – slutforsaljningens steg 2 i designforslaget "Hela
// resan" (2026-12-21). Kvitton som annu inte ligger i en hog valjs, ett eller
// flera, och besvaras pa en gang (./svara). Det som redan ligger i en hog –
// ocksa projekt fran fore sorteringen – star under, hopfallt per hog, och
// oppnas pa projektets egen sida, dar svaren gar att andra som forut.
//
// Urvalet ar slutforsaljningens kvittofragor (src/doman/kvittofragor.ts), sa
// att listan och checklistan aldrig sager olika om vilka kvitton som behover
// ett svar. Ingenting har raknar ett tal.

import Link from "next/link";
import { redirect } from "next/navigation";
import { Kort, Meddelanderuta } from "@/components/skarm";
import { AVBRYT_KLASS, Topprad, ToppradInnehall } from "@/components/kvitto/topprad";
import { HOGARNAS_ORDNING, HOGENS_NAMN, hogFor, hogarnasAdress, type Hog } from "@/lib/hogar";
import { deklarationensAdress } from "@/lib/tillbaka";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { formateraKronor } from "@/lib/format";
import { kravBostad } from "@/lib/session";
import { hamtaValbaraKvitton } from "@/lib/valbara-kvitton";
import { FRAN_ATERSTAR } from "@/app/projekt/[id]/redigera/fran";
import { HogLista } from "./hog-lista";
import { AngraRaknasInte } from "./angra-raknas-inte";

export const metadata = { title: "Kvittona i högar" };

export const dynamic = "force-dynamic";

export default async function HogarSida() {
  return HogarVy({});
}

/** Hogarna for slutforsaljningen, eller for delforsaljningen med
 *  `deklarationId` (./[deklaration]). Urvalet ar den deklarationens
 *  kvittofragor – en delforsaljning fragar om kvittona fram till sin dag. */
export async function HogarVy({ deklarationId }: { deklarationId?: string }) {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const vy = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
  const dekl =
    deklarationId === undefined
      ? vy.deklarationer.find((d) => d.slag === "slut")
      : vy.deklarationer.find((d) => d.slag === "del" && d.id === deklarationId);
  // Hogarna hor till en forsaljning: utan den finns inget att sortera for.
  if (!dekl) redirect("/export");

  const kvittofragor = dekl.fragor.flatMap((f) => (f.nyckel === "kvitto" && f.kvittofraga ? [f.kvittofraga] : []));
  const attSorteraIder = new Set(kvittofragor.filter((k) => k.skal === "utan_hog" && !k.raknasInte).map((k) => k.id));
  const raknasInte = kvittofragor.filter((k) => k.raknasInte);
  const attKomplettera = kvittofragor.filter((k) => !k.raknasInte && (k.skal === "utan_belopp" || k.skal === "utan_datum"));
  const vantar = kvittofragor.filter((k) => k.skal === "vantar_pa_fragor");

  const valbara = await hamtaValbaraKvitton(bostadId);
  const attSortera = valbara.filter((k) => attSorteraIder.has(k.id));

  // Projekten, per hog. Projektval har namnet och raden under som
  // projektlistan visar dem (src/lib/projektar.ts).
  const atgard = new Map(vy.underlag.indata.projekt.map((p) => [p.id, p]));
  const perHog = new Map<Hog, typeof vy.projektval>();
  for (const p of vy.projektval) {
    const d = atgard.get(p.id);
    if (!d) continue;
    const hog = hogFor(d);
    if (hog === "vantar") continue;
    perHog.set(hog, [...(perHog.get(hog) ?? []), p]);
  }
  const iHog = [...perHog.values()].reduce((s, l) => s + l.length, 0);
  const tillbaka = encodeURIComponent(hogarnasAdress(dekl));

  return (
    <div className="min-h-screen w-full bg-yta-bas">
      <Topprad
        titel="Kvittona i högar"
        avbryt={
          <Link href={deklarationensAdress(dekl)} className={AVBRYT_KLASS}>
            Stäng
          </Link>
        }
      />
      <ToppradInnehall>
        <div className="flex flex-col gap-5">
          <p className="font-granssnitt text-base text-text-sekundar">
            Välj ett eller flera kvitton som gäller samma sak och svara för dem på en gång. Allt du svarar sparas
            direkt.
          </p>

          {attKomplettera.length > 0 ? (
            <section aria-labelledby="komplettera" className="flex flex-col gap-2">
              <h2 id="komplettera" className="font-granssnitt text-sm font-semibold text-text-sekundar">
                Behöver fyllas i först
              </h2>
              <Kort className="px-4">
                <ul className="divide-y divide-linje">
                  {attKomplettera.map((k) => (
                    <li key={k.id} className="flex items-center justify-between gap-3 py-3 font-granssnitt">
                      <span className="min-w-0">
                        <span className="block text-text-primar">{k.namn}</span>
                        <span className="block text-sm text-text-sekundar">
                          {k.skal === "utan_belopp" ? "Saknar belopp" : "Saknar datum"}
                        </span>
                      </span>
                      <Link
                        href={
                          k.skal === "utan_belopp"
                            ? `/kostnad/nytt?utkast=${k.id}&fran=${tillbaka}`
                            : `/kostnad/${k.id}?fran=${tillbaka}`
                        }
                        className="min-h-[44px] shrink-0 content-center underline underline-offset-2"
                      >
                        Fyll i
                      </Link>
                    </li>
                  ))}
                </ul>
              </Kort>
            </section>
          ) : null}

          <HogLista kvitton={attSortera} deklarationId={dekl.slag === "del" ? dekl.id : undefined} />

          {vantar.length > 0 ? (
            <section aria-labelledby="vantar" className="flex flex-col gap-2">
              <h2 id="vantar" className="font-granssnitt text-sm font-semibold text-text-sekundar">
                Väntar på svar
              </h2>
              <Kort className="px-4">
                <ul className="divide-y divide-linje">
                  {vantar.map((p) => (
                    <li key={p.id} className="py-3 font-granssnitt">
                      <Link
                        href={`/projekt/${p.id}/redigera?fran=${FRAN_ATERSTAR}&tillbaka=${tillbaka}`}
                        className="flex min-h-[44px] items-center justify-between gap-3"
                      >
                        <span className="min-w-0 text-text-primar">{p.namn}</span>
                        <span aria-hidden className="text-text-sekundar">
                          ›
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Kort>
            </section>
          ) : null}

          {iHog > 0 || raknasInte.length > 0 ? (
            <section aria-labelledby="i-hog" className="flex flex-col gap-2">
              <h2 id="i-hog" className="font-granssnitt text-sm font-semibold text-text-sekundar">
                Ligger i en hög
              </h2>
              {HOGARNAS_ORDNING.flatMap((hog) => {
                const lista = perHog.get(hog);
                if (!lista) return [];
                return [
                  <Kort key={hog} className="px-4 pt-3">
                    <h3 className="font-rubrik text-lg text-text-primar">{HOGENS_NAMN[hog]}</h3>
                    <ul className="mt-1 divide-y divide-linje">
                      {lista.map((p) => (
                        <li key={p.id} className="font-granssnitt">
                          <Link
                            href={`/projekt/${p.id}`}
                            className="flex min-h-[44px] items-center justify-between gap-3 py-2"
                          >
                            <span className="min-w-0">
                              <span className="block text-text-primar">{p.namn}</span>
                              <span className="block text-sm text-text-sekundar">{p.underrad}</span>
                            </span>
                            <span aria-hidden className="text-text-sekundar">
                              ›
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </Kort>,
                ];
              })}
              {raknasInte.length > 0 ? (
                <Kort className="px-4 pt-3">
                  <h3 className="font-rubrik text-lg text-text-primar">Räknas inte</h3>
                  <ul className="mt-1 divide-y divide-linje">
                    {raknasInte.map((k) => (
                      <li key={k.id} className="flex items-center justify-between gap-3 py-2 font-granssnitt">
                        <span className="min-w-0">
                          <span className="block text-text-primar">{k.namn}</span>
                          <span className="block text-sm text-text-sekundar">
                            {k.belopp === null ? "Utan belopp" : formateraKronor(k.belopp)}
                          </span>
                        </span>
                        <AngraRaknasInte kostnadId={k.id} namn={k.namn} />
                      </li>
                    ))}
                  </ul>
                </Kort>
              ) : null}
            </section>
          ) : null}

          {attSortera.length === 0 && attKomplettera.length === 0 && vantar.length === 0 ? (
            <Meddelanderuta>Alla kvitton ligger i en hög.</Meddelanderuta>
          ) : null}
        </div>
      </ToppradInnehall>
    </div>
  );
}
