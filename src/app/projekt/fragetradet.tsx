"use client";

// Fragetradet (produktspec 4.1, docs/design.md "Projektfragorna"). Fragorna
// avgor om ett avdrag haller och far inte glida isar mellan formularen, darfor
// bor sjalva fragorna i <Fragetradet> och delas ordagrant av:
//
//   * projektflodet (projekt/nytt/flode.tsx), dar projektet skapas
//   * redigeringen (produktspec 6.4, projekt/[id]/redigera), som ocksa
//     besvarar tradet for ett projekt skapat fore omlaggningen
//
// <Fragetradet> ar fraga 2-6, helt kontrollerat, och fraga 8 i redigeringen
// – aldrig i flodet (docs/design.md, "Det hör hemma i Ändra projektet"). Fraga 1 (namnet)
// och sjalva formulartaggen agas av den omslutande sidan – i fas 2 ar namnet
// forifyllt fran hogens namn, i redigeringen fran projektets. <FragetradetFalt>
// ar det kombinerade faltet: "Vad gjorde du?" plus fragorna plus de dolda
// falt som serverns action las ur FormData.
//
// Grenar som inte paverkar resultatet hoppas over (CLAUDE.md): en ren
// grundforbattring (fraga 2/3 = ja, eller fraga 4 = nytt) far aldrig fraga 5
// eller 6 – skicket saknar da betydelse. Byter man svar pa en tidigare fraga
// nollas allt som byggde pa den, sa ett gammalt svar aldrig ligger kvar dolt.
//
// Ett avvisat svar visas vid den fraga det galler, med role="alert", och
// fokus flyttas dit (docs/design.md, "Nar ett formular vagrar"). Formularen
// provar samma tolkning som servern (src/lib/fragetradet-formdata.ts) innan
// de skickar – via den gemensamma useFormularfel (src/lib/formularfel-klient.ts)
// med fragetradetsValidering nedan.
//
// Varje fraga far en hjalpruta med konkreta exempel. I projektets fragor star
// den sedan 2026-12-13 bakom lanken "Visa förklaringen" under fragan
// (docs/design.md, "Projektsidorna, ny form"); i bostadsfragorna och
// skickfragorna vid forsaljningen ar den utfalld och gar att stanga. Svarsalternativ ar klickbara kort med kort text, inga
// underrubriker (docs/design.md).

import { Fragment as Fragments, useState, type ReactNode } from "react";
import {
  fraga3Relevant,
  fraga4Relevant,
  fraga5Relevant,
  harReparationsdel,
  motiveringRelevant,
  SKICK_FORSALJNING_FRAGA,
  SKICK_KOP_TEXT,
  SKICK_ORD,
  type Kopstillfalle,
  type BattreEllerLiknandeSvar,
  type FragetradetSvar,
  type JaNejSvar,
  type NyttEllerBigtSvar,
} from "@/doman/fragetradet";
import { BeloppFalt } from "@/components/belopp-falt";
import {
  Falt,
  FALTFEL_KLASS,
  HJALPTEXT_KLASS,
  INPUT_KLASS,
} from "@/components/skarm";
import {
  formateraBeloppInmatning,
  formateraKronor,
} from "@/lib/format";
import { FALTFEL_ATTRIBUT } from "@/lib/formularfel";
import {
  tolkaFragetradetFormData,
  tolkaFragetradetSvaren,
  type FragetradetFaltnamn,
  type FragetradetFormFel,
} from "@/lib/fragetradet-formdata";

/** UI-tillstandet: fragetradets svar (fraga 2-5) plus fraga 6 och 8, som
 *  lagras rakt av utan tolkning. Svaret pa vad ett likvardigt byte hade
 *  kostat och skick_forvarv ar textfalt har – tolkningen till oren/heltal,
 *  och merkostnaden ur svaret, sker forst pa servern. FragetradetSvar:s
 *  merkostnad ar alltid null har: den ar beraknings begrepp, inte nagot hon
 *  skriver in (docs/design.md, "Och frågan ställs bakvänt"). */
export interface FragetradetUIState extends FragetradetSvar {
  /** Vad ett likvardigt byte hade kostat, i kronor, formaterat lopande av
   *  BeloppFalt. Merkostnaden ar projektets belopp minus detta. */
  likvardigtText: string;
  /** "" eller "0".."5". */
  skickForvarv: string;
  /** Fraga 8. Har ingen fraga i flodet langre, men ett utkast fran fore
   *  flytten kan bara ett svar – det skickas med nar projektet skapas, sa att
   *  ingen tappar det hon skrivit (src/app/projekt/nytt/flode.tsx). */
  motivering: string;
}

