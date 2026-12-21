// Kvittona i hogar – fliken Hogar, som ersatte Projekt (beslutat av
// Kristoffer 2026-12-21, alternativ A). Sidan ar en lista over hogarna
// (beslutat samma dag, designforslaget for hogsidan, alternativ C): finns
// kvitton utan hog star en rad overst med knappen som oppnar valet av kvitton
// (./valj), forsta skarmen i flodet som svarar for dem (./svara). Hogarna –
// ocksa projekt fran fore hogarna – oppnas pa projektets egen sida, dar svaren
// gar att andra som forut. Kvitton som saknar belopp eller datum kompletteras
// fran kvittolistan och deklarationens fragor, inte har.
//
// Fore forsaljningen ar urvalet kvitton som gar att lagga i en hog. Efter den
// ar det slutforsaljningens kvittofragor (src/doman/kvittofragor.ts), sa att
// listan och checklistan aldrig sager olika om vilka kvitton som behover ett
// svar. En delforsaljning har egna hogar (./[deklaration]). Ingenting har
// raknar ett tal.

import Link from "next/link";
import { redirect } from "next/navigation";
import { Kort, Skarm } from "@/components/skarm";
import { AVBRYT_KLASS, Topprad, ToppradInnehall } from "@/components/kvitto/topprad";
import { HOGARNAS_ADRESS, HOGARNAS_ORDNING, HOGENS_NAMN, SORTERA_KVITTON, hogFor, hogarnasAdress, type Hog } from "@/lib/hogar";
import { SORTERA_KVITTONA as SORTERA_KVITTONA_RUBRIK } from "@/app/kostnad/kvitton-utan-projekt";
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
import { PRIMARKNAPP_KLASS } from "@/components/skarm";
import { AngraRaknasInte } from "./angra-raknas-inte";

// Texterna star i docs/design.md, "Sortera kvittona" (ordet hög togs bort ur
// det hon laser 2026-12-21, beslutat av Kristoffer).

/** Texten overst pa valet av kvitton. */
export const HOGARNAS_TEXT =
  "Välj ett eller flera kvitton som gäller samma arbete och svara för dem på en gång. Inget sparas förrän du trycker Spara. Lämnar du mitt i finns dina svar kvar i den här webbläsaren.";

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

/** Hogarna: fliken (utan `deklarationId`) – slutforsaljningens efter
 *  forsaljningen, annars bostadens – eller en delforsaljnings med
 *  `deklarationId` (./[deklaration]), vars urval ar kvittona fram till dess dag. */
async function hamtaUrvalet(deklarationId: string | undefined) {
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
  let vantar: Pick<Kvittofraga, "id" | "namn">[];
  if (dekl) {
    const kvittofragor = dekl.fragor.flatMap((f) => (f.nyckel === "kvitto" && f.kvittofraga ? [f.kvittofraga] : []));
    const attSorteraIder = new Set(kvittofragor.filter((k) => k.skal === "utan_hog" && !k.raknasInte).map((k) => k.id));
    raknasInte = kvittofragor.filter((k) => k.raknasInte);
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
  const bostad = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
    select: { adress: true, upplatelseform: true },
  });
  return { bostadId, vy, dekl, attSortera, raknasInte, vantar, bostadsnamn: bostadHeader(bostad).bostadsnamn };
}

/** Hogarnas och valets adress for en deklaration, eller bostadens. */
function adresserna(dekl: Awaited<ReturnType<typeof hamtaUrvalet>>["dekl"]) {
  const hogarna = dekl ? hogarnasAdress(dekl) : HOGARNAS_ADRESS;
  return { hogarna, valj: `${hogarna}/valj` };
}

/** Valet av kvitton (./valj): forsta skarmen i hogflodet. Kvittona kryssas,
 *  och Lägg i en hög leder till fragorna (./svara). */
export async function HogarValjVy({ deklarationId }: { deklarationId?: string }) {
  const { dekl, attSortera } = await hamtaUrvalet(deklarationId);
  const { hogarna } = adresserna(dekl);
  if (attSortera.length === 0) redirect(hogarna);
  return (
    <div className="min-h-screen w-full bg-yta-bas">
      <Topprad
        titel={SORTERA_KVITTON}
        avbryt={
          <Link href={hogarna} className={AVBRYT_KLASS}>
            Stäng
          </Link>
        }
      />
      <ToppradInnehall>
        <div className="flex flex-col gap-5">
          <p className="font-granssnitt text-base text-text-sekundar" data-hogarnas-text="">
            {HOGARNAS_TEXT}
          </p>
          <HogLista kvitton={attSortera} deklarationId={dekl?.slag === "del" ? dekl.id : undefined} />
        </div>
      </ToppradInnehall>
    </div>
  );
}

export async function HogarVy({ deklarationId }: { deklarationId?: string }) {
  const { bostadId, vy, dekl, attSortera, raknasInte, vantar, bostadsnamn } = await hamtaUrvalet(deklarationId);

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
  const { hogarna: adress, valj } = adresserna(dekl);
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

  // En delforsaljnings hogar ar ett steg i dess deklaration: topprad med
  // Stäng tillbaka dit. Fliken har bostadens topprad och flikraden.
  if (dekl?.slag === "del") {
    return (
      <div className="min-h-screen w-full bg-yta-bas">
        <Topprad
          titel={SORTERA_KVITTONA_RUBRIK}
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
  return (
    // egnaKort: listan har sitt eget kort, och raden overst sitt.
    <Skarm bostadsnamn={bostadsnamn} rubrik={SORTERA_KVITTONA_RUBRIK} bakLank={{ href: "/kostnad", text: "Kvitton" }} egnaKort>
      {innehall}
    </Skarm>
  );
}
