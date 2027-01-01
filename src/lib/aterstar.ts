// Återstår: det som lagts in men inte ingar i talen (docs/design.md,
// Exportvyn: "redovisar varje krona som lagts in"). Ett stalle for raderna,
// deras namn och deras skal – exportvyn och PDF:en visar samma sak med samma
// ord. PDF:en saknade avsnittet helt till 2026-10-19, och det dokument som
// sparas i atta ar tego da om det som inte raknats med (produktspec 8: "Ett
// paket med ett tyst hål är värre än ett paket som säger var hålet finns").
//
// Ren modul utan databas, sa att den gar att anvanda i webblasaren dar PDF:en
// byggs.

import { avrunda, bostadensAndel, bostadensKostnad, rotForBelopp } from "@/doman/berakningar";
import type { AterstaendeKvitto, K6aExport } from "@/doman/export-k6a";
import type { Kostnad } from "@/doman/typer";
import { avgarForKvitto, avgarRader, rotAvgarRad } from "@/lib/kvittolista";

export const ATERSTAR_RUBRIK = "Återstår";

// Till 2026-11-16: "Det här har du lagt in, men det ingår inte i talen ovan."
// Raden om bostadsfragorna, som ar nagot hon inte lagt in, star sedan
// 2026-11-18 i ett band overst och inte har (BOSTADSFRAGOR_BESKED). Till
// 2026-11-24 slutade meningen pa "än" – ett lofte om rorelse som inte galler
// ett kvitto fore tilltradet (docs/design.md, "Ordet än är struket").
export const ATERSTAR_INLEDNING = "Det här ingår inte i talen ovan.";

/** Skalet under varje rad – samma ord i exportvyn och i PDF:en. */
export const ATERSTAR_ORSAK: Record<
  AterstaendeKvitto["orsak"] | "vantar_pa_fragor",
  string
> = {
  vantar_pa_fragor: "Väntar på frågor",
  utan_hog: "Inte sorterat än",
  utan_datum: "Saknar datum",
  utan_belopp: "Saknar belopp",
  fore_tilltradet: "Daterat före köpet",
  // docs/design.md, "Kvittodatum utanför innehavet", tabellen (2026-12-07).
  efter_forsaljningen_obesvarad: "Daterat efter försäljningen",
  efter_forsaljningen: "Arbetet gjordes efter försäljningen",
};

export interface Aterstarrad {
  /** Stabil nyckel for listor. */
  nyckel: string;
  namn: string;
  orsakKod: keyof typeof ATERSTAR_ORSAK;
  orsak: string;
  ar: number | null;
  /** Oren, eller null for ett utkast – inget belopp finns, och en nolla vore
   *  ett pahittat tal. For en kvittorad beloppet FORE avrakning: kvittots
   *  totalbelopp, eller den okopplade delens belopp fore ROT
   *  (beloppOchAvgar). */
  belopp: number | null;
  /** De dampade avgår-raderna under skalet, i kvittolistans ordning och
   *  lydelse (avgarRader i src/lib/kvittolista.ts). Tom nar ingenting
   *  avgar, och alltid tom for en hog. */
  avgar: string[];
  /** Kvittot raden galler, eller null for en hog. */
  kostnadId: string | null;
  /** Hogen raden galler, eller null for ett kvitto. */
  projektId: string | null;
}

/**
 * Ordet vid ett *Förs till*-tal som inte ar fardigt (docs/design.md, Exportvyn:
 * "Men dämpningen är ett ord som fattas"). Talet dampas nar nagot ligger under
 * Återstår eller bostadsfragorna saknas, och till 2026-11-24 var dampningen
 * det enda som sa det – en uppläsare hörde ett belopp som lät klart. Ordet star
 * i samma element som beloppet, sa att det lases med talet. Bandet och
 * Återstår sager varfor; ordet sager bara att.
 */
export const PRELIMINART = "Preliminärt";

