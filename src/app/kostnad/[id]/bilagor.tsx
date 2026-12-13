"use client";

// Bilageraden pa en kostnad (docs/design.md, "Bilagor"): en rad stora,
// staende miniatyrer med en +-ruta sist. Miniatyren oppnar filen i en
// helskarmsvy. Ingen beskarning – hela bilden visas inpassad mot
// --yta-nedsankt, sa att ett avklippt eller suddigt kvitto syns i
// forhandsvisningen i stallet for att doljas av en beskuren ruta. Rutan ar
// darfor stor: minst 96px, styrande regel ar att tre rutor (inkl. +-rutan)
// ska rymmas pa en rad pa 390px – med kortets padding landar det pa 100px.
//
// SAMMA komponent anvands i bade lasläget och andringslaget pa kvittots skarm
// (docs/design.md, "Bilagor": "Tva olika satt att hantera bilagor i samma app
// ar tva satt att gora fel") – `redigerbar` (default true) styr om raden ar
// en editor eller rent visande, se dess kommentar nedan. `storForhandsvisning`
// slar pa den stora forhandsvisningen ovanfor raden pa bagge stallena.
//
// En bild som annu inte hamtats far ALDRIG se ut som en tom ruta – det ar
// exakt den signal som far anvandaren att tro att kvittot ar borta.
// <Miniatyrbild> visar darfor ett laddningslage tills webblasaren bekraftat
// bilden, och ett eget "kunde inte visas"-lage om den faktiskt misslyckas
// (t.ex. en HEIC-miniatyr som inte gick att generera).
//
// Raderingen ligger som en egen papperskorgsikon i miniatyrens ovre hogra
// horn – en tunn SVG i --text-primar (aldrig emoji, och mer kontrast an
// --text-sekundar eftersom den ligger ovanpa ett fotografi) med en egen
// tryckyta pa minst 44px och en HELT TACKANDE ljus platta bakom sig. En
// genomskinlig platta later kvittot lysa igenom och gor ikonen olaslig mot ett
// vitt kassakvitto. Ikonen ar ett SYSKON till oppningsknappen, inte nastlad i
// den (knappar far inte nastlas), och lagd SENARE i markupen sa den malas
// ovanpa – ett klick i hornet trafffar alltid papperskorgen, aldrig
// oppningen. Bekraftelsen visas som ett eget block under hela raden (texten ar
// for lang for att fa plats i en 100px-ruta), med samma icke-orange
// knappmonster som anvands for att ta bort ett kvitto. Eftersom bekraftelsen
// ligger under HELA raden och inte kan visa vilken ruta den galler, markeras
// den valda bilagan med en ram (samma monster som i nya-kvitto-formularet)
// och de ovriga dampas – annars gar det inte att se vilket av tva kvitton
// fran samma butik som ska bort. Markeringen bars aldrig av att fa
// papperskorgen orange.
//
// Helskarmsvyn finns bara for att titta – ingen raderingsatgard dar, och inget
// filnamn under bilden. Den ligger over en mork halvgenomskinlig yta som
// tacker HELA skarmen inklusive topprad och flikrad – annars ser vyn ut som
// att sidan bytt innehall i stallet for att nagot oppnats ovanpa, och
// ingenting antyder da att den gar att stanga. Den stangs med klick utanfor
// bilden, Escape, eller ett kryss i ovre hogra hornet – pa telefon finns ingen
// Escape och ytan runt en stor bild ar liten, sa krysset ar det enda som
// fungerar med tummen.
//
// Uppladdningen gar DIREKT fran webblasaren till Supabase Storage via en
// signerad URL (filen passerar aldrig en serverless-funktion). Under
// uppladdningen visas tydlig status; misslyckas den visas felet med mojlighet
// att forsoka igen och filen slapps inte ur minnet. Radering kraver ett extra
// bekraftelsesteg – den ar permanent.

