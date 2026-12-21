// Kvittona i hogar – fliken Hogar, som ersatte Projekt (beslutat av
// Kristoffer 2026-12-21, alternativ A). Kvitton som annu inte ligger i en hog
// valjs, ett eller flera, och besvaras pa en gang (./svara). Det som redan
// ligger i en hog – ocksa projekt fran fore hogarna – star under, per hog, och
// oppnas pa projektets egen sida, dar svaren gar att andra som forut.
//
// Fore forsaljningen ar urvalet kvitton som gar att lagga i en hog. Efter den
// ar det slutforsaljningens kvittofragor (src/doman/kvittofragor.ts), sa att
// listan och checklistan aldrig sager olika om vilka kvitton som behover ett
// svar. En delforsaljning har egna hogar (./[deklaration]). Ingenting har
// raknar ett tal.

import Link from "next/link";
import { redirect } from "next/navigation";
import { Kort, Meddelanderuta, Skarm } from "@/components/skarm";
import { AVBRYT_KLASS, Topprad, ToppradInnehall } from "@/components/kvitto/topprad";
import { HOGARNAS_ADRESS, HOGARNAS_ORDNING, HOGENS_NAMN, hogFor, hogarnasAdress, type Hog } from "@/lib/hogar";
import { deklarationensAdress } from "@/lib/tillbaka";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { formateraKronor } from "@/lib/format";
import { kravBostad } from "@/lib/session";
import { hamtaValbaraKvitton } from "@/lib/valbara-kvitton";
import { bostadHeader } from "@/lib/bostad-header";
import { kvittoradText } from "@/lib/kvittolista";
import { prisma } from "@/lib/prisma";
import { sparadDag } from "@/lib/format";
import type { Kvittofraga } from "@/doman/deklarationer";
import { projektSumma } from "@/doman/berakningar";
import { atgardKategoriText } from "@/doman/fragetradet";
import { hamtaBostadsdata } from "@/lib/doman-fran-db";
import { obesvaratIProjektet, obesvaratKortText } from "@/lib/projektets-svar";
import { innehavsgranser, projektSummaSomRaknasInte, varavRaknasInteText } from "@/lib/raknas-inte-i-underlaget";
import { FRAN_ATERSTAR } from "@/app/projekt/[id]/redigera/fran";
import { HogLista } from "./hog-lista";
import { AngraRaknasInte } from "./angra-raknas-inte";

/** Texten under rubriken (docs/design.md, "Högarna ersätter projekten"). */
export const HOGARNAS_TEXT =
  "Välj ett eller flera kvitton som gäller samma sak och svara för dem på en gång. Högen sparas när du trycker Lägg i högen. Lämnar du mitt i finns dina svar kvar i den här webbläsaren.";

/** Hogarna: fliken (utan `deklarationId`) – slutforsaljningens efter
 *  forsaljningen, annars bostadens – eller en delforsaljnings med
 *  `deklarationId` (./[deklaration]), vars urval ar kvittona fram till dess dag. */