/**
 * Om ordet PRELIMINART ska sta vid talen (docs/design.md, "Preliminärt följer
 * bara de skäl som kan ändra talen"). Ordet ar ett lofte om rorelse, sa det
 * foljer bara de skal under Återstår som kan andras av nagot hon gor: en hog
 * som vantar pa fragor, ett kvitto utan projekt, utan betaldatum, och ett
 * utkast. Ett kvitto daterat fore tilltradet kommer aldrig att raknas och
 * ger inte ordet. Ett kvitto markerat "Hör inte till bostaden" ar arkiverat
 * och ligger inte under Återstår alls.
 *
 * Samma villkor styr dampningen av talen (docs/design.md, "Dämpningen följer
 * samma villkor som ordet", 2026-11-24): fargen och ordet sager samma sak.
 * Till dess foljde dampningen varje rad under Återstår, och ett kvitto fore
 * tilltradet gav ett dampat tal utan ord – ett besked som bara bars av en
 * farg. Obesvarade bostadsfragor ger bada i vantelaget, dar det inte gar via
 * den har funktionen.
 *
 * En uttommande tabell over skalen, sa att ett nytt skal inte kan byggas utan
 * att nagon tar stallning till ordet.
 */
const KAN_ANDRA_TALEN: Record<AterstaendeKvitto["orsak"], boolean> = {
  utan_hog: true,
  utan_datum: true,
  utan_belopp: true,
  fore_tilltradet: false,
  // Obesvarat: ett ja i checklistan raknar kvittot. Nej ar ett svar.
  efter_forsaljningen_obesvarad: true,
  efter_forsaljningen: false,
};

/**
 * Skalen som svaret "Räkna inte med det" besvarar (CLAUDE.md, "Kvittona
 * efter försäljningen"). Ett kvitto med det svaret gor inte talen
 * preliminara – det ar ett aktivt val, och talen ar fardiga (docs/design.md,
 * beslutat av Kristoffer 2026-12-16). Det galler ocksa kvittot daterat
 * efter forsaljningen: checklistan fragar inte om ett bortvalt kvitto sedan
 * 2027-01-01, sa Klar och Preliminart stod samtidigt.
 */
export const BESVARAS_AV_RAKNAS_INTE: ReadonlySet<AterstaendeKvitto["orsak"]> = new Set([
  "utan_hog",
  "utan_datum",
  "utan_belopp",
  "efter_forsaljningen_obesvarad",
]);

/** Ett kvitto under Återstår som kan andra talen: inte ett skal som inte
 *  andrar dem, och inte ett som hon svarat "Räkna inte med det" pa. */
function kanAndraTalen(k: AterstaendeKvitto, raknasInte: ReadonlySet<string>): boolean {
  if (!KAN_ANDRA_TALEN[k.orsak]) return false;
  return !(BESVARAS_AV_RAKNAS_INTE.has(k.orsak) && raknasInte.has(k.kostnad_id));
}

/** Datumet pa ett kvitto fran fore den dag lasaren kopte in sig. */
export function foreLasarensKop(datum: string | null | undefined, fran: string | undefined): boolean {
  return fran !== undefined && typeof datum === "string" && datum < fran;
}

/**
 * Det under Återstår som kan andra LASARENS tal. Den som kopt in sig raknar
 * kvitton fran fore sitt kop med 0 %, och far inga fragor om dem (CLAUDE.md,
 * "Kvittona efter försäljningen"). Ett sadant kvitto kan bara andra hennes
 * tal genom troskeln: samma ar som kopet, nar det aret an sa lange ligger
 * under den. Till 2026-12-31 gjorde varje osorterat kvitto hos saljaren
 * hennes klara deklaration preliminar.
 */
export function aterstaendeForLasaren(
  ex: Pick<K6aExport, "oklassificerade_hogar" | "aterstaende_kvitton" | "ar_under_troskeln">,
  fran: string | undefined,
  kostnader: readonly Pick<Kostnad, "id" | "dokumentdatum">[],
): Pick<K6aExport, "oklassificerade_hogar" | "aterstaende_kvitton"> {
  if (fran === undefined) return ex;
  const kopar = Number(fran.slice(0, 4));
  const koparetUnderTroskeln = ex.ar_under_troskeln.some((a) => a.ar === kopar);
  const datum = new Map(kostnader.map((k) => [k.id, k.dokumentdatum]));
  return {
    oklassificerade_hogar: ex.oklassificerade_hogar.filter((h) => h.ar >= kopar),
    aterstaende_kvitton: ex.aterstaende_kvitton.filter((k) => {
      const d = datum.get(k.kostnad_id);
      if (!foreLasarensKop(d, fran)) return true;
      return koparetUnderTroskeln && Number(d!.slice(0, 4)) === kopar;
    }),
  };
}

