// Sorteringen i deklarationsforslaget (docs/design.md, "Deklarationsförslaget"
// och "Sortera kvittona"). ./valj ar valet av kvitton, forsta skarmen, som
// leder till svaren for dem (./svara). Listan har visar det som ar sorterat:
// arbetena oppnas pa sin egen sida, dar svaren gar att andra.
//
// Sedan 2026-12-31 finns sorteringen bara i ett deklarationsforslag; till dess
// var den en flik ocksa medan hon agde bostaden. Urvalet ar forsaljningens
// kvittofragor (src/doman/kvittofragor.ts), sa att listan och checklistan
// aldrig sager olika. En delforsaljning har sina egna (./[deklaration]).
// Ingenting har raknar ett tal.

import Link from "next/link";
import { redirect } from "next/navigation";
import { AvslutaForslaget } from "@/app/export/forslag/avsluta";
import { BetaMarke } from "@/components/beta-marke";
import { Kort, Skarm } from "@/components/skarm";
import { HOGARNAS_ORDNING, HOGENS_NAMN, hogFor, hogarnasAdress, type Hog } from "@/lib/hogar";
import { SORTERA_KVITTONA } from "@/lib/hogar";
import { deklarationensAdress, forslagetsForstaSida, svaraAdress } from "@/lib/tillbaka";
import { valjKvittonAdress } from "@/lib/forslagets-vag";
import { DEKLARATIONSFORSLAG, VILKA_HOR_IHOP, VILKA_HOR_IHOP_RAD } from "@/lib/underlag-text";
import { hamtaDeklarationerna, samlatForLasaren } from "@/lib/deklarationer";
import { formateraKronor } from "@/lib/format";
import { kravBostad } from "@/lib/session";
import { hamtaValbaraKvitton } from "@/lib/valbara-kvitton";
import { bostadHeader } from "@/lib/bostad-header";
import { prisma } from "@/lib/prisma";
import type { Kvittofraga } from "@/doman/deklarationer";
import { projektSumma } from "@/doman/berakningar";
import { atgardKategoriText } from "@/doman/fragetradet";
import { hamtaBostadsdata } from "@/lib/doman-fran-db";
import { obesvaratIProjektet, obesvaratKortText } from "@/lib/projektets-svar";
import { innehavsgranser, projektSummaSomRaknasInte, varavRaknasInteText } from "@/lib/raknas-inte-i-underlaget";
import { FRAN_ATERSTAR } from "@/app/projekt/[id]/redigera/fran";
import { HogLista } from "./hog-lista";
import { PRIMARKNAPP_KLASS } from "@/components/skarm";
import { AngraRaknasInte } from "./angra-raknas-inte";

// Texterna star i docs/design.md, "Sortera kvittona" (ordet hög togs bort ur
// det hon laser 2026-12-21, beslutat av Kristoffer).

/** Raden overst nar kvitton inte ar sorterade. */
export function utanHogRubrik(antal: number): string {
  return antal === 1 ? "1 kvitto är inte sorterat." : `${antal} kvitton är inte sorterade.`;
}
export const UTAN_HOG_RAD = "De räknas inte med förrän de är det.";
/** Ett kvitto: singular (fynd 15 i testrundan 2026-12-21). */
export const UTAN_HOG_RAD_ETT = "Det räknas inte med förrän det är sorterat.";
export function utanHogRad(antal: number): string {
  return antal === 1 ? UTAN_HOG_RAD_ETT : UTAN_HOG_RAD;
}
/** Knappen pa raden overst. */
export const SORTERA = "Sortera";
/** Raden under ett arbete vars fragor vantar pa svar. */
export const VANTAR_RAD = "Frågorna väntar på svar";
/** Sidan utan sorterade kvitton och utan kvitton att sortera. */
export const INGA_HOGAR = "Här står kvittona när du sorterat dem.";

/** Slutforsaljningens kvitton, eller en delforsaljnings med `deklarationId`
 *  (./[deklaration]), vars urval ar kvittona fram till dess dag. */