export const TOMMA_SVAR: FragetradetUIState = {
  byggdeNytt: "",
  andradePlanlosning: "",
  nyttEllerBytt: "",
  battreEllerLiknande: "",
  merkostnad: null,
  likvardigtText: "",
  skickForvarv: "",
  motivering: "",
};

/** Exporterad sa att bostadsfragorna (src/components/bostadsfragor-formular.tsx,
 *  installningar/form.tsx) kan atervanda exakt samma klickbara kort – "korta
 *  alternativ ... inga underrubriker" (docs/design.md, "Projektfragorna"). */
export function Kortval({
  vald,
  text,
  onClick,
  stor = false,
}: {
  vald: boolean;
  text: string;
  onClick: () => void;
  /** En stor rad – skickfragans sex val i projektflodet (docs/design.md,
   *  "Projektsidorna, ny form"). */
  stor?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={vald}
      onClick={onClick}
      className={[
        "rounded-lg border-2 px-4 text-left font-granssnitt text-base text-text-primar transition-colors",
        stor ? "min-h-[56px] py-4" : "py-3",
        vald
          ? "border-text-primar bg-yta-nedsankt"
          : "border-linje hover:border-text-dampad",
      ].join(" ")}
    >
      {text}
    </button>
  );
}

/**
 * En fraga med sin hjalpruta. Hjalprutan ar en fristaende instans per fraga –
 * fragor som inte renderas an (foljden ar inte relevant) far en ny, oppen
 * hjalpruta nar de sa smaningom visas, precis som "utfalld som standard" kraver.
 */
/** Exporterad sa att bostadsfragorna kan atervanda samma monster: rubrik,
 *  utfalld hjalpruta, klickbara kort (produktspec 4.1, "Frågorna om bostaden
 *  ... i genomgangen" väger lika tungt som fragetradet per atgard). */
export function Fraga({
  rubrik,
  hjalp,
  fel,
  hjalpBakomLank = false,
  hjalpAlltid = false,
  stor = false,
  sidrubrik = false,
  over,
  under,
  children,
}: {
  rubrik: string;
  /** Det fragan galler, i liten text ovanfor den. */
  over?: string;
  /** En rad mellan fragan och hjalpen. */
  under?: ReactNode;
  /** Konkret exempel pa vad svaret betyder – Skatteverkets egen stil. En
   *  strang blir ett stycke; en ruta med flera delar skickar sina egna. */
  hjalp: ReactNode;
  /** Varfor svaret avvisades. Star under alternativen, och gruppens forsta
   *  alternativ far fokus. */
  fel?: string;
  /** Projektets fragor sedan 2026-12-13 (docs/design.md, "Projektsidorna, ny
   *  form"): hjalptexten star bakom en lank under fragan och falls ut vid ett
   *  tryck, med samma text. Utan: rutan ar utfalld och gar att stanga, som i
   *  bostadsfragorna och skickfragorna vid forsaljningen. */
  hjalpBakomLank?: boolean;
  /** Hjalptexten syns alltid och gar inte att stanga. */
  hjalpAlltid?: boolean;
  /** Fragan som rubrik i ett fragekort – en fraga per skarm. */
  stor?: boolean;
  /** Fragan ar ocksa sidans <h1>. */
  sidrubrik?: boolean;
  children: ReactNode;
}) {
  const [visaHjalp, setVisaHjalp] = useState(!hjalpBakomLank);
  const hjalpInnehall = typeof hjalp === "string" ? <p>{hjalp}</p> : hjalp;
  return (
    <fieldset {...(fel ? { [FALTFEL_ATTRIBUT]: "" } : {})}>
      <legend
        className={
          stor
            ? "mb-1 font-rubrik text-xl text-text-primar"
            : "mb-1.5 font-granssnitt text-sm text-text-sekundar"
        }
      >
        {/* I legenden: webblasaren lagger den forst i gruppen. */}
        {over ? <span className="mb-1 block font-granssnitt text-sm text-text-sekundar">{over}</span> : null}
        {sidrubrik ? <h1>{rubrik}</h1> : rubrik}
      </legend>
      {under}
      {hjalpAlltid ? (
        <div data-hjalpruta="" className="mb-3 mt-1 rounded-lg bg-sand px-3 py-2 font-granssnitt text-sm text-text-primar">
          {hjalpInnehall}
        </div>
      ) : hjalpBakomLank ? (
        <div className="mb-3">
          <button
            type="button"
            aria-expanded={visaHjalp}
            onClick={() => setVisaHjalp((v) => !v)}
            className="-my-3 inline-flex min-h-[44px] items-center font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar"
          >
            {visaHjalp ? HJALP_DOLJ : HJALP_VISA}
          </button>
          {visaHjalp ? (
            <div
              data-hjalpruta=""
              className="mt-1 rounded-lg bg-sand px-3 py-2 font-granssnitt text-sm text-text-primar"
            >
              {hjalpInnehall}
            </div>
          ) : null}
        </div>
      ) : visaHjalp ? (
        <div className="mb-2 flex items-start gap-2 rounded-lg bg-sand px-3 py-2 font-granssnitt text-sm text-text-primar">
          <div data-hjalpruta="" className="flex-1">
            {hjalpInnehall}
          </div>
          <button
            type="button"
            aria-label="Stäng hjälptexten"
            onClick={() => setVisaHjalp(false)}
            // En ikonkontroll har 44 × 44 px (docs/design.md, "Vad 44 px-regeln
            // gäller"); -m-[15px] later tecknet ta samma plats som forut.
            className="-m-[15px] flex h-11 w-11 shrink-0 items-center justify-center font-granssnitt text-sm leading-none text-text-primar transition-opacity hover:opacity-70"
          >
            ✕
          </button>
        </div>
      ) : null}
      <div className="flex flex-col gap-2">{children}</div>
      {fel ? (
        <p role="alert" className={`mt-1.5 ${FALTFEL_KLASS}`}>
          {fel}
        </p>
      ) : null}
    </fieldset>
  );
}