/** raknasInte: kvittona med svaret "Räkna inte med det", per kostnad-id. */
export function arPreliminart(
  ex: Pick<K6aExport, "oklassificerade_hogar" | "aterstaende_kvitton">,
  raknasInte: ReadonlySet<string>,
): boolean {
  return ex.oklassificerade_hogar.length > 0 || ex.aterstaende_kvitton.some((k) => kanAndraTalen(k, raknasInte));
}

/** Ett skal som kan andra talen, med antalet kvitton eller projekt. */
export interface Paminnelse {
  skal: "vantar_pa_fragor" | AterstaendeKvitto["orsak"];
  antal: number;
}

/** Ordningen pa raderna (docs/design.md, "På översikten säger kortet också
 *  varför", tabellen). */
export const PAMINNELSE_ORDNING: Paminnelse["skal"][] = [
  "vantar_pa_fragor",
  "utan_belopp",
  "utan_datum",
  "utan_hog",
  "efter_forsaljningen_obesvarad",
];

/**
 * Varfor talen ar preliminara, ett skal i taget (docs/design.md, "På
 * översikten säger kortet också varför", 2026-12-15). Samma villkor som
 * arPreliminart: listan ar tom precis nar ordet inte star. Antalet ar
 * kvitton – eller projekt for en hog – inte rader under Återstår, eftersom
 * ett kvitto kan sta dar med flera delar.
 */
export function paminnelser(
  ex: Pick<K6aExport, "oklassificerade_hogar" | "aterstaende_kvitton">,
  raknasInte: ReadonlySet<string>,
): Paminnelse[] {
  const kvitton = new Map<Paminnelse["skal"], Set<string>>();
  for (const k of ex.aterstaende_kvitton) {
    if (!kanAndraTalen(k, raknasInte)) continue;
    const mangd = kvitton.get(k.orsak) ?? new Set<string>();
    mangd.add(k.kostnad_id);
    kvitton.set(k.orsak, mangd);
  }
  const antal = (skal: Paminnelse["skal"]) =>
    skal === "vantar_pa_fragor"
      ? new Set(ex.oklassificerade_hogar.map((h) => h.projekt_id)).size
      : (kvitton.get(skal)?.size ?? 0);
  const ut = PAMINNELSE_ORDNING.map((skal) => ({ skal, antal: antal(skal) })).filter((p) => p.antal > 0);
  // Ett nytt skal som kan andra talen men saknar plats i ordningen vore ett
  // ord utan rad – stoppas har i stallet for att tiga.
  for (const orsak of kvitton.keys()) {
    if (!PAMINNELSE_ORDNING.includes(orsak)) throw new Error(`Skälet ${orsak} saknar en påminnelse`);
  }
  return ut;
}

/** Radens lydelse, ordagrant ur docs/design.md. */
export const PAMINNELSE_TEXT: Record<Paminnelse["skal"], { ett: string; flera: string } | null> = {
  vantar_pa_fragor: {
    ett: "1 arbete väntar på frågor och räknas inte",
    flera: "{n} arbeten väntar på frågor och räknas inte",
  },
  utan_belopp: {
    ett: "1 kvitto saknar belopp och räknas inte",
    flera: "{n} kvitton saknar belopp och räknas inte",
  },
  utan_datum: {
    ett: "1 kvitto saknar datum och räknas inte",
    flera: "{n} kvitton saknar datum och räknas inte",
  },
  utan_hog: {
    ett: "1 kvitto är inte sorterat och räknas inte",
    flera: "{n} kvitton är inte sorterade och räknas inte",
  },
  efter_forsaljningen_obesvarad: {
    ett: "1 kvitto daterat efter försäljningen väntar på ditt svar",
    flera: "{n} kvitton daterade efter försäljningen väntar på ditt svar",
  },
  // Kan inte andra talen (KAN_ANDRA_TALEN) och far darfor ingen rad.
  fore_tilltradet: null,
  efter_forsaljningen: null,
};