export async function HogarVy({ deklarationId }: { deklarationId?: string }) {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const vy = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
  const dekl =
    deklarationId === undefined
      ? vy.deklarationer.find((d) => d.slag === "slut")
      : vy.deklarationer.find((d) => d.slag === "del" && d.id === deklarationId);
  // En delforsaljning som inte ar lasarens: till deklarationerna.
  if (deklarationId !== undefined && !dekl) redirect("/export");

  const valbara = await hamtaValbaraKvitton(bostadId);
  let attSortera = valbara;
  let raknasInte: Pick<Kvittofraga, "id" | "namn" | "belopp">[];
  let attKomplettera: Kvittofraga[] = [];
  let vantar: Pick<Kvittofraga, "id" | "namn">[];
  if (dekl) {
    const kvittofragor = dekl.fragor.flatMap((f) => (f.nyckel === "kvitto" && f.kvittofraga ? [f.kvittofraga] : []));
    const attSorteraIder = new Set(kvittofragor.filter((k) => k.skal === "utan_hog" && !k.raknasInte).map((k) => k.id));
    raknasInte = kvittofragor.filter((k) => k.raknasInte);
    attKomplettera = kvittofragor.filter((k) => !k.raknasInte && (k.skal === "utan_belopp" || k.skal === "utan_datum"));
    vantar = kvittofragor.filter((k) => k.skal === "vantar_pa_fragor");
    attSortera = valbara.filter((k) => attSorteraIder.has(k.id));
  } else {
    // Fore forsaljningen: kvitton som gar att lagga i en hog, utom de med
    // svaret "Det hör inte till bostaden", som star under Räknas inte. Ett
    // projekt utan svar vantar pa sina fragor.
    const inte = await prisma.kostnad.findMany({
      where: { bostad_id: bostadId, arkiverad: false, raknas_inte_med: true },
      include: { rader: { include: { fordelningar: true } } },
      orderBy: [{ skapad_at: "asc" }, { id: "asc" }],
    });
    const utanProjekt = inte.filter((k) => !k.rader.some((r) => r.fordelningar.some((f) => f.projekt_id !== null)));
    const inteIder = new Set(utanProjekt.map((k) => k.id));
    attSortera = valbara.filter((k) => !inteIder.has(k.id));
    raknasInte = utanProjekt.map((k) => {
      const datum = k.dokumentdatum ?? k.betaldatum;
      const text = kvittoradText({ anteckning: k.anteckning, leverantor: k.leverantor, datum: datum ? sparadDag(datum) : null });
      return { id: k.id, namn: text.namn ?? "Kvitto", belopp: k.totalbelopp };
    });
    vantar = vy.underlag.indata.projekt
      .filter((p) => p.atgardstyp === null)
      .map((p) => ({ id: p.id, namn: vy.projektval.find((x) => x.id === p.id)?.namn ?? "Projekt" }));
  }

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

  // Det projektlistan visade per projekt, nu pa hogens rad: ett svar som
  // behovs (merkostnaden eller forsakringen, nar projektet andrats sedan
  // svaret), beloppet och det som inte raknas med.
  const data = await hamtaBostadsdata(bostadId);
  const domanProjekt = new Map(data.projekt.map((p) => [p.id, p]));
  const granser = innehavsgranser(data.bostad);
  const radInfo = (id: string, underrad: string) => {
    const p = domanProjekt.get(id);
    if (!p) return { underrad, obesvarat: false, belopp: null as string | null, varav: null as string | null };
    const obesvarat = obesvaratIProjektet(p, data.kostnader)[0];
    const harKvitton = data.kostnadRader.some((k) => k.rader.some((r) => r.fordelningar.some((f) => f.projekt_id === id)));
    const varav = projektSummaSomRaknasInte(data.kostnader, id, granser);
    const ar = underrad.split(" · ")[0];
    return {
      underrad: obesvarat
        ? [/^\d{4}/.test(ar) ? ar : null, obesvaratKortText(obesvarat, atgardKategoriText(null, null))].filter(Boolean).join(" · ")
        : underrad,
      obesvarat: obesvarat !== undefined,
      belopp: harKvitton ? formateraKronor(projektSumma(data.kostnader, p)) : null,
      varav: varav > 0 ? varavRaknasInteText(varav) : null,
    };
  };
  const adress = dekl ? hogarnasAdress(dekl) : HOGARNAS_ADRESS;
  const tillbaka = encodeURIComponent(adress);

  const innehall = (
        <div className="flex flex-col gap-5">
          <p className="px-1 font-granssnitt text-base text-text-sekundar" data-hogarnas-text="">
            {HOGARNAS_TEXT}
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

          <HogLista kvitton={attSortera} deklarationId={dekl?.slag === "del" ? dekl.id : undefined} />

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
                      {lista.map((p) => {
                        const info = radInfo(p.id, p.underrad);
                        return (
                          <li key={p.id} className="font-granssnitt" data-projektrad="">
                            <Link
                              href={`/projekt/${p.id}`}
                              className="flex min-h-[44px] items-center justify-between gap-3 py-2"
                            >
                              <span className="min-w-0">
                                <span className="block text-text-primar">{p.namn}</span>
                                {info.varav ? <span className="block text-sm text-text-sekundar">{info.varav}</span> : null}
                                <span className="flex items-center gap-1.5 text-sm text-text-sekundar">
                                  {info.obesvarat ? (
                                    <span aria-hidden className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent" data-atgardsprick="" />
                                  ) : null}
                                  <span>{info.underrad}</span>
                                </span>
                              </span>
                              <span className="flex shrink-0 items-center gap-2">
                                {info.belopp ? (
                                  <span className="font-rubrik text-base tabular-nums text-text-primar">{info.belopp}</span>
                                ) : (
                                  <span className="text-sm text-text-sekundar">Inga kvitton än</span>
                                )}
                                <span aria-hidden className="text-text-sekundar">
                                  ›
                                </span>
                              </span>
                            </Link>
                          </li>
                        );
                      })}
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
  );

  // En delforsaljnings hogar ar ett steg i dess deklaration: topprad med
  // Stäng tillbaka dit. Fliken har bostadens topprad och flikraden.
  if (dekl?.slag === "del") {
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
        <ToppradInnehall>{innehall}</ToppradInnehall>
      </div>
    );
  }
  const bostad = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
    select: { adress: true, upplatelseform: true },
  });
  return (
    // egnaKort: listorna har sina egna kort. Utan det lag hela sidan, ocksa
    // den forklarande texten, i Skarms kort, och texten stod tatt mot dess
    // vansterkant (uppmatt i genomklickningen 2026-12-21).
    <Skarm bostadsnamn={bostadHeader(bostad).bostadsnamn} rubrik="Kvittona i högar" egnaKort>
      {innehall}
    </Skarm>
  );
}