async function hamtaUrvalet(deklarationId: string | undefined) {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const vy = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
  const dekl =
    deklarationId === undefined
      ? vy.deklarationer.find((d) => d.slag === "slut")
      : vy.deklarationer.find((d) => d.slag === "del" && d.id === deklarationId);
  // Sorteringen hor till deklarationsforslaget: utan en forsaljning, eller
  // utan ett valt forslag, finns den inte (CLAUDE.md, "Deklarationsförslaget
  // är ett val", 2026-12-31).
  if (!dekl) redirect("/export");
  if (vy.forslag.get(dekl.id) !== "pagar") redirect(forslagetsForstaSida(dekl));

  const valbara = await hamtaValbaraKvitton(bostadId);
  const kvittofragor = dekl.fragor.flatMap((f) => (f.nyckel === "kvitto" && f.kvittofraga ? [f.kvittofraga] : []));
  const attSorteraIder = new Set(kvittofragor.filter((k) => k.skal === "utan_hog" && !k.raknasInte).map((k) => k.id));
  const raknasInte: Pick<Kvittofraga, "id" | "namn" | "belopp">[] = kvittofragor.filter((k) => k.raknasInte);
  const vantar: Pick<Kvittofraga, "id" | "namn">[] = kvittofragor.filter((k) => k.skal === "vantar_pa_fragor");
  const attSortera = valbara.filter((k) => attSorteraIder.has(k.id));
  const bostad = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
    select: { adress: true, upplatelseform: true },
  });
  return { bostadId, vy, dekl, attSortera, raknasInte, vantar, bostadsnamn: bostadHeader(bostad).bostadsnamn };
}

/** Valet av kvitton (./valj): forsta skarmen i sorteringen. Efter varje svar
 *  kommer hon tillbaka hit tills inget ar kvar, och sedan till fragorna. */
export async function HogarValjVy({ deklarationId }: { deklarationId?: string }) {
  const { dekl, attSortera, bostadsnamn } = await hamtaUrvalet(deklarationId);
  if (attSortera.length === 0) redirect(dekl.kvar === 0 ? deklarationensAdress(dekl) : svaraAdress(dekl, Math.min(dekl.kvar, 99)));
  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={VILKA_HOR_IHOP}
      rubrikExtra={<BetaMarke />}
      bakLank={{ href: deklarationensAdress(dekl), text: DEKLARATIONSFORSLAG }}
      egnaKort
    >
      <p className="font-granssnitt text-base text-text-sekundar" data-hogarnas-text="">
        {VILKA_HOR_IHOP_RAD}
      </p>
      <HogLista
        kvitton={attSortera}
        deklarationId={dekl.slag === "del" ? dekl.id : undefined}
        tillbaka={valjKvittonAdress(dekl)}
      />
      <AvslutaForslaget forsaljning={dekl.id} />
    </Skarm>
  );
}