/** Lanken som faller ut hjalptexten (docs/design.md, "Projektsidorna, ny
 *  form"). */
export const HJALP_VISA = "Visa förklaringen";
export const HJALP_DOLJ = "Dölj förklaringen";

/** Raden under ett svar som gor hela beloppet till grundforbattring. */
export function helaBeloppetText(belopp: number): string {
  return `Hela beloppet, ${formateraKronor(belopp)}, räknas då som grundförbättring.`;
}

// Inte "utan tidsgräns bakåt": den bakre gränsen finns (CLAUDE.md, steg 3).
// Det som skiljer en grundförbättring är att den inte faller ut med
// femårsfönstret (docs/design.md, "Projektfrågorna").
const HJALP_BYGGDE_NYTT =
  "Nytt betyder att det inte fanns något liknande förut – ett nytt uterum, en tillbyggnad, ett förråd som inte fanns, en inglasad balkong. Räknas som grundförbättring och faller därför inte ut med femårsfönstret.";

const HJALP_PLANLOSNING =
  "Du slog ihop två rum till ett, tog bort eller flyttade en vägg, eller gjorde om ett förråd till ett rum. Räknas som grundförbättring, precis som att bygga nytt.";

// Syns alltid (Kristoffer 2027-01-01): den som bytt badrum har ett nytt badrum
// och svarade "Det är nytt", och da blev avdraget for hogt.
const HJALP_NYTT_ELLER_BYTT =
  "Fanns samma sak på samma plats förut har du bytt ut den, även om det nya är helt nytt. Ett extra badrum, eller ett kök i ett rum som inte hade något, är nytt.";

// Fraga 5:s hjalpruta, ordagrant ur docs/design.md ("Projektfragorna").
// Tredje delen bar regeln om teknisk utveckling (CLAUDE.md, fragetradet): en
// varmekalla eller vitvara som blivit battre bara for att tekniken gatt framat
// ar ett likvardigt byte. Utan den svarar den som bytt panna mot varmepump
// "Battre kvalitet" och far en grundforbattring som inte finns. Exemplet pa
// battre ar darfor parkett, aldrig en vitvara – rutan gav lange en kraftigare
// koksflakt. tester/fragetradet-hjalp.test.ts laser det vantade ur design.md.
const HJALP_BATTRE_ELLER_LIKNANDE = (
  <div className="space-y-1.5">
    <p>
      <strong className="font-medium">Bättre:</strong> du bytte till högre
      kvalitet och betalade mer för det – parkett för 8&nbsp;000&nbsp;kr i stället för
      plastmatta för 3&nbsp;000&nbsp;kr. Då är mellanskillnaden, 5&nbsp;000&nbsp;kr,
      grundförbättring och resten reparation.
    </p>
    <p>
      <strong className="font-medium">Liknande:</strong> du bytte till
      motsvarande kvalitet, till exempel en trasig blandare mot en likvärdig ny.
    </p>
    <p>
      <strong className="font-medium">Och nytt är inte samma sak som bättre.</strong>{" "}
      En ny värmekälla eller vitvara som är bättre bara för att tekniken gått
      framåt – en värmepump som drar mindre el än den gamla pannan – räknas som
      ett likvärdigt byte, alltså som <em>Liknande</em>.
    </p>
  </div>
);

