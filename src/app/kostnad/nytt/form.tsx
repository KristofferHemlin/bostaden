"use client";

// Steg 5 + 9 + dokumentavlasning (produktspec avsnitt 2b och 9, docs/design.md
// "Inmatningen har fem falt, inget mer", "Kostnadsformularets ordning",
// "Bilagor", "Datum i kostnadsformularet", "Inmatningen staller inga
// skattefragor").
//
// FEM FALT, INGET MER (docs/design.md, "Inmatningen har fem falt, inget mer").
// Formularet innehaller bilaga, belopp, datum, leverantor och anteckningen "Vad
// gallde det?" – ingenting annat. Ordet "projekt" syns inte har.
//
// Det som INTE ryms i inmatningen gors i efterhand fran kvittots detaljvy:
//   * Betaldatum som skiljer sig fran kvittots datum -> "Andra uppgifter".
//   * Uppdelning pa flera rader eller projekt -> "Dela upp".
//   * Koppling till en befintlig gruppering -> klassificeringsgenomgangen.
// Datumfaltet ar BETALDATUMET (docs/design.md, "Det enda datumfältet i ett nytt
// kvitto är betaldatumet") – det som avgor vilket ar kvittot raknas pa.
// Dokumentdatumet foljer med fältet, utom nar avlasningen last ett eget
// dokumentdatum som skiljer sig fran betaldagen (en faktura med en stampel
// "Betald"): da VISAS det som ett andra falt, "Kvittots datum", sa att
// sorteringen, tilltradesgransen och notisen om kvittodatum provar ratt dag –
// och sa att hon kan se och andra det datum tilltradesfragan galler
// (docs/design.md, "Ändra datumet måste leda till det datum som prövas").
//
// UNDANTAG: ROT-raden "Drogs ROT av på fakturan?" (docs/design.md,
// "ROT-avdrag"). Raden visas ALLTID – utfalld nar dokumentavlasningen last ett
// ROT-belopp (ingen gissning: har modellen last det ur fakturan finns det dar,
// och ett dolt ifyllt falt ar samma fel som ett tomt omarkt falt), hopfalld
// annars – da ar en automatisk utfallning en gissning om vem som har ROT.
// Att dolja raden helt nar ingenting lastes av gor faltet onaabart nar
// avlasningen misslyckas eller kvittot ar handskrivet. Ett enda falt:
// ROT-beloppet i kronor. Raden far lamnas tom och fyllas i senare via "Andra
// uppgifter".
//
// Ordning: BILAGAN FORST, sedan belopp, datum, leverantor och "Vad gallde det?".
// Den som just handlat vill fota kvittot och fa resten ifyllt, inte skriva fem
// falt och sedan bifoga.
//
// Bilagor: webblasarens filknapp visas ALDRIG. Sista rutan i miniatyrraden ar en
// streckad "Lagg till"-ruta med filinputen dold bakom. Flera filer tas emot –
// raden vaxer med en ruta per fil, var och en med ett kryss for att tas bort
// innan sparning. Under raden en dampad rad med format och storleksgrans. Ingen
// varning nar bilaga saknas. Avlasningen kors pa den forsta bilagan.
//
// UTKAST (produktspec, avsnittet "Dokumentavlasning"). Nar den forsta filen
// valts skapas kostnaden direkt som ett utkast (skapaUtkast) och filen laddas
// upp till sin RIKTIGA plats via en signerad URL – aldrig via en
// serverless-funktion. Analysen laser filen darifran. Svaret fyller BARA tomma
// falt och skriver aldrig over nagot anvandaren skrivit. Analysen blockerar
// aldrig sparandet, men ar aldrig tyst (produktspec, "Dokumentavlasning"):
// nar bilagan laddats upp far faltgruppen ett av tre tillstand – AVLAST
// (faltet ifyllt, markerat), FALTET KUNDE INTE LASAS (faltet tomt, markerat per
// falt) eller AVLASNINGEN KORDES INTE (ett meddelande over hela gruppen, aldrig
// tekniskt). Under sjalva avlasningen visas en diskret statusrad.
//
// Sparningen UPPDATERAR utkastet (sparaKostnad med utkast_id) – inget nytt
// skapas. Avbryter anvandaren ligger kvittot kvar som ett utkast; det syns i
// listan och i genomgangen och rensas aldrig automatiskt. Valjs ingen fil alls
// skapar sparningen en ny kostnad som vanligt.
//
// Medan det finns ett utkast sparas belopp, datum, leverantor, ROT och
// anteckningen lopande
// pa det (sparaUtkastfalten, docs/design.md "Ett kvittoutkast minns det hon
// skrev") – beloppet i utkast_belopp, aldrig i totalbelopp, sa att utkastet
// forblir ett utkast tills hon sparar.
//
// Aterupptas ett utkast (?utkast= pa lanken fran listan) visas de redan
// uppladdade bilagorna och de falt hon sparat. Avlasningen kors pa den forsta
// bilagan bara om den inte redan lasts av OCH inget av falten ar ifyllt.
//
// Forhandsvisningen (docs/design.md, "Bilagor") RENDERAR den forsta bilagan i
// full bredd OVANFOR miniatyrraden – samma ordning som pa ett sparat kvitto,
// stor bild forst och raden under. Bild som bild, PDF renderad till en bild av
// sin forsta sida med pdf.js, aldrig webblasarens inbyggda visare. En ikon ar
// sista utvag nar renderingen misslyckas, inte utgangslaget.
//
// "Vad gallde det?": valfritt fritextfalt som sparas i kostnadens anteckning.
// Atta ar senare ar den raden plus bilagan det som gor klassificeringen mojlig,
// sa hjalptexten uppmuntrar en beskrivande mening, inte ett ord.
//
// ROT-raden ar en UtfallbarSektion (docs/design.md, "Utfallbara sektioner",
// "ROT-avdrag"): en knapp "Drogs ROT av på fakturan?" med en tydlig chevron
// till hoger, ingen understruken lank. Den renderas ALLTID. Har avlasningen
// last ett ROT-belopp ur fakturan ar raden UTFALLD direkt – det ar ingen
// gissning nar modellen faktiskt last det, och ett dolt ifyllt falt ar samma
// fel som ett tomt omarkt falt. Hittades inget belopp ar raden HOPFALLD; att
// falla ut den anda vore en gissning om vem som har ROT, och gissar appen fel
// moter nagon som inte alls hade ROT med ett skattebegrepp utan anledning.
// Raden ska SE UT som nagot man kan oppna aven hopfalld (se UtfallbarSektion).
// Fältetiketten inuti sektionen heter fortfarande "ROT-avdrag" – ett enda
// falt, beloppet i kronor, aldrig i procent.
//
// PRIVATFRAGAN (docs/design.md, "Uppdelning av kvitto"): samma form som
// ROT-raden, direkt efter den och fore datum – bada minskar det belopp som
// raknas med. Alltid hopfalld fran start (inget forval), inget svar kravs, och
// ett utfallt men tomt falt sparas som inget privat. Lydelserna ar desamma som
// i andringslaget (src/app/kostnad/[id]/kvitto-kort.tsx) – ett test haller dem
// lika med docs/design.md pa bada stallena. Ett angivet belopp ger samma tva rader som andringslaget
// skapar (tolkaKostnadsformular -> byggRedigeradeRader).

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { skapaUtkast, sparaKostnad, sparaUtkastfalten, type KostnadResultat } from "./actions";
import type { Utkastfalt } from "@/lib/utkastfalt";
import { ROT_AVRAKNING_OKLAR_BESKED } from "@/lib/dokumentavlasning/tolkning";
import { analyseraBilaga, taBortBilaga } from "@/app/kostnad/bilaga-actions";
import { UtkastRaderaKnapp } from "@/app/kostnad/utkast-radera";
import { BekraftaBorttagning } from "@/components/bekrafta-borttagning";
import { BeloppFalt } from "@/components/belopp-falt";
import {
  BilagaSidbladdrare,
  FORHANDSRAM,
  PdfMiniatyrbild,
} from "@/components/bilaga-sidbladdrare";
import { DatumFalt } from "@/components/datum-falt";
import { fortidigtDatumFel } from "@/lib/datum";
import { Sparfraga, SPARFRAGA_TEXT } from "@/components/sparfraga";
import { KvittodatumNotis } from "@/components/kvittodatum-notis";
import {
  bildAspekt,
  forhandsramStil,
  STAENDE_FALLBACK_ASPEKT,
} from "@/lib/bildaspekt";
import { forsokBorjaInskickning, useDubbelinskickRef } from "@/lib/dubbelinskick";
import {
  Bekraftelseruta,
  Falt,
  FALTFEL_KLASS,
  HJALPTEXT_KLASS,
  INPUT_KLASS,
  Meddelanderuta,
  PRIMARKNAPP_KLASS,
  SEKUNDARKNAPP_KLASS,
} from "@/components/skarm";
import { JaNejSektion } from "@/components/kvitto/ja-nej";
import {
  AVBRYT_KLASS,
  FastFot,
  Stegindikator,
  Topprad,
  ToppradInnehall,
} from "@/components/kvitto/topprad";
import { KameraIkon } from "@/components/oversiktsikoner";
import { efterSpara } from "@/lib/kvitto-ursprung";
import { filstorlekText } from "@/lib/filstorlek";
import { formateraBeloppInmatning, totalbeloppHjalptext } from "@/lib/format";
import {
  FALTFEL_ATTRIBUT,
  FORMULARFEL_ATTRIBUT,
  fokuseraForstaFel,
  nastaStegVidSparande,
  type Faltfel,
} from "@/lib/formularfel";
import {
  PRIVAT_DEL_HJALPTEXT,
  sparfragor,
  tolkaKostnadsformular,
  type Kostnadsfalt,
} from "@/lib/kostnadsformular";
import {
  KVITTODATUM_ETIKETT,
  KVITTODATUM_HJALPTEXT,
  kvittodatumNotis,
  type Innehavsgranser,
} from "@/lib/kvittodatum-notis";
import { laddaUppKostnadsbilaga } from "@/lib/lagring/bilaga-klient";
import { avvisningVidVal, kannIgenFormat } from "@/lib/lagring/bilaga-regler";
import { AVLASNINGEN_KORDES_INTE } from "@/lib/avlasningsbesked";
import type { Bilagevy } from "@/lib/lagring/bilagor";
import { oppnaPdf } from "@/lib/pdfjs-klient";
import {
  avbryt as avbrytBorttagning,
  BEKRAFTA_BILAGEBORTTAGNING,
  bekrafta as bekraftaBorttagning,
  tryckPaKryss,
  type Bilageborttagning,
  type Borttagningsutfall,
} from "@/lib/bilageborttagning";

const START: KostnadResultat = {};

/** Markeringen vid etiketten pa ett falt avlasningen fyllt i
 *  (docs/design.md, "Kvittosidorna, ny form"). */
export const AVLAST = "Avläst";

/** Betaldatumets hjalptext (docs/design.md, "Det enda datumfältet i ett nytt
 *  kvitto är betaldatumet"). Exporterad for provet som laser lydelsen ur
 *  designfilen. Ger plats at "Kunde inte läsas av" nar faltet ar tomt efter
 *  avlasningen, som de andra faltens hjalptexter. */
export const BETALDATUM_HJALPTEXT =
  "Dagen du betalade – det är den som avgör vilket år kvittot räknas på.";

const BILAGA_ACCEPT =
  "image/jpeg,image/png,image/heic,image/heif,application/pdf,.jpg,.jpeg,.png,.heic,.heif,.pdf";

// Samma matt som miniatyrrutan pa kvittots skarm (docs/design.md, "Bilagor":
// "Rutan ar omkring 80px bred, staende i 3:4") – ovanfor 3:4 ar hela bilden
// synlig (object-contain), aldrig en beskarning.
const RUTA =
  "relative flex h-[107px] w-[80px] flex-none flex-col items-center justify-center overflow-hidden rounded-lg bg-yta-nedsankt text-center";

