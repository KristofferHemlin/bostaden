// Fakta till deklarationerna (src/doman/deklarationer.ts), hamtade pa ett
// stalle sa att listan, checklistan och den klara deklarationen inte kan
// glida isar. Beloppen raknas som forut, ur samma indata som underlaget
// (src/lib/underlagets-indata.ts).

import type { SammaDelStatus } from "@/doman/samma-del";
import "server-only";
import { arBortvalt, arUtkast, kostnadensAr, summeraInlagt } from "@/doman/berakningar";
import { blankettnamn } from "@/doman/blankett";
import { bostadsfragornaBesvarade, lasBostadsfragor, reparationsgrenenSlackt } from "@/doman/bostadsfragor";
import {
  deklarationer,
  type Agarsatt,
  type Bidragsprojekt,
  type Deklaration,
  type Deklarationsfakta,
  type EfterForsaljningenFakta,
  type Kvittofraga,
  type Skickfraga,
} from "@/doman/deklarationer";
import { delforsaljningar, type Delforsaljning } from "@/doman/delforsaljning";
import { projektSomBidragsfraganGaller } from "@/doman/bidragsfragan";
import { betaltEfterForsakringen } from "@/doman/forsakring";
import { bostadsfragornaKanAndra } from "@/doman/forsta-agaren-fragan";
import { projektnamnKarta, raknasInteMedIder } from "@/doman/genomgang";
import type { Kostnad } from "@/doman/typer";
import { kopteInSig } from "@/doman/agarperioder";
import { antalSomKoptIn, hamtaKopare } from "@/lib/agarperioder";
import { projektSkickfraganGaller } from "@/lib/skickfragan";
import { dateratEfterForsaljningen, projektetsBelopp } from "@/doman/atgardsberakning";
import { svaretMasteKontrolleras } from "@/lib/projektets-svar";
import { kvittonamn } from "@/lib/aterstar";
import { sparadDag } from "@/lib/format";
import { arDeladBostad } from "@/lib/samagande";
import { hamtaForslagsrader } from "@/lib/deklarationsforslag";
import { forslagslage, type Forslagslage } from "@/doman/deklarationsforslag";
import { hamtaSammaDelVy } from "@/lib/samma-del-vy";
import { hamtaUnderlagetsIndata } from "@/lib/underlagets-indata";
import { byggK6aExport, OgiltigAgarandel, VantarPaBostadsfragor, type K6aExport, type K6aIndata } from "@/doman/export-k6a";
import { kvittofragor, type KvittotsFakta, type Kvittourval } from "@/doman/kvittofragor";
import { medSvar } from "@/doman/vantande-underlag";
import { atgardKategoriText } from "@/doman/fragetradet";
import { iKvittonasArsordning, projektarTextKarta } from "@/lib/projektar";

export type Underlaget = Awaited<ReturnType<typeof hamtaUnderlagetsIndata>>;

export interface Deklarationsvy {
  underlag: Underlaget;
  fakta: Deklarationsfakta;
  deklarationer: Deklaration[];
  /** Om lasaren valt ett deklarationsforslag, per deklarations-id
   *  (CLAUDE.md, "Deklarationsförslaget är ett val"). */
  forslag: Map<string, Forslagslage>;
  satt: Agarsatt;
  /** Lasarens andel i procent, null nar den inte ar angiven. */
  andel: number | null;
  /** Delforsaljningarnas belopp, per agarperiod-id. */
  delforsaljningar: Map<string, Delforsaljning>;
  /** Kopmarket – e-post – per agarperiod-id. */
  kopare: Map<string, string>;
  /** Fragan om samma del for lasaren, null fore forsaljningen eller utan
   *  bostadsfragorna (src/lib/samma-del-vy.ts). */
  sammaDelStatus: SammaDelStatus | null;
  /** Projekten ett kvitto kan laggas i fran kvittofragan, med namnet och
   *  raden under som projektlistan visar dem (src/lib/projektar.ts). */
  projektval: { id: string; namn: string; underrad: string }[];
  /** Kvittona med svaret "Räkna inte med det" (CLAUDE.md, "Kvittona efter
   *  försäljningen"), per kostnad-id. De gor inte talen preliminara. */
  raknasInteMed: ReadonlySet<string>;
  /** For den som kopt in sig: dagen hennes forsta andel borjade. Kvitton
   *  fran fore den raknas inte i hennes "Underlaget bygger på" (fynd 19,
   *  testrundan 2026-12-27). Undefined for den som var med fran tilltradet. */
  lasarenFran?: string;
}