export const MOTIVERING_ETIKETT = "Hur vet du det?";
const MOTIVERING_HJALP = "Valfritt. Bra att ha om Skatteverket frågar.";

/**
 * Visas fraga 8 (docs/design.md, "Frågan ställs bara när skicket vid
 * förvärvet är 0–2")? Ett lagt skick vid forvarvet ar det som okar avdraget,
 * alltsa det pastaende som behover baras av nagot. Finns redan ett svar visas
 * den oavsett, sa att ingenting hon skrivit blir oatkomligt.
 */
export function motiveringVisas(svar: FragetradetUIState, harSparatSvar: boolean): boolean {
  return harSparatSvar || (harReparationsdel(svar) && motiveringRelevant(svar.skickForvarv));
}

/** Merkostnadsfragans etikett (docs/design.md, "Och frågan ställs bakvänt"). */
export const LIKVARDIGT_ETIKETT = "Vad hade ett likvärdigt byte kostat?";

/**
 * Hjalptexten, med projektets belopp i: spärrens tal, fore ROT och utan en
 * privat del – samma tal som merkostnaden dras fran och fordelas over
 * (CLAUDE.md, steg 2). Tva lydelser, eftersom "fore ROT" ar brus utan ROT;
 * med ROT forklarar sista meningen varfor talet skiljer sig fran "… kr
 * räknas med" under Kvittona (docs/design.md, samma stycke).
 */
export function likvardigtHjalptext(belopp: number, harRot: boolean): string {
  const uppskatta = "Uppskatta vad samma arbete hade kostat utan den högre kvaliteten.";
  return harRot
    ? `${uppskatta} Jämför med vad arbetet kostade före ROT-avdraget, ${formateraKronor(belopp)} – mellanskillnaden är den del som räknas som grundförbättring. ROT-avdraget minskar sedan båda delarna lika mycket.`
    : `${uppskatta} Arbetet kostade ${formateraKronor(belopp)}, och mellanskillnaden är den del som räknas som grundförbättring.`;
}

/** Merkostnadsfragan, fraga 5:s foljd – ett eget falt sa att projektflodet
 *  kan stalla den dar beloppet finns, med samma etikett och hjalptext. Fragan
 *  ar vand: hon svarar vad ett likvardigt byte hade kostat, och servern drar
 *  sjalv fran projektets belopp (src/lib/fragetradet-formdata.ts). */
export function MerkostnadFalt({
  varde,
  fel,
  belopp,
  harRot,
  onChange,
}: {
  varde: string;
  fel?: string;
  /** Projektets belopp i oren, fore ROT – det svaret dras fran. */
  belopp: number;
  /** Bar nagot av projektets kvitton ROT? Valjer hjalptextens lydelse. */
  harRot: boolean;
  onChange: (delvis: Partial<FragetradetUIState>) => void;
}) {
  return (
    <Falt
      etikett={LIKVARDIGT_ETIKETT}
      obligatoriskt
      hjalp={likvardigtHjalptext(belopp, harRot)}
      fel={fel}
    >
      <BeloppFalt
        aria-invalid={fel ? true : undefined}
        {...(fel ? { [FALTFEL_ATTRIBUT]: "" } : {})}
        value={varde}
        onValueChange={(text) => onChange({ likvardigtText: formateraBeloppInmatning(text) })}
        className={INPUT_KLASS}
        placeholder="t.ex. 3 000"
      />
    </Falt>
  );
}

/** En av fragorna 2-6, med sina alternativ. Fragorna, alternativen och vad
 *  ett svar nollstaller star bara har, sa att fragorna under varandra
 *  (<Fragetradet>) och en fraga per skarm (projektflodet) inte kan glida
 *  isar. */