export function paminnelseText(p: Paminnelse): string {
  const text = PAMINNELSE_TEXT[p.skal];
  if (!text) throw new Error(`Skälet ${p.skal} har ingen påminnelse`);
  return p.antal === 1 ? text.ett : text.flera.replace("{n}", String(p.antal));
}

/** Lanken efter raderna. */
export const PAMINNELSE_VISA = "Visa";

/**
 * Bandet overst i underlaget nar bostadsfragorna ar obesvarade (docs/design.md,
 * Exportvyn: "Beskedet står i ett band överst, inte under Återstår") –
 * ordagrant. Rubriken heter som fragan den leder till och som raden i
 * Forvarvet, "första ägaren" (docs/design.md, "Bandet och frågan ska heta
 * samma sak", 2026-11-24); till dess sa den "bostaden var nybyggd", den
 * lydelse vi valt bort. Underlaget vantar pa ett svar; det har inte misslyckats, och
 * bandet namnger det som fattas. Det ar ett band, inte en spärr: raderna
 * visas anda.
 */
export const BOSTADSFRAGOR_BESKED = {
  rubrik: "Vi vet inte om du var första ägaren av bostaden",
  rad: "Svaret avgör om reparationer räknas med.",
  lank: "Svara på frågan",
} as const;

/** Ett kvittos namn i listan: anteckningen, annars leverantoren. */
export function kvittonamn(k: {
  anteckning: string | null;
  leverantor: string | null;
}): string {
  return k.anteckning?.trim() || k.leverantor?.trim() || "Kvitto";
}

/**
 * Raderna i Återstår, i arsordning (docs/design.md, "Kvittoraderna under
 * Återstår står i årsordning"): listan visar ett ar per rad och sorteras pa
 * det, sa att talet och ordningen kommer ur samma kalla. Till 2026-11-20 stod
 * kvittoraderna i den ordning de lades in, med aret bredvid – 2025, 2019, 2024
 * under varandra. Inom ett ar star hogar fore kvitton och kvitton i
 * inlaggningsordning, som forut; rader utan ar (utan betaldatum, utkast)
 * star sist.
 */
export function aterstarRader(
  ex: Pick<K6aExport, "oklassificerade_hogar" | "aterstaende_kvitton">,
  kvittonamnFor: (kostnadId: string) => string,
  /** Hogens namn. En hog som annu inte fatt ett heter som i fas 1
   *  (projektnamnKarta i src/doman/genomgang.ts) – obligatorisk, sa att ingen
   *  anropare skriver ut det tomma namnet rakt av. */
  hognamnFor: (projektId: string) => string,
  /** Kvittot bakom en kvittorad, for beloppet fore avrakning och dess
   *  avgår-rader (beloppOchAvgar). Obligatorisk, av samma skal som
   *  namnet: utan den visar raden det avraknade beloppet utan att saga
   *  varfor det skiljer sig fran kvittot (docs/design.md, "Nettot under
   *  Återstår"). Modulen ror ingen databas – anroparen slar upp. */
  kostnadFor: (kostnadId: string) => Kostnad | undefined,
): Aterstarrad[] {
  const rader: Aterstarrad[] = [
    ...ex.oklassificerade_hogar.map((h) => ({
      // Projektets id, inte namnet: tva namnlosa hogar fran samma ar fick
      // forut samma nyckel ("hog--2025"), och React aterstallde fel rad.
      nyckel: `hog-${h.projekt_id}-${h.ar}`,
      namn: hognamnFor(h.projekt_id),
      orsakKod: "vantar_pa_fragor" as const,
      orsak: ATERSTAR_ORSAK.vantar_pa_fragor,
      ar: h.ar,
      belopp: h.belopp_brutto,
      avgar: [],
      kostnadId: null,
      projektId: h.projekt_id,
    })),
    ...ex.aterstaende_kvitton.map((k) => ({
      nyckel: `kvitto-${k.kostnad_id}`,
      namn: kvittonamnFor(k.kostnad_id),
      orsakKod: k.orsak,
      orsak: ATERSTAR_ORSAK[k.orsak],
      ar: k.ar,
      ...beloppOchAvgar(k, kostnadFor(k.kostnad_id)),
      kostnadId: k.kostnad_id,
      projektId: null,
    })),
  ];
  // Stabil sortering: lika ar behaller ordningen ovan.
  return rader.sort((a, b) => Number(a.ar === null) - Number(b.ar === null) || (a.ar ?? 0) - (b.ar ?? 0));
}