/** Vad hon betalat per ar, efter kvittots datum: samma tal som kvittolistan och
 *  oversikten (summeraInlagt) – bostadens del efter ROT och forsakrings-
 *  ersattning (docs/design.md, "Före försäljningen", beslutat 2026-12-07).
 *  Inget avdragsbelopp (CLAUDE.md, "Deklarationerna"). Nyast forst; ar null
 *  ar kvitton utan datum, sist. */
export function betaltPerAr(kostnader: readonly Kostnad[]): { ar: number | null; belopp: number }[] {
  const per = new Map<number | null, Kostnad[]>();
  for (const k of kostnader) {
    if (arBortvalt(k) || arUtkast(k)) continue;
    const ar = kostnadensAr(k);
    per.set(ar, [...(per.get(ar) ?? []), k]);
  }
  return [...per.entries()]
    .map(([ar, ks]) => ({ ar, belopp: summeraInlagt(ks) }))
    .sort((a, b) => (a.ar === null ? 1 : b.ar === null ? -1 : b.ar - a.ar));
}

const fakta_forsaljningsdatum = (d: Date | null) => (d ? sparadDag(d) : null);

/** Kvittona daterade efter forsaljningsdatumet, med svaret (CLAUDE.md,
 *  "Försäljningsgränsen"). Samma urval som berakningen: inte bortvalda,
 *  inte utkast, kvittots datum efter forsaljningen. I datumordning. */
export function efterForsaljningenFakta(
  kostnadRader: readonly KostnadsradForFragan[],
  forsaljningsdatum: string | null,
): EfterForsaljningenFakta[] {
  return kostnadRader
    .filter((k) => !arBortvalt(k) && k.totalbelopp !== null && k.dokumentdatum !== null)
    .map((k) => ({ k, datum: sparadDag(k.dokumentdatum as Date) }))
    .filter(({ datum }) => dateratEfterForsaljningen(datum, forsaljningsdatum))
    .sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.k.id < b.k.id ? -1 : 1))
    .map(({ k, datum }) => ({
      kostnad_id: k.id,
      namn: k.leverantor?.trim() || kvittonamn(k),
      belopp: k.totalbelopp as number,
      datum,
      svar: k.arbete_fore_forsaljning,
      // Utan leverantor ar anteckningen redan namnet.
      anteckning: k.leverantor?.trim() ? k.anteckning?.trim() || undefined : undefined,
    }));
}

/** Underlagets Återstår, ocksa nar bostadsfragorna ar obesvarade: da som om
 *  bostaden inte var nybyggd, som skickfragan (src/doman/skickfragan.ts).
 *  Vilka kvitton som saknar projekt, belopp eller datum beror inte pa
 *  svaret. */
function aterstarUr(indata: K6aIndata): Pick<K6aExport, "aterstaende_kvitton" | "oklassificerade_hogar"> {
  try {
    return byggK6aExport(indata);
  } catch (fel) {
    if (fel instanceof VantarPaBostadsfragor) return medSvar(indata, false);
    // En ogiltig andel ar en egen fraga i deklarationen; kvittofragorna
    // vantar tills den ar besvarad.
    if (fel instanceof OgiltigAgarandel) return { aterstaende_kvitton: [], oklassificerade_hogar: [] };
    throw fel;
  }
}

interface KvittoForKvittofragan {
  id: string;
  totalbelopp: number | null;
  dokumentdatum: Date | null;
  betaldatum: Date | null;
  anteckning: string | null;
  leverantor: string | null;
  raknas_inte_med: boolean | null;
}

/** Kvittots fakta for kvittofragan (src/doman/kvittofragor.ts). */
export function kvittotsFakta(k: KvittoForKvittofragan): KvittotsFakta {
  const datum = k.dokumentdatum ?? k.betaldatum;
  return {
    namn: kvittonamn(k),
    belopp: k.totalbelopp,
    datum: datum ? sparadDag(datum) : null,
    raknasInte: k.raknas_inte_med === true,
  };
}