export interface Fragedef {
  /** Faltnamnet – samma som serverns fel bar. */
  falt: "byggde_nytt" | "andrade_planlosning" | "nytt_eller_bytt" | "battre_eller_liknande" | "skick_forvarv";
  rubrik: string;
  /** Det korta namnet i rutan med besvarade fragor (docs/design.md,
   *  "Projektsidorna, ny form"). */
  kort: string;
  hjalp: ReactNode;
  alternativ: {
    text: string;
    /** Svaret skrivet kort, i rutan med besvarade fragor. */
    kortSvar: string;
    vald: boolean;
    /** Svaret, och allt som byggde pa ett annat svar nollstallt. */
    andring: Partial<FragetradetUIState>;
    /** Svaret gor hela beloppet till grundforbattring. */
    helaBeloppet?: boolean;
  }[];
  /** Skickfragan: sex val som stora rader. */
  stora?: boolean;
  /** Forklaringen syns alltid, utan lank att falla ut den med. */
  hjalpAlltid?: boolean;
}

const NOLLA_EFTER_GRUNDFORBATTRING: Partial<FragetradetUIState> = {
  battreEllerLiknande: "",
  merkostnad: null,
  likvardigtText: "",
  skickForvarv: "",
};

/** Fragorna 2-6 som ar relevanta for svaren, i ordning. Fragor vars
 *  foregangare inte besvarats an ar inte med. */
/** `kop`: vilket kop skickfragan galler for lasaren (CLAUDE.md, "Skicket när
 *  var och en köpte"). */
export function fragetradetsFragor(varden: FragetradetUIState, kop: Kopstillfalle = "bostaden"): Fragedef[] {
  const ut: Fragedef[] = [
    {
      falt: "byggde_nytt",
      rubrik: "Byggde du något nytt som inte fanns tidigare?",
      kort: "Byggde nytt",
      hjalp: HJALP_BYGGDE_NYTT,
      alternativ: [
        {
          text: "Ja, det är helt nytt",
          kortSvar: "Ja",
          vald: varden.byggdeNytt === "ja",
          andring: { byggdeNytt: "ja", andradePlanlosning: "", nyttEllerBytt: "", ...NOLLA_EFTER_GRUNDFORBATTRING },
          helaBeloppet: true,
        },
        { text: "Nej", kortSvar: "Nej", vald: varden.byggdeNytt === "nej", andring: { byggdeNytt: "nej" } },
      ],
    },
  ];
  if (fraga3Relevant(varden)) {
    ut.push({
      falt: "andrade_planlosning",
      rubrik: "Ändrade du planlösningen?",
      kort: "Ändrad planlösning",
      hjalp: HJALP_PLANLOSNING,
      alternativ: [
        {
          text: "Ja",
          kortSvar: "Ja",
          vald: varden.andradePlanlosning === "ja",
          andring: { andradePlanlosning: "ja", nyttEllerBytt: "", ...NOLLA_EFTER_GRUNDFORBATTRING },
          helaBeloppet: true,
        },
        { text: "Nej", kortSvar: "Nej", vald: varden.andradePlanlosning === "nej", andring: { andradePlanlosning: "nej" } },
      ],
    });
  }
  if (fraga4Relevant(varden)) {
    ut.push({
      falt: "nytt_eller_bytt",
      rubrik: "Satte du in något nytt, eller bytte du ut något som fanns?",
      kort: "Nytt eller bytt",
      hjalp: HJALP_NYTT_ELLER_BYTT,
      hjalpAlltid: true,
      alternativ: [
        {
          text: "Jag satte in något som inte fanns",
          kortSvar: "Nytt",
          vald: varden.nyttEllerBytt === "nytt",
          andring: { nyttEllerBytt: "nytt", ...NOLLA_EFTER_GRUNDFORBATTRING },
          helaBeloppet: true,
        },
        {
          text: "Jag bytte ut något som fanns",
          kortSvar: "Bytt",
          vald: varden.nyttEllerBytt === "bytt",
          andring: { nyttEllerBytt: "bytt" },
        },
      ],
    });
  }
  if (fraga5Relevant(varden)) {
    ut.push({
      falt: "battre_eller_liknande",
      rubrik: "Är det nya av bättre kvalitet, eller liknande som tidigare?",
      kort: "Kvalitet",
      hjalp: HJALP_BATTRE_ELLER_LIKNANDE,
      alternativ: [
        {
          text: "Bättre kvalitet",
          kortSvar: "Bättre",
          vald: varden.battreEllerLiknande === "battre",
          andring: { battreEllerLiknande: "battre" },
        },
        {
          text: "Liknande som tidigare",
          kortSvar: "Liknande",
          vald: varden.battreEllerLiknande === "liknande",
          andring: { battreEllerLiknande: "liknande", merkostnad: null, likvardigtText: "" },
        },
      ],
    });
  }
  if (harReparationsdel(varden)) {
    ut.push({
      falt: "skick_forvarv",
      rubrik: SKICK_KOP_TEXT[kop].fraga,
      kort: SKICK_KOP_TEXT[kop].etikett,
      hjalp: SKICK_KOP_TEXT[kop].hjalp,
      stora: true,
      alternativ: SKICK_ORD.map((ord, siffra) => ({
        text: `${siffra} – ${ord}`,
        kortSvar: `${siffra} – ${ord}`,
        vald: varden.skickForvarv === String(siffra),
        andring: { skickForvarv: String(siffra) },
      })),
    });
  }
  return ut;
}

