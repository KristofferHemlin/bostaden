// Bygger K6A-sammanstallningen (hjalpblankett SKV 2197). Faltlistan ar last i
// docs/k6a-faltlista.md. PDF-genereringen byggs i steg 9 – denna modul producerar
// datastrukturen och de tva talen (ruta 4 och ruta 5).
//
// Beraknar via fragetradet (produktspec 4.1-4.2, CLAUDE.md, src/doman/
// atgardsberakning.ts). En atgard (projekt) grupperas per kalenderar (ur
// betaldatum) till en "cell" – en rad i exporten.
//
// Fragetradets uppdelning (steg 2) gors INTE per cell utan per kostnad, over
// hela projektet: merkostnaden ar ett tal for projektet och fordelas
// proportionellt over projektets kostnader (CLAUDE.md, steg 2). Uppmatt
// 2026-10-18: nar uppdelningen kordes per cell drogs hela merkostnaden av en
// gang per ar, och ett fonsterbyte med kvitton i tva ar fick 24 000 kr till
// ruta 4 dar anvandaren angett 12 000.

import {
  arUtkast,
  avrunda,
  beloppForKostnad,
  bidragForKostnad,
  individuelltBelopp,
  inlagtForKostnad,
  kalenderAr,
  kostnadensAr,
  reduktionsfaktor,
} from "./berakningar";
import {
  avrundaReparationUppat,
  bakreGransAr,
  merkostnadBehoverBekraftas,
  projektetsBelopp,
  dateratForeTilltradet,
  delaProjektetIKategorier,
  innanforBakreGrans,
  tillampaSkickfaktor,
  tillampaTidsgranser,
  troskelprovaArspostar,
  type KategoriUppdelning,
  type NollOrsak,
} from "./atgardsberakning";
import { slaUppRegelparameter } from "./regelparameter";
import {
  andelPaDatum,
  egetForvarvsdatum,
  harPerioder,
  salAvAndelEfter,
  varningEgetSkickSaknas,
  type Agarperiod,
} from "./agarperioder";
import { SAMMA_DEL_SKAL, sammaDelStatus, type SammaDelStatus } from "./samma-del";
import {
  bakreGransForklaring,
  FORSAKRING_HELA_KOSTNADEN,
  MERKOSTNAD_TAK_SIDA2,
  merkostnadUpplysning,
  reparationsfonsterForklaring,
  troskelForklaring,
} from "./regeltext";
import type {
  Bostad,
  Kostnad,
  Medlemskap,
  Projekt,
  Regelparameter,
} from "./typer";

export interface K6aExportrad {
  sida: 1 | 2;
  atgard: string;
  /** Atgardens projekt-id – namnet ar inte unikt. Valfritt sa att rader
   *  byggda for hand (prov, PDF) inte behover det. */
  projekt_id?: string;
  ar: number;
  /** Oren, efter ROT/forsakring, tidsgranser och troskel – fore agarandel,
   *  fore skickfaktor pa sida 2. 0 om nagon grind faller. Radens BIDRAG: det
   *  ar detta som avgor om raden far bilagor i bilagepaketet och vad sida 1
   *  summerar till. Det ar inte vad atgarden kostade – se kostnad_brutto. */
  belopp_brutto: number;
  /** Oren, efter ROT/forsakring men FORE tidsgranser och troskel: vad
   *  atgarden kostade (sida 1: grundforbattringsdelen, sida 2:
   *  reparationsunderlaget). Star kvar nar en grind faller (docs/design.md,
   *  Skarmuppbyggnad: "En kolumn visar vad den heter") – nollan hor till
   *  den avdragsgilla delen, aldrig till beloppet. */
  kostnad_brutto: number;
  belopp_individuellt: number;
  /** Sida 2: efter skickfaktorn, avrundad uppat; null fore forsaljningen.
   *  Sida 1: bidraget – en grundforbattring raknas helt eller inte alls. */
  avdragsgill_del_brutto: number | null;
  avdragsgill_del_individuellt: number | null;
  /** Kostnader som bidrog, for bilage-PDF:ns ordning. */
  kostnad_ider: string[];
  varningar: string[];
  /** Forklaringen till varfor raden visar 0 kr (docs/design.md, Exportvyn),
   *  eller null nar raden har ett belopp. Fyra olika regler ger noll och de
   *  betyder helt olika saker – aldrig bara en tom nolla. */
  forklaring: string | null;
  /** Bara nar lasaren har agarperioder (src/doman/agarperioder.ts): andelen
   *  hon agde pa kvittots datum, den hon ager nu, och den raden raknas med –
   *  "du ägde 100 %, äger 50 % nu → 50 %". Null utan perioder, och nar
   *  radens kvitton har olika andelar. */
  andel_pa_kvittot: { agd: number; nu: number; raknad: number } | null;
  /** Alla radens kvitton ar fran fore lasarens tilltrade: de ingar i priset
   *  hon betalade for sin andel och raknas med 0 kr. Alltid falskt utan
   *  agarperioder. */
  fore_din_tid: boolean;
}

/** En rad dar lasaren agde mer pa kvittots datum an hon ager nu: delen hon
 *  salt horde till den forsaljningen, resten drar hon av nu. */
export interface KvarFranTidigare {
  atgard: string;
  ar: number;
  /** Oren: vad atgarden kostade, hela bostaden (kostnad_brutto). */
  kostnad: number;
  agd_procent: number;
  nu_procent: number;
  /** Procentenheter av bostaden hon salde mellan kvittot och nu. */
  sald_andel_procent: number;
  /** Aret hon salde andelen. */
  sald_ar: number;
  /** Oren: det hon drar av nu for raden – radens individuella tal. */
  kvar: number;
}

/**
 * Talet i kolumnen "Belopp" – samma pa skarmen och i PDF:en, och samma pa
 * bada sidorna, sa att de aldrig sager olika. Det ar vad atgarden kostade,
 * aven nar den fallit bort: nollan hor till "Avdragsgill del" (docs/design.md,
 * Skarmuppbyggnad: "En kolumn visar vad den heter", "Båda sidorna har samma
 * två kolumner").
 */
export function beloppIKolumnen(
  rad: Pick<K6aExportrad, "kostnad_brutto">,
): number {
  return rad.kostnad_brutto;
}

export interface K6aSida {
  rader: K6aExportrad[];
  summa_brutto: number;
  summa_individuellt: number;
}

/** En hog som grupperats men inte klassificerats (atgardstyp = null). Hor inte
 *  hemma pa nagon av de tva sidorna, men far aldrig utelamnas tyst – da undrar
 *  man varfor summan ar lag. Visas i en egen lista med sitt belopp. */