export async function HogarVy({ deklarationId }: { deklarationId?: string }) {
  const { bostadId, vy, dekl, attSortera, raknasInte, vantar, bostadsnamn } = await hamtaUrvalet(deklarationId);

  // Projekten, per hog. Projektval har namnet och raden under som
  // projektlistan visar dem (src/lib/projektar.ts).
  const atgard = new Map(vy.underlag.indata.projekt.map((p) => [p.id, p]));
  // Bara arbetena som raknas i raden "Kvitton och arbeten" i checklistan hon
  // kom fran (fynd 4 i genomtestningen 2027-01-01: raden sa 3 arbeten och
  // listan visade 8, ocksa fran efter delforsaljningen).
  const { projektIder } = samlatForLasaren(vy.underlag, {
    fran: vy.lasarenFran,
    till: dekl.slag === "del" ? vy.delforsaljningar.get(dekl.id)?.datum : undefined,
  });
  const perHog = new Map<Hog, typeof vy.projektval>();
  for (const p of vy.projektval) {
    if (!projektIder.has(p.id)) continue;
    const d = atgard.get(p.id);
    if (!d) continue;
    const hog = hogFor(d);
    if (hog === "vantar") continue;
    perHog.set(hog, [...(perHog.get(hog) ?? []), p]);
  }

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
        : /^\d{4}/.test(ar)
          ? ar
          : underrad,
      obesvarat: obesvarat !== undefined,
      belopp: harKvitton ? formateraKronor(projektSumma(data.kostnader, p)) : null,
      varav: varav > 0 ? varavRaknasInteText(varav) : null,
    };
  };
  const adress = hogarnasAdress(dekl);
  const valj = valjKvittonAdress(dekl);
  const tillbaka = encodeURIComponent(adress);
  const perKategori = HOGARNAS_ORDNING.flatMap((hog): [Hog, typeof vy.projektval][] => {
    const rader = perHog.get(hog) ?? [];
    return rader.length > 0 ? [[hog, rader]] : [];
  });
  const listade = perKategori.flatMap(([, rader]) => rader);

  const innehall = (
        <div className="flex flex-col gap-5">
          {attSortera.length > 0 ? (
            <Kort className="flex flex-col gap-3 p-4">
              <div className="font-granssnitt">
                <h2 className="font-semibold text-text-primar">{utanHogRubrik(attSortera.length)}</h2>
                <p className="text-sm text-text-sekundar">{utanHogRad(attSortera.length)}</p>
              </div>
              <Link href={valj} className={`${PRIMARKNAPP_KLASS} w-full`}>
                {SORTERA}
              </Link>
            </Kort>
          ) : null}

          {vantar.length > 0 || listade.length > 0 ? (
            <>
              {/* Ett arbete vars fragor vantar pa svar star forst, med
                  pricken, och leder till fragorna. */}
              {vantar.length > 0 ? (
                <Kort className="px-4">
                  <ul className="divide-y divide-linje">
                    {vantar.map((p) => (
                      <li key={p.id} className="font-granssnitt" data-projektrad="">
                        <Link
                          href={`/projekt/${p.id}/redigera?fran=${FRAN_ATERSTAR}&tillbaka=${tillbaka}`}
                          className="flex min-h-[44px] items-center justify-between gap-3 py-2"
                        >
                          <span className="min-w-0">
                            <span className="block text-text-primar">{p.namn}</span>
                            <span className="flex items-center gap-1.5 text-sm text-text-sekundar">
                              <span aria-hidden className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent" data-atgardsprick="" />
                              <span>{VANTAR_RAD}</span>
                            </span>
                          </span>
                          <span aria-hidden className="text-text-sekundar">
                            ›
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Kort>
              ) : null}
              {/* De sorterade, under sin kategori (docs/design.md, "Sortera
                  kvittona"): namnet hon gav och aret pa raden. */}
              {perKategori.map(([hog, rader]) => (
                <Kort key={hog} className="px-4 pt-3">
                  <h2 className="font-rubrik text-lg text-text-primar" data-kategorirubrik="">
                    {HOGENS_NAMN[hog]}
                  </h2>
                  <ul className="mt-1 divide-y divide-linje">
                    {rader.map((p) => {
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
                </Kort>
              ))}
            </>
          ) : attSortera.length === 0 ? (
            <p className="px-1 font-granssnitt text-base text-text-sekundar">{INGA_HOGAR}</p>
          ) : null}

          {raknasInte.length > 0 ? (
            <Kort className="px-4 pt-3">
              <h2 className="font-rubrik text-lg text-text-primar">Räknas inte</h2>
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
        </div>
  );

  return (
    // egnaKort: listan har sitt eget kort, och raden overst sitt.
    <Skarm bostadsnamn={bostadsnamn} rubrik={SORTERA_KVITTONA} bakLank={{ href: deklarationensAdress(dekl), text: DEKLARATIONSFORSLAG }} egnaKort>
      {innehall}
    </Skarm>
  );
}