/** Fraga 2-6, helt kontrollerade och under varandra. Fraga 1 (namnet) hor
 *  till den omslutande sidan. */
export function Fragetradet({
  varden,
  onChange,
  fel,
  helaBeloppet,
  merkostnadsfragan,
  motiveringsfragan,
  kop = "bostaden",
  hjalpBakomLank = false,
}: {
  /** Vilket kop skickfragan galler for lasaren – hennes eget eller
   *  bostadens (CLAUDE.md, "Skicket när var och en köpte"). */
  kop?: Kopstillfalle;
  /** Fraga 8, "Hur vet du det?" – bara i projektets redigering. Utelamnad
   *  (flodet): fragan stalls inte. */
  motiveringsfragan?: { harSparatSvar: boolean };
  /** Merkostnadsfragan efter "Bättre kvalitet", med projektets belopp fore
   *  ROT. Utelamnad nar det inte finns ett belopp att vaga den mot, eller nar
   *  flodet staller den pa annat stalle. */
  merkostnadsfragan?: { belopp: number; harRot: boolean };
  varden: FragetradetUIState;
  onChange: (delvis: Partial<FragetradetUIState>) => void;
  /** Ett avvisat svar – visas vid den fraga det galler. */
  fel?: FragetradetFormFel | null;
  /** Projektets summa i oren, efter ROT – det som blir grundforbattring om
   *  svaret gor hela beloppet till det. Visas under det valda svaret.
   *  Utelamnad nar summan inte ar kand an. */
  helaBeloppet?: number;
  /** Se <Fraga>. */
  hjalpBakomLank?: boolean;
}) {
  const felFor = (falt: FragetradetFaltnamn) =>
    fel?.falt === falt ? fel.fel : undefined;
  // Raden under ett svar som gor HELA beloppet till grundforbattring – fraga
  // 2 och 3 "ja", fraga 4 "nytt". Ingen hanvisning till att dela upp
  // kvittot: en hanvisning till en utvag som inte finns ar varre an ingen.
  const helaBeloppetRad =
    helaBeloppet === undefined ? null : (
      <p className={HJALPTEXT_KLASS}>{helaBeloppetText(helaBeloppet)}</p>
    );
  const fragor = fragetradetsFragor(varden, kop);
  const merkostnad =
    merkostnadsfragan && varden.battreEllerLiknande === "battre" ? (
      <MerkostnadFalt
        varde={varden.likvardigtText}
        fel={felFor("merkostnad")}
        belopp={merkostnadsfragan.belopp}
        harRot={merkostnadsfragan.harRot}
        onChange={onChange}
      />
    ) : null;
  return (
    <div className="flex flex-col gap-6">
      {fragor.map((f) => (
        <Fragments key={f.falt}>
          {/* Merkostnaden, fraga 5:s foljd, fore skicket – obligatorisk och
              > 0 nar "battre". Bara nar det finns ett belopp att vaga den
              mot: utan skjuts fragan upp (docs/design.md, "Att skapa ett
              projekt"). */}
          {f.falt === "skick_forvarv" ? merkostnad : null}
          <Fraga rubrik={f.rubrik} hjalp={f.hjalp} fel={felFor(f.falt)} hjalpBakomLank={hjalpBakomLank} hjalpAlltid={f.hjalpAlltid}>
            {f.alternativ.map((a) => (
              <Fragments key={a.text}>
                <Kortval vald={a.vald} text={a.text} onClick={() => onChange(a.andring)} />
                {a.helaBeloppet && a.vald ? helaBeloppetRad : null}
              </Fragments>
            ))}
          </Fraga>
        </Fragments>
      ))}
      {harReparationsdel(varden) ? null : merkostnad}

      {/* Fraga 8 – bara i redigeringen, aldrig i flodet (docs/design.md,
          "Det hör hemma i Ändra projektet"). Direkt under skickfragan. */}
      {motiveringsfragan && motiveringVisas(varden, motiveringsfragan.harSparatSvar) ? (
        <Falt etikett={MOTIVERING_ETIKETT} hjalp={MOTIVERING_HJALP}>
          <textarea
            rows={3}
            value={varden.motivering}
            onChange={(e) => onChange({ motivering: e.target.value })}
            className={INPUT_KLASS}
            placeholder="t.ex. mäklarbilden visar fläckig vägg bakom garderoben"
          />
        </Falt>
      ) : null}
    </div>
  );
}

