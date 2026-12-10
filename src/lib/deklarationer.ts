// Fakta till deklarationerna (src/doman/deklarationer.ts), hamtade pa ett
// stalle sa att listan, checklistan och den klara deklarationen inte kan
// glida isar. Beloppen raknas som forut, ur samma indata som underlaget
// (src/lib/underlagets-indata.ts).

import type { SammaDelStatus } from "@/doman/samma-del";
import "server-only";
import { arUtkast, kostnadensAr, summeraInlagt } from "@/doman/berakningar";
import { blankettnamn } from "@/doman/blankett";
import { bostadsfragornaBesvarade, lasBostadsfragor, reparationsgrenenSlackt } from "@/doman/bostadsfragor";
import {
  deklarationer,
  type Agarsatt,
  type Deklaration,
  type Deklarationsfakta,
  type EfterForsaljningenFakta,
  type Skickfraga,
} from "@/doman/deklarationer";
import { delforsaljningar, type Delforsaljning } from "@/doman/delforsaljning";
import { projektnamnKarta } from "@/doman/genomgang";
import type { Kostnad } from "@/doman/typer";
import { kopteInSig } from "@/doman/agarperioder";
import { antalSomKoptIn, hamtaKopare } from "@/lib/agarperioder";
import { projektSkickfraganGaller } from "@/lib/skickfragan";
import { dateratEfterForsaljningen } from "@/doman/atgardsberakning";
import { kvittonamn } from "@/lib/aterstar";
import { sparadDag } from "@/lib/format";
import { arDeladBostad } from "@/lib/samagande";
import { hamtaSammaDelVy } from "@/lib/samma-del-vy";
import { hamtaUnderlagetsIndata } from "@/lib/underlagets-indata";
import { hamtaForeningslage, type Foreningslage } from "@/lib/foreningstal";
import { tillskottForLasaren } from "@/doman/foreningstal";

export type Underlaget = Awaited<ReturnType<typeof hamtaUnderlagetsIndata>>;

export interface Deklarationsvy {
  underlag: Underlaget;
  fakta: Deklarationsfakta;
  deklarationer: Deklaration[];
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
  /** Bara for en bostadsratt (CLAUDE.md, "Bostadsrättens föreningstal"):
   *  foreningens svar och tillskotten vid slutforsaljningen, i oren. */
  forening: (Foreningslage & { tillskottSlut: { hela: number; egen: number | null } }) | null;
}

/** Vad hon betalat per ar, efter betaldatum: samma tal som kvittolistan och
 *  oversikten (summeraInlagt) – bostadens del efter ROT och forsakrings-
 *  ersattning (docs/design.md, "Före försäljningen", beslutat 2026-12-07).
 *  Inget avdragsbelopp (CLAUDE.md, "Deklarationerna"). Nyast forst; ar null
 *  ar kvitton utan betaldatum, sist. */
export function betaltPerAr(kostnader: readonly Kostnad[]): { ar: number | null; belopp: number }[] {
  const per = new Map<number | null, Kostnad[]>();
  for (const k of kostnader) {
    if (k.arkiverad || arUtkast(k)) continue;
    const ar = kostnadensAr(k);
    per.set(ar, [...(per.get(ar) ?? []), k]);
  }
  return [...per.entries()]
    .map(([ar, ks]) => ({ ar, belopp: summeraInlagt(ks) }))
    .sort((a, b) => (a.ar === null ? 1 : b.ar === null ? -1 : b.ar - a.ar));
}

const fakta_forsaljningsdatum = (d: Date | null) => (d ? sparadDag(d) : null);

/** Kvittona daterade efter forsaljningsdatumet, med svaret (CLAUDE.md,
 *  "Försäljningsgränsen"). Samma urval som berakningen: inte arkiverade,
 *  inte utkast, kvittots datum efter forsaljningen. I datumordning. */
export function efterForsaljningenFakta(
  kostnadRader: readonly KostnadsradForFragan[],
  forsaljningsdatum: string | null,
): EfterForsaljningenFakta[] {
  return kostnadRader
    .filter((k) => !k.arkiverad && k.totalbelopp !== null && k.dokumentdatum !== null)
    .map((k) => ({ k, datum: sparadDag(k.dokumentdatum as Date) }))
    .filter(({ datum }) => dateratEfterForsaljningen(datum, forsaljningsdatum))
    .sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : a.k.id < b.k.id ? -1 : 1))
    .map(({ k, datum }) => ({
      kostnad_id: k.id,
      namn: k.leverantor?.trim() || kvittonamn(k),
      belopp: k.totalbelopp as number,
      datum,
      svar: k.arbete_fore_forsaljning,
    }));
}