interface KostnadsradForFragan {
  id: string;
  arkiverad: boolean;
  totalbelopp: number | null;
  dokumentdatum: Date | null;
  raknas_inte_med: boolean | null;
  rader: readonly { fordelningar: readonly { projekt_id: string | null }[] }[];
  arbete_fore_forsaljning: boolean | null;
  anteckning: string | null;
  leverantor: string | null;
}

export async function hamtaDeklarationerna(
  bostadId: string,
  anvandareId: string,
  agarandel: number | null,
): Promise<Deklarationsvy> {
  const underlag = await hamtaUnderlagetsIndata(bostadId, agarandel, anvandareId);
  const { bostad, projekt, projektRader, kostnadRader, andelar, andelslage, andelarnaGarIhop, indata, olikaTillfallen } =
    underlag;
  const sald = bostad.forsaljningsdatum !== null;

  const utbytta = projekt.filter((p) => p.atgardstyp === "utbytt");
  const [galler, sammaDelVy, kopare, koptIn, forslagsrader] = await Promise.all([
    // Bara projekt som raknas for lasaren (src/doman/skickfragan.ts), samma
    // urval som skickflodet.
    sald
      ? projektSkickfraganGaller(bostadId, anvandareId, agarandel, utbytta.map((p) => p.id), indata)
      : Promise.resolve(null),
    sald ? hamtaSammaDelVy(bostadId, anvandareId) : Promise.resolve(null),
    hamtaKopare(bostadId, anvandareId),
    antalSomKoptIn(bostadId),
    hamtaForslagsrader(bostadId, anvandareId),
  ]);

  const namn = projektnamnKarta(projektRader, kostnadRader);
  const arTextKarta = projektarTextKarta(projekt, kostnadRader);
  // I kvittonas ordning, som skickflodet (src/app/forsaljning/skick/page.tsx):
  // checklistan och flodet fragar om samma projekt i samma ordning (fynd 22,
  // testrundan 2026-12-27).
  const skickSlut: Skickfraga[] = sald
    ? iKvittonasArsordning(utbytta, kostnadRader)
        .filter((p) => galler === null || galler.has(p.id))
        .map((p) => ({
          projekt_id: p.id,
          namn: namn.get(p.id) ?? "Projekt",
          skick: p.skick_forsaljning,
          // Lasarens eget forvarv, ur indatan (src/lib/underlagets-indata.ts).
          skickKop: indata.projekt.find((x) => x.id === p.id)?.skick_forvarv ?? null,
        }))
    : [];

  const kopeskilling = bostad.kopeskilling === null ? null : Number(bostad.kopeskilling);
  const bostadensKopkostnader = bostad.kopkostnader === null ? null : Number(bostad.kopkostnader);
  const delar = delforsaljningar(indata, kopeskilling, bostadensKopkostnader);
  // Kopkostnaderna for lasarens forvarv: hennes egna om hon kopt in sig –
  // den enda kopperioden en inbjudan ger henne – annars bostadens.
  const kop = underlag.agarperioder.filter((p) => p.forvarvssatt === "kop");
  const kopte = kopteInSig(underlag.agarperioder);
  const medlem = andelar.medlemmar.find((m) => m.anvandareId === anvandareId);
  const egenAndel = medlem?.andel ?? agarandel;
  const sammaDel =
    sammaDelVy === null || sammaDelVy.status === "visas_inte"
      ? null
      : sammaDelVy.status === "aktuell"
        ? ("besvarad" as const)
        : ("obesvarad" as const);

  // Kvittona efter forsaljningen (CLAUDE.md, "Kvittona efter
  // försäljningen"): bara nar det finns en deklaration att stalla dem i.
  const delarMedId = delar.filter((d) => d.id !== null);
  const aterstar = sald || delarMedId.length > 0 ? aterstarUr(indata) : null;
  const kvittoUppslag = new Map(kostnadRader.map((k) => [k.id, kvittotsFakta(k)]));
  // Den som kopt in sig svarar inte for kvitton fran fore sin andel, av
  // samma skal som skickfragan (CLAUDE.md, "Skicket gäller alla som ägde
  // bostaden när arbetet gjordes").
  const forstaPeriod = [...underlag.agarperioder].sort((a, b) => (a.fran < b.fran ? -1 : 1))[0];
  const fran = kopte && forstaPeriod ? forstaPeriod.fran : undefined;
  const kvittofragorFor = (urval: Kvittourval) =>
    aterstar === null
      ? []
      : kvittofragor(aterstar, (id) => kvittoUppslag.get(id), (id) => namn.get(id) ?? "Projekt", { ...urval, fran });

  // Svaren som ska kontrolleras for att ett kvitto andrats sedan dess, bara
  // for arbeten som raknas: samma urval som fragan om bidrag.
  const svaraIgen = (galler: ReadonlySet<string>): Kvittofraga[] =>
    iKvittonasArsordning(projekt, kostnadRader)
      .filter((p) => galler.has(p.id) && svaretMasteKontrolleras(p, indata.kostnader))
      .map((p) => ({
        id: p.id,
        skal: "svara_igen",
        namn: namn.get(p.id) ?? "Arbete",
        belopp: projektetsBelopp(indata.kostnader, p.id),
        datum: null,
        raknasInte: false,
      }));

  // Fragan om bidrag (CLAUDE.md, "Bidraget hör till projektet"), i samma
  // ordning som skickfragorna: kvittonas.
  const bidragsprojekten = (galler: ReadonlySet<string>): Bidragsprojekt[] =>
    iKvittonasArsordning(projekt, kostnadRader)
      .filter((p) => galler.has(p.id))
      .map((p) => ({
        id: p.id,
        namn: namn.get(p.id) ?? "Arbete",
        ar: arTextKarta.get(p.id) ?? null,
        betalt: betaltEfterForsakringen(indata.kostnader, p),
        bidrag: p.erhallet_bidrag ?? null,
        bas: p.erhallet_bidrag_bas ?? null,
      }));

  const raknasSlut = sald ? projektSomBidragsfraganGaller(indata) : new Set<string>();
  const fakta: Deklarationsfakta = {
    blankett: blankettnamn(bostad.upplatelseform),
    forsaljningsdatum: bostad.forsaljningsdatum ? sparadDag(bostad.forsaljningsdatum) : null,
    forsaljningspris: bostad.forsaljningspris === null ? null : Number(bostad.forsaljningspris),
    forsaljningsutgifter: bostad.forsaljningsutgifter === null ? null : Number(bostad.forsaljningsutgifter),
    kopeskilling,
    kopkostnader: kopte ? (kop.some((p) => (p.kopkostnader ?? null) === null) ? null : kop.reduce((s, p) => s + (p.kopkostnader ?? 0), 0)) : bostadensKopkostnader,
    kopkostnaderGaller: kopte ? "kopet" : "bostaden",
    kopteTillsammans: andelar.medlemmar.length - koptIn > 1,
    bostadsfragorBesvarade: bostadsfragornaBesvarade(lasBostadsfragor(bostad)),
    bostadsfragorKanAndra: sald && bostadsfragornaKanAndra(indata),
    reparationsgrenenSlackt: reparationsgrenenSlackt(bostad),
    delad: arDeladBostad(andelar.medlemmar.length),
    andelAngiven: egenAndel !== null,
    andelarnaGarIhop,
    andelBekraftad: medlem?.bekraftad ?? false,
    sammaDel,
    skickSlut,
    bidragSlut: bidragsprojekten(raknasSlut),
    antalKvitton: kostnadRader.length,
    efterForsaljningen: efterForsaljningenFakta(kostnadRader, fakta_forsaljningsdatum(bostad.forsaljningsdatum)),
    kvittofragor: sald ? [...kvittofragorFor({}), ...svaraIgen(raknasSlut)] : [],
    delforsaljningar: delarMedId
      .map((d) => ({
        id: d.id as string,
        datum: d.datum,
        forsaljningspris: d.forsaljningspris,
        forsaljningsutgifter: d.forsaljningsutgifter,
        redan_deklarerad: d.redan_deklarerad,
        bostadsfragorKanAndra: d.bostadsfragorKanAndra,
        skick: d.skickfragor.map((f) => ({ projekt_id: f.projekt_id, namn: f.atgard, skick: f.skick })),
        bidrag: bidragsprojekten(d.bidragsprojekt),
        kvittofragor: [...kvittofragorFor({ till: d.datum }), ...svaraIgen(d.bidragsprojekt)],
      })),
  };

  // Agarperioderna avgor fore antalet medlemmar: den som salt en andel har
  // egna belopp ocksa innan kopet lost in sin inbjudan och blivit medlem
  // (fynd 1, testrundan 2026-12-27). Utan det raknades bostaden som hennes
  // ensam, och kortet visade vaxeln med gemensamma belopp forvalt.
  const satt: Agarsatt = olikaTillfallen ? "olika" : !fakta.delad ? "ensam" : "samma_dag";
  const lista = deklarationer(fakta);
  return {
    underlag,
    fakta,
    deklarationer: lista,
    forslag: new Map(lista.map((d) => [d.id, forslagslage(d, forslagsrader)])),
    satt,
    andel: andelslage.slag === "andel" ? andelslage.andel : egenAndel,
    delforsaljningar: new Map(delar.filter((d) => d.id !== null).map((d) => [d.id as string, d])),
    kopare,
    sammaDelStatus: sammaDelVy?.status ?? null,
    raknasInteMed: raknasInteMedIder(kostnadRader),
    lasarenFran: fran,
    projektval: iKvittonasArsordning(projekt, kostnadRader)
      .reverse()
      .map((p) => {
        const arText = arTextKarta.get(p.id) ?? null;
        const kategori = atgardKategoriText(p.atgardstyp, p.battre_kvalitet);
        return { id: p.id, namn: namn.get(p.id) ?? p.namn, underrad: arText ? `${arText} · ${kategori}` : kategori };
      }),
  };
}