/**
 * De dolda falten som serverns action las ur FormData: byte 2-6 och 8, alltid
 * i samma form. Delas mellan <FragetradetFalt> (som ocksa ager namnet) och
 * genomgangens fas 2 (som forifyller namnet fran hogen) – bada far darmed
 * exakt samma serialisering, aldrig tva som kan glida isar.
 */
export function FragetradetDoldaFalt({ svar }: { svar: FragetradetUIState }) {
  return (
    <>
      <input type="hidden" name="byggde_nytt" value={svar.byggdeNytt} />
      <input
        type="hidden"
        name="andrade_planlosning"
        value={fraga3Relevant(svar) ? svar.andradePlanlosning : ""}
      />
      <input
        type="hidden"
        name="nytt_eller_bytt"
        value={fraga4Relevant(svar) ? svar.nyttEllerBytt : ""}
      />
      <input
        type="hidden"
        name="battre_eller_liknande"
        value={fraga5Relevant(svar) ? svar.battreEllerLiknande : ""}
      />
      <input
        type="hidden"
        name="likvardigt_byte"
        value={svar.battreEllerLiknande === "battre" ? svar.likvardigtText : ""}
      />
      <input
        type="hidden"
        name="skick_forvarv"
        value={harReparationsdel(svar) ? svar.skickForvarv : ""}
      />
    </>
  );
}

/** Skapa- och redigeringsflodenas varden: fraga 1:s namn plus fragetradets svar. */
export interface FragetradetVarden extends FragetradetUIState {
  namn: string;
}

const TOMT: FragetradetVarden = { namn: "", ...TOMMA_SVAR };

/**
 * Det kombinerade faltet: "Vad gjorde du?" plus fragetradet, med dolda falt sa
 * att serverns action far exakt samma varden som korten visar. <Fragetradet>
 * ar helt kontrollerad och renderar inga namngivna falt sjalv – darfor de
 * dolda falten har.
 */