// Krysset "Ta bort" i hornet av en miniatyr (docs/design.md, "Vad 44 px-regeln
// galler"): en ikonkontroll har alltid 44 × 44 px. Ett missat tryck gor fel
// sak – rutan under ar sjalv tryckbar – och borttagningen sker utan
// bekraftelse. Ytan ligger INATT i rutan, inte utanfor med negativ marginal:
// RUTA har overflow-hidden och skulle klippa en yta som sticker ut, och
// grannrutans kryss far da aldrig overlappa. Cirkeln sitter kvar 2 px fran
// hornet, som forut. Kvar att oppna med blir rutan minus hornet, med en
// sammanhangande del pa 80 × 63 px under krysset.
const KRYSS_YTA =
  "absolute right-0 top-0 z-10 flex h-11 w-11 items-start justify-end p-0.5";
const KRYSS_CIRKEL =
  "flex h-5 w-5 items-center justify-center rounded-full bg-yta-upphojd text-text-primar";

const LAGG_TILL_RUTA =
  "flex h-[107px] w-[80px] flex-none flex-col items-center justify-center gap-0.5 rounded-lg border border-dashed border-linje font-granssnitt text-sm leading-tight text-text-sekundar transition-colors hover:bg-yta-nedsankt";

interface Miniatyr {
  namn: string;
  /** Object-URL for bilder i miniatyrraden, null for PDF/HEIC (ikon i stallet). */
  url: string | null;
  /** Formatetikett ("PDF", "HEIC") under dokumentikonen – aldrig filnamnet. */
  etikett: string | null;
}

interface Forhandsvisning {
  namn: string;
  /** Object-URL till bilden. Anvands bara for bilder – en ANNU EJ uppladdad PDF
   *  gar i stallet genom BilagaSidbladdrare (docs/design.md, "Bilagor"). */
  bildUrl: string;
}

// pdf.js-laddningen och sidrenderingen ar delad med BilagaSidbladdrare (samma
// bibliotek, samma ES-modul-inladdning) – se src/lib/pdfjs-klient.ts.

// Antal sidor i en ANNU EJ uppladdad lokal PDF-fil. Webblasaren har redan hela
// filen i minnet, sa detta ar omedelbart – ingen anledning att vanta pa att
// uppladdningen bekraftats eller pa serverns motsvarande rakning
// (src/lib/lagring/pdf-sidor.ts) innan sidbladdraren kan visas. Kastar vid
// minsta problem – anroparen faller da tillbaka pa dokumentikonen.
async function lasLokaltPdfSidantal(fil: File): Promise<number> {
  const data = new Uint8Array(await fil.arrayBuffer());
  const dok = await oppnaPdf(data);
  try {
    return dok.numPages;
  } finally {
    void dok.destroy();
  }
}

/** Stabil nyckel for att kanna igen en redan vald fil. */
function filnyckel(fil: File): string {
  return `${fil.name}|${fil.size}|${fil.lastModified}`;
}

/** Oren -> ren kronsträng for inmatningsfaltet, t.ex. `102095` -> `"1020,95"`. */
function orenTillFalt(oren: number): string {
  return (oren / 100).toFixed(2).replace(".", ",");
}

export interface Utkast {
  id: string;
  anteckning: string | null;
  /** Det hon skrivit i utkastet, i faltens egen form (src/app/kostnad/nytt/page.tsx). */
  falt?: {
    belopp: string;
    /** Betaldatumet – formularets datumfalt. */
    datum: string;
    /** Dokumentdatumet nar det skiljer sig fran betaldatumet, annars "". */
    dokumentdatum: string;
    leverantor: string;
    rot: string;
  };
  bilagor: Bilagevy[];
}

/** Status for en fil som valts i den har sessionen. */
interface Filstatus {
  pagar: boolean;
  bilagaId?: string;
  fel?: string;
}

/** Beskedet nar en eller flera valda filer inte gick att ladda upp, med
 *  filernas namn. Lydelsen ar inte bestamd i docs/design.md. */
function uppladdningenFallerText(namn: string[]): string {
  if (namn.length === 1) return `${namn[0]} kunde inte laddas upp. Ta bort den och välj filen igen.`;
  const lista = `${namn.slice(0, -1).join(", ")} och ${namn[namn.length - 1]}`;
  return `${lista} kunde inte laddas upp. Ta bort dem och välj filerna igen.`;
}