/** Antalet kvitton och projekt i en delforsaljnings checklista: bara kvitton
 *  daterade fram till och med delforsaljningen, som dess fragor (CLAUDE.md,
 *  "Kvittona efter försäljningen"), och kvitton utan datum. Ett projekt
 *  raknas nar nagot av dess kvitton gor det, eller nar det saknar kvitton.
 *  Inget tal andras – bara raden "Underlaget bygger på" (beslutat av
 *  Kristoffer 2026-12-27; till dess alla bostadens kvitton). */
export function samlatForeDelforsaljningen(
  u: Pick<Underlaget, "kostnadRader" | "projektRader" | "indata">,
  datum: string,
  fran?: string,
): { antalKvitton: number; antalProjekt: number } {
  const { antalKvitton, antalProjekt } = samlatForLasaren(u, { fran, till: datum });
  return { antalKvitton, antalProjekt };
}

/** Antalet kvitton och projekt i raden "Underlaget bygger på", for de kvitton
 *  lasaren svarar for: daterade fran hennes forsta andel (`fran`, for den
 *  som kopt in sig) och till och med en delforsaljning (`till`). Kvitton
 *  utan datum raknas alltid, som i fragorna (CLAUDE.md, "Skicket gäller alla
 *  som ägde bostaden när arbetet gjordes"). Ett projekt raknas nar nagot av
 *  dess kvitton gor det, eller nar det saknar kvitton. Kvitton med svaret
 *  "Räkna inte med det" ar inte med. Inget tal andras. */