export interface OklassificeradHog {
  /** Hogens projekt – for namnet och for en nyckel som ar unik aven nar
   *  namnet ar tomt (src/lib/aterstar.ts). */
  projekt_id: string;
  namn: string;
  ar: number;
  /** Oren, efter ROT/forsakring, fore agarandel. Samma bidrag som en klassificerad hog. */
  belopp_brutto: number;
}

/** Ett kvitto, eller en del av ett, som inte star pa nagon sida och inte
 *  ligger i en oklassificerad hog. "utan_hog": inlagt men inte (helt) kopplat
 *  till en hog – det okopplade beloppet aterstar. "utan_betaldatum": hor inte
 *  till nagot ar och kan darfor inte sta pa sidorna, hog eller inte.
 *  "utan_belopp": ett utkast som inte ar tomt – ett fotat kvitto som inte
 *  fyllts i, eller det hon skrev utan bilaga (docs/design.md, Skarmuppbyggnad:
 *  "Ett utkast med en bilaga ar pengar i arkivet och ska synas i Återstår",
 *  och "Ett utkast utan bilaga är fortfarande ett utkast"). "fore_tilltradet": kvittot ar
 *  daterat fore tilltradet och raknas aldrig med (CLAUDE.md, steg 3) – hela
 *  beloppet star har, oavsett hog, sa att det aldrig utelamnas tyst. */
export type AterstaendeKvitto =
  | {
      kostnad_id: string;
      /** Betaldatumets ar; null for "utan_betaldatum" (och for ett kvitto
       *  fore tilltradet som saknar betaldatum). */
      ar: number | null;
      /** Oren, utan privat del och efter ROT/forsakring – samma matt som
       *  Totalt inlagt (inlagtForKostnad). */
      belopp_brutto: number;
      orsak: "utan_hog" | "utan_betaldatum" | "fore_tilltradet";
    }
  | {
      kostnad_id: string;
      ar: null;
      /** Inget belopp finns. null och aldrig 0: en summa over listan ska
       *  behova ta stallning till raden, inte rakna den som noll. */
      belopp_brutto: null;
      orsak: "utan_belopp";
    };

export interface K6aExport {
  /** Forsaljningsdatum ("YYYY-MM-DD"), eller null nar bostaden inte ar sald an. */
  genererad_for_datum: string | null;
  /** Falskt nar bostaden inte ar sald: sida 2 saknar da avdragsgill del. */
  sald: boolean;
  /** Andelen underlaget multiplicerades med, eller null nar det inte
   *  multiplicerades – de individuella beloppen ar da hela bostadens. */
  agarandel_procent: number | null;
  delagarvariant: "egen" | "gemensam_med_andel";
  sida1: K6aSida;
  sida2: K6aSida;
  ruta4_brutto: number;
  ruta4_individuellt: number;
  ruta5_brutto: number;
  ruta5_individuellt: number;
  /** Hogar som fortfarande behover klassificeras (fas 2). Tom nar allt ar gjort. */
  oklassificerade_hogar: OklassificeradHog[];
  /** Kvitton som inte star pa sidorna och inte ligger i en oklassificerad hog
   *  (docs/design.md, Exportvyn: "redovisar varje krona som lagts in"). Sida 1,
   *  sida 2, oklassificerade_hogar och den har listan tacker tillsammans hela
   *  Totalt inlagt. */
  aterstaende_kvitton: AterstaendeKvitto[];
  /** Det som gor underlaget ofullstandigt och inte syns nagon annanstans –
   *  varken pa en egen rad eller i Återstår. I dag: en merkostnad som saknas.
   *  Visas overst i exportvyn och pa PDF:ens forsattssida (produktspec 8:
   *  "Ett paket med ett tyst hål är värre än ett paket som säger var hålet
   *  finns"). En varning som hor till en rad star pa raden; en hog som vantar
   *  pa fragor star i oklassificerade_hogar. Samma information star aldrig
   *  tva ganger (docs/design.md). */
  varningar: string[];
  /** Fragan om samma del av bostaden gjorts om (CLAUDE.md, steg 3): projekten
   *  som har ett reparationsunderlag kvar efter steg 3, raknat utan
   *  markeringen. Tom fore forsaljningen – fragan stalls forst da. */
  samma_del_kandidater: string[];
  samma_del: SammaDelStatus;
  /** Ar som hade nagot att prova men foll under troskeln i steg 4, med det
   *  troskelbelopp som provades. Ett ar utan nagot kvar efter steg 3 ar inte
   *  med – det foll inte pa troskeln. Lases av beskedet fore ett sparande
   *  (src/doman/underlagsandring.ts): ett ar som vander ar en orsak som inte
   *  syns i de kvitton som andringen ror. */
  ar_under_troskeln: { ar: number; troskelbelopp: number }[];
  /** Ar som provades och klarade troskeln i steg 4. Tillsammans med
   *  ar_under_troskeln: ett ar som byter lista mellan tva berakningar har
   *  vant, at ena eller andra hallet. */
  ar_over_troskeln: number[];
  /** Sant nar lasarens agarperioder styr de individuella talen. */
  agarperioder_aktiva: boolean;
  /** Kortet "Kvar att dra av från tiden innan du sålde en andel". Tom utan
   *  agarperioder och for den som aldrig salt nagot. */
  kvar_fran_tidigare: KvarFranTidigare[];
  /** Oren, summan av kvar_fran_tidigare[].kvar. */
  kvar_fran_tidigare_summa: number;
}

/** Texten nar sammanstallningen vantar pa bostadsfragorna – samma pa skarmen
 *  och som skal till att ingen PDF skapas. */
// Lydelsen namnger det som fattas, aldrig att nagot misslyckades
// (docs/design.md, Exportvyn: "Sammanställningen går inte att göra" används
// inte). Samma ord som raden i Återstår (src/lib/aterstar.ts).
export const VANTAR_PA_BOSTADSFRAGOR_TEXT =
  "Vi vet inte om du var första ägaren av bostaden. Svaret avgör om reparationer räknas med.";

/**
 * Kastas nar bostadsfragorna ar obesvarade och nagot klassificerat finns att
 * rakna pa. Da sammanstalls INGENTING – varken sida 1 eller sida 2. Svaret
 * avgor om reparationerna raknas, och darmed ocksa om ett ar passerar
 * troskeln (CLAUDE.md, steg 3), sa aven sida 1 beror av det. En summa som gar
 * att lasa ar ett lofte om att den ar komplett, aven nar den ar for lag.
 *
 * Ett fel och inte ett tomt resultat, sa att ingen anropare kan rakna med
 * nollor av misstag: skarmen och PDF:en maste bada fanga det uttryckligen.
 */