/**
 * Beloppet och avgår-raderna for en kvittorad under Återstår (docs/design.md,
 * "Nettot under Återstår", 2026-11-26). Till dess visade raden det avraknade
 * beloppet – 43 807,50 kr for ett kvitto som pa kvittolistan star som
 * 50 287,50 kr med "varav ROT 6 480 kr, avgår" – utan nagon rad som sa varfor
 * de skiljer sig.
 *
 * Tva fall:
 *
 * - Hela kvittot star har (utan betaldatum, fore tilltradet, eller utan
 *   projekt helt och hallet): kvittots totalbelopp och samma rader som
 *   kvittolistan, avgarForKvitto – ROT, privat del och "… räknas med".
 *   Ingen "räknas med" for ett kvitto daterat fore tilltradet: det raknas
 *   aldrig.
 * - Bara en del av kvittot saknar projekt (resten ligger i ett): den delens
 *   belopp fore ROT och dess andel av ROT, samma form som projektlistans
 *   kvittorader visar en del av ett kvitto. Ingen "räknas med"-rad – den
 *   raden ar kvittots, och samma lydelse med en dels tal vore varre an ingen
 *   rad (docs/design.md, Listrader, "Projektsidan är en egen fråga").
 *
 * Ett utkast har inget belopp och inga rader. Saknas kvittot i uppslaget
 * star det avraknade beloppet kvar, utan rader – ett tal hellre an inget.
 */
/** Skal dar hela kvittot ar utanfor underlaget: ingen "räknas med"-rad. */
const RAKNAS_ALDRIG_UTAN_SVAR = new Set<AterstaendeKvitto["orsak"]>([
  "fore_tilltradet",
  "efter_forsaljningen",
  "efter_forsaljningen_obesvarad",
]);

function beloppOchAvgar(
  k: AterstaendeKvitto,
  kostnad: Kostnad | undefined,
): { belopp: number | null; avgar: string[] } {
  if (k.belopp_brutto === null) return { belopp: null, avgar: [] };
  if (!kostnad || kostnad.totalbelopp === null) return { belopp: k.belopp_brutto, avgar: [] };
  // Samma funktion som domanen raknade beloppet med (export-k6a.ts): ar
  // ingenting kopplat ar talen identiska, och raden galler hela kvittot.
  if (k.orsak === "utan_hog" && k.belopp_brutto !== bostadensKostnad(kostnad)) {
    const del = avrunda(okopplatForeAvrakning(kostnad));
    const rot = rotAvgarRad(rotForBelopp(kostnad, del));
    return { belopp: del, avgar: rot ? [rot] : [] };
  }
  // Ett kvitto fore tilltradet raknas aldrig: ROT och privat del star kvar,
  // men ingen "räknas med" (avgarForKvitto, raknasAldrig).
  return {
    belopp: kostnad.totalbelopp,
    avgar: avgarRader(avgarForKvitto(kostnad, RAKNAS_ALDRIG_UTAN_SVAR.has(k.orsak))),
  };
}

/** Den del av kvittots bostadsdel som inte ar fordelad pa nagot projekt,
 *  fore ROT – radernas belopp ganger det som ar kvar av bostadens andel nar
 *  projektens andelar dragits fran. */
function okopplatForeAvrakning(kostnad: Kostnad): number {
  let summa = 0;
  for (const rad of kostnad.rader) {
    const iProjekt = rad.fordelningar.reduce((s, f) => (!f.privat && f.projekt_id ? s + f.andel : s), 0);
    summa += rad.belopp * Math.max(0, bostadensAndel(rad) - iProjekt);
  }
  return summa;
}

/** Raden pa PDF:ens forsattssida som pekar till Återstår – PDF:en har inte
 *  exportvyns dampade summor, sa signalen att talen ar ofullstandiga maste
 *  sta i ord, forst i dokumentet. */
export const ATERSTAR_HANVISNING =
  "Det finns kostnader som inte ingår i talen. De står under Återstår, efter sammanställningen.";