export function samlatForLasaren(
  u: Pick<Underlaget, "kostnadRader" | "projektRader" | "indata">,
  { fran, till }: { fran?: string; till?: string },
): { antalKvitton: number; antalProjekt: number; projektIder: Set<string> } {
  const bortvalda = new Set(u.indata.kostnader.filter(arBortvalt).map((k) => k.id));
  const med = new Set(
    u.kostnadRader
      .filter((k) => {
        if (bortvalda.has(k.id)) return false;
        if (k.dokumentdatum === null) return true;
        const dag = sparadDag(k.dokumentdatum);
        return (fran === undefined || dag >= fran) && (till === undefined || dag <= till);
      })
      .map((k) => k.id),
  );
  const kvittonPerProjekt = new Map<string, string[]>();
  for (const k of u.indata.kostnader) {
    for (const r of k.rader) {
      for (const f of r.fordelningar) {
        if (f.projekt_id) kvittonPerProjekt.set(f.projekt_id, [...(kvittonPerProjekt.get(f.projekt_id) ?? []), k.id]);
      }
    }
  }
  const projektIder = new Set(
    u.projektRader
      .filter((p) => {
        const ks = kvittonPerProjekt.get(p.id) ?? [];
        return ks.length === 0 || ks.some((id) => med.has(id));
      })
      .map((p) => p.id),
  );
  return { antalKvitton: med.size, antalProjekt: projektIder.size, projektIder };
}
