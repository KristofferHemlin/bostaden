// Svaret under en besvarad fraga i checklistan (docs/design.md, "Checklistan",
// "Svaret under frågan", 2026-12-16). Bara det som sparats, kort; finns
// inget att visa ar svaret null och raden har bara fragan.
//
// Laser samma varden som fragorna och berakningen redan laser – den raknar
// ingenting och avgor inte om en fraga ar besvarad.

import { kopteInSig } from "@/doman/agarperioder";
import { ombildningStalls } from "@/doman/bostadsfragor";
import type { Deklaration, Deklarationsfraga } from "@/doman/deklarationer";
import { SKICK_ORD } from "@/doman/fragetradet";
import type { Deklarationsvy } from "@/lib/deklarationer";
import { KOPAREN_UTAN_EPOST, RAKNAS_INTE_MED } from "@/lib/deklaration-text";
import { formateraKronor } from "@/lib/format";

const jaNej = (v: boolean | null | undefined): string | null => (v === true ? "Ja" : v === false ? "Nej" : null);
const kronor = (oren: number | null | undefined): string | null => (oren == null ? null : formateraKronor(oren));
const skick = (n: number | null | undefined): string | null =>
  n == null || SKICK_ORD[n] === undefined ? null : `${n} ${SKICK_ORD[n]}`;
const procent = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 2 });
const parad = (a: string | null, b: string | null): string | null =>
  a === null && b === null ? null : [a, b].filter((x) => x !== null).join(" · ");

/** "Du ägde 100 % och sålde 50 % till ali@exempel.se 2024-01-01" (docs/design.md,
 *  "Svaret under frågan"). */
export function delforsaljningensAndelar(p: { fore: number; sald: number; kopare: string; datum: string }): string {
  return `Du ägde ${procent.format(p.fore)} % och sålde ${procent.format(p.sald)} % till ${p.kopare} ${p.datum}`;
}

/** Ombildningens svar, pa en egen rad efter forsta agaren, eller null nar
 *  fragan inte stalls eller inte ar besvarad (beslutat av Kristoffer
 *  2026-12-27). */
export function ombildningsSvar(vy: Deklarationsvy): string | null {
  const b = vy.underlag.indata.bostad;
  return ombildningStalls(b.upplatelseform, b.nybyggd_vid_forvarv ?? null) ? jaNej(b.ombildning_fran_hyresratt) : null;
}

export function kortSvar(f: Deklarationsfraga, d: Deklaration, vy: Deklarationsvy): string | null {
  const { fakta } = vy;
  const bostad = vy.underlag.indata.bostad;
  const del = d.slag === "del" ? fakta.delforsaljningar.find((x) => x.id === d.id) : undefined;
  switch (f.nyckel) {
    case "tilltrade": {
      // Den som kopt in sig ser sitt eget kop: overlatelseavtalets datum och
      // vad hon betalade for andelen (docs/design.md, "Svaret under frågan").
      // Bostadens kopekontrakt ar en annan delagares kop.
      const perioder = vy.underlag.agarperioder;
      if (kopteInSig(perioder)) {
        const forsta = [...perioder].sort((a, b) => (a.fran < b.fran ? -1 : 1))[0];
        return parad(forsta.fran, kronor(forsta.inkopspris));
      }
      return parad(bostad.inkopsdatum || null, kronor(fakta.kopeskilling));
    }
    case "kopkostnader":
      return kronor(fakta.kopkostnader);
    case "forsta_agaren":
      return jaNej(bostad.nybyggd_vid_forvarv);
    case "andelar": {
      // I en delforsaljning hela forandringen: vad hon agde fore, vad hon
      // salde, till vem och vilken dag (docs/design.md, "Svaret under
      // frågan", Kristoffer 2026-12-23).
      if (d.slag === "del") {
        const salt = vy.delforsaljningar.get(d.id);
        const period = vy.underlag.agarperioder.find((p) => p.id === d.id);
        if (salt && period) {
          return delforsaljningensAndelar({
            fore: period.andel + salt.sald_andel,
            sald: salt.sald_andel,
            kopare: vy.kopare.get(d.id) ?? KOPAREN_UTAN_EPOST,
            datum: salt.datum,
          });
        }
      }
      return vy.andel === null ? null : `${procent.format(vy.andel)} %`;
    }
    case "datum_pris":
      return d.slag === "slut"
        ? parad(fakta.forsaljningsdatum, kronor(fakta.forsaljningspris))
        : parad(del?.datum ?? null, kronor(del?.forsaljningspris));
    case "utgifter":
      return kronor(d.slag === "slut" ? fakta.forsaljningsutgifter : del?.forsaljningsutgifter);
    case "samma_del":
      return vy.underlag.indata.projekt.some((p) => p.tidigare_gang_samma_del === true) ? "Ja" : "Nej";
    case "redan_deklarerad":
      return jaNej(del?.redan_deklarerad);
    case "arbete_fore_forsaljning":
      return jaNej(f.kvitto?.svar);
    case "kvitto":
      return f.kvittofraga?.raknasInte ? RAKNAS_INTE_MED : null;
    case "bidrag": {
      const svar = f.bidragsprojekt ?? [];
      if (svar.some((p) => p.bidrag === null)) return null;
      const summa = svar.reduce((s, p) => s + (p.bidrag ?? 0), 0);
      return summa > 0 ? `Ja · ${formateraKronor(summa)}` : "Nej";
    }
    case "skick": {
      const id = f.projekt?.id;
      if (d.slag === "del") return skick(del?.skick.find((s) => s.projekt_id === id)?.skick);
      const p = vy.underlag.indata.projekt.find((x) => x.id === id);
      const efter = skick(p?.skick_forsaljning);
      if (efter === null) return null;
      const fore = skick(p?.skick_forvarv);
      return fore === null ? efter : `${fore} → ${efter}`;
    }
  }
}