import { useRouter } from "next/navigation";
import {
  type FormEvent,
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { createPortal } from "react-dom";
import { revalideraKostnadssida, taBortBilagaAction } from "./actions";
import type { BilagaResultat } from "./actions";
import {
  BilagaSidbladdrare,
  FORHANDSRAM,
  PdfMiniatyrbild,
  Vantemarkering,
} from "@/components/bilaga-sidbladdrare";
import { BEKRAFTA_BILAGEBORTTAGNING_KVITTO } from "@/lib/bilageborttagning";
import { bildAspekt, forhandsramStil } from "@/lib/bildaspekt";
import { forsokBorjaInskickning, useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { avvisningVidVal } from "@/lib/lagring/bilaga-regler";
import { laddaUppKostnadsbilaga } from "@/lib/lagring/bilaga-klient";
import type { Bilagevy } from "@/lib/lagring/bilagor";
import { Bekraftelsefraga } from "@/components/bekraftelsefraga";
import { KameraIkon } from "@/components/oversiktsikoner";
import { SEKUNDARKNAPP_KLASS } from "@/components/skarm";
import { filstorlekText } from "@/lib/filstorlek";
import {
  Avdelningsrubrik,
  FALTFEL_KLASS,
  HJALPTEXT_KLASS,
} from "@/components/skarm";

const START: BilagaResultat = {};

const ACCEPT =
  "image/jpeg,image/png,image/heic,image/heif,application/pdf,.jpg,.jpeg,.png,.heic,.heif,.pdf";

// Stor, staende ruta (docs/design.md, "Bilagor"): FAST storlek – 80px bred,
// 107px hog (3:4) – oavsett hur manga bilagor kostnaden har. flex-none
// nollstaller bade flex-grow och flex-shrink explicit sa rutan aldrig stracks
// ut for att fylla raden (ett kvitto med en bilaga ska visa den lika stort som
// ett med tre). Bredd och hojd anges som fasta pixelvarden i stallet for
// aspect-ratio-utiliteten, sa storleken aldrig beror pa flex-layouten.
//
// Storleken krympte fran 100px (docs/design.md, "Bilagor": "Miniatyren ska ga
// att skilja fran sina grannar, inte att lasa"). Den markerade bilagan visas
// numera stor OVANFOR raden pa alla tre skarmarna dar bilagor forekommer, sa
// raden har bara kvar att vaxla mellan dokument – en bytesknapp behover vara
// urskiljbar, inte lasbar. Papperskorgens tryckyta (44px, se nedan) ar dock
// OFORANDRAD trots den mindre rutan – storleken provas forst eftersom den ar
// billig att andra tillbaka.
const RUTA =
  "relative flex h-[107px] w-[80px] flex-none flex-col items-center justify-center overflow-hidden rounded-lg bg-yta-nedsankt text-center";

// bildAspekt (src/lib/bildaspekt.ts, delad med kostnad/nytt/form.tsx) ger
// bilagans matt som ett bredd/hojd-forhallande, for att reservera ratt yta at
// den stora forhandsvisningen INNAN filen hamtats (docs/produktspec.md,
// "PDF-sidor renderas i webbläsaren"). Faller tillbaka pa ett staende format
// nar matten saknas.

export function Bilagor({
  kostnadId,
  bilagor,
  storForhandsvisning,
  dolgUppladdningshjalp,
  redigerbar = true,
}: {
  kostnadId: string;
  bilagor: Bilagevy[];
  /**
   * Visar den valda bilagan stort ovanfor miniatyrraden (docs/design.md,
   * "Bilagor": "Den markerade bilagan visas stort, med miniatyrraden under
   * for att byta dokument"). Pa av i inmatningen (kostnad/nytt/form.tsx, som
   * har en egen implementation); pa har, i bade lasläget och andringslaget.
   *
   * Nar den ar pa byter en miniatyr vilken bilaga som visas stort i stallet
   * for att oppna helskarmsvyn direkt – helskarmsvyn nas da via den stora
   * bilden i stallet.
   */
  storForhandsvisning?: boolean;
  /**
   * Doljer rubriken "Kvitto eller faktura" och formathjalpen under raden
   * (docs/design.md, "Kvittots detaljvy" och "Bilagor": bada hor till
   * UPPLADDNINGEN, inte till visningen – pa detaljvyn star bilden redan vald
   * och synlig, och da ar de brus). Uppladdning och radering fungerar
   * oforandrat, bara texten dolls.
   */
  dolgUppladdningshjalp?: boolean;
  /**
   * Ett kvitto ar en skarm, inte tva (docs/design.md): i LASLAGET (default
   * pa, alla tidigare anropare far oforandrat beteende) ar miniatyrraden rent
   * visande – papperskorgen och +-rutan hor bara till ANDRINGSLAGET.
   *
   * Nar `redigerbar` ar false visas raden BARA nar kostnaden har fler an en
   * bilaga, och da enbart for att vaxla vilken som visas stort ovanfor ("Har
   * kvittot en enda bilaga visas ingen rad alls, eftersom miniatyren da ar en
   * kopia av bilden ovanfor"). Nar den ar true (andringslaget) vaxer raden
   * till sin fulla form och visas alltid, aven med noll eller en bilaga,
   * eftersom +-rutan da behovs for att lagga till den forsta.
   */
  redigerbar?: boolean;
}) {
  const router = useRouter();

  // Filerna lever i state tills servern bekraftat varje uppladdning – en tyst
  // misslyckad uppladdning ar det varsta som kan handa i den har appen.
  const [koa, setKoa] = useState<File[]>([]);
  const [laddarUpp, setLaddarUpp] = useState(false);
  const [uppladdningsfel, setUppladdningsfel] = useState<string | null>(null);
  // Orsaken till att senaste valet avvisades – tar formathjalpens plats
  // (docs/design.md, "Bilagor"). Nollas nar ett giltigt val gjorts.
  const [avvisning, setAvvisning] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Uppladdningen ar inte klar for anvandaren forran den nya bilagan syns –
  // refresh:en efter bekraftelsen raknas darfor in, annars slocknar
  // indikatorn en stund innan miniatyren dyker upp.
  const [uppdaterar, startaUppdatering] = useTransition();
  const sparar = laddarUpp || uppdaterar;

  // Helskarmsvyn – bara for att titta, ingen radering dar.
  const [oppen, setOppen] = useState<number | null>(null);

  // Vilken bilaga den stora forhandsvisningen visar (bara relevant nar
  // storForhandsvisning ar pa). Klampas mot bilagor.length sa en radering
  // aldrig lamnar ett index utanfor arrayen.
  const [storIndex, setStorIndex] = useState(0);
  const sakerStorIndex =
    bilagor.length > 0 ? Math.min(storIndex, bilagor.length - 1) : 0;

  // Bildens FAKTISKA proportioner nar den val laddats, per bilaga-id. Det
  // lagrade mattet (bildAspekt) reserverar ytan innan dess, men saknas det
  // (aldre bilagor fore backfillen) star ramen annars kvar pa 3:4-fallbacken
  // och far en form som dokumentet inte fyller (docs/design.md, "Bilagor":
  // "Ramen har dokumentets form").
  const [laddadAspekt, setLaddadAspekt] = useState<Record<string, number>>({});

  // Raderingsbekraftelsen galler en bilaga i taget, oavsett vilken miniatyrs
  // papperskorg som utlost den.
  const [bekraftaBilaga, setBekraftaBilaga] = useState<Bilagevy | null>(null);

  const [radera, raderaAction, raderar] = useActionState(
    taBortBilagaAction,
    START,
  );
  const hanteraRaderaSubmit = useForhindraDubbelinskick(raderar);

  useEffect(() => {
    if (radera.ok) setBekraftaBilaga(null);
  }, [radera]);

  // Sparren mot dubbelinskick (CLAUDE.md, "Ingen knapp får skickas två
  // gånger") – "Försök igen" ar ingen form och hade ingen. Tva korningar
  // laddar upp samma fil tva ganger och skapar tva bilagerader. En egen ref
  // som slapps i finally, inte en som speglar `sparar`: den slapps bara om
  // vantlaget hinner renderas som sant, och ett fel som kommer direkt kunde
  // da lamna sparren last.
  const uppladdningPagar = useRef(false);

  async function laddaUpp(filer: File[]) {
    if (filer.length === 0) return;
    if (!forsokBorjaInskickning(uppladdningPagar)) return;
    try {
      setLaddarUpp(true);
      setUppladdningsfel(null);
      setKoa(filer);

      const kvar = [...filer];
      while (kvar.length > 0) {
        const fil = kvar[0];
        const resultat = await laddaUppKostnadsbilaga(kostnadId, fil);
        if (!resultat.ok) {
          setUppladdningsfel(
            `${fil.name || "Filen"}: ${resultat.fel ?? "uppladdningen misslyckades."}`,
          );
          setKoa(kvar); // det som aterstar ligger kvar for nytt forsok
          setLaddarUpp(false);
          return;
        }
        kvar.shift();
        setKoa([...kvar]);
      }

      setLaddarUpp(false);
      if (inputRef.current) inputRef.current.value = "";
      await revalideraKostnadssida(kostnadId);
      startaUppdatering(() => router.refresh());
    } finally {
      uppladdningPagar.current = false;
    }
  }

  function valjFiler(lista: FileList | null) {
    if (!lista || lista.length === 0) return;
    const filer = Array.from(lista);
    // Samma grind som servern, direkt vid valet – och felet sager orsaken i
    // stallet for att upprepa listan (docs/design.md, "Bilagor").
    for (const fil of filer) {
      const orsak = avvisningVidVal({
        mimetyp: fil.type,
        storlek: fil.size,
        filnamn: fil.name,
      });
      if (orsak) {
        setAvvisning(orsak);
        if (inputRef.current) inputRef.current.value = "";
        return;
      }
    }
    setAvvisning(null);
    void laddaUpp(filer);
  }

  return (
    <div className="p-4">
      {/* "Kvitto eller faktura" hor till UPPLADDNINGEN, inte till visningen
          (docs/design.md, "Kvittots detaljvy") – pa detaljvyn star bilden
          redan vald och synlig, dar ar rubriken brus. Och aven i
          andringslaget bara sa lange raden ar tom (docs/design.md, "Bilagor":
          "Etiketten över raden visas bara när ingen bilaga finns"). */}
      {!dolgUppladdningshjalp && bilagor.length === 0 ? (
        <Avdelningsrubrik className="mb-2">
          Kvitto eller faktura
        </Avdelningsrubrik>
      ) : null}

      {/* Stor forhandsvisning, i bade lasläget och andringslaget
          (docs/design.md, "Bilagor" och "Kvittots detaljvy"): den far HELA
          kortets bredd, med hojden begransad till omkring 60% av
          skarmhojden – det som slar i taket forst galler. Ateranvander
          <Miniatyrinnehall> for PDF/fel-lagen – bild-fallet renderas har
          direkt med `naturlig` sa containern haller bildens EGNA proportioner
          i stallet for ett fast hojdtak. Klick oppnar helskarmsvyn;
          miniatyrraden nedanfor byter vilken bilaga som visas har i stallet
          for att oppna den direkt. */}
      {storForhandsvisning && bilagor.length > 0 ? (
        bilagor[sakerStorIndex].sidantal != null ? (
          // Flersidig PDF (docs/design.md, "Bilagor"): sidbladdraren ligger
          // HAR direkt, inte bakom en <button> – svepet behover sin egen
          // klickyta, och varje sida oppnar helskarmsvyn for sig via
          // onSidaTryckt i stallet. `naturligStorlek` later containern halla
          // sida 1:s egna proportioner (max 60% av skarmhojden).
          // `initialAspekt` (bilagans lagrade matt, docs/produktspec.md,
          // "PDF-sidor renderas i webbläsaren") reserverar ratt yta REDAN
          // INNAN filen hamtats for att renderas, i stallet for att vanta pa
          // att sida 1 faktiskt ritats.
          <div>
            <BilagaSidbladdrare
              key={bilagor[sakerStorIndex].id}
              kalla={{ typ: "bilaga", bilagaId: bilagor[sakerStorIndex].id }}
              sidantal={bilagor[sakerStorIndex].sidantal!}
              filnamn={bilagor[sakerStorIndex].filnamn}
              naturligStorlek
              initialAspekt={bildAspekt(bilagor[sakerStorIndex])}
              onSidaTryckt={() => setOppen(sakerStorIndex)}
              overlagg={sparar ? <Vantemarkering /> : null}
            />
          </div>
        ) : (
          // aspect-ratio (docs/produktspec.md, "PDF-sidor renderas i
          // webbläsaren") reserverar ratt yta INNAN bilden hamtats, ur det
          // matt som lastes vid uppladdningen – samma monster som
          // BilagaSidbladdrare:s naturligStil ovan. Fallback pa ett staende
          // format nar mattet saknas (aldre bilagor fore backfillen).
          <button
            type="button"
            onClick={() => setOppen(sakerStorIndex)}
            aria-label={`Öppna ${bilagor[sakerStorIndex].filnamn}`}
            style={forhandsramStil(
              laddadAspekt[bilagor[sakerStorIndex].id] ??
                bildAspekt(bilagor[sakerStorIndex]),
              "60vh",
            )}
            className={`relative mx-auto flex flex-col items-center justify-center text-center ${FORHANDSRAM}`}
          >
            {/* Samma indikator som i inmatningen under samma uppladdning
                (docs/design.md, "Kostnadsformularets ordning"). */}
            {sparar ? <Vantemarkering /> : null}
            <Miniatyrinnehall
              bilaga={bilagor[sakerStorIndex]}
              naturlig
              onMatt={(aspekt) => {
                const id = bilagor[sakerStorIndex].id;
                setLaddadAspekt((a) =>
                  a[id] === aspekt ? a : { ...a, [id]: aspekt },
                );
              }}
            />
          </button>
        )
      ) : null}

      {/* Lasläget: raden ar rent visande och visas bara nar det finns nagot
          att vaxla mellan – en ensam bilaga ar redan visad stort ovanfor
          (docs/design.md, "Ett kvitto ar en skarm, inte tva"). Andringslaget
          visar raden alltid, aven tom, eftersom +-rutan da behovs. */}
      {/* Luft mot den stora bilden: samma avstand som mellan tva falt (gap-5
          i formularen) – utan den klistrar raden i bildens underkant och de
          tva lases som ett block (docs/design.md, "Bilagor"). */}
      {/* Andringslaget: samma bilagerader och samma knapp med kameraikon som
          inmatningen (docs/design.md, "Kvittosidorna, ny form"). Ingen Byt
          har: att byta en sparad bilaga ar att radera bevisning, och det gar
          bara via fragan efter krysset. */}
      {redigerbar ? (
        <div data-bilagor-redigerbara="">
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPT}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            disabled={sparar}
            onChange={(e) => valjFiler(e.target.files)}
          />
          {bilagor.length === 0 ? (
            <button
              type="button"
              disabled={sparar}
              onClick={() => inputRef.current?.click()}
              className={`${SEKUNDARKNAPP_KLASS} gap-2`}
            >
              <KameraIkon />
              Välj kvitto eller ta ett foto
            </button>
          ) : (
            <>
              <ul className="flex flex-col gap-2" data-bilagerader="">
                {bilagor.map((b, i) => {
                  const vald = bekraftaBilaga?.id === b.id;
                  const dampad = bekraftaBilaga !== null && !vald;
                  return (
                    <li
                      key={b.id}
                      className={`flex items-center gap-3 rounded-lg border-2 bg-yta-nedsankt p-2 transition-opacity ${
                        vald ? "border-text-primar" : "border-transparent"
                      } ${dampad ? "opacity-40" : ""}`}
                      data-bilagerad=""
                    >
                      <button
                        type="button"
                        onClick={() => setOppen(i)}
                        aria-label={`Visa ${b.filnamn} i helskärm`}
                        className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-md bg-yta-upphojd"
                      >
                        <Miniatyrinnehall bilaga={b} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-granssnitt text-sm text-text-primar">{b.filnamn}</p>
                        <p className="font-granssnitt text-sm text-text-sekundar">{filstorlekText(b.storlek)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBekraftaBilaga(b)}
                        aria-label={`Ta bort ${b.filnamn}`}
                        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-text-sekundar hover:bg-yta-hover hover:text-text-primar"
                      >
                        <PapperskorgIkon />
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                disabled={sparar}
                onClick={() => inputRef.current?.click()}
                className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 font-granssnitt text-sm text-text-primar underline underline-offset-2 hover:text-accent-mork"
              >
                <span aria-hidden className="text-base leading-none">+</span>
                Lägg till en bilaga till
              </button>
            </>
          )}
        </div>
      ) : bilagor.length > 1 ? (
        <div
          className={`flex flex-wrap gap-2 ${
            storForhandsvisning && bilagor.length > 0 ? "mt-5" : ""
          }`}
        >
          {bilagor.map((b, i) => {
            // Vid radering ska raderingen ALDRIG behova las av bekraftelsetexten
            // for att veta vilken ruta den galler – med tva kvitton fran samma
            // butik bredvid varandra ar det annars omojligt att se. Den valda
            // rutan far en tydlig ram; de andra dampas som ett andra, svagare
            // stod – men ramen ar den som bar signalen (verifierat i
            // webblasaren: dampningen ensam later inte se VILKEN ruta som
            // avses). Markeringen bars ALDRIG av papperskorgens farg – orange
            // betyder handling, inte radering av bevisning (docs/design.md,
            // "Bilagor").
            //
            // INTE ring-inset (som anvands for markerad bilaga i
            // nya-kvitto-formularet): dar ligger ramen ovanpa en <img
            // aspect-ratio>-platshallare utan eget innehall an sjalva bilden,
            // men har fyller <Miniatyrbild> hela rutan med en `absolute
            // inset-0`-bild som malas som ett SENARE lager an knappens egen
            // box-shadow – en inset-ring hamnar da exakt dar bilden ligger och
            // syns aldrig (bekraftat med getComputedStyle: boxShadow fanns och
            // hade ratt farg, men var helt dold bakom bilden). En vanlig
            // (icke-inset) ring ligger UTANFOR knappens kant, dar ingen bild
            // nagonsin malas, och forblir synlig oavsett vad rutan visar.
            const vald = bekraftaBilaga?.id === b.id;
            const dampad = bekraftaBilaga !== null && !vald;
            // Med stor forhandsvisning pa markeras ocksa den bilaga som visas
            // dar – samma ringstil som raderingsvalet, eftersom bada betyder
            // "det har ar den som galler just nu" och aldrig visas samtidigt.
            const valdForStor = Boolean(storForhandsvisning) && i === sakerStorIndex;
            return (
              <div
                key={b.id}
                className={`relative flex-none transition-opacity ${dampad ? "opacity-40" : ""}`}
              >
                <button
                  type="button"
                  onClick={() =>
                    storForhandsvisning ? setStorIndex(i) : setOppen(i)
                  }
                  className={`${RUTA} transition-colors hover:bg-sand ${
                    vald || valdForStor ? "ring-2 ring-text-primar" : ""
                  }`}
                  title={b.filnamn}
                  aria-label={
                    storForhandsvisning ? `Visa ${b.filnamn}` : `Öppna ${b.filnamn}`
                  }
                  // Valet av vilken bilaga som visas stort bars annars bara av
                  // ringen. Samma som miniatyrerna i inmatningen
                  // (kostnad/nytt/form.tsx). Utan stor forhandsvisning oppnar
                  // knappen en vy och ar ingen vaxel – da inget aria-pressed.
                  aria-pressed={storForhandsvisning ? valdForStor : undefined}
                >
                  <Miniatyrinnehall bilaga={b} />
                </button>

                {/* Papperskorgen och +-rutan hor bara till ANDRINGSLAGET
                    (docs/design.md, "Ett kvitto ar en skarm, inte tva") – ett
                    SYSKON till oppningsknappen (aldrig nastlad – knappar far
                    inte nastlas), lagd EFTER den i markupen sa den malas
                    ovanpa. Ett klick i hornet trafffar alltid den har knappen,
                    aldrig oppningsknappen under (docs/design.md, "Bilagor"). */}
                {redigerbar ? (
                  <button
                    type="button"
                    onClick={() => setBekraftaBilaga(b)}
                    aria-label={`Ta bort ${b.filnamn}`}
                    className="absolute right-0 top-0 z-10 flex h-11 w-11 items-center justify-center text-text-primar transition-colors hover:text-accent-mork"
                  >
                    {/* Helt tackande – en genomskinlig platta later kvittot lysa
                        igenom och gor ikonen olaslig mot ett vitt kassakvitto
                        (docs/design.md, "Bilagor"). */}
                    <span
                      aria-hidden
                      className="absolute inset-1.5 rounded-full bg-yta-upphojd"
                    />
                    <PapperskorgIkon />
                  </button>
                ) : null}
              </div>
            );
          })}

        </div>
      ) : null}

      {/* Samma formathjalp som i inmatningen (kostnad/nytt/form.tsx): bara i
          ANDRINGSLAGET och bara sa lange ingen bilaga finns – samma villkor
          som etiketten "Kvitto eller faktura". I lasläget finns den aldrig.
          Avvisas en fil tar felet radens plats och sager orsaken
          (docs/design.md, "Bilagor"). */}
      {redigerbar && avvisning ? (
        <p role="alert" className={`mt-2 ${FALTFEL_KLASS}`}>
          {avvisning}
        </p>
      ) : redigerbar && !dolgUppladdningshjalp && bilagor.length === 0 ? (
        <p className={`mt-2 ${HJALPTEXT_KLASS}`}>
          JPG, PNG, HEIC eller PDF. Max 10 MB per fil. Går att lägga till
          senare.
        </p>
      ) : null}

      {/* Samma statusrad som inmatningen under samma uppladdning. Inget
          andra steg foljer har – andringslaget har ingen avlasning. */}
      {sparar ? (
        <p role="status" className="mt-2 font-granssnitt text-sm text-text-sekundar">
          Sparar kvittot
        </p>
      ) : null}

      {uppladdningsfel ? (
        <div className="mt-2 font-granssnitt text-sm text-accent">
          {/* Meningen, inte behallaren – den bar ocksa Försök igen. */}
          <p role="alert">{uppladdningsfel}</p>
          {koa.length > 0 ? (
            <button
              type="button"
              onClick={() => void laddaUpp(koa)}
              className="mt-1 underline"
            >
              Försök igen
            </button>
          ) : null}
        </div>
      ) : null}

      {bilagor.length === 0 && !sparar && !uppladdningsfel ? (
        <p className="mt-2 font-granssnitt text-sm text-text-sekundar">
          Inga bilagor än. Ett kvitto utan bild är inget fel – underlaget blir
          bara svagare.
        </p>
      ) : null}

      {/* Bekraftelsen som ett eget block under raden – texten ar for lang for
          att fa plats i en 100px-ruta. Samma icke-orange knappmonster som "Ta
          bort kvittot" i redigeringsvyn (docs/design.md, "Bilagor"). */}
      {/* Rutan ligger kvar i flodet under raden, inte ovanpa – den
          markerade rutan ovanfor ar det som visar vilken bilaga fragan galler
          (docs/design.md, "Bilagor"). Formen ar appens enda for en
          bekraftelse (src/components/bekraftelsefraga.tsx). */}
      {bekraftaBilaga ? (
        // key: byts bilagan medan fragan star oppen ar det en ny fraga, och
        // fokus flyttas in i den igen.
        <RaderaBilagaFraga
          key={bekraftaBilaga.id}
          bilagaId={bekraftaBilaga.id}
          kostnadId={kostnadId}
          action={raderaAction}
          onSubmit={hanteraRaderaSubmit}
          raderar={raderar}
          fel={radera.fel}
          onAvbryt={() => setBekraftaBilaga(null)}
        />
      ) : null}

      {oppen !== null && bilagor.length > 0 ? (
        <Helskarmsvy
          bilagor={bilagor}
          startIndex={Math.min(oppen, bilagor.length - 1)}
          onStang={() => setOppen(null)}
        />
      ) : null}
    </div>
  );
}

/**
 * Bilagan i kvittots lasläge (docs/design.md, "Kvittosidorna, ny form"): en
 * rad med miniatyr, "Kvittot" och antalet bilder. Ett tryck oppnar
 * helskarmen pa mork bakgrund, som bladdrar mellan flera bilagor. Ingen stor
 * forhandsvisning. Utan bilaga star dagens mening i radens stalle.
 */
export function Bilagerad({ bilagor }: { bilagor: Bilagevy[] }) {
  const [oppen, setOppen] = useState(false);
  if (bilagor.length === 0) {
    return (
      <p className="font-granssnitt text-sm text-text-sekundar" data-bilagerad="">
        Inga bilagor än. Ett kvitto utan bild är inget fel – underlaget blir
        bara svagare.
      </p>
    );
  }
  const forsta = bilagor[0];
  return (
    <>
      <button
        type="button"
        onClick={() => setOppen(true)}
        data-bilagerad=""
        className="-m-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-yta-nedsankt"
      >
        <span className="relative flex h-16 w-12 flex-none items-center justify-center overflow-hidden rounded-md bg-yta-nedsankt">
          <Miniatyrinnehall bilaga={forsta} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-granssnitt text-base text-text-primar">Kvittot</span>
          <span className="block font-granssnitt text-sm text-text-sekundar">{antalBilderText(bilagor.length)}</span>
        </span>
        <span aria-hidden className="shrink-0 font-granssnitt text-text-sekundar">
          →
        </span>
      </button>
      {oppen ? <Helskarmsvy bilagor={bilagor} startIndex={0} onStang={() => setOppen(false)} /> : null}
    </>
  );
}

/** "1 bild", "3 bilder". */
export function antalBilderText(antal: number): string {
  return `${antal} ${antal === 1 ? "bild" : "bilder"}`;
}

/**
 * Fragan innan en sparad bilaga raderas. Samma mening som krysset i nytt
 * kvitto, ordagrant, plus det som bara ar sant har (src/lib/
 * bilageborttagning.ts). Exporterad sa att den gar att rendera i tester
 * (tester/bekraftelserutor.test.ts).
 */
export function RaderaBilagaFraga({
  bilagaId,
  kostnadId,
  action,
  onSubmit,
  raderar,
  fel,
  onAvbryt,
}: {
  bilagaId: string;
  kostnadId: string;
  action: (formData: FormData) => void;
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  raderar: boolean;
  fel?: string;
  onAvbryt: () => void;
}) {
  return (
    <Bekraftelsefraga
      id="bekrafta-bilaga-text"
      fraga={BEKRAFTA_BILAGEBORTTAGNING_KVITTO}
      fel={fel}
      form={{
        action,
        onSubmit,
        dolda: (
          <>
            <input type="hidden" name="bilaga_id" value={bilagaId} />
            <input type="hidden" name="kostnad_id" value={kostnadId} />
          </>
        ),
      }}
      bekrafta={{
        text: raderar ? "Tar bort…" : "Ta bort",
        submit: true,
        disabled: raderar,
      }}
      avbryt={{ text: "Avbryt", onClick: onAvbryt }}
      className="mt-3 rounded-lg bg-yta-nedsankt p-3"
    />
  );
}

/**
 * Innehallet i en miniatyrruta – samma for miniatyren som for den stora ytan
 * i helskarmsvyn (bild, PDF-ikon eller felikon).
 */
function Miniatyrinnehall({
  bilaga,
  naturlig,
  onMatt,
}: {
  bilaga: Bilagevy;
  /** Bildens bredd/hojd nar den laddats – se Miniatyrbild. */
  onMatt?: (aspekt: number) => void;
  /**
   * Detaljvyns stora forhandsvisning (docs/design.md, "Kvittots detaljvy"):
   * bilden lagges i NORMALT flode i stallet for `absolute inset-0` (som
   * kraver en ruta med redan kand hojd, t.ex. h-72). Ramen runt har redan
   * bildens egen form (forhandsramStil), sa bilden fyller den helt.
   */
  naturlig?: boolean;
}) {
  // Flersidig PDF (docs/design.md, "Bilagor"): miniatyren visar sida 1 och en
  // dampad rad med antalet sidor, aldrig ett svep – miniatyrraden valjer
  // DOKUMENT, sidbladdraren (BilagaSidbladdrare) valjer SIDA, och de tva
  // gesterna far aldrig blandas ihop i samma ruta.
  if (bilaga.sidantal != null) {
    return (
      <>
        {/* Bilden lamnar en egen remsa langst ned at bildtexten – ingen
            overlagg pa fotot att lasa mot, se kommentaren ovan. Rastriseras i
            webblasaren (PdfMiniatyrbild), inte servern – se
            src/lib/lagring/pdf-sidor.ts. */}
        <div className="absolute inset-x-0 top-0 bottom-[15px]">
          <PdfMiniatyrbild bilagaId={bilaga.id} filnamn={bilaga.filnamn} />
        </div>
        <span className="absolute inset-x-0 bottom-0 truncate px-1 text-center font-granssnitt text-[9px] leading-[15px] text-text-dampad">
          {bilaga.sidantal} {bilaga.sidantal === 1 ? "sida" : "sidor"}
        </span>
      </>
    );
  }
  if (bilaga.arBild) {
    return (
      <Miniatyrbild
        src={`/bilaga/${bilaga.id}?variant=visning`}
        alt={bilaga.filnamn}
        naturlig={naturlig}
        onMatt={onMatt}
      />
    );
  }
  if (bilaga.arPdf) {
    return (
      <>
        <DokumentIkon />
        <span className="mt-1 line-clamp-2 px-1 font-granssnitt text-sm leading-tight text-text-sekundar">
          PDF
        </span>
      </>
    );
  }
  return (
    <>
      <FelIkon />
      <span className="mt-1 px-1 font-granssnitt text-sm leading-tight text-text-dampad">
        Kunde inte visas
      </span>
    </>
  );
}

/**
 * En bildminiatyr med ett eget laddningslage (docs/design.md, "Bilagor"): fram
 * tills bilden hamtats visas en roterande indikator i rutan i stallet for en
 * tom yta, och gar hamtningen inte att lasa visas ett tydligt felmeddelande –
 * aldrig ingenting.
 *
 * Bilden visas HEL, aldrig beskuren: object-contain mot rutans
 * --yta-nedsankt-bakgrund, sa att ett avklippt eller suddigt kvitto syns i
 * stallet for att doljas av en beskarning av mitten.
 *
 * VERIFIERAT FYND (i webblasaren, inte bara i koden): miniatyren pa
 * /kostnad/<id> kunde snurra for evigt trots att natverksanropet mot
 * /bilaga/<id> svarade 200 pa under en sekund – inget lasgsamt anrop, inget
 * fel. `img.complete` var `true` och `naturalWidth` var satt, men klassen
 * innehol fortfarande "invisible": <img onLoad> hade helt enkelt aldrig
 * kort. Orsaken ar en kand React/webblasar-fallgrop: load/error pa <img>
 * bubblar inte, och for en bild webblasaren redan har i sin cache (som hande
 * har efter en tidigare sidladdning) kan den avfyra "load" SYNKRONT nar src
 * satts – innan Reacts commit-fas hunnit binda onLoad-lyssnaren. Handelsen
 * missas da helt och lage blir kvar pa "laddar". Fixen kontrollerar darfor
 * `img.complete` direkt efter montering och hamtar da igen det missade
 * utfallet i stallet for att lita pa att handelsen alltid kommer.
 */
function Miniatyrbild({
  src,
  alt,
  naturlig,
  onMatt,
}: {
  src: string;
  alt: string;
  naturlig?: boolean;
  /** Anropas med bildens bredd/hojd nar den laddats, sa ramen kan ta dess form. */
  onMatt?: (aspekt: number) => void;
}) {
  const [lage, setLage] = useState<"laddar" | "klar" | "fel">("laddar");
  const bildRef = useRef<HTMLImageElement>(null);

  function klar(bild: HTMLImageElement) {
    setLage("klar");
    if (bild.naturalHeight > 0) onMatt?.(bild.naturalWidth / bild.naturalHeight);
  }

  useEffect(() => {
    const bild = bildRef.current;
    if (bild?.complete) {
      if (bild.naturalWidth > 0) klar(bild);
      else setLage("fel");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (lage === "fel") {
    return (
      <span className="flex flex-col items-center px-1">
        <FelIkon />
        <span className="mt-1 font-granssnitt text-sm leading-tight text-text-dampad">
          Kunde inte visas
        </span>
      </span>
    );
  }

  // Detaljvyns lage (docs/design.md, "Kvittots detaljvy"): bilden ligger i
  // NORMALT flode – width 100%, height auto upp till max-height 60vh – i
  // stallet for att fylla en ruta med redan kand hojd. Anroparen reserverar
  // ratt hojd redan via `aspect-ratio` (bildAspekt, ur bilagans lagrade matt,
  // docs/produktspec.md "PDF-sidor renderas i webbläsaren"), sa
  // laddningssnurran syns i ratt stor ruta aven innan bilden hamtats.
  if (naturlig) {
    return (
      <>
        {lage === "laddar" ? (
          <span
            aria-hidden
            className="absolute inset-0 flex items-center justify-center"
          >
            <span className="h-6 w-6 animate-spin rounded-full border-2 border-text-dampad border-t-transparent" />
          </span>
        ) : null}
        <img
          ref={bildRef}
          src={src}
          alt={alt}
          onLoad={(e) => klar(e.currentTarget)}
          onError={() => setLage("fel")}
          className={`h-full w-full object-contain ${
            lage === "laddar" ? "invisible" : ""
          }`}
        />
      </>
    );
  }

  return (
    <>
      {lage === "laddar" ? (
        <span
          aria-hidden
          className="absolute inset-0 flex items-center justify-center"
        >
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-text-dampad border-t-transparent" />
        </span>
      ) : null}
      <img
        ref={bildRef}
        src={src}
        alt={alt}
        onLoad={(e) => klar(e.currentTarget)}
        onError={() => setLage("fel")}
        className={`absolute inset-0 h-full w-full object-contain ${
          lage === "laddar" ? "invisible" : ""
        }`}
      />
    </>
  );
}

/**
 * Helskarmsvyn en miniatyr oppnar (docs/design.md, "Bilagor"). Finns bara for
 * att titta – ingen raderingsatgard har, och inget filnamn under bilden.
 *
 * Renderas med createPortal direkt under document.body, INTE dar <Bilagor>
 * rakar sitta i tradet. <Skarm> sveper sidans innehall i ETT kort
 * (`overflow-hidden rounded-xl` i <Kort>, skarm.tsx), och en `position: fixed`
 * -yta som legat kvar INUTI det kortet vore ett gift som bara vantar pa att
 * utlosas – lagger nagon senare till en transform/filter/backdrop-filter/
 * contain pa nagon forfader (eller byter overflow-hidden mot nagot som
 * klipper fixed-barn) blir helskarmsvyn instangd i kortet i stallet for att
 * tacka skarmen. Portalen tar bort det beroendet helt, oavsett vad som
 * omgardar <Bilagor> nu eller i framtiden.
 *
 * VIKTIGT FYND (verifierat i webblasaren, inte bara last i koden): den
 * ursprungliga bakgrunden `bg-text-primar/90` renderade som `rgba(0,0,0,0)`
 * – helt osynlig. Tailwinds opacitetsmodifierare (`/NN`) fungerar bara nar
 * fargen ar uppbyggd av separata kanalvarden (`r g b`); har mappar
 * tailwind.config.ts tokens som `text-primar` direkt till en `var(--x)` som
 * innehaller en hel hex-strang, sa Tailwind kan inte komponera `/90` och
 * genererar tyst INGEN regel alls for den klassen. Samma sak hande med
 * `text-yta-upphojd/90` pa PDF/fel-ikonen. Bakgrunden har ALDRIG synts – inte
 * en stangingscontext, utan en osynlig yta som ratt "klick utanfor" pa. Los
 * ALDRIG en liknande halvgenomskinlighet med `/NN` pa dessa tokens; anvand
 * `color-mix(in srgb, var(--token) X%, transparent)` i en godtycklig
 * Tailwind-varde-klass i stallet (som nedan) – den refererar fortfarande
 * token-variabeln, aldrig en hex-strang i komponenten.
 *
 * Bilden (eller PDF/fel-laget) ligger pa en egen vit platta (`--yta-upphojd`)
 * med jamn marginal runt om, mot den morka bakgrunden. Krysset sitter i
 * PLATTANS ovre hogra horn – inte skarmens – som en mork rund bricka pa
 * hornet, med bibehallen tryckyta pa 44px. Escape och klick utanfor stanger
 * ocksa – pa telefon finns ingen Escape och ytan runt en stor bild ar liten,
 * sa krysset ar det som faktiskt fungerar med tummen.
 */
function Helskarmsvy({
  bilagor,
  startIndex,
  onStang,
}: {
  bilagor: Bilagevy[];
  startIndex: number;
  onStang: () => void;
}) {
  const [index, setIndex] = useState(startIndex);
  const antal = bilagor.length;
  const bilaga = bilagor[Math.min(index, antal - 1)];
  const forra = () => setIndex((i) => (i - 1 + antal) % antal);
  const nasta = () => setIndex((i) => (i + 1) % antal);
  // Svep i sidled bladdrar mellan bilagorna (docs/design.md, "Kvittosidorna,
  // ny form"). Bara for fler an en bilaga, och bara for ett tydligt svep.
  const svepStart = useRef<number | null>(null);

  // Escape stanger vyn, pilarna bladdrar; scroll bakom den lases medan den
  // ar oppen.
  useEffect(() => {
    function pahandelse(e: KeyboardEvent) {
      if (e.key === "Escape") onStang();
      if (antal > 1 && e.key === "ArrowLeft") forra();
      if (antal > 1 && e.key === "ArrowRight") nasta();
    }
    document.addEventListener("keydown", pahandelse);
    const tidigareOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", pahandelse);
      document.body.style.overflow = tidigareOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pilKlass =
    "flex h-11 w-11 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--yta-upphojd)_15%,transparent)] text-yta-upphojd transition-colors hover:bg-[color-mix(in_srgb,var(--yta-upphojd)_25%,transparent)]";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={bilaga.filnamn}
      data-helskarm=""
      onClick={onStang}
      onTouchStart={(e) => {
        svepStart.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const start = svepStart.current;
        svepStart.current = null;
        const slut = e.changedTouches[0]?.clientX;
        if (antal < 2 || start === null || slut === undefined) return;
        if (slut - start > 50) forra();
        else if (start - slut > 50) nasta();
      }}
      className="fixed inset-0 z-50 flex flex-col bg-[color-mix(in_srgb,var(--text-primar)_95%,transparent)]"
    >
      {/* Overst: antalet till vanster nar de ar flera, Stäng till hoger – i
          text, sa att det syns vad knappen gor (docs/design.md,
          "Kvittosidorna, ny form"). */}
      <div className="flex items-center justify-between gap-3 px-4 py-2" onClick={(e) => e.stopPropagation()}>
        <span className="font-granssnitt text-sm text-yta-upphojd tabular-nums">
          {antal > 1 ? `${index + 1} / ${antal}` : null}
        </span>
        <button
          type="button"
          onClick={onStang}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 font-granssnitt text-base text-yta-upphojd hover:bg-[color-mix(in_srgb,var(--yta-upphojd)_15%,transparent)]"
        >
          <StangIkon />
          Stäng
        </button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center gap-2 px-2 pb-6 sm:px-4">
        {antal > 1 ? (
          <button
            type="button"
            aria-label="Föregående bilaga"
            onClick={(e) => {
              e.stopPropagation();
              forra();
            }}
            className={`hidden shrink-0 sm:flex ${pilKlass}`}
          >
            <span aria-hidden>←</span>
          </button>
        ) : null}
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-full min-w-0 max-w-full flex-col items-center rounded-lg bg-yta-upphojd p-3 sm:p-4"
        >
          {bilaga.sidantal != null ? (
            <BilagaSidbladdrare
              key={bilaga.id}
              kalla={{ typ: "bilaga", bilagaId: bilaga.id }}
              sidantal={bilaga.sidantal}
              filnamn={bilaga.filnamn}
              className="h-[75vh] max-h-[75vh] w-[min(86vw,600px)]"
            />
          ) : bilaga.arBild ? (
            <img
              key={bilaga.id}
              src={`/bilaga/${bilaga.id}?variant=visning`}
              alt={bilaga.filnamn}
              className={`max-h-[75vh] max-w-full object-contain ${FORHANDSRAM}`}
            />
          ) : (
            <div className="flex flex-col items-center gap-3 px-2 py-6 text-text-sekundar">
              {bilaga.arPdf ? <DokumentIkon stor /> : <FelIkon stor />}
              <p className="font-granssnitt text-sm">
                {bilaga.arPdf ? "PDF" : "Kunde inte visas"}
              </p>
              {bilaga.arPdf ? (
                <a
                  href={`/bilaga/${bilaga.id}?variant=original`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-granssnitt text-sm text-text-primar underline"
                >
                  Öppna PDF:en
                </a>
              ) : null}
            </div>
          )}
        </div>
        {antal > 1 ? (
          <button
            type="button"
            aria-label="Nästa bilaga"
            onClick={(e) => {
              e.stopPropagation();
              nasta();
            }}
            className={`hidden shrink-0 sm:flex ${pilKlass}`}
          >
            <span aria-hidden>→</span>
          </button>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

/** Krysset som stanger helskarmsvyn – ovre hogra hornet (docs/design.md, "Bilagor"). */
function StangIkon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="h-5 w-5"
    >
      <path d="M6 6l12 12" />
      <path d="M18 6L6 18" />
    </svg>
  );
}

function FelIkon({ stor }: { stor?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={stor ? "h-10 w-10" : "h-6 w-6 text-text-dampad"}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5" />
      <path d="M12 16h.01" />
    </svg>
  );
}

function DokumentIkon({ stor }: { stor?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={stor ? "h-10 w-10" : "h-6 w-6 text-text-sekundar"}
    >
      <path d="M14 3v5h5" />
      <path d="M18 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8l6 6v10a2 2 0 0 1-2 2z" />
    </svg>
  );
}

function PapperskorgIkon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="relative h-4 w-4"
    >
      <path d="M4 7h16" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" />
      <path d="M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" />
    </svg>
  );
}