interface KostnadsradForFragan {
  id: string;
  arkiverad: boolean;
  totalbelopp: number | null;
  dokumentdatum: Date | null;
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
  const [galler, sammaDelVy, kopare, koptIn, foreningslage] = await Promise.all([
    // Bara projekt som raknas for lasaren (src/doman/skickfragan.ts), samma
    // urval som skickflodet.
    sald
      ? projektSkickfraganGaller(bostadId, anvandareId, agarandel, utbytta.map((p) => p.id), indata)
      : Promise.resolve(null),
    sald ? hamtaSammaDelVy(bostadId, anvandareId) : Promise.resolve(null),
    hamtaKopare(bostadId, anvandareId),
    antalSomKoptIn(bostadId),
    hamtaForeningslage(bostadId, anvandareId),
  ]);
  const bostadsratt = foreningslage.bostadsratt;

  const namn = projektnamnKarta(projektRader, kostnadRader);
  const skickSlut: Skickfraga[] = sald
    ? utbytta
        .filter((p) => galler === null || galler.has(p.id))
        .map((p) => ({ projekt_id: p.id, namn: namn.get(p.id) ?? "Projekt", skick: p.skick_forsaljning }))
    : [];

  const kopeskilling = bostad.kopeskilling === null ? null : Number(bostad.kopeskilling);
  const bostadensKopkostnader = bostad.kopkostnader === null ? null : Number(bostad.kopkostnader);
  const delar = delforsaljningar(
    indata,
    kopeskilling,
    bostadensKopkostnader,
    bostadsratt ? foreningslage.tillskott : undefined,
  );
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
    reparationsgrenenSlackt: reparationsgrenenSlackt(bostad),
    delad: arDeladBostad(andelar.medlemmar.length),
    andelAngiven: egenAndel !== null,
    andelarnaGarIhop,
    andelBekraftad: medlem?.bekraftad ?? false,
    sammaDel,
    skickSlut,
    antalKvitton: kostnadRader.length,
    efterForsaljningen: efterForsaljningenFakta(kostnadRader, fakta_forsaljningsdatum(bostad.forsaljningsdatum)),
    ...(bostadsratt
      ? {
          forening: {
            inreFondKop: foreningslage.inreFondKop,
            inreFondForsaljning: foreningslage.inreFondForsaljning,
            kapitaltillskottKomplettTill: foreningslage.komplettTill,
          },
        }
      : {}),
    delforsaljningar: delar
      .filter((d) => d.id !== null)
      .map((d) => ({
        id: d.id as string,
        datum: d.datum,
        forsaljningspris: d.forsaljningspris,
        forsaljningsutgifter: d.forsaljningsutgifter,
        redan_deklarerad: d.redan_deklarerad,
        skick: d.skickfragor.map((f) => ({ projekt_id: f.projekt_id, namn: f.atgard, skick: f.skick })),
      })),
  };

  const satt: Agarsatt = !fakta.delad ? "ensam" : olikaTillfallen ? "olika" : "samma_dag";
  return {
    underlag,
    fakta,
    deklarationer: deklarationer(fakta),
    satt,
    andel: andelslage.slag === "andel" ? andelslage.andel : egenAndel,
    delforsaljningar: new Map(delar.filter((d) => d.id !== null).map((d) => [d.id as string, d])),
    kopare,
    sammaDelStatus: sammaDelVy?.status ?? null,
    forening: bostadsratt
      ? {
          ...foreningslage,
          tillskottSlut: tillskottForLasaren({
            tillskott: foreningslage.tillskott,
            tilltradesdatum: foreningslage.tilltradesdatum,
            forsaljningsdatum: foreningslage.forsaljningsdatum,
            perioder: underlag.agarperioder,
            // Som kortets andel: en obesvarad andel ger hela bostadens tal
            // (CLAUDE.md, "Andelen är null tills den besvarats").
            andelNu: andelslage.slag === "andel" ? andelslage.andel : 100,
          }),
        }
      : null,
  };
}