export class VantarPaBostadsfragor extends Error {
  constructor() {
    super(VANTAR_PA_BOSTADSFRAGOR_TEXT);
    this.name = "VantarPaBostadsfragor";
  }
}

/**
 * Agarandelen som nadde berakningen ar inte en giltig andel. Noll ar ogiltigt
 * (CLAUDE.md, "Andelen ar null tills den besvarats"): Number(null) ar 0, sa
 * ett 0 har betyder att en obesvarad andel lasts som ett tal. Berakningen
 * avbryter hellre an att ge ett underlag pa 0 kr – en nolla i ett
 * deklarationsunderlag ser ut som ett svar.
 */
export class OgiltigAgarandel extends Error {
  constructor(agarandel: number) {
    super(`Ägarandelen ${agarandel} går inte att räkna med.`);
    this.name = "OgiltigAgarandel";
  }
}

export interface K6aIndata {
  bostad: Bostad;
  medlemskap: Medlemskap;
  projekt: Projekt[];
  kostnader: Kostnad[];
  /** Id for utkasten som inte ar tomma (src/lib/tomt-utkast.ts) – samma
   *  urval som kvittolistan. Avgor vilka utkast som star i Återstår: ett med
   *  bilaga, och ett utan bilaga men med det hon skrivit. Bara ett helt tomt
   *  utkast ar ingenting. Obligatoriskt, sa att ingen anropare kan glomma det
   *  och tappa utkasten i tysthet. */
  utkast_som_inte_ar_tomma: readonly string[];
  regelparametrar: Regelparameter[];
  /** Lasarens agarperioder (src/doman/agarperioder.ts). Utelamnade eller
   *  tomma: samma andel hela tiden, exakt som forut. Galler bara nar
   *  agarandelen ar angiven. */
  agarperioder?: Agarperiod[];
  /** Skicket vid lasarens EGET forvarv, per projekt-id (0-5). Bara for den
   *  som kopt in sig efter tilltradet (egetForvarvsdatum); for alla andra
   *  ignoreras det och projektets skick_forvarv galler, som forut. */
  eget_skick_forvarv?: Readonly<Record<string, number>>;
  /** Skicket den dag lasaren salde en andel, per delforsaljningens datum och
   *  projekt-id (0-5). Bara delforsaljningen laser det
   *  (src/doman/delforsaljning.ts); underlaget for slutforsaljningen anvander
   *  projektets skick_forsaljning. */
  skick_vid_delforsaljning?: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

/** En kostnads bidrag till ett projekt – enheten som steg 2 delar upp. */
interface Bidrag {
  kostnad: Kostnad;
  projekt: Projekt;
  ar: number;
  /** rad.belopp * andel, FORE ROT/forsakring. */
  rabelopp: number;
  /** Efter ROT/forsakring (bidragForKostnad). */
  avdragsgrundande: number;
  /** Steg 3: kvittot ar daterat fore tilltradet. */
  foreTilltradet: boolean;
  /** Andelen lasaren agde pa kvittots datum, i procent. Null utan
   *  agarperioder. */
  agd: number | null;
  /** Kvittots datum: dokumentdatum, annars betaldatum. */
  datum: string;
}

/** Ett (projekt, kalenderar) – en rad i exporten. */
interface Cell {
  projekt: Projekt;
  ar: number;
  /** Summan av rad.belopp * andel, FORE ROT/forsakring. */
  totalbelopp: number;
  /** Summan efter ROT/forsakring (bidragForKostnad). */
  avdragsgrundande: number;
  /** Summan av kostnadernas uppdelning i steg 2. Nollor for en hog som
   *  annu inte klassificerats. */
  uppdelning: KategoriUppdelning;
  kostnadIder: Set<string>;
  /** Med agarperioder: uppdelningen viktad med den andel varje kvitto raknas
   *  med for lasaren (0..1). */
  viktad: { grund: number; rep: number };
  /** Andelarna lasaren agde pa radens kvittons datum. */
  agda: Set<number>;
  /** Det senaste kvittodatumet i cellen, for att hitta forsaljningen av en
   *  andel som kom efter. */
  senasteDatum: string;
}

interface CellSplit {
  cell: Cell;
  /** Efter tidsgranserna (steg 3) och, nar steg 4 kort, troskeln. */
  uppdelning: KategoriUppdelning;
  /** Fragetradets uppdelning fore varje grind (steg 2) – vad atgarden
   *  kostade, oavsett om den sedan faller bort. */
  foreBortfall: KategoriUppdelning;
  /** Reparationsunderlaget efter steg 3 men UTAN markeringen av en tidigare
   *  gang av samma del – urvalet for fragan om samma del (src/doman/samma-del.ts). */
  reparationForeSammaDel: number;
}

/** Forklaringstexterna till en 0-kr-rad (docs/design.md, Exportvyn). Tva av
 *  dem namner en grans ur domanreglerna – troskelbeloppet och tidsfonstret for
 *  reparationer – och far talet ur regelparametern, samma varde som
 *  berakningen anvande for raden (src/doman/regeltext.ts). */
const FASTA_NOLLFORKLARINGAR = {
  skicket_forbattrades_inte:
    "Det du bytte ut var i samma eller sämre skick vid försäljningen än vid förvärvet.",
  nybyggd_vid_forvarv:
    // Hart mellanslag i "räknas inte": negationen star aldrig ensam, och
    // utan det haller orden ihop bara av en slump (docs/design.md,
    // "Nybyggd-förklaringen håller ihop av en slump").
    "Allt var nytt vid tillträdet, så reparationer räknas\u00a0inte.",
  tidigare_gang_samma_del: SAMMA_DEL_SKAL,
} as const;

export function byggK6aExport(indata: K6aIndata): K6aExport {
  const { bostad, medlemskap, projekt, kostnader, regelparametrar } = indata;

  // 6. Agarandelen tillampas sist, men provas forst: en ogiltig andel ska
  //    avbryta innan nagot raknats, inte ge nollor i varje rad. null betyder
  //    att underlaget inte multipliceras – aldrig noll, aldrig en gissning.
  const agarandel = medlemskap.agarandel;
  if (agarandel !== null && !(agarandel > 0 && agarandel <= 100)) {
    throw new OgiltigAgarandel(agarandel);
  }
  const individuellt = (belopp: number): number =>
    agarandel === null ? belopp : individuelltBelopp(belopp, agarandel);
  // Agarperioderna (src/doman/agarperioder.ts) galler bara med en angiven
  // andel – utan den multipliceras ingenting, precis som forut.
  const perioder =
    agarandel !== null && harPerioder(indata.agarperioder) ? indata.agarperioder : null;
  /** Den andel ett kvitto raknas med for lasaren, 0..1. */
  const faktor = (agd: number | null): number =>
    agd === null || agarandel === null ? 1 : Math.min(agd, agarandel) / 100;
  // Den som kopt in sig efter tilltradet raknar sin skickfaktor fran skicket
  // den dag hon kopte, inte fran bostadens forsta tilltrade (CLAUDE.md,
  // "Delägare som fick sina andelar vid olika tillfällen"). Null for alla
  // andra – ocksa for den som salde en andel – och da galler projektets
  // skick_forvarv, exakt som forut.
  const egetForvarv = perioder === null ? null : egetForvarvsdatum(perioder);

  // Berakningsreglerna ar identiska for bostadsratt och fastighet (produktspec
  // 4.9) – enda undantaget ar den bakre gransen for grundforbattringar, som
  // slas upp per upplatelseform via innanforBakreGrans. upplatelseform styr
  // dessutom bara blankettnamnet (K5/K6) i exportvyn, aldrig nagot harinne.
  //
  // Sidan gar alltid att oppna, aven innan bostaden ar sald (docs/design.md,
  // Exportvyn). Utan forsaljningsdatum raknas sida 1 ut med den avdragsgilla
  // delen, medan sida 2 visar sina rader utan, eftersom femarsfonstret och
  // skickfaktorn bada utgar fran forsaljningen. Sida 1 ar dock inte slutgiltig:
  // fonstret hoppas over har, men troskeln provas anda pa bada slagen
  // tillsammans. Faller en reparation ur fonstret nar forsaljningen registreras
  // kan aret hamna under troskeln och ta grundforbattringen med sig.
  const sald = bostad.forsaljningsdatum !== null;
  const forsaljningsAr = bostad.forsaljningsdatum
    ? kalenderAr(bostad.forsaljningsdatum)
    : null;
  const fonsterAr =
    bostad.forsaljningsdatum !== null
      ? slaUppRegelparameter(
          regelparametrar,
          "reparationsfonster_ar",
          bostad.forsaljningsdatum,
        )
      : null;
  const varningar: string[] = [];

  // Troskelbeloppet per kalenderar, som det provades i steg 4 – forklaringen
  // till en rad som foll pa troskeln ska namna exakt det beloppet.
  const troskelPerAr = new Map<number, number>();
  const nollforklaring = (orsak: NollOrsak, ar: number): string => {
    switch (orsak) {
      case "troskel": {
        const belopp = troskelPerAr.get(ar);
        if (belopp === undefined) {
          throw new Error(`Tröskeln för ${ar} har inte prövats.`);
        }
        return troskelForklaring(belopp);
      }
      case "bakre_grans":
        return bakreGransForklaring(
          bakreGransAr(regelparametrar, bostad.upplatelseform, `${ar}-12-31`),
          bostad.upplatelseform,
        );
      case "femarsfonster":
        if (fonsterAr === null) {
          throw new Error("Tidsfönstret saknas utan försäljningsdatum.");
        }
        return reparationsfonsterForklaring(fonsterAr);
      default:
        return FASTA_NOLLFORKLARINGAR[orsak];
    }
  };

  // 1. Varje kostnads bidrag till varje projekt, med kalenderaret ur
  //    betaldatum. Bade rart (oreducerat) och avdragsgrundande (efter
  //    ROT/forsakring) belopp – reduktionsfaktorn tillampas per kostnad.
  const bidrag: Bidrag[] = [];
  for (const kostnad of kostnader) {
    if (kostnad.arkiverad) continue;
    const ar = kostnadensAr(kostnad);
    if (ar === null) continue;
    const foreTilltradet = dateratForeTilltradet(
      kostnad.dokumentdatum,
      bostad.tilltradesdatum,
    );
    const datum = kostnad.dokumentdatum ?? kostnad.betaldatum!;
    const agd = perioder ? andelPaDatum(perioder, datum) : null;
    for (const p of projekt) {
      const rabelopp = beloppForKostnad(kostnad, p.id);
      if (rabelopp === 0) continue;
      bidrag.push({
        kostnad,
        projekt: p,
        ar,
        rabelopp,
        avdragsgrundande: bidragForKostnad(kostnad, p.id),
        foreTilltradet,
        agd,
        datum,
      });
    }
  }

  //    Steg 2 per projekt, over ALLA projektets kostnader och ar: merkostnaden
  //    fordelas proportionellt mot bruttot och summerar till exakt det
  //    anvandaren svarat (CLAUDE.md, steg 2). Kvitton fore tilltradet ar med i fordelningen –
  //    steg 2 gar fore steg 3 – och far sin del nollad nedan.
  const uppdelningPer = new Map<Bidrag, KategoriUppdelning>();
  for (const p of projekt) {
    if (p.atgardstyp === null) continue;
    const poster = bidrag
      .filter((b) => b.projekt === p)
      .map((b) => ({
        id: b,
        // Bruttot till just det har projektet: utan privat del och utan en
        // annan atgards del av raden, men fore ROT (CLAUDE.md, steg 2).
        bas: b.rabelopp,
        avdragsgrundande: b.avdragsgrundande,
        reduktionsfaktor: reduktionsfaktor(b.kostnad),
      }));
    const delat = delaProjektetIKategorier(
      {
        atgardstyp: p.atgardstyp,
        battre_kvalitet: p.battre_kvalitet,
        merkostnad: p.merkostnad,
      },
      poster,
    );
    for (const [b, u] of delat) uppdelningPer.set(b, u);
  }

  //    Celler: en per (projekt, ar). Tilltradesgransen (CLAUDE.md, steg 3)
  //    provas har, per kvitto: ett kvitto daterat fore tilltradet far BADA
  //    delarna 0, och att det aldrig bidrar till en cell ar exakt det – innan
  //    tidsgranserna och framfor allt innan troskeln i steg 4. Ett belopp som
  //    aldrig var avdragsgillt far inte lyfta aret over troskeln. Det gar inte
  //    att gora per cell: en cell kan blanda kvitton fran fore och efter
  //    tilltradet, och gransen galler kvittot. Kvittot redovisas i Återstår.
  const celler = new Map<string, Cell>();
  for (const b of bidrag) {
    if (b.foreTilltradet) continue;
    const nyckel = `${b.projekt.id}|${b.ar}`;
    const cell =
      celler.get(nyckel) ??
      ({
        projekt: b.projekt,
        ar: b.ar,
        totalbelopp: 0,
        avdragsgrundande: 0,
        uppdelning: { grundforbattringsdel: 0, reparationsunderlag: 0 },
        kostnadIder: new Set(),
        viktad: { grund: 0, rep: 0 },
        agda: new Set(),
        senasteDatum: b.datum,
      } satisfies Cell);
    cell.totalbelopp += b.rabelopp;
    cell.avdragsgrundande += b.avdragsgrundande;
    const u = uppdelningPer.get(b);
    if (u) {
      cell.uppdelning = {
        grundforbattringsdel:
          cell.uppdelning.grundforbattringsdel + u.grundforbattringsdel,
        reparationsunderlag:
          cell.uppdelning.reparationsunderlag + u.reparationsunderlag,
      };
      const f = faktor(b.agd);
      cell.viktad = {
        grund: cell.viktad.grund + u.grundforbattringsdel * f,
        rep: cell.viktad.rep + u.reparationsunderlag * f,
      };
    }
    if (b.agd !== null) cell.agda.add(b.agd);
    if (b.datum > cell.senasteDatum) cell.senasteDatum = b.datum;
    cell.kostnadIder.add(b.kostnad.id);
    celler.set(nyckel, cell);
  }

  // 2. Ogrupperad -> klassificerad kommer forst i genomgangen. En hog utan
  //    atgardstyp har inte gatt igenom fas 2 an: den hor inte hemma pa nagon
  //    sida, men listas separat sa att man ser vad som fattas.
  const oklassificerade: OklassificeradHog[] = [];
  const klassificeradeCeller: Cell[] = [];
  for (const cell of celler.values()) {
    if (cell.projekt.atgardstyp === null) {
      oklassificerade.push({
        projekt_id: cell.projekt.id,
        namn: cell.projekt.namn,
        ar: cell.ar,
        belopp_brutto: avrunda(cell.avdragsgrundande),
      });
      // Ingen varning har: hogen star i oklassificerade_hogar, som exportvyn
      // och PDF:en bada visar i Återstår (src/lib/aterstar.ts).
      continue;
    }
    klassificeradeCeller.push(cell);
  }

  // 3. Fragetradets steg 1-3 per cell: dela i grundforbattringsdel/
  //    reparationsunderlag, prova sedan tidsgranserna. INNAN troskeln
  //    (CLAUDE.md: "Tidsgransen raknas bort fore troskeln").
  //
  //    Ar svaret om forsta agaren obesvarat raknas cellerna som om det vore
  //    nej, alltsa utan nybyggd-regeln – och sedan provas om svaret andrar
  //    nagot (nedan). Berakningen ar fri fran sidoeffekter, sa att rakna
  //    forst och kasta sedan ar samma sak som att kasta direkt.
  const nybyggdVidForvarv = bostad.nybyggd_vid_forvarv;
  const splits: CellSplit[] = klassificeradeCeller.map((cell) =>
    buildCellSplit(
      cell,
      bostad,
      nybyggdVidForvarv ?? false,
      regelparametrar,
      sald,
      forsaljningsAr,
      fonsterAr,
    ),
  );

  // Obesvarade bostadsfragor (src/doman/bostadsfragor.ts): med en
  // reparationsdel som raknas sammanstalls ingenting alls. Svaret nollar bara
  // reparationsdelar (steg 3, nybyggd-regeln), sa utan nagon sadan beror inget
  // tal av det – inte heller troskeln, som da bara provar grundforbattringar –
  // och sidan ser ut som vanligt, utan band (docs/design.md, "Bandet syns
  // bara när svaret ändrar något", beslutat 2026-11-27).
  //
  // "Raknas" ar efter resten av steg 3: ett byte vars kvitton alla ar
  // daterade fore tilltradet har ingen cell alls, och en reparation utanfor
  // femarsfonstret eller markerad som en tidigare gang av samma del har
  // reparationsunderlag 0 redan utan svaret. Da kan svaret inte andra nagot,
  // och underlaget vantar inte pa det. Till 2026-11-27 kravde varje
  // klassificerad atgard svaret, och en kort stund darefter varje utbytt.
  if (
    nybyggdVidForvarv === null &&
    splits.some((s) => s.uppdelning.reparationsunderlag > 0)
  ) {
    throw new VantarPaBostadsfragor();
  }

  //    Fragan om samma del av bostaden (CLAUDE.md, steg 3): kandidaterna ar
  //    projekten med reparationsunderlag kvar efter steg 3 – fore troskeln,
  //    och raknat utan markeringen sjalv (src/doman/samma-del.ts). Fragan
  //    stalls forst vid forsaljningen.
  const reparationForeSammaDel = new Map<string, number>();
  for (const s of splits) {
    const id = s.cell.projekt.id;
    reparationForeSammaDel.set(
      id,
      (reparationForeSammaDel.get(id) ?? 0) + s.reparationForeSammaDel,
    );
  }
  const sammaDelKandidater = sald
    ? projekt
        .filter((p) => (reparationForeSammaDel.get(p.id) ?? 0) > 0)
        .map((p) => p.id)
    : [];
  const sammaDel = sammaDelStatus({
    kandidater: sammaDelKandidater,
    markerade: projekt.filter((p) => p.tidigare_gang_samma_del).map((p) => p.id),
    besvaradFor: bostad.samma_del_besvarad_for ?? [],
  });

  // 4. TROSKELN provas per kalenderar, pa summan av bada kategorierna for hela
  //    bostaden – EFTER tidsgranserna, FORE skickbedomningen (CLAUDE.md,
  //    steg 4). Understiger aret troskeln faller allt det arets bidrag bort.
  const arGrupper = new Map<number, CellSplit[]>();
  const arUnderTroskeln: { ar: number; troskelbelopp: number }[] = [];
  const arOverTroskeln: number[] = [];
  for (const s of splits) {
    const lista = arGrupper.get(s.cell.ar) ?? [];
    lista.push(s);
    arGrupper.set(s.cell.ar, lista);
  }
  for (const [ar, grupp] of arGrupper) {
    const troskelbelopp = slaUppRegelparameter(
      regelparametrar,
      "troskelbelopp",
      `${ar}-12-31`,
    );
    troskelPerAr.set(ar, troskelbelopp);
    const arssumma = grupp.reduce(
      (summa, s) => summa + s.uppdelning.grundforbattringsdel + s.uppdelning.reparationsunderlag,
      0,
    );
    if (arssumma > 0 && arssumma < troskelbelopp) arUnderTroskeln.push({ ar, troskelbelopp });
    if (arssumma >= troskelbelopp) arOverTroskeln.push(ar);
    const provade = troskelprovaArspostar(
      grupp.map((s) => s.uppdelning),
      troskelbelopp,
    );
    grupp.forEach((s, i) => {
      s.uppdelning = provade[i];
    });
  }

  // 5. Bygg rader. En atgard kan ge bade en sida 1- och en sida 2-rad samma ar
  //    (produktspec 5: "en atgard kan bidra till bade grundforbattring och
  //    reparation samtidigt") – utbytt+battre_kvalitet ar det enda fallet.
  const sida1: K6aExportrad[] = [];
  const sida2: K6aExportrad[] = [];
  // Projektets rader pa sida 1, for upplysningen om merkostnaden nedan.
  const sida1PerProjekt = new Map<string, K6aExportrad[]>();

  const kvarFranTidigare: KvarFranTidigare[] = [];

  for (const { cell, uppdelning, foreBortfall } of splits) {
    const p = cell.projekt;
    const { ar } = cell;

    // Lasarens del av radens tal. Utan agarperioder: andelen rakt av, som
    // forut. Med: samma tal skalat med den viktade andelen – grindarna i
    // steg 3 och 4 nollar en hel kategori i cellen eller ingenting, sa
    // kvoten mellan viktat och oviktat galler aven efter dem.
    const andelAv = (belopp: number, kategori: "grund" | "rep"): number => {
      if (perioder === null) return individuellt(belopp);
      const ra = kategori === "grund" ? foreBortfall.grundforbattringsdel : foreBortfall.reparationsunderlag;
      if (ra <= 0 || belopp === 0) return 0;
      return avrunda((belopp * cell.viktad[kategori]) / ra);
    };
    const agdEnhetlig = cell.agda.size === 1 ? [...cell.agda][0] : null;
    const foreDinTid = perioder !== null && cell.agda.size > 0 && [...cell.agda].every((a) => a === 0);
    const andelPaKvittot =
      perioder !== null && agdEnhetlig !== null && agarandel !== null
        ? { agd: agdEnhetlig, nu: agarandel, raknad: Math.min(agdEnhetlig, agarandel) }
        : null;
    const kvarRad = (kostnadBrutto: number, kvar: number) => {
      if (perioder === null || andelPaKvittot === null || kostnadBrutto <= 0 || kvar <= 0) return;
      if (andelPaKvittot.agd <= andelPaKvittot.nu) return;
      const sal = salAvAndelEfter(perioder, cell.senasteDatum, andelPaKvittot.agd);
      if (!sal) return;
      kvarFranTidigare.push({
        atgard: p.namn,
        ar,
        kostnad: kostnadBrutto,
        agd_procent: andelPaKvittot.agd,
        nu_procent: andelPaKvittot.nu,
        sald_andel_procent: andelPaKvittot.agd - andelPaKvittot.nu,
        sald_ar: Number(sal.fran.slice(0, 4)),
        kvar,
      });
    };
    const visarSida1 = p.atgardstyp !== "utbytt" || p.battre_kvalitet === true;
    const visarSida2 = p.atgardstyp === "utbytt";

    // Tva nollor som annars stod utan skal (docs/design.md, Skarmuppbyggnad:
    // "Och varje nolla har ett skäl intill sig", per sida). Galler bara en rad
    // pa noll som inte redan har ett annat skal.
    //
    //   * Forsakringsersattningen tackte hela kostnaden: cellen har ett belopp
    //     men inget avdragsgrundande. ROT kan inte ge det, sedan ROT aldrig
    //     far na hela beloppet (CLAUDE.md, steg 2) – sa det ar forsakringen.
    //   * Taket har slagit till (bara sida 2): merkostnaden ar inte mindre an
    //     projektets belopp, och hela kostnaden ligger pa sida 1.
    const forsakringenTackteAllt =
      cell.totalbelopp > 0 && cell.avdragsgrundande <= 0;
    const taketSlogTill =
      p.atgardstyp === "utbytt" &&
      p.battre_kvalitet === true &&
      p.merkostnad !== null &&
      p.merkostnad >= projektetsBelopp(kostnader, p.id);

    if (
      p.atgardstyp === "utbytt" &&
      p.battre_kvalitet === true &&
      (p.merkostnad === null || p.merkostnad <= 0)
    ) {
      // Merkostnaden ar ett svar for hela projektet – varningen star en gang
      // per projekt, inte en gang per ar.
      const varning = `Projekt "${p.namn}": merkostnaden är inte ifylld.`;
      if (!varningar.includes(varning)) varningar.push(varning);
    }

    if (visarSida1) {
      const beloppBrutto = avrunda(uppdelning.grundforbattringsdel);
      const rad1: K6aExportrad = {
        sida: 1,
        atgard: p.namn,
        projekt_id: p.id,
        ar,
        belopp_brutto: beloppBrutto,
        kostnad_brutto: avrunda(foreBortfall.grundforbattringsdel),
        belopp_individuellt: andelAv(beloppBrutto, "grund"),
        // En grundforbattring reduceras aldrig delvis – den raknas helt eller
        // inte alls – sa den avdragsgilla delen ar bidraget. Kolumnen heter
        // anda samma sak som pa sida 2 (docs/design.md, Skarmuppbyggnad:
        // "Båda sidorna har samma två kolumner").
        avdragsgill_del_brutto: beloppBrutto,
        avdragsgill_del_individuellt: andelAv(beloppBrutto, "grund"),
        kostnad_ider: [...cell.kostnadIder].sort(),
        varningar: [],
        forklaring:
          beloppBrutto === 0 && uppdelning.grundforbattring_orsak
            ? nollforklaring(uppdelning.grundforbattring_orsak, ar)
            : beloppBrutto === 0 && forsakringenTackteAllt
              ? FORSAKRING_HELA_KOSTNADEN
              : null,
        andel_pa_kvittot: andelPaKvittot,
        fore_din_tid: foreDinTid,
      };
      sida1.push(rad1);
      kvarRad(rad1.kostnad_brutto, rad1.belopp_individuellt);
      sida1PerProjekt.set(p.id, [...(sida1PerProjekt.get(p.id) ?? []), rad1]);
    }

    if (visarSida2) {
      const beloppBrutto = avrunda(uppdelning.reparationsunderlag);
      const radVarningar: string[] = [];
      let avdragsgillDelBrutto: number | null;
      // Beloppet kan redan vara nollat av en tidsgrans eller troskeln – den
      // orsaken galler aven nar bostaden inte ar sald an, till skillnad fran
      // skickfaktorns orsak nedan som forutsatter ett forsaljningsdatum.
      let forklaring: string | null =
        beloppBrutto === 0 && uppdelning.reparation_orsak
          ? nollforklaring(uppdelning.reparation_orsak, ar)
          : null;

      if (!sald) {
        // Skickfaktorn utgar fran forsaljningsdatumet – utan det gar den inte
        // att rakna. Raden visas anda (docs/design.md, Exportvyn).
        avdragsgillDelBrutto = null;
      } else if (beloppBrutto <= 0) {
        avdragsgillDelBrutto = 0;
      } else {
        // Bada skickfragorna maste vara besvarade for att skickfaktorn ska
        // ga att rakna ut. Saknas nagon antas den mest konservativa grunden
        // (faktor 0, inget avdrag) – samma riktning som en obesvarad
        // grundfraga redan hanteras i fragetradet – i stallet for att gissa
        // ett varde som paverkar avdraget. En saknad skickfraga ar en
        // varning (nagot fattas), inte en forklaring (en regel har slagit
        // till) – de tva ar olika saker.
        if (p.skick_forvarv === null) {
          // Den som kopt in sig raknar fran sitt eget skick (nedan), sa
          // bostadens skick vid forvarvet ar inte hennes fraga att besvara.
          if (egetForvarv === null) {
            radVarningar.push(
              `Projekt "${p.namn}": frågan om skick vid förvärvet är inte besvarad.`,
            );
          }
          avdragsgillDelBrutto = 0;
        } else if (p.skick_forsaljning === null) {
          radVarningar.push(
            `Projekt "${p.namn}": skick vid försäljningen är inte bekräftat.`,
          );
          avdragsgillDelBrutto = 0;
        } else {
          const avdrag = tillampaSkickfaktor(
            uppdelning,
            p.skick_forvarv,
            p.skick_forsaljning,
          );
          avdragsgillDelBrutto = avrundaReparationUppat(avdrag.reparation);
          if (avdrag.reparation_orsak) {
            forklaring = nollforklaring(avdrag.reparation_orsak, ar);
          }
        }
      }

      // Lasarens del. Som forut: radens avdragsgilla del skalad med den
      // viktade andelen. For den som kopt in sig raknas skickfaktorn i
      // stallet om, pa hennes del av reparationsunderlaget, med hennes eget
      // skick vid forvarvet – steg 5 i CLAUDE.md, efter troskeln, som for
      // hela bostaden.
      let avdragsgillIndividuellt =
        avdragsgillDelBrutto === null ? null : andelAv(avdragsgillDelBrutto, "rep");
      if (egetForvarv !== null && avdragsgillDelBrutto !== null) {
        const underlag =
          foreBortfall.reparationsunderlag > 0
            ? (uppdelning.reparationsunderlag * cell.viktad.rep) / foreBortfall.reparationsunderlag
            : 0;
        const eget = indata.eget_skick_forvarv?.[p.id];
        // Ett skal som hor till bostadens skick, inte hennes, ska inte sta
        // vid hennes tal.
        if (forklaring === FASTA_NOLLFORKLARINGAR.skicket_forbattrades_inte) forklaring = null;
        if (underlag <= 0) {
          avdragsgillIndividuellt = 0;
        } else if (eget === undefined) {
          radVarningar.push(varningEgetSkickSaknas(p.namn));
          avdragsgillIndividuellt = 0;
        } else if (p.skick_forsaljning === null) {
          // Varningen om skicket vid forsaljningen star redan pa raden.
          avdragsgillIndividuellt = 0;
        } else {
          const avdrag = tillampaSkickfaktor(
            { grundforbattringsdel: 0, reparationsunderlag: underlag },
            eget,
            p.skick_forsaljning,
          );
          avdragsgillIndividuellt = avrundaReparationUppat(avdrag.reparation);
          if (avdrag.reparation_orsak) forklaring = nollforklaring(avdrag.reparation_orsak, ar);
        }
      }

      if (forklaring === null && beloppBrutto === 0) {
        if (forsakringenTackteAllt) forklaring = FORSAKRING_HELA_KOSTNADEN;
        else if (taketSlogTill) forklaring = MERKOSTNAD_TAK_SIDA2;
      }

      // Radens varningar star pa raden – i exportvyn och i PDF:en – och
      // upprepas inte i den samlade listan, som bara bar det som saknar en
      // egen rad (se K6aExport.varningar).
      sida2.push({
        sida: 2,
        atgard: p.namn,
        projekt_id: p.id,
        ar,
        belopp_brutto: beloppBrutto,
        kostnad_brutto: avrunda(foreBortfall.reparationsunderlag),
        belopp_individuellt: andelAv(beloppBrutto, "rep"),
        avdragsgill_del_brutto: avdragsgillDelBrutto,
        avdragsgill_del_individuellt: avdragsgillIndividuellt,
        kostnad_ider: [...cell.kostnadIder].sort(),
        varningar: radVarningar,
        forklaring,
        andel_pa_kvittot: andelPaKvittot,
        fore_din_tid: foreDinTid,
      });
      const rad2 = sida2[sida2.length - 1];
      kvarRad(
        rad2.kostnad_brutto,
        rad2.avdragsgill_del_individuellt ?? rad2.belopp_individuellt,
      );
    }
  }

  // Merkostnaden som behover bekraftas igen (CLAUDE.md, steg 2): en
  // upplysning per projekt, pa dess forsta rad pa sida 1 – dar den syns bade
  // pa skarmen och i PDF:en. Taket i berakningen galler redan; har sags det.
  for (const p of projekt) {
    const rader = sida1PerProjekt.get(p.id);
    if (!rader || rader.length === 0) continue;
    const belopp = projektetsBelopp(kostnader, p.id);
    const besked = merkostnadBehoverBekraftas(p, belopp);
    // En merkostnad som saknas star redan i varningslistan ("merkostnaden ar
    // inte ifylld", ovan) – samma information star aldrig tva ganger
    // (docs/design.md, Exportvyn). Upplysningen bor pa projektets sida.
    if (!besked || besked === "merkostnad_saknas") continue;
    const forsta = rader.reduce((a, b) => (b.ar < a.ar ? b : a));
    forsta.varningar.push(merkostnadUpplysning(besked, p, belopp, "rad"));
  }

  const sortera = (a: K6aExportrad, b: K6aExportrad) =>
    a.ar - b.ar || a.atgard.localeCompare(b.atgard, "sv");
  sida1.sort(sortera);
  sida2.sort(sortera);
  kvarFranTidigare.sort((a, b) => a.ar - b.ar || a.atgard.localeCompare(b.atgard, "sv"));
  oklassificerade.sort(
    (a, b) => a.ar - b.ar || a.namn.localeCompare(b.namn, "sv"),
  );

  // Det som inte hamnade i nagon cell ovan (docs/design.md, Exportvyn:
  // "redovisar varje krona som lagts in"). Varje kvitto raknas med
  // inlagtForKostnad – samma tal som Totalt inlagt – och det som inte bidrog
  // till nagon hog aterstar. Ett kvitto utan betaldatum aterstar helt: det hor
  // inte till nagot ar och har darfor ingen plats pa sidorna.
  const aterstaende: AterstaendeKvitto[] = [];
  const utkastSomSyns = new Set(indata.utkast_som_inte_ar_tomma);
  for (const kostnad of kostnader) {
    // Ett utkast har inget belopp och faller darfor igenom filtret nedan. Ar
    // det inte tomt – en bilaga, eller det hon skrev – ska det synas, utan tal,
    // eftersom det inte finns nagot (docs/design.md, "Ett utkast utan bilaga
    // är fortfarande ett utkast").
    if (arUtkast(kostnad)) {
      if (!kostnad.arkiverad && utkastSomSyns.has(kostnad.id)) {
        aterstaende.push({
          kostnad_id: kostnad.id,
          ar: null,
          belopp_brutto: null,
          orsak: "utan_belopp",
        });
      }
      continue;
    }
    const inlagt = inlagtForKostnad(kostnad);
    if (inlagt <= 0) continue; // arkiverat, helt privat
    const ar = kostnadensAr(kostnad);
    // Fore tilltradet galler hela beloppet, oavsett hog och betaldatum – det
    // kommer aldrig att ingå, och skalet ar ett annat an att nagot saknas.
    if (dateratForeTilltradet(kostnad.dokumentdatum, bostad.tilltradesdatum)) {
      aterstaende.push({
        kostnad_id: kostnad.id,
        ar,
        belopp_brutto: inlagt,
        orsak: "fore_tilltradet",
      });
      continue;
    }
    if (ar === null) {
      aterstaende.push({
        kostnad_id: kostnad.id,
        ar: null,
        belopp_brutto: inlagt,
        orsak: "utan_betaldatum",
      });
      continue;
    }
    let iHogar = 0;
    for (const p of projekt) iHogar += bidragForKostnad(kostnad, p.id);
    const okopplat = inlagt - iHogar;
    if (okopplat > 0) {
      aterstaende.push({
        kostnad_id: kostnad.id,
        ar,
        belopp_brutto: okopplat,
        orsak: "utan_hog",
      });
    }
  }

  const summera = (tal: number[]) => tal.reduce((s, x) => s + x, 0);
  const s1b = summera(sida1.map((r) => r.belopp_brutto));
  const s1i = summera(sida1.map((r) => r.belopp_individuellt));
  const s2b = summera(sida2.map((r) => r.avdragsgill_del_brutto ?? 0));
  const s2i = summera(sida2.map((r) => r.avdragsgill_del_individuellt ?? 0));

  return {
    genererad_for_datum: bostad.forsaljningsdatum,
    sald,
    agarandel_procent: agarandel,
    delagarvariant: agarandel !== null && agarandel < 100 ? "gemensam_med_andel" : "egen",
    sida1: { rader: sida1, summa_brutto: s1b, summa_individuellt: s1i },
    sida2: { rader: sida2, summa_brutto: s2b, summa_individuellt: s2i },
    ruta4_brutto: s1b,
    ruta4_individuellt: s1i,
    ruta5_brutto: s2b,
    ruta5_individuellt: s2i,
    oklassificerade_hogar: oklassificerade,
    aterstaende_kvitton: aterstaende,
    varningar,
    samma_del_kandidater: sammaDelKandidater,
    samma_del: sammaDel,
    ar_under_troskeln: arUnderTroskeln.sort((a, b) => a.ar - b.ar),
    ar_over_troskeln: arOverTroskeln.sort((a, b) => a - b),
    agarperioder_aktiva: perioder !== null,
    kvar_fran_tidigare: kvarFranTidigare,
    kvar_fran_tidigare_summa: kvarFranTidigare.reduce((s, k) => s + k.kvar, 0),
  };
}

/**
 * Steg 3 for en cell: tidsgranserna pa cellens uppdelning fran steg 2 (som
 * redan ar gjord per kostnad, over hela projektet – se steg 1 ovan).
 */
function buildCellSplit(
  cell: Cell,
  bostad: Bostad,
  nybyggdVidForvarv: boolean,
  regelparametrar: Regelparameter[],
  sald: boolean,
  forsaljningsAr: number | null,
  fonsterAr: number | null,
): CellSplit {
  const betaldatum = `${cell.ar}-12-31`;
  const raaUppdelning = cell.uppdelning;
  const tidigareGang = cell.projekt.tidigare_gang_samma_del ?? false;

  if (sald) {
    const indata = {
      betaldatum,
      forsaljningsAr: forsaljningsAr!,
      femarsfonsterAr: fonsterAr!,
      upplatelseform: bostad.upplatelseform,
      bostadenNybyggdVidForvarv: nybyggdVidForvarv,
      bostadenOmbildningFranHyresratt: bostad.ombildning_fran_hyresratt,
      regelparametrar,
    };
    return {
      cell,
      foreBortfall: raaUppdelning,
      uppdelning: tillampaTidsgranser(raaUppdelning, {
        ...indata,
        tidigareGangAvSammaDel: tidigareGang,
      }),
      reparationForeSammaDel: tillampaTidsgranser(raaUppdelning, indata)
        .reparationsunderlag,
    };
  }

  // Utan forsaljningsdatum gar femarsfonstret inte att prova – det utgar fran
  // forsaljningsaret. Raden visas anda (docs/design.md, Exportvyn), bara utan
  // den granden. Bakre gransen och "nybyggd vid forvarv" beror inte av
  // forsaljningen och provas som vanligt.
  //
  // Fragan om samma del stalls forst vid forsaljningen, sa fore den finns
  // ingen markering att prova och inga kandidater att rakna.
  const nybyggdUtanOmbildning =
    nybyggdVidForvarv && !(bostad.ombildning_fran_hyresratt ?? false);
  const grundforbattringTillaten = innanforBakreGrans(
    regelparametrar,
    bostad.upplatelseform,
    betaldatum,
  );
  return {
    cell,
    foreBortfall: raaUppdelning,
    reparationForeSammaDel: 0,
    uppdelning: {
      grundforbattringsdel: grundforbattringTillaten
        ? raaUppdelning.grundforbattringsdel
        : 0,
      grundforbattring_orsak:
        !grundforbattringTillaten && raaUppdelning.grundforbattringsdel > 0
          ? "bakre_grans"
          : undefined,
      reparationsunderlag: nybyggdUtanOmbildning
        ? 0
        : raaUppdelning.reparationsunderlag,
      reparation_orsak:
        nybyggdUtanOmbildning && raaUppdelning.reparationsunderlag > 0
          ? "nybyggd_vid_forvarv"
          : undefined,
    },
  };
}