export function NyKostnadForm({
  utkast,
  bostad,
  innehav,
  fran,
  avbrytTill,
}: {
  utkast?: Utkast;
  /** Sidan hon kom ifran (src/lib/kvitto-ursprung.ts): dit Spara leder, med
   *  bekraftelseraden. Null ger oversikten. */
  fran: string | null;
  /** Dit Avbryt leder. */
  avbrytTill: string;
  /** Bostaden kvittot sparas pa. `namn` ar null nar anvandaren bara har en. */
  bostad: { id: string; namn: string | null };
  innehav: Innehavsgranser;
}) {
  const router = useRouter();

  // Kostnaden sparas via server action, sedan laddar webblasaren upp ev.
  // aterstaende bilagor direkt mot Storage. Egen pagar/resultat-state sa att
  // hela sekvensen kan kedjas.
  const [resultat, setResultat] = useState<KostnadResultat>(START);
  const [pagar, setPagar] = useState(false);

  // Utkastet: skapas nar den forsta filen valts (eller foljer med fran ?utkast=).
  // Sparningen uppdaterar det i stallet for att skapa nagot nytt.
  const [utkastId, setUtkastId] = useState<string | null>(utkast?.id ?? null);
  const utkastPromiseRef = useRef<Promise<string> | null>(null);
  const analysKordRef = useRef(false);

  // Bilagor som redan ligger i Storage (nar ett utkast aterupptas).
  const [befintliga, setBefintliga] = useState<Bilagevy[]>(
    utkast?.bilagor ?? [],
  );

  // Filer valda i den har sessionen. Behalls som File-objekt for
  // forhandsvisningen; laddas upp direkt mot Storage nar de valjs.
  const [filer, setFiler] = useState<File[]>([]);
  const [filstatus, setFilstatus] = useState<Record<string, Filstatus>>({});
  const filInputRef = useRef<HTMLInputElement | null>(null);
  // Orsaken till att senaste valet avvisades – tar formathjalpens plats
  // (docs/design.md, "Bilagor"). Nollas nar ett giltigt val gjorts.
  const [avvisning, setAvvisning] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  // Dialogen "Inget kvitto bifogat" (produktspec avsnitt 4.7): visas nar
  // formularet skickas helt utan bilagor. En ref, inte state – "Spara ändå"
  // maste garantera att nasta requestSubmit() i SAMMA hanterare ser vardet
  // direkt, och en setState-uppdatering hade fortfarande last det gamla
  // vardet fram till nasta rendering. Bekraftar anvandaren en gang ska
  // dialogen aldrig komma tillbaka i det har formularet, aven om andra falt
  // andras efterat.
  const bilagaBekraftadRef = useRef(false);
  const [visaBilagaDialog, setVisaBilagaDialog] = useState(false);
  // Bekraftelsen vid sparandet (docs/design.md, "Kvittodatum utanför
  // innehavet"): ett kvitto daterat fore tilltradet raknas inte med i
  // underlaget, och en fraga fangar det feltypade arstalet. Bekraftelsen
  // galler det DATUM som bekraftades – andras datumet till ett annat fore
  // tilltradet stalls fragan igen. En ref av samma skal som ovan.
  const tilltradeBekraftatDatumRef = useRef<string | null>(null);
  const [visaTilltradeDialog, setVisaTilltradeDialog] = useState(false);
  const datumfaltRef = useRef<HTMLDivElement | null>(null);
  const kvittodatumfaltRef = useRef<HTMLDivElement | null>(null);
  // En sparad bilaga som vantar pa bekraftelse innan den raderas
  // (src/lib/bilageborttagning.ts). En nyss vald fil tas bort direkt.
  const [vantandeBorttagning, setVantandeBorttagning] =
    useState<Bilageborttagning | null>(null);
  const [borttagningPagar, setBorttagningPagar] = useState(false);
  const borttagningPagarRef = useRef(false);
  const [borttagningFel, setBorttagningFel] = useState<string | undefined>();

  // Skydd mot dubbel inskickning (CLAUDE.md, "Ingen knapp får skickas två
  // gånger") – se src/lib/dubbelinskick.ts. En ref, inte bara `disabled` på
  // knappen: den läses och skrivs synkront i hanteraSubmit, sa ett snabbt
  // dubbelklick fangas aven om `pagar` inte hunnit rendera om annu.
  const pagarRef = useDubbelinskickRef(pagar);

  // Varfor formularet inte sparade, per falt (docs/design.md, "Nar ett
  // formular vagrar"). Samma regler som servern (src/lib/kostnadsformular.ts),
  // provade innan nagot skickas eller nagon fraga stalls. Ett falts fel
  // forsvinner nar faltet andras.
  const [faltfel, setFaltfel] = useState<Partial<Record<Kostnadsfalt, string>>>(
    {},
  );
  // Raknas upp varje gang fokus ska flyttas till det forsta felet – efter
  // renderingen som visar felen, sa att faltet som ska fa fokus finns.
  const [fokusBegaran, setFokusBegaran] = useState(0);
  useEffect(() => {
    if (fokusBegaran > 0) fokuseraForstaFel(formRef.current);
  }, [fokusBegaran]);

  function visaFaltfel(felen: Faltfel<Kostnadsfalt>[]) {
    const perFalt: Partial<Record<Kostnadsfalt, string>> = {};
    for (const { falt, fel } of felen) perFalt[falt] ??= fel;
    setFaltfel(perFalt);
    // ROT-faltet och privatfaltet bor i hopfallbara sektioner – ett fel dar
    // maste synas.
    if (perFalt.rot_utnyttjat) setRotOppen(true);
    if (perFalt.privatbelopp) setPrivatOppen(true);
    setFokusBegaran((n) => n + 1);
  }

  function rensaFaltfel(...falt: Kostnadsfalt[]) {
    setFaltfel((f) => {
      if (!falt.some((k) => f[k])) return f;
      const nasta = { ...f };
      for (const k of falt) delete nasta[k];
      return nasta;
    });
  }

  // Forhandsvisning direkt vid val, innan sparning – ett filnamn i gra text ar
  // inte en bekraftelse pa att ratt fil valts (docs/design.md, "Bilagor").
  const [miniatyrer, setMiniatyrer] = useState<Miniatyr[]>([]);
  const [forhandsvisning, setForhandsvisning] =
    useState<Forhandsvisning | null>(null);
  const [renderFel, setRenderFel] = useState(false);
  // Ramen foljer dokumentets EGNA proportioner i stallet for en fast liggande
  // ruta (docs/design.md, "Bilagor"). Filen ar redan lokal, sa mattet lases
  // direkt ur den rendrade bildens naturalWidth/Height (img onLoad) – ingen
  // lagrad matt finns annu eftersom filen inte laddats upp. Null tills bilden
  // laddat, da faller STAENDE_FALLBACK_ASPEKT (bildaspekt.ts) in.
  const [forhandsAspekt, setForhandsAspekt] = useState<number | null>(null);
  // En redan uppladdad bilds forhandsvisning kan misslyckas (t.ex. en
  // tillfallig 500 fran /bilaga/[id] – signeradBilagelank genererar en ny
  // signerad lank per anrop). Utan onError blir en misslyckad laddning en
  // permanent tom ruta – exakt det docs/design.md, "Bilagor" varnar for:
  // "Samma sak galler nar en bild verkligen inte gar att lasa: da star det
  // att den inte kunde visas, aldrig ingenting." Per bilaga-id (inte en enda
  // boolean) sa att ett fel pa en bilaga inte smittar av sig nar man vaxlar
  // till en annan och sedan tillbaka.
  const [befintligBildFel, setBefintligBildFel] = useState<
    Record<string, boolean>
  >({});
  // Den uppladdade bildens faktiska proportioner nar den laddats, per id –
  // saknar bilagan lagrade matt star ramen annars kvar pa 3:4-fallbacken
  // (docs/design.md, "Bilagor": "Ramen har dokumentets form").
  const [befintligAspekt, setBefintligAspekt] = useState<
    Record<string, number>
  >({});
  // Sidantalet for en ANNU EJ uppladdad lokal PDF, per fil (docs/design.md,
  // "Bilagor") – last direkt ur webblasarens egen kopia (lasLokaltPdfSidantal)
  // sa att sidbladdraren kan visas direkt vid val, inte forst efter att
  // uppladdningen hunnit bekraftas och servern rakat sidorna pa nytt.
  const [lokaltPdfSidantal, setLokaltPdfSidantal] = useState<
    Record<string, number>
  >({});

  // Falten analysen kan fylla i. Kontrollerade sa att avlasningen kan lasa av om
  // de redan har ett varde – tomma falt fylls, allt annat lamnas.
  // Ett aterupptaget utkast borjar med det hon skrev sist.
  const [falt, setFalt] = useState({
    belopp: utkast?.falt?.belopp ?? "",
    datum: utkast?.falt?.datum ?? "",
    leverantor: utkast?.falt?.leverantor ?? "",
  });
  // Dokumentets eget datum, BARA nar det skiljer sig fran betaldatumet
  // (avlasningen last bada och de var olika). Da visas det som ett eget falt,
  // "Kvittots datum", och faltet star kvar aven om hon andrar det till samma
  // dag – ett falt som forsvinner under fingrarna ar varre an ett for mycket.
  // Annars ar det samma dag som betaldatumet och foljer med det faltet, sa att
  // en rattad dag pa ett kassakvitto rattar bada. `kvittodatum` ar det som
  // provas mot tilltradet.
  const [dokumentdatum, setDokumentdatum] = useState(utkast?.falt?.dokumentdatum ?? "");
  const [visaKvittodatum, setVisaKvittodatum] = useState(Boolean(utkast?.falt?.dokumentdatum));
  const kvittodatum = visaKvittodatum ? dokumentdatum : falt.datum;
  const faltRef = useRef(falt);
  useEffect(() => {
    faltRef.current = falt;
  }, [falt]);

  const [avlasningPagar, setAvlasningPagar] = useState(false);
  // Tre tillstand efter att avlasningen forsokt en gang (produktspec,
  // "Dokumentavlasning"): null = inte forsokt an, true = modellen svarade
  // (enskilda falt kan anda vara null – "faltet kunde inte lasas"), false =
  // sjalva anropet kom aldrig ivag eller aldrig tillbaka ("avlasningen kordes
  // inte"). autoFalt hall reda pa VILKA av de tre falten avlasningen fyllde i
  // just nu, sa varje falt kan visa sitt eget tillstand.
  const [avlasningKord, setAvlasningKord] = useState<boolean | null>(null);
  // Beloppet lamnades tomt for att det inte gick att avgora om ROT redan ar
  // avraknat (docs/design.md, "Totalbeloppet är summan före ROT", punkt 3).
  const [rotAvrakningOklar, setRotAvrakningOklar] = useState(false);
  const [autoFalt, setAutoFalt] = useState({
    belopp: false,
    datum: false,
    leverantor: false,
  });
  // Markeringen "Avläst" vid etiketten (docs/design.md, "Kvittosidorna, ny
  // form"): de falt avlasningen fyllde i, sa att hon ser vad hon ska
  // kontrollera. Ett falt tappar markeringen sa snart hon andrar det – da ar
  // talet hennes. Skiljt fran autoFalt, som bar gruppmeddelandet och inte
  // ska slockna for att hon rattar ett falt.
  const [avlast, setAvlast] = useState({
    belopp: false,
    datum: false,
    dokumentdatum: false,
    leverantor: false,
    rot: false,
  });
  function inteAvlast(namn: keyof typeof avlast) {
    setAvlast((a) => (a[namn] ? { ...a, [namn]: false } : a));
  }
  // Bilagorna i helskarm, efter ett tryck pa en miniatyr. Den stora
  // forhandsvisningen i formularet finns inte langre (docs/design.md,
  // "Kvittosidorna, ny form").
  const [storOppen, setStorOppen] = useState(false);
  // "Byt" pa en bilagas rad: filvalet som foljer ersatter den.
  const bytRef = useRef<
    { kalla: "sparad"; bilagaId: string; filnamn: string } | { kalla: "nyvald"; fil: File; filnamn: string } | null
  >(null);

  // "Vad gallde det?" – valfri fritext, sparas i kostnadens anteckning.
  const [anteckning, setAnteckning] = useState(utkast?.anteckning ?? "");

  // ROT-raden "Drogs ROT av på fakturan?" (docs/design.md, "ROT-avdrag").
  // Raden visas ALLTID; `rotOppen` fälls ut nar avlasningen faktiskt last ett
  // ROT-belopp ur fakturan (ingen gissning – det star dar), hopfalld annars
  // (dar VORE en automatisk utfallning en gissning om vem som hade ROT).
  // Raden ser ut som nagot man kan oppna aven hopfalld (se UtfallbarSektion).
  // Ett aterupptaget utkast med ett sparat ROT-belopp oppnas med raden utfalld –
  // samma skal som efter avlasningen: det star ett tal dar, och det ska synas.
  const [rotOppen, setRotOppen] = useState(Boolean(utkast?.falt?.rot));
  const [rotUtnyttjat, setRotUtnyttjat] = useState(utkast?.falt?.rot ?? "");
  const rotUtnyttjatRef = useRef(rotUtnyttjat);
  useEffect(() => {
    rotUtnyttjatRef.current = rotUtnyttjat;
  }, [rotUtnyttjat]);

  // Privatfragan (docs/design.md, "Uppdelning av kvitto"). Hopfalld fran
  // start – ett forval vore en gissning – och vardet ligger kvar i state om
  // servern avvisar, precis som ROT-faltet.
  const [privatOppen, setPrivatOppen] = useState(false);
  const [privatbelopp, setPrivatbelopp] = useState("");

  // Miniatyrraden ar befintliga bilagor (fran ett aterupptaget utkast) foljda av
  // filerna som valts nu. Vilken som visas i forhandsvisningen – klick pa en
  // miniatyr byter. Klamps mot listans langd.
  const poster: (
    { typ: "befintlig"; b: Bilagevy } | { typ: "fil"; fil: File }
  )[] = [
    ...befintliga.map((b) => ({ typ: "befintlig" as const, b })),
    ...filer.map((fil) => ({ typ: "fil" as const, fil })),
  ];
  const [valdIndex, setValdIndex] = useState(0);
  const sakerValdIndex = Math.min(valdIndex, Math.max(0, poster.length - 1));
  const valdPost = poster[sakerValdIndex] ?? null;
  const forhandsFil = valdPost?.typ === "fil" ? valdPost.fil : null;
  const arForhandsPdf = forhandsFil
    ? kannIgenFormat(forhandsFil.type, forhandsFil.name)?.andelse === "pdf"
    : false;
  const forhandsPdfSidantal = forhandsFil
    ? (lokaltPdfSidantal[filnyckel(forhandsFil)] ?? null)
    : null;

  const uppladdningPagar = Object.values(filstatus).some((s) => s.pagar);

  // Tva steg i tur och ordning, med var sitt namn (docs/design.md,
  // "Kostnadsformularets ordning"): filen sparas, sedan lases den av.
  // Indikatorn ar pa under BADA och slocknar forst nar avlasningen svarat –
  // laddaEn tander avlasningen i samma rendering som uppladdningen slacks, sa
  // den blinkar aldrig mellan stegen. Loper stegen om varandra (flera filer)
  // namns avlasningen, eftersom det ar den forsta filens flode som visas.
  const vantesteg: "sparar" | "laser" | null = avlasningPagar
    ? "laser"
    : uppladdningPagar
      ? "sparar"
      : null;

  // Miniatyrraden: bilder (JPG/PNG) far en liten miniatyr; PDF och HEIC far en
  // dokumentikon med formatetiketten under (aldrig filnamnet), centrerad i en
  // ruta av samma storlek och hornradie som bildminiatyrerna (docs/design.md,
  // "Bilagor"). Cleanup korr for foregaende lista innan nasta effekt.
  useEffect(() => {
    const nya: Miniatyr[] = filer.map((fil) => {
      const format = kannIgenFormat(fil.type, fil.name);
      const visasSomBild =
        format !== null && !format.kraverMiniatyr && format.andelse !== "pdf";
      return {
        namn: fil.name,
        url: visasSomBild ? URL.createObjectURL(fil) : null,
        etikett: visasSomBild ? null : (format?.andelse.toUpperCase() ?? "FIL"),
      };
    });
    setMiniatyrer(nya);
    return () => {
      for (const m of nya) {
        if (m.url) URL.revokeObjectURL(m.url);
      }
    };
  }, [filer]);

  // Full-bredds-forhandsvisning av den valda bilagan. Bild visas direkt. PDF
  // gar via BilagaSidbladdrare (rendering per sida, se den komponenten) – har
  // last vi bara sidantalet, direkt ur webblasarens egen kopia av filen, sa
  // att sidbladdraren kan visas UTAN att vanta pa serverns motsvarande
  // rakning (docs/design.md, "Bilagor": bladdringen ska fungera direkt vid
  // val, inte forst nar ett aterupptaget utkast oppnas).
  useEffect(() => {
    if (!forhandsFil) {
      setForhandsvisning(null);
      setRenderFel(false);
      setForhandsAspekt(null);
      return;
    }
    let avbruten = false;
    let skapadUrl: string | null = null;
    const arPdf =
      kannIgenFormat(forhandsFil.type, forhandsFil.name)?.andelse === "pdf";
    setForhandsvisning(null);
    setRenderFel(false);
    setForhandsAspekt(null);

    if (arPdf) {
      const nyckel = filnyckel(forhandsFil);
      lasLokaltPdfSidantal(forhandsFil)
        .then((sidantal) => {
          if (avbruten) return;
          setLokaltPdfSidantal((s) => ({ ...s, [nyckel]: sidantal }));
        })
        .catch((fel) => {
          console.error("PDF-sidantalet kunde inte läsas lokalt:", fel);
          if (!avbruten) setRenderFel(true);
        });
    } else {
      skapadUrl = URL.createObjectURL(forhandsFil);
      setForhandsvisning({ namn: forhandsFil.name, bildUrl: skapadUrl });
    }

    return () => {
      avbruten = true;
      if (skapadUrl) URL.revokeObjectURL(skapadUrl);
    };
  }, [forhandsFil]);

  // Aterupptat utkast: kor avlasningen pa den forsta redan uppladdade bilagan
  // nar BADE den inte lasts av och inget av falten avlasningen fyller ar
  // ifyllt (docs/design.md, "Ett kvittoutkast minns det hon skrev"). Falten
  // hindrar att det hon sparat ersatts av en ny gissning; markeringen hindrar
  // att ett olasbart kvitto, som lamnar falten tomma, lases om varje gang. Ett
  // markerat utkast med tomma falt lases alltsa inte om – det visar tomma falt.
  //
  // Villkoret galler BARA har. Valjer hon en fil i ett nytt formular (laddaEn)
  // har hon just bett om en avlasning, och den kors aven om hon skrivit nagot:
  // analysera() fyller bara tomma falt, sa hennes tal star kvar. Det ar ett
  // sparat svar som skyddas, inte ett paborjat formular.
  useEffect(() => {
    if (analysKordRef.current) return;
    const forsta = utkast?.bilagor[0];
    if (!forsta) return;
    analysKordRef.current = true;
    if (forsta.analyserad) return;
    const nu = faltRef.current;
    const nagotIfyllt = [nu.belopp, nu.datum, nu.leverantor, rotUtnyttjatRef.current].some(
      (v) => v.trim() !== "",
    );
    if (nagotIfyllt) return;
    void analysera(forsta.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lopande sparande av utkastets falt (docs/design.md, "Ett kvittoutkast
  // minns det hon skrev"). Varje andring vantar en kort stund, sa att ett
  // belopp som skrivs siffra for siffra blir ett anrop och inte tio. Det som
  // vantar skickas ocksa nar formularet lamnas – en navigering bort eller en
  // flik som stangs – annars vore den sista rattelsen den som tappades.
  //
  // Startlaget raknas som redan sparat: ett aterupptaget utkast skickar
  // ingenting forran hon andrat nagot. Nar sparandet pa riktigt borjat skickas
  // inget mer – och servern skriver anda bara pa en rad som fortfarande ar ett
  // utkast (sparaUtkastfalten), sa ett sent anrop kan inte skriva over det
  // sparade kvittot.
  const sparatUtkastRef = useRef(
    JSON.stringify({
      belopp: falt.belopp,
      datum: falt.datum,
      dokumentdatum,
      leverantor: falt.leverantor,
      rot: rotUtnyttjat,
      anteckning,
    }),
  );
  const vantandeUtkastRef = useRef<{ id: string; falt: Utkastfalt } | null>(null);
  const utkastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const slutforsRef = useRef(false);

  function skickaUtkastfalten() {
    if (utkastTimerRef.current) {
      clearTimeout(utkastTimerRef.current);
      utkastTimerRef.current = null;
    }
    const vantande = vantandeUtkastRef.current;
    vantandeUtkastRef.current = null;
    if (!vantande || slutforsRef.current) return;
    const nyckel = JSON.stringify(vantande.falt);
    if (nyckel === sparatUtkastRef.current) return;
    sparatUtkastRef.current = nyckel;
    // Servern rapporterar sina egna fel till Sentry (serverfelMeddelande). Gick
    // det inte raknas laget som osparat, sa att nasta andring – eller att
    // formularet lamnas – forsoker igen med det som da star i falten.
    sparaUtkastfalten(vantande.id, vantande.falt).then(
      (r) => {
        if (!r.ok && sparatUtkastRef.current === nyckel) sparatUtkastRef.current = "";
      },
      () => {
        if (sparatUtkastRef.current === nyckel) sparatUtkastRef.current = "";
      },
    );
  }

  useEffect(() => {
    if (!utkastId) return;
    vantandeUtkastRef.current = {
      id: utkastId,
      falt: {
        belopp: falt.belopp, datum: falt.datum, dokumentdatum, leverantor: falt.leverantor,
        // Nej pa ROT-fragan: inget belopp, som nar formularet sparas.
        rot: rotOppen ? rotUtnyttjat : "", anteckning,
      },
    };
    if (utkastTimerRef.current) clearTimeout(utkastTimerRef.current);
    utkastTimerRef.current = setTimeout(skickaUtkastfalten, 600);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [utkastId, falt.belopp, falt.datum, dokumentdatum, falt.leverantor, rotUtnyttjat, rotOppen, anteckning]);

  // Det som vantar skickas nar formularet lamnas. skickaUtkastfalten laser bara
  // refar, sa den version effekten haller ar lika bra som den senaste.
  useEffect(() => {
    window.addEventListener("pagehide", skickaUtkastfalten);
    return () => {
      window.removeEventListener("pagehide", skickaUtkastfalten);
      skickaUtkastfalten();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Skapar utkastet en gang och lamnar tillbaka dess id. Sammanfallande anrop
  // (flera filer valda samtidigt) delar samma lofte. Misslyckas skapandet (t.ex.
  // databasen sover) finns ingen plats att ladda upp filen till – kastar
  // vidare sa att laggTillFiler kan visa felet i stallet for att filvalet bara
  // tyst inte gor nagot (produktspec avsnitt 13, punkt 2). Loftet nollas sa att
  // ett nytt filval forsoker skapa utkastet pa nytt i stallet for att fastna
  // pa samma avvisade lofte.
  function sakerstallUtkast(): Promise<string> {
    if (utkastId) return Promise.resolve(utkastId);
    if (!utkastPromiseRef.current) {
      utkastPromiseRef.current = skapaUtkast(bostad.id).then((r) => {
        if (r.fel || !r.kostnadId) {
          utkastPromiseRef.current = null;
          throw new Error(r.fel ?? "Kvittot kunde inte förberedas.");
        }
        setUtkastId(r.kostnadId);
        return r.kostnadId;
      });
    }
    return utkastPromiseRef.current;
  }

  // Kor dokumentavlasningen pa en (redan uppladdad) bilaga och fyller BARA tomma
  // falt. Blockerar aldrig sparandet – men `kord` sags vidare till granssnittet
  // sa att det syns NAR avlasningen inte kunde kora alls (produktspec,
  // "Dokumentavlasning"), i stallet for att bara tysta ihop det med falt som
  // modellen faktiskt forsokte men inte hittade nagot i.
  async function analysera(bilagaId: string) {
    setAvlasningPagar(true);
    try {
      const { kord, falt: data } = await analyseraBilaga({ bilagaId });
      setAvlasningKord(kord);
      setRotAvrakningOklar(data.rot_avrakning_oklar);

      const nu = faltRef.current;
      const nasta = { ...nu };
      const nyttAuto = { belopp: false, datum: false, leverantor: false };
      if (data.leverantor && nu.leverantor.trim() === "") {
        nasta.leverantor = data.leverantor;
        nyttAuto.leverantor = true;
      }
      if (data.totalbelopp != null && nu.belopp.trim() === "") {
        nasta.belopp = formateraBeloppInmatning(orenTillFalt(data.totalbelopp));
        nyttAuto.belopp = true;
      }
      // Faltet ar betaldatumet; ett avvikande dokumentdatum bars dolt bredvid
      // (se `dokumentdatum` ovan). Bara nar betaldatumet fylls – ett datum hon
      // skrivit sjalv ror avlasningen inte, och inte dess dokumentdatum heller.
      if (data.betaldatum && nu.datum.trim() === "") {
        nasta.datum = data.betaldatum;
        nyttAuto.datum = true;
        if (data.dokumentdatum && data.dokumentdatum !== data.betaldatum) {
          setDokumentdatum(data.dokumentdatum);
          setVisaKvittodatum(true);
        } else {
          setDokumentdatum("");
        }
      }
      if (nyttAuto.belopp || nyttAuto.datum || nyttAuto.leverantor) {
        setFalt(nasta);
      }
      setAutoFalt(nyttAuto);
      setAvlast((a) => ({
        ...a,
        belopp: a.belopp || nyttAuto.belopp,
        datum: a.datum || nyttAuto.datum,
        dokumentdatum:
          a.dokumentdatum ||
          Boolean(nyttAuto.datum && data.dokumentdatum && data.dokumentdatum !== data.betaldatum),
        leverantor: a.leverantor || nyttAuto.leverantor,
      }));

      // ROT-avdraget (docs/design.md, "ROT-avdrag"). Bara ett tomt falt fylls;
      // last avlasningen ett belopp ur fakturan ar det ingen gissning – raden
      // fälls da ut sa att anvandaren faktiskt ser det ifyllda faltet. Hittas
      // inget lamnas raden hopfalld i stallet for att appen ska gissa.
      if (data.rot_utnyttjat != null && rotUtnyttjatRef.current.trim() === "") {
        setRotUtnyttjat(
          formateraBeloppInmatning(orenTillFalt(data.rot_utnyttjat)),
        );
        setRotOppen(true);
        setAvlast((a) => ({ ...a, rot: true }));
      }
    } catch {
      // Anropet till servern sjalvt gick inte – formularet ska anda fungera
      // exakt som utan analys, men kord: false sa att meddelandet visas.
      setAvlasningKord(false);
    } finally {
      setAvlasningPagar(false);
    }
  }

  // Laddar upp en vald fil direkt mot Storage och bekraftar den. Den forsta
  // bilagan som lyckas triggar dokumentavlasningen.
  async function laddaEn(kostnadId: string, fil: File) {
    const nyckel = filnyckel(fil);
    setFilstatus((s) => ({ ...s, [nyckel]: { pagar: true } }));
    const r = await laddaUppKostnadsbilaga(kostnadId, fil);
    const analyseras = Boolean(r.ok && r.bilagaId && !analysKordRef.current);
    // Avlasningen tands FORE uppladdningen slacks – indikatorn far inte
    // slockna och tandas igen mellan stegen.
    if (analyseras) setAvlasningPagar(true);
    setFilstatus((s) => ({
      ...s,
      [nyckel]: {
        pagar: false,
        bilagaId: r.bilagaId,
        fel: r.ok ? undefined : (r.fel ?? "uppladdningen misslyckades"),
      },
    }));
    if (analyseras && r.bilagaId) {
      analysKordRef.current = true;
      void analysera(r.bilagaId);
    }
  }

  async function laggTillFiler(valda: FileList | null) {
    if (!valda || valda.length === 0) return;
    const redan = new Set([
      ...filer.map(filnyckel),
      ...befintliga.map((b) => b.filnamn),
    ]);
    const tillagda = Array.from(valda).filter(
      (f) => !redan.has(filnyckel(f)) && !redan.has(f.name),
    );
    if (tillagda.length === 0) return;
    // Samma grind som servern, direkt vid valet – och felet sager orsaken
    // (docs/design.md, "Bilagor"). Avvisas en fil avvisas hela valet, samma
    // som pa kvittots skarm.
    for (const fil of tillagda) {
      const orsak = avvisningVidVal({
        mimetyp: fil.type,
        storlek: fil.size,
        filnamn: fil.name,
      });
      if (orsak) {
        setAvvisning(orsak);
        return;
      }
    }
    setAvvisning(null);
    setFiler((prev) => [...prev, ...tillagda]);
    // Indikatorn tands redan nar filen valts, inte forst nar utkastet skapats
    // och sjalva overforingen borjar.
    setFilstatus((s) => {
      const nasta = { ...s };
      for (const fil of tillagda) nasta[filnyckel(fil)] = { pagar: true };
      return nasta;
    });

    let kostnadId: string;
    try {
      kostnadId = await sakerstallUtkast();
    } catch (fel) {
      // Ingen plats att ladda upp mot – bilderna ligger redan synliga i
      // miniatyrraden med sitt filnamn, sa markera dem som misslyckade i
      // stallet for att bara sta och verka pagaende for evigt (produktspec
      // avsnitt 13, punkt 2). Krysset gor det mojligt att forsoka igen.
      const meddelande =
        fel instanceof Error ? fel.message : "Kunde inte förbereda uppladdningen.";
      setFilstatus((s) => {
        const nasta = { ...s };
        for (const fil of tillagda) nasta[filnyckel(fil)] = { pagar: false, fel: meddelande };
        return nasta;
      });
      return;
    }
    for (const fil of tillagda) {
      await laddaEn(kostnadId, fil);
    }
  }

  function taBortFil(index: number) {
    const fil = filer[index];
    if (fil) {
      const st = filstatus[filnyckel(fil)];
      if (st?.bilagaId) {
        void taBortBilaga({ bilagaId: st.bilagaId }).catch(() => {});
      }
      setFilstatus((s) => {
        const nasta = { ...s };
        delete nasta[filnyckel(fil)];
        return nasta;
      });
    }
    setFiler((prev) => prev.filter((_, i) => i !== index));
    const posterIndex = befintliga.length + index;
    setValdIndex((v) => (posterIndex < v ? v - 1 : v));
  }

  // Alla kryss gar genom bilageborttagning: den avgor om borttagningen kraver
  // bekraftelse, och bara det som kommer tillbaka i `utfor` verkstalls har.
  //
  // En sparad bilaga tas bort ur vyn forst nar servern svarat ja. Gar det
  // inte star dialogen kvar med felet och bilagan ligger kvar – den som just
  // svarat "Ta bort" ska inte tro att det ar gjort nar det inte ar det. Samma
  // monster som bilageborttagningen i kvittots detaljvy.
  async function hanteraBorttagning({ vantar, utfor }: Borttagningsutfall) {
    // Ett andra "Ta bort" medan det forsta pagar andrar ingenting – inte
    // heller felet i dialogen.
    if (borttagningPagarRef.current) return;
    setBorttagningFel(undefined);
    if (!utfor) {
      setVantandeBorttagning(vantar);
      return;
    }
    if (utfor.kalla === "nyvald") {
      setVantandeBorttagning(null);
      taBortFil(utfor.index);
      return;
    }
    // Sparren mot dubbelinskick (CLAUDE.md): dialogens "Ta bort" ar ingen
    // form. Ett andra anrop svarade "Bilagan hittades inte." efter att det
    // forsta lyckats – ett falskt fel efter en lyckad handling. Egen ref,
    // slappt i finally (samma skal som uppladdningen i kvittots detaljvy).
    if (!forsokBorjaInskickning(borttagningPagarRef)) return;
    try {
      setBorttagningPagar(true);
      const fel = await taBortBefintlig(utfor.bilagaId);
      setBorttagningPagar(false);
      if (fel) {
        setBorttagningFel(fel);
        return;
      }
      setVantandeBorttagning(null);
    } finally {
      borttagningPagarRef.current = false;
    }
  }

  /** Raderar pa servern och tar bort ur vyn bara om det gick. Lamnar
   *  tillbaka felet, eller null. */
  async function taBortBefintlig(id: string): Promise<string | null> {
    let svar: { ok: boolean; fel?: string };
    try {
      svar = await taBortBilaga({ bilagaId: id });
    } catch {
      return "Kunde inte ta bort bilagan.";
    }
    if (!svar.ok) return svar.fel ?? "Kunde inte ta bort bilagan.";
    const index = befintliga.findIndex((b) => b.id === id);
    setBefintliga((prev) => prev.filter((b) => b.id !== id));
    setValdIndex((v) => (index >= 0 && index < v ? v - 1 : v));
    return null;
  }

  // Enda vagen in till skicka() – formularet har medvetet INGEN action-propp
  // (se formulartaggen nedan). En `<form action={fn}>` skulle lata webblasaren
  // trigga fn via sin egen, separata submit-hantering, och da beror det pa
  // exakt hur React internt ordnar den mot onSubmit huruvida ett
  // e.preventDefault() har hinner stoppa den – ordningen ar inte nagot att
  // bygga en pengablockerande dialog eller ett dubbelklicksskydd pa.
  // hanteraSubmit ager darfor HELA flodet sjalv, i tur och ordning:
  //   1. Valideringen (src/lib/kostnadsformular.ts) – ett ogiltigt formular
  //      sager varfor vid varje falt och sparar ingenting. Den gar FORE
  //      dialogen: ar formularet ogiltigt ar fragan om bilagan stalld i
  //      onodan (docs/design.md, "Nar ett formular vagrar").
  //   2. Fragorna om sparandet, en i taget (sparfragor, src/lib/
  //      kostnadsformular.ts): forst tilltradet, sedan bilagan. Ingen sparning
  //      har paborjats an, sa dubbelinskicksspärren far INTE lasas har –
  //      annars skulle ett andra klick medan en dialog star oppen bara tyst
  //      ignoreras i stallet for att oppna den pa nytt.
  //   3. Dubbelinskick (pagarRef, synkron – se src/lib/dubbelinskick.ts).
  //   4. Annars: kor skicka() med formularets FormData.
  function hanteraSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const tolkad = tolkaKostnadsformular(formData);
    const felen = "felen" in tolkad ? tolkad.felen : [];
    const nasta = nastaStegVidSparande({
      antalFel: felen.length,
      obesvaradeFragor: sparfragor({
        kvittodatum,
        tilltradesdatum: innehav.tilltradesdatum,
        bekraftatKvittodatum: tilltradeBekraftatDatumRef.current,
        harBilaga: poster.length > 0,
        bilagaBekraftad: bilagaBekraftadRef.current,
      }),
    });
    if (nasta.steg === "visa-fel") {
      setResultat(START);
      visaFaltfel(felen);
      return;
    }
    setFaltfel({});
    if (nasta.steg === "stall-fragan") {
      if (nasta.fraga === "tilltrade") setVisaTilltradeDialog(true);
      else setVisaBilagaDialog(true);
      return;
    }
    if (!forsokBorjaInskickning(pagarRef)) return;
    void skicka(formData);
  }

  // "Bifoga något": stanger dialogen och oppnar filvaljaren direkt – anvandaren
  // ska aldrig behova leta efter knappen for att gora det ratta (produktspec
  // avsnitt 4.7).
  function bilagaDialogBifoga() {
    setVisaBilagaDialog(false);
    filInputRef.current?.click();
  }

  // "Spara ändå": bekraftar valet permanent for det har formularet (se
  // bilagaBekraftadRef) och triggar om submiten – som nu gar igenom eftersom
  // villkoret i hanteraSubmit inte langre stammer.
  function bilagaDialogSparaAnda() {
    bilagaBekraftadRef.current = true;
    setVisaBilagaDialog(false);
    formRef.current?.requestSubmit();
  }

  // "Ändra datumet": stanger fragan och stalls i det datum fragan galler
  // (docs/design.md, "Ändra datumet måste leda till det datum som prövas").
  // Skiljer sig kvittots datum fran betaldagen ar det det synliga faltet
  // "Kvittots datum"; annars ar de samma dag, och betaldatumet ar faltet.
  // Ingenting sparas.
  function tilltradeDialogAndra() {
    setVisaTilltradeDialog(false);
    (visaKvittodatum ? kvittodatumfaltRef : datumfaltRef).current
      ?.querySelector<HTMLInputElement>("input")
      ?.focus();
  }

  // "Datumet stämmer": bekraftar just det har datumet och sparar. Rutan ar
  // ingen sparr – den stanger aldrig utan att spara (docs/design.md).
  function tilltradeDialogStammer() {
    tilltradeBekraftatDatumRef.current = kvittodatum;
    setVisaTilltradeDialog(false);
    formRef.current?.requestSubmit();
  }

  // Sparningen: uppdatera utkastet (eller skapa en ny kostnad om ingen fil
  // valdes) via server action, ladda upp ev. bilagor som annu inte kommit fram,
  // ga sedan till startskarmen.
  async function skicka(formData: FormData) {
    setPagar(true);
    setResultat(START);
    // Sparandet pa riktigt tar over: inget lopande sparande av utkastet efter
    // det har (se skickaUtkastfalten). Slapps igen om sparandet inte gick.
    slutforsRef.current = true;
    if (utkastTimerRef.current) {
      clearTimeout(utkastTimerRef.current);
      utkastTimerRef.current = null;
    }

    formData.set("utkast_id", utkastId ?? "");
    formData.set("bostad_id", bostad.id);

    // sparaKostnad returnerar alltid ett resultat, aldrig ett kastat fel (se
    // actions.ts) – men natverket sjalvt kan strula pa vagen dit, och da far
    // knappen inte bara sta kvar pa "Sparar…" utan besked (produktspec
    // avsnitt 13, punkt 2).
    let sparad: KostnadResultat;
    try {
      sparad = await sparaKostnad(formData);
    } catch {
      setResultat({
        fel: utkastId
          ? "Kunde inte nå servern. Kvittot ligger kvar som utkast – försök spara igen."
          : "Kunde inte nå servern. Försök igen om en liten stund.",
        kostnadId: utkastId ?? undefined,
      });
      slutforsRef.current = false;
      setPagar(false);
      setFokusBegaran((n) => n + 1);
      return;
    }
    // Servern provar samma regler igen. Avvisar den ett falt visas felet vid
    // faltet, precis som om formularet sjalvt hade sagt det.
    if (sparad.fel && sparad.falt) {
      visaFaltfel([{ falt: sparad.falt, fel: sparad.fel }]);
      slutforsRef.current = false;
      setPagar(false);
      return;
    }
    if (sparad.fel || !sparad.kostnadId) {
      setResultat(sparad.fel ? sparad : { fel: "Kvittot kunde inte sparas." });
      slutforsRef.current = false;
      setPagar(false);
      // Knappen var otillganglig under sparandet och tappade fokus – utan
      // detta hamnar fokus pa <body>.
      setFokusBegaran((n) => n + 1);
      return;
    }

    // Nastan alltid ar bilagorna redan uppladdade (det sker nar filen valjs).
    // Kvar ar bara de som misslyckades – forsok en sista gang. En tyst
    // misslyckad uppladdning ar det varsta som kan handa i den har appen.
    const kvar = filer.filter((f) => !filstatus[filnyckel(f)]?.bilagaId);
    for (const fil of kvar) {
      let r: Awaited<ReturnType<typeof laddaUppKostnadsbilaga>>;
      try {
        r = await laddaUppKostnadsbilaga(sparad.kostnadId, fil);
      } catch {
        r = { ok: false, fel: "kunde inte nå servern" };
      }
      if (!r.ok) {
        setResultat({
          fel: `Kvittot sparades, men ${fil.name || "en bilaga"} kunde inte laddas upp: ${r.fel ?? "okänt fel."}`,
          kostnadId: sparad.kostnadId,
        });
        setPagar(false);
        setFokusBegaran((n) => n + 1);
        return;
      }
      setFilstatus((s) => ({
        ...s,
        [filnyckel(fil)]: { pagar: false, bilagaId: r.bilagaId },
      }));
    }

    // Tillbaka dit hon kom ifran, med bekraftelseraden (docs/design.md,
    // "Kvittosidorna, ny form").
    router.push(efterSpara(fran, sparad.kostnadId));
  }

  // Allt som ligger sparat pa utkastet raderas med det: bilagorna fran ett
  // aterupptaget utkast och nyss valda filer som hunnit laddas upp.
  const antalSparadeBilagor =
    befintliga.length + filer.filter((f) => filstatus[filnyckel(f)]?.bilagaId).length;

  const nagotAutoifyllt =
    autoFalt.belopp || autoFalt.datum || autoFalt.leverantor;
  // Skiljer "Allt avläst" fran "Nagot falt kunde inte lasas" (produktspec,
  // "Dokumentavlasning"): om inget falt star tomt efter avlasningen las alla
  // tre, annars ar det atminstone ett som saknas.
  const allaTreLasta =
    falt.belopp.trim() !== "" &&
    falt.datum.trim() !== "" &&
    falt.leverantor.trim() !== "";

  // Statusraden for ett enskilt falt (produktspec, "Dokumentavlasning"): sag
  // inte samma sak tva ganger. Gruppmeddelandet har redan sagt att de ifyllda
  // falten ska kontrolleras, sa ETT falt far bara en egen rad nar just DET
  // faltet inte gick att lasa – aldrig nar det lyckades (da racker
  // gruppmeddelandet) och aldrig nar avlasningen inte kordes alls (da bar
  // meddelandet over hela gruppen beskedet ensamt). Ett falt anvandaren redan
  // skrivit i fore avlasningen far ingen rad – avlasningen rorde det aldrig.
  function faltStatus(tomt: boolean): string | undefined {
    if (avlasningKord !== true || !tomt) return undefined;
    return "Kunde inte läsas av kvittot – fyll i för hand.";
  }

  // Liten roterande indikator i ovre hornet under uppladdning OCH avlasning –
  // en text under bilden ar latt att missa (docs/design.md,
  // "Kostnadsformularets ordning"). Samma markering pa alla vagar in i
  // forhandsvisningen: lokal bild, lokal PDF, och uppladdad bild/PDF i ett
  // aterupptaget utkast.
  // Ligger alltid INUTI ramen: ramen ar centrerad och kan vara smalare an
  // kortet (docs/design.md, "Bilagor"), sa en markering mot en yttre
  // behallare hamnar utanfor dokumentet.
  // Sedan 2026-12-13 visas statusen som text med en forloppslinje under
  // bilagans rad (docs/design.md, "Kvittosidorna, ny form"), inte i
  // forhandsvisningens horn.
  const avlasningsmarkering = null;

  return (
    <>
    {/* noValidate: webblasarens egen kontroll av `required` flyttar bara
        fokus till faltet, utan ett ord pa de flesta telefoner. Formularet
        sager sjalvt varfor (docs/design.md, "Nar ett formular vagrar"). */}
    <Topprad
      titel={utkast ? "Komplettera kvittot" : "Nytt kvitto"}
      avbryt={
        // Avbryt gar tillbaka dit hon kom ifran (docs/design.md,
        // "Kvittosidorna, ny form"). Ett utkast vars bilaga redan sparats
        // ligger kvar, som forut.
        <Link href={avbrytTill} className={AVBRYT_KLASS}>
          Avbryt
        </Link>
      }
      steg={<Stegindikator aktuellt={poster.length === 0 ? 1 : 2} />}
    />
    <ToppradInnehall>
    <form
      ref={formRef}
      onSubmit={hanteraSubmit}
      noValidate
      className="flex flex-col gap-5 rounded-xl border border-linje bg-yta-upphojd p-5"
    >
      {/* Vilken bostad kvittot sparas pa, nar det finns fler an en
          (docs/design.md, "Att äga flera bostäder"). En dampad rad, inte en
          varning – den som fotograferar ett kvitto tittar inte pa toppraden. */}
      {bostad.namn ? (
        <p className="font-granssnitt text-sm text-text-sekundar">
          Sparas på {bostad.namn}
        </p>
      ) : null}

      {/* Steg 1, bilagan. En knapp med kameraikon sa lange ingen bilaga
          finns; telefonen erbjuder sjalv kamera, bibliotek och filer. Sedan
          en rad per bilaga med miniatyr, filnamn, storlek och "Byt"
          (docs/design.md, "Kvittosidorna, ny form"). Ett tryck pa
          miniatyren oppnar helskarmen. */}
      <div>
        {poster.length === 0 ? (
          <span className="mb-1.5 block font-granssnitt text-sm text-text-sekundar">
            Kvitto eller faktura
          </span>
        ) : null}

        {poster.length === 0 ? (
          <button
            type="button"
            onClick={() => {
              bytRef.current = null;
              filInputRef.current?.click();
            }}
            className={`${SEKUNDARKNAPP_KLASS} gap-2`}
          >
            <KameraIkon />
            Välj kvitto eller ta ett foto
          </button>
        ) : (
          <>
            <ul className="flex flex-col gap-2" data-bilagerader="">
              {befintliga.map((b, i) => (
                <Bilagerad
                  key={b.id}
                  filnamn={b.filnamn}
                  storlek={filstorlekText(b.storlek)}
                  onVisa={() => {
                    setValdIndex(i);
                    setStorOppen(true);
                  }}
                  onByt={() => {
                    bytRef.current = { kalla: "sparad", bilagaId: b.id, filnamn: b.filnamn };
                    filInputRef.current?.click();
                  }}
                  onTaBort={() =>
                    void hanteraBorttagning(
                      tryckPaKryss({ kalla: "sparad", bilagaId: b.id, filnamn: b.filnamn }),
                    )
                  }
                  miniatyr={
                    b.sidantal != null ? (
                      <PdfMiniatyrbild bilagaId={b.id} filnamn={b.filnamn} />
                    ) : b.arBild ? (
                      <img
                        src={`/bilaga/${b.id}?variant=visning`}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="flex flex-col items-center gap-0.5">
                        <DokumentGlyf />
                        <span className="font-granssnitt text-xs font-medium leading-none text-text-sekundar">
                          {b.arPdf ? "PDF" : "FIL"}
                        </span>
                      </span>
                    )
                  }
                />
              ))}
              {/* Filer valda nu. Iterera over `filer` (sanningen), inte
                  `miniatyrer` (effekt-harledd och slapar ett rendersteg
                  efter). */}
              {filer.map((fil, j) => {
                const m = miniatyrer[j];
                const st = filstatus[filnyckel(fil)];
                return (
                  <Bilagerad
                    key={filnyckel(fil)}
                    filnamn={fil.name}
                    storlek={filstorlekText(fil.size)}
                    fel={Boolean(st?.fel)}
                    onVisa={() => {
                      setValdIndex(befintliga.length + j);
                      setStorOppen(true);
                    }}
                    onByt={() => {
                      bytRef.current = { kalla: "nyvald", fil, filnamn: fil.name };
                      filInputRef.current?.click();
                    }}
                    onTaBort={() =>
                      void hanteraBorttagning(
                        tryckPaKryss({ kalla: "nyvald", index: j, filnamn: fil.name }),
                      )
                    }
                    miniatyr={
                      m?.url ? (
                        <img src={m.url} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex flex-col items-center gap-0.5">
                          <DokumentGlyf />
                          <span className="font-granssnitt text-xs font-medium leading-none text-text-sekundar">
                            {m?.etikett ?? "FIL"}
                          </span>
                        </span>
                      )
                    }
                  />
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => {
                bytRef.current = null;
                filInputRef.current?.click();
              }}
              aria-label="Lägg till bilaga"
              className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 font-granssnitt text-sm text-text-primar underline underline-offset-2 hover:text-accent-mork"
            >
              <PlusGlyf />
              Lägg till en bilaga till
            </button>
          </>
        )}

        {/* Formathjalpen hor till ogonblicket da valet gors – den star bara
            sa lange ingen bilaga finns. Avvisas en fil tar felet dess plats
            och sager orsaken (docs/design.md, "Bilagor"). */}
        {avvisning ? (
          <p role="alert" className={`mt-2 ${FALTFEL_KLASS}`}>
            {avvisning}
          </p>
        ) : poster.length === 0 ? (
          <p className={`mt-2 ${HJALPTEXT_KLASS}`}>
            JPG, PNG, HEIC eller PDF. Max 10 MB per fil. Går att lägga till
            senare.
          </p>
        ) : null}

        <input
          ref={filInputRef}
          type="file"
          multiple
          accept={BILAGA_ACCEPT}
          tabIndex={-1}
          onChange={(e) => {
            const valda = e.target.files;
            const byte = bytRef.current;
            bytRef.current = null;
            // "Byt": den gamla bilagan tas bort nar en ny valts. En sparad
            // bilaga fragar forst, som krysset (src/lib/bilageborttagning.ts).
            if (byte && valda && valda.length > 0) {
              if (byte.kalla === "sparad") {
                void hanteraBorttagning(tryckPaKryss(byte));
              } else {
                const index = filer.indexOf(byte.fil);
                if (index >= 0) {
                  void hanteraBorttagning(
                    tryckPaKryss({ kalla: "nyvald", index, filnamn: byte.filnamn }),
                  );
                }
              }
            }
            void laggTillFiler(valda);
            e.target.value = "";
          }}
          className="hidden"
        />
      </div>

      {/* Diskret statusrad som byter text med steget (docs/design.md,
          "Kostnadsformularets ordning") – gar att ignorera, falten ar
          redigerbara hela tiden, aven under uppladdningen. */}
      {vantesteg ? (
        <div className="-mt-2" data-forlopp="">
          <p role="status" className="font-granssnitt text-sm text-text-sekundar">
            {vantesteg === "laser"
              ? "Läser av belopp och datum"
              : "Sparar kvittot"}
          </p>
          <div aria-hidden className="mt-1.5 h-0.5 w-full overflow-hidden rounded-full bg-yta-nedsankt">
            <div className="h-full w-1/3 rounded-full bg-text-sekundar animate-[forlopp_1.4s_ease-in-out_infinite] motion-reduce:animate-none" />
          </div>
        </div>
      ) : null}

      {/* Forsta/andra laget: nagot fylldes i. ETT meddelande over hela
          gruppen bar beskedet – sag inte samma sak igen under varje falt
          (produktspec, "Dokumentavlasning"). Lyckades alla tre far
          gruppmeddelandet saga det rakt ut i stallet for en text som later
          som nagot gick fel; lyckades bara nagra ar det den befintliga
          texten, och de falt som INTE gick att lasa far dessutom sin egen
          rad (se faltStatus). */}
      {avlasningKord === true && nagotAutoifyllt ? (
        <Bekraftelseruta>
          {allaTreLasta
            ? "Belopp, datum och leverantör är ifyllda från kvittot – kontrollera att de stämmer innan du sparar."
            : "Fälten som kunde läsas är ifyllda från kvittot – kontrollera att de stämmer innan du sparar."}
        </Bekraftelseruta>
      ) : null}

      {/* Tredje laget: avlasningen kordes aldrig alls – nyckel saknas,
          natverksfel, timeout, slut kvot. ETT meddelande over hela
          faltgruppen i stallet for tre tomma falt utan forklaring
          (produktspec, "Dokumentavlasning"). Aldrig ett tekniskt felmeddelande.
          Bara bilagan ar sparad har – aldrig "kvittot" (src/lib/avlasningsbesked.ts). */}
      {avlasningKord === false && !avlasningPagar ? (
        <Meddelanderuta>{AVLASNINGEN_KORDES_INTE}</Meddelanderuta>
      ) : null}

      <h2 className="font-rubrik text-base text-text-primar">
        {avlasningKord === true && nagotAutoifyllt
          ? "Granska uppgifterna"
          : "Fyll i uppgifter"}
      </h2>

      <Falt
        etikett="Totalbelopp"
        obligatoriskt
        markering={avlast.belopp ? AVLAST : undefined}
        fel={faltfel.totalbelopp}
        hjalp={
          (rotAvrakningOklar && avlasningKord === true && falt.belopp.trim() === ""
            ? ROT_AVRAKNING_OKLAR_BESKED
            : faltStatus(falt.belopp.trim() === "")) ??
          totalbeloppHjalptext(rotUtnyttjat)
        }
      >
        <BeloppFalt
          name="totalbelopp"
          required
          aria-invalid={faltfel.totalbelopp ? true : undefined}
          {...(faltfel.totalbelopp ? { [FALTFEL_ATTRIBUT]: "" } : {})}
          value={falt.belopp}
          onValueChange={(v) => {
            setFalt((f) => ({ ...f, belopp: v }));
            inteAvlast("belopp");
            rensaFaltfel("totalbelopp", "rot_utnyttjat", "privatbelopp");
          }}
          className={INPUT_KLASS}
          placeholder="0,00"
        />
      </Falt>

      {/* ROT-raden visas ALLTID (docs/design.md, "ROT-avdrag"): utfalld nar
          avlasningen last ett ROT-belopp ur fakturan (ingen gissning – det
          star dar), hopfalld annars. Ett enda falt – ROT-beloppet i kronor. */}
      <JaNejSektion
        etikett="Drogs ROT av på fakturan?"
        ja={rotOppen}
        onSvar={setRotOppen}
      >
        <Falt
          etikett="ROT-avdrag"
          markering={avlast.rot ? AVLAST : undefined}
          fel={faltfel.rot_utnyttjat}
          hjalp="Beloppet står på fakturan som det avdrag som redan dragits av. Anges i kronor, inte procent."
        >
          <BeloppFalt
            name="rot_utnyttjat"
            aria-invalid={faltfel.rot_utnyttjat ? true : undefined}
            {...(faltfel.rot_utnyttjat ? { [FALTFEL_ATTRIBUT]: "" } : {})}
            value={rotUtnyttjat}
            onValueChange={(v) => {
              setRotUtnyttjat(v);
              inteAvlast("rot");
              rensaFaltfel("rot_utnyttjat");
            }}
            className={INPUT_KLASS}
            placeholder="0,00"
          />
        </Falt>
      </JaNejSektion>

      {/* Privatfragan – samma form som ROT-raden, efter den och fore datum
          (docs/design.md, "Uppdelning av kvitto"). Samma lydelser som i
          andringslaget. */}
      <JaNejSektion
        etikett="Var något på kvittot privat?"
        ja={privatOppen}
        onSvar={setPrivatOppen}
      >
        <Falt
          etikett="Privat del"
          fel={faltfel.privatbelopp}
          hjalp={PRIVAT_DEL_HJALPTEXT}
        >
          <BeloppFalt
            name="privatbelopp"
            aria-invalid={faltfel.privatbelopp ? true : undefined}
            {...(faltfel.privatbelopp ? { [FALTFEL_ATTRIBUT]: "" } : {})}
            value={privatbelopp}
            onValueChange={(v) => {
              setPrivatbelopp(v);
              rensaFaltfel("privatbelopp", "rot_utnyttjat");
            }}
            className={INPUT_KLASS}
            placeholder="t.ex. 400"
          />
        </Falt>
      </JaNejSektion>

      {/* Datumfaltet ar betaldatumet (docs/design.md, "Det enda datumfältet
          i ett nytt kvitto är betaldatumet"): etiketten och hjalptexten sager
          vad det avgor. Ett avvikande dokumentdatum far ett eget falt under
          (se `visaKvittodatum`). */}
      <Falt
        etikett="Betaldatum"
        obligatoriskt
        markering={avlast.datum ? AVLAST : undefined}
        hjalp={faltStatus(falt.datum.trim() === "") ?? BETALDATUM_HJALPTEXT}
      >
        {/* Formularets meddelande gar till faltet, som sjalv avgor att
            bara ett visas – har faltet ett eget ("Ogiltig dag.") vinner det.
            Omslaget finns for att "Ändra datumet" ska kunna stalla
            markoren har. */}
        <div ref={datumfaltRef}>
        <DatumFalt
          defaultValue={falt.datum}
          tidigtFelmeddelande={fortidigtDatumFel("Datum")}
          fel={visaKvittodatum ? faltfel.betaldatum : (faltfel.dokumentdatum ?? faltfel.betaldatum)}
          onChange={(iso) => {
            // Faltet tar over avlasningens datum genom att anropa onChange
            // med samma varde – det ar ingen andring av hennes.
            if (iso !== falt.datum) inteAvlast("datum");
            setFalt((f) => ({ ...f, datum: iso }));
            if (visaKvittodatum) rensaFaltfel("betaldatum");
            else rensaFaltfel("dokumentdatum", "betaldatum");
          }}
        />
        </div>
      </Falt>

      {/* Kvittots datum, bara nar det skiljer sig fran betaldagen. Det ar det
          tilltradesgransen provar, och "Ändra datumet" landar har. */}
      {visaKvittodatum ? (
        <Falt
          etikett={KVITTODATUM_ETIKETT}
          obligatoriskt
          markering={avlast.dokumentdatum ? AVLAST : undefined}
          hjalp={KVITTODATUM_HJALPTEXT}
        >
          <div ref={kvittodatumfaltRef}>
            <DatumFalt
              defaultValue={dokumentdatum}
              fel={faltfel.dokumentdatum}
              onChange={(iso) => {
                if (iso !== dokumentdatum) inteAvlast("dokumentdatum");
                setDokumentdatum(iso);
                rensaFaltfel("dokumentdatum");
              }}
            />
          </div>
        </Falt>
      ) : null}

      {/* Kvittodatum utanfor innehavet (docs/design.md): under det falt som
          bar kvittots datum – "Kvittots datum" nar det syns, annars
          betaldatumet, som da ar samma dag. */}
      <KvittodatumNotis notis={kvittodatumNotis(kvittodatum, innehav)} />

      <Falt
        etikett="Leverantör"
        obligatoriskt
        markering={avlast.leverantor ? AVLAST : undefined}
        fel={faltfel.leverantor}
        hjalp={
          faltStatus(falt.leverantor.trim() === "")
        }
      >
        <input
          type="text"
          name="leverantor"
          required
          aria-invalid={faltfel.leverantor ? true : undefined}
          {...(faltfel.leverantor ? { [FALTFEL_ATTRIBUT]: "" } : {})}
          value={falt.leverantor}
          onChange={(e) => {
            setFalt((f) => ({ ...f, leverantor: e.target.value }));
            inteAvlast("leverantor");
            rensaFaltfel("leverantor");
          }}
          className={INPUT_KLASS}
          placeholder="t.ex. Bygghandeln Bromma"
        />
      </Falt>

      {/* Betaldatumet ar faltet; dokumentdatumet ar samma dag utom nar
          "Kvittots datum" visas. */}
      <input type="hidden" name="dokumentdatum" value={kvittodatum} />
      <input type="hidden" name="betaldatum" value={falt.datum} />

      {/* Det enda faltet som bar betydelse framat. Fritext, aldrig obligatoriskt.
          Ordet "projekt" finns inte i inmatningsflodet – klassificeringen gors i
          en egen genomgang nar anvandaren sjalv vill. */}
      <Falt
        etikett="Vad gällde det?"
        hjalp="En beskrivande mening, inte ett ord – det är den som gör kvittot begripligt om flera år."
      >
        <textarea
          name="anteckning"
          value={anteckning}
          onChange={(e) => setAnteckning(e.target.value)}
          rows={3}
          className={`${INPUT_KLASS} min-h-[4.5rem] resize-y`}
          placeholder="t.ex. målade om sovrummet, väggarna var slitna sedan vi flyttade in"
        />
      </Falt>

      {/* Ingen genvag for projektkoppling har (docs/design.md, "Inmatningen har
          fem falt, inget mer"). Klassificeringen – och kopplingen till en
          gruppering – gors i genomgangen nar anvandaren sjalv vill. */}
      <input type="hidden" name="utkast_id" value={utkastId ?? ""} />

      {/* En misslyckad uppladdning vid filvalet blockerar inte sparningen
          (kvittot ligger kvar som utkast) men visas sa att den gar att gora om
          via krysset och ett nytt val. */}
      {/* Namnger filen: med flera valda filer var det annars bara ramen
          runt miniatyren – en farg – som pekade ut vilken. role="alert", sa
          att beskedet nar den som inte ser rutorna. */}
      {(() => {
        const felade = filer.filter((f) => filstatus[filnyckel(f)]?.fel).map((f) => f.name || "En bilaga");
        return felade.length > 0 ? (
          <p role="alert" className="font-granssnitt text-sm text-accent">
            {uppladdningenFallerText(felade)}
          </p>
        ) : null;
      })()}

      {/* Ett fel som inte hor till nagot falt – natverket, servern, en bilaga
          efter sparandet. Meddelas och tar fokus, sa att den som tryckte pa
          knappen far veta varfor ingenting hande. */}
      {resultat.fel ? (
        <div
          role="alert"
          tabIndex={-1}
          {...{ [FORMULARFEL_ATTRIBUT]: "" }}
          className="font-granssnitt text-sm text-accent outline-none"
        >
          <p>{resultat.fel}</p>
          {resultat.kostnadId ? (
            <Link
              href={`/kostnad/${resultat.kostnadId}`}
              className="mt-1 inline-block underline"
            >
              Öppna kvittot och försök igen
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Spara ligger fast langst ned och syns alltid (docs/design.md,
          "Kvittosidorna, ny form"). Knappen ar otillganglig under
          uppladdningen men bar inget eget besked – statusraden under
          bilagan ar det enda. */}
      <FastFot>
        <button
          type="submit"
          disabled={pagar || uppladdningPagar}
          className={PRIMARKNAPP_KLASS}
        >
          {pagar ? "Sparar…" : utkast ? "Spara kvittot" : "Spara kvitto"}
        </button>
      </FastFot>
    </form>

    {/* Ta bort utkastet – langst ned, skilt fran spara-knappen. Fragar nar
        utkastet inte ar tomt (src/lib/bilageborttagning.ts); raderingen tar
        med bilagorna och gar samma vag som taBortKostnad. Visas bara nar ett
        utkast faktiskt aterupptas. */}
    {utkast ? (
      <div className="px-1 pt-4">
        <UtkastRaderaKnapp
          kostnadId={utkast.id}
          lage="knapp"
          antalBilagor={antalSparadeBilagor}
          // Fragan hor till raden (src/lib/bilageborttagning.ts): bara ett
          // utkast utan bilaga OCH utan nagot ifyllt tas bort utan fraga.
          tomt={
            antalSparadeBilagor === 0 &&
            [falt.belopp, falt.datum, falt.leverantor, rotUtnyttjat, anteckning].every(
              (v) => v.trim() === "",
            )
          }
        />
      </div>
    ) : null}

    </ToppradInnehall>

    {/* Bilagorna i helskarm (docs/design.md, "Kvittosidorna, ny form"): ett
        tryck pa en miniatyr, mork bakgrund och "Stäng". Flera bilagor
        bladdras med raden under. */}
    {storOppen && valdPost ? (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bilagan"
        className="fixed inset-0 z-50 flex flex-col bg-[#1d1a17]/95"
        data-helskarm=""
      >
        <div className="flex items-center justify-end px-4 py-2">
          <button
            type="button"
            onClick={() => setStorOppen(false)}
            className="min-h-[44px] rounded-full px-4 font-granssnitt text-base text-yta-upphojd hover:bg-white/10"
          >
            Stäng
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-4 pb-4">
        {/* En redan uppladdad bilaga (aterupptaget utkast) – visas via den
            signerade visningslanken, ingen lokal rendering. Flersidig PDF
            (docs/design.md, "Bilagor"): sidbladdraren i stallet for en enkel
            bild – den galler aven "inmatningen" i listan over stora vyer.
            Ramen foljer DOKUMENTETS proportioner i stallet for att fylla en fast
            liggande ruta (docs/design.md, "Bilagor": "Förhandsvisningen följer
            dokumentets proportioner, den fyller inte en fast låda") – annars
            renderas ett staende kvitto eller en A4-faktura smalt i mitten med
            tom bakgrund pa bada sidor. Mattet kommer fran bilagans LAGRADE
            bredd/hojd (docs/produktspec.md, "PDF-sidor renderas i webbläsaren"),
            sa ytan ar ratt reserverad redan innan filen hamtats. Taket ar 50vh
            har, lagre an kvittots skarms 60vh (docs/design.md: "I inmatningen
            skriver man av ett nyss valt kvitto in i tomma fält... taket är
            därför lägre"). */}
        {valdPost?.typ === "befintlig" ? (
          valdPost.b.sidantal != null ? (
            <BilagaSidbladdrare
              key={valdPost.b.id}
              kalla={{ typ: "bilaga", bilagaId: valdPost.b.id }}
              sidantal={valdPost.b.sidantal}
              filnamn={valdPost.b.filnamn}
              naturligStorlek
              naturligMaxHojd="80vh"
              initialAspekt={bildAspekt(valdPost.b)}
              overlagg={avlasningsmarkering}
            />
          ) : (
            <div
              style={forhandsramStil(
                befintligAspekt[valdPost.b.id] ?? bildAspekt(valdPost.b),
                "80vh",
              )}
              className={`relative mx-auto flex flex-col items-center justify-center ${FORHANDSRAM}`}
            >
              {avlasningsmarkering}
              {valdPost.b.arBild && !befintligBildFel[valdPost.b.id] ? (
                <img
                  key={valdPost.b.id}
                  src={`/bilaga/${valdPost.b.id}?variant=visning`}
                  alt={`Förhandsvisning av ${valdPost.b.filnamn}`}
                  onLoad={(e) => {
                    const { naturalWidth: b, naturalHeight: h } = e.currentTarget;
                    if (h > 0) {
                      setBefintligAspekt((a) => ({ ...a, [valdPost.b.id]: b / h }));
                    }
                  }}
                  onError={() =>
                    setBefintligBildFel((f) => ({ ...f, [valdPost.b.id]: true }))
                  }
                  className="h-full w-full object-contain"
                />
              ) : (
                <DokumentIkon namn={valdPost.b.filnamn} />
              )}
            </div>
          )
        ) : null}

        {/* Den valda bilagan renderad i full bredd – att jamfora falten mot.
            Flersidig PDF (docs/design.md, "Bilagor"): sidbladdraren direkt,
            fodd av sidantalet lasLokaltPdfSidantal redan last ur den lokala
            filen – ingen vantan pa uppladdningen. Ikonen ar sista utvag nar
            rakningen misslyckas.
            Ramen foljer DOKUMENTETS proportioner i stallet for att fylla en fast
            liggande ruta (docs/design.md, "Bilagor": "Förhandsvisningen följer
            dokumentets proportioner, den fyller inte en fast låda") – annars
            renderas ett staende kvitto eller en A4-faktura smalt i mitten med
            tom bakgrund pa bada sidor. Filen ar HAR redan lokal (ingen lagrad
            matt finns annu), sa PDF:ens matt kommer fran sida 1:s FAKTISKA
            rendering (BilagaSidbladdrare, ingen initialAspekt) och bildens fran
            <img>:s egna naturalWidth/Height via onLoad – bagge faller pa
            STAENDE_FALLBACK_ASPEKT tills dess. Taket ar 50vh, lagre an kvittots
            skarms 60vh (docs/design.md: "I inmatningen... taket är därför
            lägre"). */}
        {forhandsFil && arForhandsPdf ? (
          forhandsPdfSidantal != null && !renderFel ? (
            <BilagaSidbladdrare
              key={filnyckel(forhandsFil)}
              kalla={{ typ: "lokal", fil: forhandsFil }}
              sidantal={forhandsPdfSidantal}
              filnamn={forhandsFil.name}
              naturligStorlek
              naturligMaxHojd="80vh"
              overlagg={avlasningsmarkering}
            />
          ) : (
            // Ikonen (rakningen misslyckades) och "Läser PDF…" ligger i samma
            // centrerade, staende ram som sidan sedan far – ingen ram i full
            // bredd som hoppar ihop nar sida 1 ritats.
            <div
              style={forhandsramStil(STAENDE_FALLBACK_ASPEKT, "80vh")}
              className={`relative mx-auto flex flex-col items-center justify-center ${FORHANDSRAM}`}
            >
              {avlasningsmarkering}
              {renderFel ? (
                <DokumentIkon namn={forhandsFil.name} />
              ) : (
                <p className="px-4 text-center font-granssnitt text-sm text-text-sekundar">
                  Läser PDF…
                </p>
              )}
            </div>
          )
        ) : forhandsFil && forhandsvisning ? (
          // `forhandsFil &&`: forhandsvisning ar state och kan ligga kvar en
          // rendering efter att en befintlig bilaga valts – utan villkoret
          // monteras Vantemarkering dubbelt under den renderingen.
          <div
            style={forhandsramStil(
              forhandsAspekt ?? STAENDE_FALLBACK_ASPEKT,
              "80vh",
            )}
            className={`relative mx-auto flex flex-col items-center justify-center ${FORHANDSRAM}`}
          >
            {avlasningsmarkering}
            {renderFel ? (
              <DokumentIkon namn={forhandsvisning.namn} />
            ) : (
              <img
                src={forhandsvisning.bildUrl}
                alt={`Förhandsvisning av ${forhandsvisning.namn}`}
                onLoad={(e) =>
                  setForhandsAspekt(
                    e.currentTarget.naturalWidth / e.currentTarget.naturalHeight,
                  )
                }
                onError={() => setRenderFel(true)}
                className="h-full w-full object-contain"
              />
            )}
          </div>
        ) : null}

        </div>
        {poster.length > 1 ? (
          <div className="flex items-center justify-center gap-4 px-4 pb-6 font-granssnitt text-sm text-yta-upphojd">
            <button
              type="button"
              onClick={() => setValdIndex((i) => (i - 1 + poster.length) % poster.length)}
              aria-label="Föregående bilaga"
              className="min-h-[44px] min-w-[44px] rounded-full hover:bg-white/10"
            >
              ←
            </button>
            <span>
              {sakerValdIndex + 1} / {poster.length}
            </span>
            <button
              type="button"
              onClick={() => setValdIndex((i) => (i + 1) % poster.length)}
              aria-label="Nästa bilaga"
              className="min-h-[44px] min-w-[44px] rounded-full hover:bg-white/10"
            >
              →
            </button>
          </div>
        ) : null}
      </div>
    ) : null}

    {vantandeBorttagning ? (
      <BekraftaBorttagning
        text={BEKRAFTA_BILAGEBORTTAGNING}
        pagar={borttagningPagar}
        fel={borttagningFel}
        onTaBort={() => void hanteraBorttagning(bekraftaBorttagning(vantandeBorttagning))}
        onAvbryt={() => void hanteraBorttagning(avbrytBorttagning())}
      />
    ) : null}

    {visaTilltradeDialog ? (
      <TilltradeDialog
        tilltradesdatum={innehav.tilltradesdatum}
        kvittodatum={kvittodatum}
        onAndra={tilltradeDialogAndra}
        onStammer={tilltradeDialogStammer}
      />
    ) : null}

    {visaBilagaDialog ? (
      <BilagaSaknasDialog
        onBifoga={bilagaDialogBifoga}
        onSparaAnda={bilagaDialogSparaAnda}
      />
    ) : null}
    </>
  );
}

/**
 * Bekraftelsen vid sparandet (docs/design.md, "Kvittodatum utanför
 * innehavet"), ordagrant. Bada datumen star i texten, sa att den som typat
 * fel ser felet i samma mening som fragan. "Ändra datumet" ar den tunga
 * knappen – ett feltypat arstal ar det vanliga fallet. "Datumet stämmer"
 * sparar alltid; rutan ar ingen sparr, och att bekrafta datumet gor inte
 * utgiften avdragsgill. Bara den undre gransen – efter forsaljningen ar det
 * vanliga fallet det korrekta.
 */
function TilltradeDialog({
  tilltradesdatum,
  kvittodatum,
  onAndra,
  onStammer,
}: {
  tilltradesdatum: string;
  kvittodatum: string;
  onAndra: () => void;
  onStammer: () => void;
}) {
  return (
    <Sparfraga
      id="tilltrade-rubrik"
      rubrik="Datumet ligger före tillträdet"
      primar={{ text: "Ändra datumet", onClick: onAndra }}
      dampade={[{ text: "Datumet stämmer", onClick: onStammer }]}
    >
      <p className={SPARFRAGA_TEXT}>
        Du tillträdde bostaden {tilltradesdatum}, och kvittot är daterat{" "}
        {kvittodatum}. Stämmer det?
      </p>
      <p className={SPARFRAGA_TEXT}>
        Utgifter från innan du ägde bostaden räknas inte med i
        deklarationsunderlaget. Kvittot sparas ändå och syns under{" "}
        <em>Återstår</em>.
      </p>
    </Sparfraga>
  );
}

/**
 * "Inget kvitto bifogat" (produktspec avsnitt 4.7): visas nar formularet
 * skickas helt utan bilagor, sa att den som glomt bifoga upptacker det innan
 * kostnaden sparas i stallet for aldrig. Hindrar aldrig – bara tva vagar ut.
 * "Bifoga något" ar primarknappen, "Spara ändå" en dampad textlank under,
 * inte lika lockande att trycka pa av misstag men lika latt att traffa – det
 * ar vagen ut for den som inte kan fota sitt kvitto.
 */
function BilagaSaknasDialog({
  onBifoga,
  onSparaAnda,
}: {
  onBifoga: () => void;
  onSparaAnda: () => void;
}) {
  return (
    <Sparfraga
      id="bilaga-saknas-rubrik"
      rubrik="Inget kvitto bifogat"
      primar={{ text: "Bifoga något", onClick: onBifoga }}
      dampade={[{ text: "Spara ändå", onClick: onSparaAnda }]}
    >
      <p className={SPARFRAGA_TEXT}>
        Kvittot sparas ändå. Men om Skatteverket frågar är underlaget
        svagare utan något som styrker vad du köpte och när.
      </p>
      <p className={SPARFRAGA_TEXT}>
        Foton före och efter, bygglov, kontoutdrag eller lånehandlingar
        räknas också. Har du inget av det blir din beskrivning i &quot;Vad
        gällde det?&quot; viktigare – skriv vad som gjordes och när.
      </p>
    </Sparfraga>
  );
}

/**
 * En bilagas rad i inmatningen (docs/design.md, "Kvittosidorna, ny form"):
 * miniatyr, filnamn, storlek och "Byt". Miniatyren oppnar helskarmen. Krysset
 * star kvar for att kunna ta bort en av flera bilagor utan att byta den.
 */
function Bilagerad({
  filnamn,
  storlek,
  miniatyr,
  fel = false,
  onVisa,
  onByt,
  onTaBort,
}: {
  filnamn: string;
  storlek: string;
  miniatyr: ReactNode;
  /** Uppladdningen misslyckades – raden far en kant i feltonen; meningen
   *  som namnger filen star langre ned i formularet. */
  fel?: boolean;
  onVisa: () => void;
  onByt: () => void;
  onTaBort: () => void;
}) {
  return (
    <li
      className={`flex items-center gap-3 rounded-lg border-2 bg-yta-nedsankt p-2 ${fel ? "border-accent" : "border-transparent"}`}
      data-bilagerad=""
    >
      <button
        type="button"
        onClick={onVisa}
        aria-label={`Visa ${filnamn} i helskärm`}
        className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-md bg-yta-upphojd"
      >
        {miniatyr}
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate font-granssnitt text-sm text-text-primar">{filnamn}</p>
        <p className="font-granssnitt text-sm text-text-sekundar">{storlek}</p>
      </div>
      <button
        type="button"
        onClick={onByt}
        aria-label={`Byt ${filnamn}`}
        className="min-h-[44px] shrink-0 rounded-full px-3 font-granssnitt text-sm text-text-primar underline underline-offset-2 hover:bg-yta-hover"
      >
        Byt
      </button>
      <button
        type="button"
        onClick={onTaBort}
        aria-label={`Ta bort ${filnamn}`}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-text-sekundar hover:bg-yta-hover hover:text-text-primar"
      >
        <KryssGlyf />
      </button>
    </li>
  );
}

// Sista utvag nar dokumentet inte gar att rendera (docs/design.md, "Bilagor").
function DokumentIkon({ namn }: { namn: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <DokumentGlyf />
      <span className="break-words font-granssnitt text-sm text-text-sekundar">
        {namn}
      </span>
      <span className="font-granssnitt text-sm text-text-sekundar">
        Kan inte visas här – öppna filen för att kontrollera den.
      </span>
    </div>
  );
}

function DokumentGlyf() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="h-6 w-6 text-text-sekundar"
    >
      <path d="M14 3v5h5" />
      <path d="M18 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8l6 6v10a2 2 0 0 1-2 2z" />
    </svg>
  );
}

function PlusGlyf() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      aria-hidden
      className="h-5 w-5"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function KryssGlyf() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      aria-hidden
      className="h-3.5 w-3.5"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
