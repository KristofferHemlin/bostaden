// Hur paminnelserna gar, for sidan /statistik: per mejl hur manga som fick det,
// klickade, lade in ett kvitto inom tva veckor och stangde av, och hur manga
// som svarat pa fragan. Bara summor over alla anvandare, som bostadstipsen
// (src/lib/bostadstips/statistik.ts). Oppningar mats inte. Dessutom hur manga
// varje mejl nar som det ser ut i dag, innan det skickats.

import "server-only";
import { prisma } from "@/lib/prisma";
import { idagISverige, SVENSK_TIDSZON } from "@/lib/datum";
import { arProv, narsAv, type Mejlsort, type Mottagare } from "./regler";
import { lasMottagare } from "./utskick";

/** Ett kvitto raknas till mejlet nar det laggs in inom sa manga dagar. */
export const KVITTO_INOM_DAGAR = 14;

export const MEJLNAMN: Record<Mejlsort, string> = {
  kom_igang: "Kom igång",
  april: "April",
  juli: "Juli",
  oktober: "Oktober",
  januari: "Januari",
  deklarera: "Dags att deklarera",
};

export interface Mejlrad {
  nyckel: string;
  namn: string;
  skickade: number;
  levererade: number;
  klickade: number;
  kvitto: number;
  avstangda: number;
}

export interface Rackvidd {
  /** Alla konton i Kvittobo. */
  konton: number;
  /** De som minst ett av mejlen nar i dag. */
  nagot: number;
  mejl: { sort: Mejlsort; namn: string; antal: number }[];
}

export interface Paminnelsestatistik {
  rackvidd: Rackvidd;
  mejl: Mejlrad[];
  fragan: { ja: number; nej: number; ejSvarat: number };
}

export interface Paminnelserader {
  mejl: {
    anvandare_id: string;
    sort: string;
    period: string;
    skickat_at: Date;
    levererat_at: Date | null;
    klickat_at: Date | null;
    avstangt_at: Date | null;
  }[];
  kvitton: { skapad_av: string | null; skapad_at: Date }[];
  konton: number;
  val: { svar: string | null }[];
}

export function sammanstallPaminnelser(r: Paminnelserader): Omit<Paminnelsestatistik, "rackvidd"> {
  const kvittodagar = new Map<string, number[]>();
  for (const k of r.kvitton) {
    if (k.skapad_av) kvittodagar.set(k.skapad_av, [...(kvittodagar.get(k.skapad_av) ?? []), k.skapad_at.getTime()]);
  }
  const rader = new Map<string, Mejlrad>();
  for (const m of [...r.mejl].sort((a, b) => b.skickat_at.getTime() - a.skickat_at.getTime())) {
    const namn = MEJLNAMN[m.sort as Mejlsort] ?? m.sort;
    const nyckel = `${m.sort}-${m.period}`;
    const rad = rader.get(nyckel) ?? {
      nyckel,
      namn: /^\d{4}$/.test(m.period) ? `${namn} ${m.period}` : namn,
      skickade: 0,
      levererade: 0,
      klickade: 0,
      kvitto: 0,
      avstangda: 0,
    };
    const fran = m.skickat_at.getTime();
    const till = fran + KVITTO_INOM_DAGAR * 24 * 3600_000;
    rad.skickade += 1;
    if (m.levererat_at) rad.levererade += 1;
    if (m.klickat_at) rad.klickade += 1;
    if (m.avstangt_at) rad.avstangda += 1;
    if ((kvittodagar.get(m.anvandare_id) ?? []).some((t) => t > fran && t <= till)) rad.kvitto += 1;
    rader.set(nyckel, rad);
  }
  const antal = (svar: string) => r.val.filter((v) => v.svar === svar).length;
  return {
    mejl: [...rader.values()],
    fragan: {
      ja: antal("ja"),
      nej: antal("nej"),
      ejSvarat: r.konton - antal("ja") - antal("nej"),
    },
  };
}

export function rackvidden(konton: number, mottagare: readonly Mottagare[], idag: string): Rackvidd {
  const sorter = Object.keys(MEJLNAMN) as Mejlsort[];
  return {
    konton,
    nagot: mottagare.filter((m) => sorter.some((s) => narsAv(m, s, idag))).length,
    mejl: sorter.map((sort) => ({
      sort,
      namn: MEJLNAMN[sort],
      antal: mottagare.filter((m) => narsAv(m, sort, idag)).length,
    })),
  };
}

export async function lasPaminnelsestatistik(): Promise<Paminnelsestatistik> {
  const allaMejl = await prisma.paminnelsemejl.findMany({
    select: {
      anvandare_id: true, sort: true, period: true, skickat_at: true,
      levererat_at: true, klickat_at: true, avstangt_at: true,
    },
  });
  const mejl = allaMejl.filter((m) => !arProv(m.period));
  const [kvitton, val, konton, mottagare] = await Promise.all([
    prisma.kostnad.findMany({
      where: { skapad_av: { in: [...new Set(mejl.map((m) => m.anvandare_id))] } },
      select: { skapad_av: true, skapad_at: true },
    }),
    prisma.mejlval.findMany({
      where: { sort: "paminnelser" },
      select: { svar: true },
    }),
    prisma.anvandare.count(),
    lasMottagare(),
  ]);
  return {
    ...sammanstallPaminnelser({ mejl, kvitton, val, konton }),
    rackvidd: rackvidden(konton, mottagare.map((m) => m.mottagare), idagISverige(new Date())),
  };
}

export interface Provrad {
  id: string;
  namn: string;
  skickat: string;
  levererat: boolean;
  klickat: boolean;
}

const PROV_ATT_VISA = 5;

/** Hennes egna provmejl, de senaste forst. */
export async function lasProvmejl(anvandareId: string): Promise<Provrad[]> {
  const rader = await prisma.paminnelsemejl.findMany({
    where: { anvandare_id: anvandareId },
    select: { id: true, sort: true, period: true, skickat_at: true, levererat_at: true, klickat_at: true },
    orderBy: { skickat_at: "desc" },
  });
  return rader
    .filter((r) => arProv(r.period))
    .slice(0, PROV_ATT_VISA)
    .map((r) => ({
      id: r.id,
      namn: MEJLNAMN[r.sort as Mejlsort] ?? r.sort,
      skickat: r.skickat_at.toLocaleString("sv-SE", { timeZone: SVENSK_TIDSZON, dateStyle: "short", timeStyle: "short" }),
      levererat: r.levererat_at !== null,
      klickat: r.klickat_at !== null,
    }));
}
