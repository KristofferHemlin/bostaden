// Genomgaende skarmstruktur (docs/design.md, Navigation): en toppradsapparat pa
// --yta-upphojd med logotyp och bostadsnamn – och pa skrivbord aven huvudmenyn –
// allt pa EN rad. Pa mobil ligger menyn i stallet fast i skarmens nederkant (se
// Toppnavigering). Sedan innehallet centrerat i en kolumn pa hogst 680px i ETT
// kort pa --yta-upphojd. Inga kort i kort. Adressen ligger ALLTID i toppraden,
// pa varenda skarm. Sidrubriken upprepar aldrig bostadsnamnet – den sager vad
// sidan visar ("Kvitton", "Projekt", ...). Startskarmen har ingen sidrubrik
// alls: den aktiva fliken heter redan "Oversikt".

import Link from "next/link";
import {
  Children,
  cloneElement,
  isValidElement,
  useId,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from "react";
import { ToppradAdress } from "@/components/bostadsvaxlare";
import { FaltEtikettGivare } from "@/components/falt-etikett";
import { Installningslank, Toppnavigering } from "@/components/toppnavigering";
import { FRISKRIVNINGEN } from "@/lib/friskrivning";
import { forsakringAvgarRad, privatAvgarRad, rotAvgarRad } from "@/lib/kvittolista";

// Fokus och fel delar aldrig farg (docs/design.md, "Fokus är en plats, ett fel
// är en dom"; CLAUDE.md, "Fokus och fel får aldrig dela färg"). Fokus ar en
// ring UTANFOR faltet i --text-primar – samma ton som ett valt kort har – och
// sager bara var hon star. Ogiltigt ar en kant INNANFOR i --accent, feltextens
// ton, och hanger pa aria-invalid, sa att det som lases upp och det som syns ar
// samma tillstand. Ring (box-shadow) och kant (border) ar olika egenskaper och
// syns samtidigt: hon star oftast i faltet som ar fel. Kanten ar 2 px
// genomskinlig i vila, och utfyllnaden 2 px mindre, sa att faltet har samma
// matt som forut. Matt i Chrome i tester/fokus-och-fel-webblasare.test.ts.
export const INPUT_KLASS =
  "w-full rounded-lg border-2 border-transparent bg-yta-nedsankt px-[10px] py-[10px] font-granssnitt text-base text-text-primar outline-none placeholder:text-text-dampad focus:ring-2 focus:ring-text-primar aria-[invalid=true]:border-accent";

// Hjalptexter under falt (docs/design.md, "Tva textfarger bar information"):
// --text-sekundar, aldrig --text-dampad, och aldrig mindre an 14px pa telefon.
// Dampningen bars av storlek och vikt, inte av en blekare ton. Felmeddelanden under falt har samma storlek – de tar samma plats.
export const HJALPTEXT_KLASS = "font-granssnitt text-sm text-text-sekundar";
export const FALTFEL_KLASS = "font-granssnitt text-sm text-accent";

export const PRIMARKNAPP_KLASS =
  "flex min-h-[44px] w-full items-center justify-center rounded-full border border-transparent bg-accent px-5 py-3 font-granssnitt text-base font-medium text-yta-upphojd transition-colors hover:bg-accent-mork disabled:opacity-60";

// Sekundarknapparna har en 1px kant i --sand-mork, inputfalten ingen
// (docs/design.md, "Tryckbart och skrivbart skiljs at med form"): fylld yta med
// kant betyder tryck, fylld yta utan kant betyder skriv.
export const SEKUNDARKNAPP_KLASS =
  "flex min-h-[44px] w-full items-center justify-center rounded-full border border-sand-mork px-5 py-3 font-granssnitt text-base text-text-primar transition-colors hover:bg-yta-nedsankt";

// Sandknapp: samma form och hojd som primarknappen men i --sand med
// --text-primar (docs/design.md, Inloggningssidan). Bar aldrig orange – den ar
// en vag in i produkten men inte den handling skarmen finns for.
export const SANDKNAPP_KLASS =
  "flex min-h-[44px] w-full items-center justify-center rounded-full border border-sand-mork bg-sand px-5 py-3 font-granssnitt text-base font-medium text-text-primar transition-colors hover:bg-sand-mork disabled:opacity-60";

// Svaren i en bekraftelse eller en fraga (docs/design.md, "Vad 44 px-regeln
// galler"): fristaende textkontroller, 44 px hoga. En dialog finns for att
// handlingen kostar nagot att missa – da far dess svar inte vara de minsta
// kontrollerna pa skarmen. Aldrig orange: att radera bevisning ar inte den
// handling produkten vill uppmuntra (docs/design.md, "Bilagor").
//
// Tva svar bredvid varandra delar raden lika (flex-1) med luft emellan, sa att
// ingen av ytorna kan ta den andras tryck.
export const DIALOGSVAR_RAD_KLASS = "flex gap-4";
export const DIALOGSVAR_KLASS =
  "flex min-h-[44px] flex-1 items-center justify-center rounded-full px-4 font-granssnitt text-sm transition-colors hover:bg-yta-nedsankt disabled:opacity-60";
// Den dampade vagen ut ur en dialog dar en annan vag ar primarknappen ("Spara
// ändå" under "Bifoga något"): textlank till utseendet, men hela radens bredd
// och 44 px hojd som tryckyta.
export const DAMPAD_DIALOGVAG_KLASS =
  "flex min-h-[44px] w-full items-center justify-center rounded-full font-granssnitt text-sm text-text-sekundar underline transition-colors hover:bg-yta-nedsankt disabled:opacity-60";

/**
 * Friskrivningen (docs/design.md, Exportvyn): en dampad rad, inte en
 * Meddelanderuta. Den bor pa exportvyn, dar anvandaren tar med sig siffror ut
 * ur appen, och ingen annanstans: fragetradet och de tva skarmarna vid
 * forsaljningen har den inte sedan 2026-11-22. Listan halls av
 * tester/friskrivningens-stallen.test.ts. Lydelsen ligger i
 * src/lib/friskrivning.ts, som bilagepaketets forsattssida ocksa laser.
 */
export function Friskrivning() {
  return (
    <p className="font-granssnitt text-sm text-text-sekundar">{FRISKRIVNINGEN}</p>
  );
}

/**
 * Forklaringsrutan (docs/design.md, Meddelanderutor): nagot som hor till sidan
 * och har statt dar hela tiden. --sand mot kortets yta, ingen ram, ingen ikon.
 * Hogst en per skarm. En handelse som just intraffat ar en Bekraftelseruta.
 */
export function Meddelanderuta({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg bg-sand px-3 py-3 font-granssnitt text-sm text-text-primar">
      {children}
    </div>
  );
}

/**
 * Bekraftelserutan (docs/design.md, Meddelanderutor): en handelse som just
 * intraffat – nagot sparades, skickades eller fylldes i. --bg-klart med
 * --text-klart, samma form som forklaringsrutan.
 */
export function Bekraftelseruta({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg bg-bg-klart px-3 py-3 font-granssnitt text-sm text-text-klart">
      {children}
    </div>
  );
}

/**
 * Nagot fattas och hon behover gora nagot (docs/design.md, "När något inte
 * kom med"): en rubrik, en rad och ibland en knapp, med en kant i accent.
 * Meningen bar beskedet, kanten forstarker det. role="alert", sa att den nar
 * den som inte ser skarmen.
 */
export function Varningsruta({
  rubrik,
  rad,
  children,
  stilla = false,
}: {
  rubrik: string;
  rad: string;
  children?: ReactNode;
  /** Upplysningen kommer medan hon skriver: den ska inte avbryta uppläsningen. */
  stilla?: boolean;
}) {
  return (
    <div
      role={stilla ? "status" : "alert"}
      className="rounded-lg border-l-4 border-accent bg-fel-yta px-3 py-3 font-granssnitt text-sm text-text-primar"
      data-varningsruta=""
    >
      <p className="font-semibold">{rubrik}</p>
      <p className="mt-0.5">{rad}</p>
      {children}
    </div>
  );
}

export function Listrad({
  namn,
  status,
  tillstand,
  underStatus,
  rot,
  forsakring,
  privat,
  raknasMed,
  belopp,
  beloppDampat = false,
  beloppSaknas,
  href,
  strackt,
  atgard,
  bild,
  slutknapp,
  anteckning = false,
  kursivStatus = false,
  bilaga,
}: {
  namn: string;
  status?: string;
  /**
   * Kvittots tillstand, direkt under statusraden och fore avdragsraderna –
   * t.ex. "Daterat före tillträdet · räknas inte i underlaget" (docs/design.md,
   * "Ett kvitto som ingår i basen men inte i avdraget säger det på sin rad",
   * exemplets ordning). Det ar vad som galler for hela kvittot, och lases
   * fore det som dras av fran det.
   */
  tillstand?: string;
  /**
   * Valfri tredje rad, dampad precis som status men pa en egen rad i stallet
   * for hopslagen med "·" – anvands for ett faktum om posten som inte hor
   * ihop med leverantor/datum, t.ex. att bilaga saknas (produktspec 4.7).
   * Inget eget varningsutseende: samma text-sekundar, ingen ikon, ingen farg.
   * Flera fakta ger flera rader, t.ex. "varav ROT … kr, avgår" (docs/design.md,
   * Listrader) pa ett kvitto som ocksa saknar bilaga.
   */
  underStatus?: string | string[];
  /**
   * Text i beloppets plats nar raden inte har nagot belopp – dampad, aldrig
   * en nolla (docs/design.md, Projektlistan: "Ett projekt utan kvitton visar
   * inget belopp, och aldrig 0 kr"). Ignoreras nar belopp ar satt.
   */
  beloppSaknas?: string;
  /**
   * Beloppet star kvar men raknas inte – ett kvitto som inte hor till
   * bostaden (docs/design.md, "Raden visar tillståndet i stället för talet").
   * Samma typsnitt, dampad farg.
   */
  beloppDampat?: boolean;
  /**
   * ROT i oren som avgar fran radens belopp. Ger den dampade raden "varav ROT
   * … kr, avgår" overst bland underraderna (docs/design.md, Listrader: "ROT-
   * raden hor till kvittoraden, overallt den visas"). Under namnet, aldrig
   * under beloppet. 0 eller null ger ingen rad. Bor i komponenten sa att ingen
   * skarm kan visa en kvittorad utan den.
   */
  rot?: number | null;
  /** Kvittots del av projektens forsakringsersattning, i oren: raden
   *  "varav försäkringen … kr, avgår" (docs/design.md, "Försäkringsärendet"). */
  forsakring?: number | null;
  /**
   * Privat del i oren. Ger "varav … hörde inte till bostaden, avgår" direkt
   * under ROT-raden (docs/design.md, Listrader). 0 eller null ger ingen rad.
   */
  privat?: number | null;
  /**
   * "1 kr räknas med" – vad kvittot raknas med nar nagot dragits av
   * (raknasMedRad i src/lib/kvittolista.ts). En egen dampad rad, sist bland
   * beloppen, efter bada avdragen (docs/design.md, Listrader): pa samma rad
   * som ett avdrag lases den som det avdragets resultat. Null ger ingen rad.
   */
  raknasMed?: string | null;
  belopp?: string;
  href?: string;
  /**
   * Anvand en utstrackt lank i stallet for att svepa hela raden i <Link>
   * (docs/design.md, "Listrader"): namnet blir den riktiga lanken (en enda,
   * for skarmlasare), och dess `::after` tacker hela ytan – INTE bara den
   * har radens egen box, utan den narmsta forfader som satt `position:
   * relative`. Den forfadern maste satsas av anroparen, ETT STEG OVANFOR den
   * har raden, och far da omsluta ovrigt innehall (t.ex. kvittorader under
   * ett projekt) som ocksa ska bli klickbart. Utan `strackt` (default) sveps
   * hela radens synliga innehall i <Link> som forut – ratt nar raden inte ar
   * en del av ett storre kort.
   *
   * Hovringen hor da OCKSA hemma pa anroparens `relative`-element (samma ett
   * som ovan), inte har inne i Listrad (docs/design.md, "Listrader":
   * "markeringen hor pa samma element som bar group och relative") – annars
   * tacker fargen bara Listrads egen (mindre) box och inte hela kortet
   * klicket faktiskt galler. Rack med en vanlig `hover:bg-yta-hover` dar,
   * ingen `group`-klass: det ar samma element som hovras och som ska fargas.
   */
  strackt?: boolean;
  atgard?: boolean;
  /** Liten miniatyr till vanster – anvands for utkast som annu bara ar en bild. */
  bild?: { src: string; alt: string };
  /**
   * Valfri kontroll langst till hoger, UTANFOR radens klickyta – anvands for
   * soptunnan pa utkast (docs/design.md, "Kvittolistan"). Kraver `href`; ligger
   * bredvid lanken med egen luft sa den inte traffas av misstag.
   */
  slutknapp?: ReactNode;
  /**
   * Namnet ar kvittots anteckning. Den far tva rader och klipps forst
   * darefter (docs/design.md, "Anteckningen får två rader där den är radens
   * huvudtext"); ett projektnamn eller en leverantor stannar pa en.
   */
  anteckning?: boolean;
  /**
   * Statusraden – forsta raden under namnet – i kursiv (docs/design.md,
   * Kvittolistan, "Kvittoraden ska gå att skilja från nästa"). Den ar den
   * enda raden som alltid finns, sa den markerar var varje rad borjar.
   * Kvittolistan, startskarmens sex senaste och projektets kvittolista.
   */
  kursivStatus?: boolean;
  /**
   * Bilagemarket sist pa statusraden (docs/design.md, "Kvittoraden ska gå att
   * skilja från nästa"), i ett av tva lagen: bilaga finns eller saknas.
   * `etikett` ar tillganglighetsetiketten och beskrivningen vid hovring.
   * Utelamnat ger inget marke. Det ar ingen atgardsprick: dampat, sist, och
   * en kontur i stallet for en fylld orange prick forst.
   */
  bilaga?: { finns: boolean; etikett: string };
}) {
  const namnInnehall =
    strackt && href ? (
      <Link href={href} className="after:absolute after:inset-0 after:content-['']">
        {namn}
      </Link>
    ) : (
      namn
    );

  const innehall = (
    <div className="flex items-baseline justify-between gap-3 p-4">
      {bild ? (
        <img
          src={bild.src}
          alt={bild.alt}
          className="h-10 w-10 shrink-0 self-center rounded-md object-cover"
        />
      ) : null}
      <div className="min-w-0 flex-1">
        <p
          className={`${anteckning ? "line-clamp-2 break-words" : "truncate"} font-granssnitt text-base text-text-primar`}
        >
          {namnInnehall}
        </p>
        {status ? (
          <p
            className={`mt-0.5 flex items-center gap-1.5 font-granssnitt text-sm text-text-sekundar${kursivStatus ? " italic" : ""}`}
          >
            {atgard ? (
              <span
                aria-hidden
                className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
              />
            ) : null}
            {status}
            {bilaga ? <BilagaMarke {...bilaga} /> : null}
          </p>
        ) : null}
        {[
          tillstand,
          rotAvgarRad(rot ?? null),
          forsakringAvgarRad(forsakring ?? null),
          privatAvgarRad(privat ?? null),
          raknasMed,
          ...(Array.isArray(underStatus) ? underStatus : [underStatus]),
        ]
          .filter((rad): rad is string => !!rad)
          .map((rad) => (
            <p key={rad} className="mt-0.5 font-granssnitt text-sm text-text-sekundar">
              {rad}
            </p>
          ))}
      </div>
      {belopp ? (
        <span
          className={`shrink-0 font-rubrik text-base tabular-nums ${beloppDampat ? "text-text-sekundar" : "text-text-primar"}`}
        >
          {belopp}
        </span>
      ) : beloppSaknas ? (
        <span className="shrink-0 font-granssnitt text-sm text-text-sekundar">
          {beloppSaknas}
        </span>
      ) : null}
    </div>
  );

  // Utstrackt lank: `innehall` renderas rakt av (namnet bar redan sin egen
  // <Link> med `::after` ovan) – ingen ny <Link> sveper hela raden, och ingen
  // `position: relative` sats HAR, sa `::after` letar sig upp till anroparens
  // egen forfader i stallet (docs/design.md, "Listrader").
  if (href && strackt) {
    return innehall;
  }

  if (href) {
    const lank = (
      <Link
        href={href}
        className="block min-w-0 flex-1 transition-colors hover:bg-yta-hover hover:[--radens-yta:var(--yta-hover)]"
      >
        {innehall}
      </Link>
    );
    // Utan slutknapp ar lanken hela raden; flex-klasserna ovan ar da inerta.
    if (slutknapp) {
      return (
        <div className="flex items-stretch">
          {lank}
          {slutknapp}
        </div>
      );
    }
    return lank;
  }
  return innehall;
}

/**
 * Barnen till ett Falt, med bindningen till meningen pa det forsta elementet
 * nar faltet har ett fel. Det forsta elementet ar faltet: ett falt kan ha en
 * rad efter sig (t.ex. "Inbjudan gäller den här adressen."), sa det ar inte
 * bara ett ensamt barn som binds. Uppmatt 2026-10-19: registreringens
 * e-postfalt hade tva barn och fick ingen bindning alls.
 *
 * Barnen gar ALLTID genom Children.map, med eller utan fel, sa att de har
 * samma form och samma nycklar i bada lagena. Fram till 2026-10-20 mappades de
 * bara nar ett fel fanns: utan fel ett ensamt element, med fel en lista med
 * nyckel. React monterar om ett barn vars form bytts, och en okontrollerad
 * input tappade da sitt varde i samma stund som den avvisades – och igen vid
 * forsta tangenttrycket, nar felet forsvann.
 */
export function bindFaltet(
  children: ReactNode,
  fel: string | undefined,
  felId: string,
): ReactNode {
  let bundet = false;
  return Children.map(children, (barn) => {
    if (bundet || !isValidElement(barn)) return barn;
    bundet = true;
    if (!fel) return barn;
    return cloneElement(barn as ReactElement<Record<string, unknown>>, {
      "aria-invalid": true,
      "aria-describedby": felId,
    });
  });
}

export function Falt({
  etikett,
  children,
  hjalp,
  fel,
  fattas,
  obligatoriskt,
  markering,
}: {
  etikett: string;
  children: ReactNode;
  hjalp?: string;
  /**
   * Ett kort ord efter etiketten i --text-sekundar, t.ex. "Avläst" pa ett
   * falt avlasningen fyllt i (docs/design.md, "Kvittosidorna, ny form").
   */
  markering?: string;
  /**
   * Varfor faltet avvisades (docs/design.md, "Nar ett formular vagrar"). Tar
   * hjalptextens plats – samma storlek, samma rad – och bar role="alert" sa
   * att det nar den som inte ser skarmen. Faltet far `aria-invalid` och
   * `aria-describedby` som pekar pa meningen, sa att den som anvander
   * skarmlasare vet vilket falt felet galler. Anroparen satter
   * FALTFEL_ATTRIBUT pa inputen, sa att fokus kan flyttas dit.
   */
  fel?: string;
  /** Avlasningen kunde inte lasa faltet (docs/design.md, "När något inte kom
   *  med"): meningen tar hjalptextens plats och faltet far en kant. Inget fel
   *  annu – hon har inte forsokt spara. */
  fattas?: string;
  /**
   * Liten markering vid etiketten for obligatoriska falt (docs/design.md,
   * "Hjalptexter under falt"). Ersatter hjalptexter som bara sa "Obligatoriskt"
   * eller "Valfritt". Anvands bara pa formular dar bade obligatoriska och
   * valfria falt forekommer – dar alla falt kravs sager markeringen inget.
   */
  obligatoriskt?: boolean;
}) {
  const felId = useId();
  const falt = bindFaltet(children, fel, felId);
  return (
    <label className="block">
      <span className="mb-1.5 block font-granssnitt text-sm text-text-sekundar">
        {etikett}
        {obligatoriskt ? (
          <span aria-hidden className="ml-0.5 text-text-sekundar">
            *
          </span>
        ) : null}
        {markering ? (
          <span className="ml-2 rounded-full bg-yta-nedsankt px-2 py-0.5 text-xs text-text-sekundar" data-markering="">
            {markering}
          </span>
        ) : null}
      </span>
      {/* Etiketten foljer med till kontroller med egna namn – datumfaltets
          rutor (src/components/falt-etikett.tsx). */}
      <span
        className={fattas && !fel ? "block [&_input]:border-accent [&_textarea]:border-accent" : "block"}
        {...(fattas && !fel ? { "data-fattas": "" } : {})}
      >
        <FaltEtikettGivare etikett={etikett}>{falt}</FaltEtikettGivare>
      </span>
      {fel ? (
        <span id={felId} role="alert" className={`mt-1 block ${FALTFEL_KLASS}`}>
          {fel}
        </span>
      ) : fattas ? (
        <span className="mt-1 block font-granssnitt text-sm font-medium text-text-primar">{fattas}</span>
      ) : hjalp ? (
        <span className={`mt-1 block ${HJALPTEXT_KLASS}`}>
          {hjalp}
        </span>
      ) : null}
    </label>
  );
}

/**
 * En valfri, hopfalld del av ett formular (docs/design.md, "Utfallbara
 * sektioner"): "Betalades ett annat datum?", "Anlitade du nagon?", "Var nagot pa
 * kvittot privat?", ROT-raden i inmatningen. Alla foljer samma monster.
 *
 * Raden ska se ut som nagot man kan oppna, inte en rubrik med en liten pil i
 * kanten (docs/design.md, "ROT-avdrag" – bekraftat i anvandning att en tunn
 * textrad las som en rubrik och inte hittades). Darfor har knappen samma
 * yta som ett inmatningsfalt – `bg-yta-nedsankt`, rundade horn, riktig
 * innerpadding och minst 44px hojd for traffytan – i stallet for att bara vara
 * text med en pil bredvid. Ingen understrykning, --text-primar i normal vikt,
 * och en tydlig chevron till hoger som pekar nedat och roterar 180 grader nar
 * sektionen ar oppen. Ingen toggle och ingen kryssruta – fragan ska ga att
 * ignorera helt.
 *
 * Hopfallt ar alltid forvalet, utom nar sektionen redan har ett sparat varde –
 * det avgor anroparen via `oppen`. En gissning fran automatisk avlasning ar
 * INTE ett skal att falla ut sektionen at anvandaren (docs/design.md,
 * "ROT-avdrag": gissar appen fel motstas nagon som inte har ROT alls av ett
 * skattebegrepp utan anledning). Samlas flera pa samma stalle ska de ha samma
 * luft mellan sig som mellan tva falt.
 */
export function UtfallbarSektion({
  etikett,
  oppen,
  onToggle,
  children,
}: {
  etikett: string;
  oppen: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={oppen}
        className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg bg-yta-nedsankt px-3 py-3 text-left font-granssnitt text-sm text-text-primar outline-none transition-colors hover:bg-yta-hover focus-visible:ring-2 focus-visible:ring-text-primar"
      >
        {etikett}
        <ChevronNed
          className={`h-5 w-5 shrink-0 text-text-sekundar transition-transform ${
            oppen ? "rotate-180" : ""
          }`}
        />
      </button>
      {oppen ? <div className="mt-3">{children}</div> : null}
    </div>
  );
}

/**
 * Bilagemarket (docs/design.md, "Kvittoraden ska gå att skilja från nästa"):
 * ett dokument i kontur, 16 px, i tva lagen. Bilaga finns: konturen i
 * --bilaga-finns, inget snedstreck. Bilaga saknas: konturen i
 * --bilaga-saknas, med ett snedstreck. Formen bar betydelsen och fargen
 * forstarker den – rott mot gront ar det vanligaste fargblindhetsparet, sa
 * snedstrecket far aldrig ersattas av enbart farg.
 *
 * Snedstrecket ar 2 tjockt och ligger ovanpa ett bredare streck i radens
 * yta, sa att det skiljer sig fran konturen: med konturens 1,5 blev det
 * omkring en pixel och smalte ihop med hornvikningen. Ytan ar variabeln
 * --radens-yta, som satts dar raden far sin bakgrund – aldrig ett hardkodat
 * varde, eftersom raderna ligger pa olika ytor.
 */
function BilagaMarke({ finns, etikett }: { finns: boolean; etikett: string }) {
  return (
    <span
      role="img"
      aria-label={etikett}
      title={etikett}
      data-bilaga={finns ? "finns" : "saknas"}
      className={`inline-flex shrink-0 ${finns ? "text-bilaga-finns" : "text-bilaga-saknas"}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="h-4 w-4"
      >
        <path d="M14 3v5h5" />
        <path d="M18 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8l6 6v10a2 2 0 0 1-2 2z" />
        {finns ? null : (
          <>
            <path d="M4 4l16 16" strokeWidth={5} style={{ stroke: "var(--radens-yta)" }} />
            <path d="M4 4l16 16" strokeWidth={2} />
          </>
        )}
      </svg>
    </span>
  );
}

/** Chevronen i en utfallbar sektion (docs/design.md, "Utfällbara sektioner"):
 *  pekar nedat och roteras 180 grader av anroparen nar sektionen ar oppen. */
export function ChevronNed({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

/**
 * Ett kort pa --yta-upphojd mot sidbakgrunden, avgransat av sin yta plus en
 * 1px --linje (docs/design.md, "Ytstegen" och "Genomgaende struktur") – ytstegen
 * ar for sma for att bara granser ensamma. Innehall av olika slag hor hemma i OLIKA kort, med luft emellan –
 * pa oversikten ar metriken ett kort och kvittolistan ett annat. Anvands med
 * <Skarm egnaKort>, som da later sidan komponera sina egna kort i stallet for
 * att svepa in allt i ett.
 */
export function Kort({
  children,
  className,
  som = "div",
  yta = "upphojd",
}: {
  children: ReactNode;
  className?: string;
  /** "span" nar kortet ligger i en <button>, som bara far ha frasinnehall.
   *  Anroparen satter display i className – en span ar annars inline. */
  som?: "div" | "span";
  /** Kortets yta. Upphojd overallt i appen; "bas" bara dar kortet ligger pa
   *  en upphojd yta – ett kort tar alltid motsatt yta mot det det ligger pa,
   *  annars forsvinner det in i den (docs/design.md, "Sidans sektioner ska
   *  synas som sektioner"). */
  yta?: "upphojd" | "bas";
}) {
  const Element = som;
  return (
    <Element
      // --radens-yta foljer kortets yta: bilagemarkets bakgrundsstreck laser
      // den (BilagaMarke nedan), och raderna ligger pa kortet.
      className={`overflow-hidden rounded-xl border border-linje ${yta === "bas" ? "bg-yta-bas [--radens-yta:var(--yta-bas)]" : "bg-yta-upphojd [--radens-yta:var(--yta-upphojd)]"}${
        className ? ` ${className}` : ""
      }`}
    >
      {children}
    </Element>
  );
}

/**
 * Versal avdelningsrubrik (docs/design.md, "Minsta textstorlek är 14 px"):
 * 14 px, versaler och sparrning. Versaler och sparrning ar idiomet som gor
 * den till en rubrik; storleken ar inte en del av idiomet. En komponent och
 * inte en klassrad per sida – elva kopior av samma idiom var skalet att de
 * kunde glida ifran varandra. `className` bar bara avstandet runt den.
 */
export function Avdelningsrubrik({
  children,
  className,
  som = "p",
}: {
  children: ReactNode;
  className?: string;
  som?: "p" | "span";
}) {
  const Tagg = som;
  return (
    <Tagg
      className={`font-granssnitt text-sm uppercase tracking-wide text-text-sekundar${
        className ? ` ${className}` : ""
      }`}
    >
      {children}
    </Tagg>
  );
}

export interface SkarmProps {
  bostadsnamn: string;
  rubrik?: string;
  /**
   * Valfritt block direkt under sidrubriken – t.ex. en informationsknapp vid
   * listans rubrik (docs/design.md, "Grupperingslistan"). Ligger utanfor
   * innehallskortet, som ett syskon till <h1>.
   */
  rubrikExtra?: ReactNode;
  /** `lank` ersatter next/link for en tillbakalank som bar mer an sin adress,
   *  t.ex. redovisningssattet (src/app/export/redovisningssatt.tsx). */
  bakLank?: BakLank;
  /** Direkt under tillbakalanken: raknaren i deklarationsforslaget
   *  (src/components/fragehuvud.tsx). */
  huvud?: ReactNode;
  /**
   * Later sidan komponera sina egna <Kort> med luft emellan i stallet for att
   * <Skarm> sveper in alla children i ETT kort. Anvands pa oversikten.
   */
  egnaKort?: boolean;
  children: ReactNode;
}

/**
 * Innehallskolumnen (docs/design.md, Skrivbordsvyn): en bredd, inga undantag.
 * Metrikraden, korten, formularen, listorna och exportens tabeller ligger alla
 * har. Anvands av <Skarm> och av de sidor som star utan den (landningssidan,
 * felsidan, integritetspolicyn) – ingen skarm satter en egen bredd.
 */
export const KOLUMN_KLASS = "mx-auto w-full max-w-[680px]";

export function Skarm({
  bostadsnamn,
  rubrik,
  rubrikExtra,
  bakLank,
  huvud,
  egnaKort,
  children,
}: SkarmProps) {
  return (
    <div className="min-h-screen w-full bg-yta-bas">
      {/* Topprad pa --yta-upphojd: logotyp + bostadsnamn, och pa skrivbord aven
          huvudmenyn – allt pa en rad (docs/design.md, Navigation). Pa mobil
          hamnar <Toppnavigering> i stallet fast i nederkanten. */}
      <div className="w-full border-b border-linje bg-yta-upphojd">
        {/* Toppraden spanner HELA skarmbredden – 680px-kolumnen galler bara
            innehallet under (docs/design.md, Skrivbordsvyn). Anvands samma
            max-w har klumpar logotyp, adress, flikar och kugghjul ihop sig
            mitt pa en bred skarm och adressen kapas i onodan. */}
        <div className="flex w-full items-center gap-3 px-4 py-3">
          {/* Tre zoner pa en rad (docs/design.md, Skrivbordsvyn): adressen till
              vanster med sin egen plats, kugghjulet till hoger, flikarna i
              utrymmet daremellan. Adressen (flex-1, min-w-0) tar den plats som
              blir over och kapas med ellips nar den ar for lang – aldrig av
              flikarna, som star med sin fulla bredd och aldrig krymper.
              Adressen – och vaxlaren nar anvandaren har fler an en bostad
              (src/components/bostadsvaxlare.tsx). Med en bostad ar den
              oforandrad: logotyp och adress i en lank till oversikten. */}
          <ToppradAdress bostadsnamn={bostadsnamn} />
          <Toppnavigering />
          {/* Kugghjulet ligger i toppraden pa bade mobil och skrivbord, langst
              till hoger (docs/design.md, Navigation). */}
          <Installningslank />
        </div>
      </div>

      {/* Nederkantsmarginal sa att innehallet inte doljs bakom den fasta
          mobilnavigationen. */}
      <main className={`${KOLUMN_KLASS} px-4 py-6 pb-28 sm:py-10 sm:pb-10`}>
        {bakLink(bakLank)}
        {huvud}

        {rubrik ? (
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 px-1">
            <h1 className="font-rubrik text-xl text-text-primar sm:text-2xl">{rubrik}</h1>
            {rubrikExtra}
          </div>
        ) : null}

        {egnaKort ? (
          <div className="flex flex-col gap-4 sm:gap-5">{children}</div>
        ) : (
          // --radens-yta som i Kort: bilagemarkets bakgrundsstreck laser den.
          // Utan den foll strecket tillbaka pa currentColor, och snedstrecket
          // pa projektsidan blev en tjock tegelrod bom (uppmatt 2026-11-17).
          <div className="overflow-hidden rounded-xl border border-linje bg-yta-upphojd [--radens-yta:var(--yta-upphojd)]">
            {children}
          </div>
        )}
      </main>
    </div>
  );
}

type BakLank = {
  href: string;
  text: string;
  lank?: ComponentType<{ href: string; className: string; children: ReactNode }>;
};

/** Tillbakalankens utseende, ocksa for en knapp som gar ett steg tillbaka
 *  inne i en fraga (skickflodet vid forsaljningen). */
export const BAKLANK_KLASS =
  "-mb-1 -mt-3 inline-block px-1 py-3 font-granssnitt text-sm text-text-sekundar hover:text-text-primar";

function bakLink(bak?: BakLank) {
  if (!bak) return null;
  const L = bak.lank ?? Link;
  return (
    <L
      href={bak.href}
      // 44 px hog tryckyta (docs/design.md, "Vad 44 px-regeln gäller": en
      // tillbakalank namns uttryckligen). Padding med negativ marginal, sa att
      // texten och rubriken under star dar de stod: 20 px text + py-3 = 44,
      // -mt-3 tar tillbaka det ovanfor och -mb-1 lamnar de 8 px mb-2 gav.
      className={BAKLANK_KLASS}
    >
      ← {bak.text}
    </L>
  );
}
