// Underlaget for en forsaljning: det hon har sparat, sammanstallt, utan att
// nagot avdrag raknas (docs/design.md, "Fliken Underlag"; CLAUDE.md,
// "Deklarationsförslaget är ett val"). Samma matt som kvittolistan och
// oversikten – summeraInlagt: bostadens del efter ROT och forsakring.
//
// Ett kvitto som aldrig kan raknas star for sig med sitt skal och ar inte med
// i summan: utanfor bostaden, bortvalt, daterat fore kopet, eller arbete hon
// sagt gjordes efter forsaljningen.
//
// Ren: fakta kommer ur hamtaDeklarationerna.

import { arUtkast, avrunda, inlagtForKostnad, kostnadensAr, summeraInlagt } from "@/doman/berakningar";
import { dateratForeTilltradet, efterForsaljningen } from "@/doman/atgardsberakning";
import type { Deklaration } from "@/doman/deklarationer";
import type { Kostnad } from "@/doman/typer";
import type { Deklarationsvy } from "@/lib/deklarationer";
import { kvittoradText, avgarForKvitto, avgarRader } from "@/lib/kvittolista";
import { sparadDag } from "@/lib/format";
import { sorteraPaDatumFallande } from "@/lib/sortering";

export interface Underlagskvitto {
  id: string;
  /** Kvittots datum, "YYYY-MM-DD", eller null. */
  datum: string | null;
  namn: string;
  /** Leverantoren, nar namnet ar anteckningen. */
  leverantor: string | null;
  /** Summan pa kvittot, i oren. Null nar beloppet saknas. */
  belopp: number | null;
  /** Det av kvittot som ar kostnad for bostaden, i oren. */
  kostnad: number;
  /** "varav ROT … kr, avgår" och dess slakt. */
  avgar: string[];
  /** Varfor det inte ar med i summan, eller en upplysning om det. */
  notering: string | null;
}

export interface Underlagsar {
  /** Null: kvitton utan datum. */
  ar: number | null;
  belopp: number;
  kvitton: Underlagskvitto[];
}

export interface Underlagsvy {
  deklaration: Pick<Deklaration, "id" | "slag" | "ar" | "blankett" | "datum">;
  kopt: { datum: string; pris: number | null; andel: number | null };
  salt: { datum: string; pris: number | null; andel: number | null; kopare: string | null };
  /** Lasarens andel i procent, null nar den inte ar angiven. */
  andel: number | null;
  per_ar: Underlagsar[];
  totalt: number;
  inte_med: Underlagskvitto[];
  inte_med_belopp: number;
  utan_belopp: Underlagskvitto[];
  /** Kvitton i summan som ar daterade efter forsaljningen, obesvarade. */
  daterat_efter: number;
  /** Köpkostnader och försäljningsutgifter hon har svarat pa, annars null. */
  kopkostnader: number | null;
  forsaljningsutgifter: number | null;
  /** Delas bostaden, eller har hon bara agt en del: kostnaderna ar hela bostadens. */
  delad: boolean;
  /** For den som kopt in sig: kvitton fran fore den dagen ar inte med. */
  fran: string | null;
}

export const NOT_UTANFOR_BOSTADEN = "Hör inte till bostaden";
export const NOT_BORTVALT = "Du har valt att inte räkna med det";
export const NOT_FORE_KOPET = "Daterat före köpet";
export const NOT_ARBETE_EFTER = "Arbetet gjordes efter försäljningen";
export const NOT_DATERAT_EFTER = "Daterat efter försäljningen";

/** Varfor kvittot aldrig kan raknas, eller null. */
function varforInteMed(k: Kostnad, inkopsdatum: string, forsaljningsdatum: string | null): string | null {
  if (k.arkiverad) return NOT_UTANFOR_BOSTADEN;
  if (k.raknas_inte_med === true) return NOT_BORTVALT;
  if (dateratForeTilltradet(k.dokumentdatum, inkopsdatum)) return NOT_FORE_KOPET;
  if (efterForsaljningen(k, forsaljningsdatum) === "nej") return NOT_ARBETE_EFTER;
  return null;
}