export function FragetradetFalt({
  initial,
  fel,
  onAndring,
  helaBeloppet,
  skickForsaljning,
  merkostnadsfragan,
  motiveringsfragan,
  utanNamn,
  kop,
  hjalpBakomLank = false,
}: {
  /** Se <Fraga>. */
  hjalpBakomLank?: boolean;
  /** Se <Fragetradet>. */
  kop?: Kopstillfalle;
  /** Namnet hor till projektsidans del *Vad och var* och andras dar
   *  (docs/design.md, "Projektsidan ändras i delar"). Satt: fragan visas inte
   *  och faltet skickas inte, sa att servern lamnar namnet orort. */
  utanNamn?: boolean;
  /** Se <Fragetradet>. */
  merkostnadsfragan?: { belopp: number; harRot: boolean };
  /** Se <Fragetradet>. Angiven: motiveringen skickas alltid, sa att servern
   *  skriver den – tom nar fragan inte visas. */
  motiveringsfragan?: { harSparatSvar: boolean };
  initial?: FragetradetVarden;
  /** Fraga 7, skicket vid forsaljningen – bara i projektets redigering och
   *  bara nar bostaden ar markerad som sald (da skickas det tidigare svaret,
   *  eller "" om det saknas). Utelamnad: fragan visas inte och faltet skickas
   *  inte, sa att servern lamnar vardet orort. Fragan ar annars forsaljnings-
   *  flodets; har ar den vagen att andra ett svar som redan ar givet. */
  skickForsaljning?: string;
  /** Projektets summa efter ROT – se <Fragetradet>. */
  helaBeloppet: number;
  /** Ett avvisat svar – visas vid den fraga det galler. */
  fel?: FragetradetFormFel | null;
  /** Anropas vid varje andring, sa att ett visat fel kan forsvinna. */
  onAndring?: () => void;
}) {
  const start = initial ?? TOMT;
  const [namn, setNamn] = useState(start.namn);
  const [svar, setSvar] = useState<FragetradetUIState>({
    byggdeNytt: start.byggdeNytt,
    andradePlanlosning: start.andradePlanlosning,
    nyttEllerBytt: start.nyttEllerBytt,
    battreEllerLiknande: start.battreEllerLiknande,
    merkostnad: start.merkostnad,
    likvardigtText: start.likvardigtText,
    skickForvarv: start.skickForvarv,
    motivering: start.motivering,
  });
  const [skickVidForsaljning, setSkickVidForsaljning] = useState(skickForsaljning ?? "");
  const fragaSkickForsaljning = skickForsaljning !== undefined && harReparationsdel(svar);

  return (
    <div className="flex flex-col gap-6">
      {utanNamn ? null : (
        <NamnFalt
          varde={namn}
          fel={fel?.falt === "namn" ? fel.fel : undefined}
          onChange={(v) => {
            setNamn(v);
            onAndring?.();
          }}
        />
      )}

      <Fragetradet
        varden={svar}
        fel={fel}
        helaBeloppet={helaBeloppet}
        merkostnadsfragan={merkostnadsfragan}
        motiveringsfragan={motiveringsfragan}
        kop={kop}
        hjalpBakomLank={hjalpBakomLank}
        onChange={(delvis) => {
          setSvar((s) => ({ ...s, ...delvis }));
          onAndring?.();
        }}
      />

      {fragaSkickForsaljning ? (
        <Fraga
          rubrik={SKICK_FORSALJNING_FRAGA}
          hjalp={SKICK_KOP_TEXT[kop ?? "bostaden"].hjalpForsaljning}
          hjalpBakomLank={hjalpBakomLank}
        >
          {SKICK_ORD.map((ord, siffra) => (
            <Kortval
              key={siffra}
              vald={skickVidForsaljning === String(siffra)}
              text={`${siffra} – ${ord}`}
              onClick={() => {
                setSkickVidForsaljning(String(siffra));
                onAndring?.();
              }}
            />
          ))}
        </Fraga>
      ) : null}

      {utanNamn ? null : <input type="hidden" name="namn" value={namn} />}
      <FragetradetDoldaFalt svar={svar} />
      {motiveringsfragan ? (
        <input
          type="hidden"
          name="motivering"
          value={motiveringVisas(svar, motiveringsfragan.harSparatSvar) ? svar.motivering : ""}
        />
      ) : null}
      {fragaSkickForsaljning ? (
        <input type="hidden" name="skick_forsaljning" value={skickVidForsaljning} />
      ) : null}
    </div>
  );
}

/** Fraga 1, "Vad gjorde du?" – delad av genomgangens fas 2 och redigeringen. */
export function NamnFalt({
  varde,
  fel,
  onChange,
}: {
  varde: string;
  fel?: string;
  onChange: (varde: string) => void;
}) {
  return (
    <Falt
      etikett="Vad gjorde du?"
      obligatoriskt
      fel={fel}
      hjalp="Namnet hamnar i ditt deklarationsunderlag – skriv så att någon annan förstår."
    >
      <input
        type="text"
        value={varde}
        onChange={(e) => onChange(e.target.value)}
        required
        aria-invalid={fel ? true : undefined}
        {...(fel ? { [FALTFEL_ATTRIBUT]: "" } : {})}
        className={INPUT_KLASS}
        placeholder="t.ex. måla sovrum"
      />
    </Falt>
  );
}

/**
 * Fragetradets provning fore inskickning, for den gemensamma hooken
 * useFormularfel (src/lib/formularfel-klient.ts): samma tolkning som servern,
 * med projektets belopp for merkostnadens tak (CLAUDE.md, steg 2). Ett fel
 * visas vid fragan det galler och fokus flyttas dit.
 *
 * Fragetradet hade fram till 2026-10-19 en egen hook for detta,
 * useFragetradetFormular, som gjorde samma sak som useFormularfel. Nu finns
 * monstret pa ett stalle.
 */
export function fragetradetsValidering(projektetsBelopp: number, harRot: boolean) {
  return (formData: FormData): FragetradetFormFel | null => {
    const projekt = { belopp: projektetsBelopp, harRot };
    // Ett formular utan namnfaltet – delen Frågorna pa projektsidan – provas
    // utan namnet, precis som servern gor (redigeraProjekt).
    const tolkat = formData.has("namn")
      ? tolkaFragetradetFormData(formData, projekt)
      : tolkaFragetradetSvaren(formData, projekt);
    return "fel" in tolkat ? tolkat : null;
  };
}

export type {
  BattreEllerLiknandeSvar,
  FragetradetSvar,
  JaNejSvar,
  NyttEllerBigtSvar,
};