export function byggUnderlaget(vy: Deklarationsvy, d: Deklaration): Underlagsvy {
  const { bostad, kostnadRader, indata, agarperioder } = vy.underlag;
  const inkopsdatum = sparadDag(bostad.inkopsdatum);
  const forsaljningsdatum = vy.fakta.forsaljningsdatum;
  const del = d.slag === "del" ? vy.delforsaljningar.get(d.id) : undefined;
  const fran = vy.lasarenFran ?? null;
  const till = d.slag === "del" ? d.datum : null;

  const doman = new Map(indata.kostnader.map((k) => [k.id, k]));
  const per = new Map<number | null, { kostnader: Kostnad[]; kvitton: Underlagskvitto[] }>();
  const inteMed: Underlagskvitto[] = [];
  const utanBelopp: Underlagskvitto[] = [];

  for (const rad of kostnadRader) {
    const k = doman.get(rad.id);
    if (!k) continue;
    const dag = rad.dokumentdatum ?? rad.betaldatum;
    const datum = dag ? sparadDag(dag) : null;
    if (datum !== null && ((fran !== null && datum < fran) || (till !== null && datum > till))) continue;
    const text = kvittoradText({ anteckning: rad.anteckning, leverantor: rad.leverantor, datum });
    const anteckning = rad.anteckning?.trim();
    const skal = varforInteMed(k, inkopsdatum, forsaljningsdatum);
    const post: Underlagskvitto = {
      id: rad.id,
      datum,
      namn: text.namn ?? "Kvitto",
      leverantor: anteckning ? rad.leverantor?.trim() || null : null,
      belopp: rad.totalbelopp,
      kostnad: avrunda(inlagtForKostnad(k)),
      // Avdragen, men aldrig "räknas med": har raknas inget avdrag.
      avgar: k.arkiverad ? [] : avgarRader({ ...avgarForKvitto(k, true), raknasMed: null }),
      notering:
        skal ?? (efterForsaljningen(k, forsaljningsdatum) === "obesvarad" ? NOT_DATERAT_EFTER : null),
    };
    if (skal !== null) inteMed.push(post);
    else if (arUtkast(k)) utanBelopp.push(post);
    else {
      const ar = kostnadensAr(k);
      const grupp = per.get(ar) ?? { kostnader: [], kvitton: [] };
      grupp.kostnader.push(k);
      grupp.kvitton.push(post);
      per.set(ar, grupp);
    }
  }

  const per_ar = [...per.entries()]
    .map(([ar, g]) => ({
      ar,
      belopp: summeraInlagt(g.kostnader),
      kvitton: sorteraPaDatumFallande(g.kvitton, (k) => k.datum),
    }))
    .sort((a, b) => (a.ar === null ? 1 : b.ar === null ? -1 : b.ar - a.ar));

  // Den som kopt in sig har sitt eget kop; annars ar det bostadens.
  const kop = fran === null ? undefined : agarperioder.find((p) => p.forvarvssatt === "kop");
  return {
    deklaration: { id: d.id, slag: d.slag, ar: d.ar, blankett: d.blankett, datum: d.datum },
    kopt: kop
      ? { datum: kop.fran, pris: kop.inkopspris ?? null, andel: kop.andel }
      : { datum: inkopsdatum, pris: vy.fakta.kopeskilling, andel: null },
    salt:
      d.slag === "del"
        ? {
            datum: d.datum,
            pris: del?.forsaljningspris ?? null,
            andel: del?.sald_andel ?? null,
            kopare: vy.kopare.get(d.id) ?? null,
          }
        : { datum: d.datum, pris: vy.fakta.forsaljningspris, andel: null, kopare: null },
    andel: vy.andel,
    kopkostnader: vy.fakta.kopkostnader,
    forsaljningsutgifter: d.slag === "del" ? (del?.forsaljningsutgifter ?? null) : vy.fakta.forsaljningsutgifter,
    delad: vy.fakta.delad || d.slag === "del" || kop !== undefined || (vy.andel !== null && vy.andel < 100),
    per_ar,
    totalt: summeraInlagt([...per.values()].flatMap((g) => g.kostnader)),
    inte_med: sorteraPaDatumFallande(inteMed, (k) => k.datum),
    inte_med_belopp: inteMed.reduce((s, k) => s + (k.belopp ?? 0), 0),
    daterat_efter: [...per.values()].flatMap((g) => g.kvitton).filter((k) => k.notering === NOT_DATERAT_EFTER).length,
    utan_belopp: sorteraPaDatumFallande(utanBelopp, (k) => k.datum),
    fran,
  };
}

/** Kvittona vars filer foljer med: alla i underlaget, ocksa de som inte ar
 *  med i summan. */
export function underlagetsKvitton(u: Underlagsvy): string[] {
  return [...u.per_ar.flatMap((a) => a.kvitton), ...u.inte_med, ...u.utan_belopp].map((k) => k.id);
}
