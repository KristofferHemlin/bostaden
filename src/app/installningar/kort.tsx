"use client";

// Installningssidans fyra kort (docs/design.md, "Installningssidan"): Bostaden,
// Forvarvet, Tillgang och Ditt konto. Inget kort forsvinner beroende pa
// upplatelseform. Appen fragar inte efter foreningens tal (CLAUDE.md, "Bostadsrättens föreningstal"). Gransen mellan korten ar VEM
// uppgiften handlar om, inte vad den beskriver. Sidan
// visar VARDEN, inte falt: etikett till vanster, varde till hoger, samma form
// som kvittots detaljvy (src/app/kostnad/[id]/page.tsx). Ett tomt varde star
// som ett dampat "Inte ifyllt" – utom dar tomheten har en foljd, se Rad. En
// dampad "Ändra" i kortets horn oppnar just det kortet som en egen skarm
// (docs/design.md, "Inställningssidan, ny form"): Avbryt i toppraden, kortets
// namn som titel, falten med hjalptexter och Spara i en fast fot.
// Hjalptexterna syns bara dar. Skarmen ar ett lager over sidan (Helskarm),
// inte en egen route, sa att tillbakaparametern och tillstandet star kvar.
// Avbryt med osparade andringar fragar forst (samma BytKortDialog).
//
// VARJE KORT SPARAR BARA SINA EGNA FALT (den viktigaste punkten – se
// installningar/actions.ts): tva helt fristaende server actions, en per
// redigerbart kort. Tillgang andras via inbjudan (./dela-bostaden.tsx).
// Ett kort vet ingenting om de andras falt och kan darfor aldrig skriva over
// dem, inte ens med ett standardvarde for nagot som inte skickades med.
//
// ETT OPPET KORT I TAGET. Oppnas ett annat medan det forsta har osparade
// andringar visas en fraga om de ska sparas eller kastas (BytKortDialog).
// Dirty-sparning sker via en enda onChange pa respektive <form> – den fangar
// bubblande native input/change-handelser fran ALLA falt, aven de som ligger
// i kontrollerade underkomponenter (BeloppFalt, AgarandelFalt, DatumFalt),
// sa inget falt-for-falt-tillstand behover lyftas upp hit bara for det.
// Kortvalsknapparna (upplatelseform, forsta agaren, ombildning) ar <button>,
// inte <input>, och rapporterar dirty for hand i sin onClick.
//
// Redigeringslaget monteras och avmonteras helt (ingen CSS-doljd form) – ett
// "Avbryt" behover darfor ingen egen reset-logik, det rader bort hela
// EditForm-tradet och nasta gang kortet oppnas monteras det fran props igen.

import { KONTRAKTSDATUM_HJALPTEXT, TILLTRADESFALTETS_ETIKETT } from "@/app/registrera/validering";
import Link from "next/link";
import { createPortal } from "react-dom";
import { Helskarm } from "@/components/helskarm";
import { AVBRYT_KLASS, FastFot } from "@/components/kvitto/topprad";
import { IKONRUTA_KLASS } from "@/components/oversiktsikoner";
import { useActionState, useRef, useState } from "react";
import { LoggaUtKnapp } from "@/components/logga-ut-knapp";
import { Kortval } from "@/app/projekt/fragetradet";
import { ombildningStalls, type Bostadsfragesvar } from "@/doman/bostadsfragor";
import { AdressFalt } from "@/app/registrera/adress-falt";
import { AgarandelFalt } from "@/components/agarandel-falt";
import { BeloppFalt } from "@/components/belopp-falt";
import { Bekraftelsefraga } from "@/components/bekraftelsefraga";
import { DatumFalt } from "@/components/datum-falt";
import { TILLTRADE_FORE_GRANSEN } from "@/lib/datum";
import { HJALP_FORSTA_AGARE } from "@/lib/forsta-agaren";
import { KOPKOSTNADER_VAD } from "@/lib/deklaration-text";
import { BARA_FORSTA_AGARNA_ANDRAR, baraSaljarenAndrar } from "@/lib/delforsaljning-andring";
import { SparfragaRuta, SPARFRAGA_TEXT } from "@/components/sparfraga";
import {
  Falt,
  FALTFEL_KLASS,
  HJALPTEXT_KLASS,
  INPUT_KLASS,
  Kort,
  PRIMARKNAPP_KLASS,
} from "@/components/skarm";
import { useFormularfel } from "@/lib/formularfel-klient";
import { FORMULARFEL_ATTRIBUT } from "@/lib/formularfel";
import { formateraBeloppInmatning, formateraKronor } from "@/lib/format";
import { useNarKlar } from "@/lib/nar-klar";
import { useUnderlagsfraga } from "@/components/underlagsfraga";
import { skickaUtanNollstallning } from "@/lib/skicka-utan-nollstallning";
import { ANDEL_INTE_ANGIVEN, formateraAndel } from "@/lib/samagande";
import { ArkivexportKnapp } from "./arkivexport-knapp";
import { BostadstipsRad } from "./bostadstips-rad";
import { KONTAKTADRESS } from "@/lib/kontakt";
import {
  sparaBostaden,
  sparaForvarvet,
  type InstallningarResultat,
} from "./actions";
import { PaminnelserKort } from "./paminnelser";
import type { Arstid } from "@/lib/paminnelser/regler";
import { TillgangKort, type TillgangData } from "./dela-bostaden";
import { DinaBostaderKort, TaBortBostad, type TaBortData } from "./dina-bostader";
import type { Bostadsval } from "@/lib/bostader";

type KortNamn = "bostaden" | "forvarvet";

const KORT_TITEL: Record<KortNamn, string> = {
  bostaden: "Bostaden",
  forvarvet: "Förvärvet",
};

const START: InstallningarResultat = {};

export interface BostadenData {
  adress: string;
  ort: string;
  platsId: string;
  lat: string;
  lng: string;
  upplatelseform: "bostadsratt" | "fastighet";
  identifiering: string;
  storlek: string;
  sald: boolean;
}

export interface ForvarvetData {
  inkopsdatum: string;
  kopeskillingOren: bigint | null;
  kopkostnaderOren: bigint | null;
  /** Styr hjalptexten for kopkostnader. */
  arBostadsratt: boolean;
  /** null = inte angiven (CLAUDE.md, "Andelen ar null tills den besvarats"). */
  agarandelProcent: number | null;
  /** Las via src/doman/bostadsfragor.ts – null ar obesvarat och visas som
   *  "Inte angiven", aldrig som ett "Nej" (docs/design.md: ett forval ar ett
   *  svar anvandaren inte gav). */
  bostadsfragor: Bostadsfragesvar;
  /** Lasarens eget kop, nar hon kopt in sig – null for den som varit med
   *  fran tilltradet. Belopp i oren. */
  kop: {
    datum: string;
    prisOren: number | null;
    kopkostnaderOren: number | null;
    /** Den som salde andelen – bara den andrar datum och pris (docs/design.md,
     *  2026-12-05). Null nar det inte gar att veta. */
    saljare: string | null;
  } | null;
  /** Bostaden har fler an en medlem eller en vantande inbjudan: da star
   *  ingressen om att uppgifterna delas (docs/design.md, "Inställningssidan,
   *  ny form"). Utelamnat ar en ensam agare. */
  delad?: boolean;
  /** Andelarna ar tillsammans over 100 %: raden Agarandel far fragans form,
   *  eftersom det ar dar var och en andrar sin egen. */
  andelarGarInteIhop?: boolean;
}

export function InstallningarKort({
  bostaden,
  forvarvet,
  tillgang,
  bostadsnamn,
  saldDatum = null,
  bostader,
  taBort = null,
  harBostadstips = false,
  paminnelser = [],
}: {
  bostaden: BostadenData;
  forvarvet: ForvarvetData;
  /** Vilka som har bostaden, deras andelar och utestaende inbjudningar. */
  tillgang: TillgangData;
  /** Toppradens namn pa bostaden – zip-exporten sager vilken bostad den galler. */
  bostadsnamn: string;
  /** "YYYY-MM-DD" nar bostaden ar sald: den grona raden overst. */
  saldDatum?: string | null;
  /** Hennes bostader for kortet "Dina bostäder" (docs/design.md, "Att lägga
   *  till en bostad"). */
  bostader: { lista: Bostadsval[]; aktivId: string };
  /** Satt nar bostaden kan tas bort; raden sist i kortet Bostaden. */
  taBort?: TaBortData | null;
  /** Sant nar hon har sparade bostadstips: raden som raderar dem i Ditt konto. */
  harBostadstips?: boolean;
  /** Arstiderna hon vill ha paminnelser. Tomt: avstangt. */
  paminnelser?: Arstid[];
}) {
  const [lamnar, setLamnar] = useState(false);
  const [oppetKort, setOppetKort] = useState<KortNamn | null>(null);
  const [dirty, setDirty] = useState(false);
  const [byteTill, setByteTill] = useState<KortNamn | null>(null);
  const [dialogSparar, setDialogSparar] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  function begarOppna(kort: KortNamn) {
    if (oppetKort === kort) return;
    if (oppetKort && dirty) {
      setByteTill(kort);
      return;
    }
    setOppetKort(kort);
  }

  // Avbryt i kortets skarm: utan andringar tillbaka direkt, annars fragar
  // rutan "Osparade ändringar" forst (docs/design.md, "Inställningssidan, ny
  // form").
  function begarStang() {
    if (dirty) {
      setLamnar(true);
      return;
    }
    stangUtanAtSpara();
  }

  function stangUtanAtSpara() {
    setOppetKort(null);
    setDirty(false);
    setLamnar(false);
  }

  function kastaOchByt() {
    setDirty(false);
    setOppetKort(byteTill);
    setByteTill(null);
  }

  function sparaOchByt() {
    setDialogSparar(true);
    formRef.current?.requestSubmit();
  }

  function sparaOchStang() {
    setDialogSparar(true);
    formRef.current?.requestSubmit();
  }

  // Kallas av det oppna kortets EditForm nar dess sparning ar klar, lyckad
  // eller inte. Lyckas den och nagon bytesbegaran vantar (satt via dialogen)
  // fullfoljs bytet; annars stannar anvandaren kvar pa samma kort och ser
  // felet dar. Misslyckas den avbryts en eventuell vantande bytesbegaran –
  // anvandaren far se felet i stallet for att tyst hamna pa ett annat kort.
  function narKlar(fel: boolean) {
    setDialogSparar(false);
    if (fel) {
      setByteTill(null);
      setLamnar(false);
      return;
    }
    setDirty(false);
    setLamnar(false);
    if (byteTill) {
      setOppetKort(byteTill);
      setByteTill(null);
    } else {
      setOppetKort(null);
    }
  }

  return (
    <>
      <Kort>
        <DinaBostaderKort bostader={bostader.lista} aktivId={bostader.aktivId} />
      </Kort>
      {saldDatum ? <SaldRad datum={saldDatum} /> : null}
      <Kort>
        <BostadenKort
          data={bostaden}
          oppen={oppetKort === "bostaden"}
          formRef={formRef}
          onAndra={() => begarOppna("bostaden")}
          onAvbryt={begarStang}
          onDirty={() => setDirty(true)}
          onKlar={narKlar}
        />
        {taBort ? <TaBortBostad data={taBort} /> : null}
      </Kort>

      <Kort>
        <ForvarvetKort
          data={forvarvet}
          oppen={oppetKort === "forvarvet"}
          formRef={formRef}
          onAndra={() => begarOppna("forvarvet")}
          onAvbryt={begarStang}
          onDirty={() => setDirty(true)}
          onKlar={narKlar}
        />
      </Kort>

      <Kort>
        <TillgangKort data={tillgang} />
      </Kort>

      <Kort>
        <PaminnelserKort arstider={paminnelser} />
      </Kort>

      <Kort>
        <DittKontoKort bostadsnamn={bostadsnamn} harBostadstips={harBostadstips} />
      </Kort>

      {byteTill && oppetKort ? (
        <BytKortDialog
          franKort={KORT_TITEL[oppetKort]}
          pagar={dialogSparar}
          onSpara={sparaOchByt}
          onKasta={kastaOchByt}
          onAvbryt={() => setByteTill(null)}
        />
      ) : null}

      {lamnar && oppetKort ? (
        <BytKortDialog
          franKort={KORT_TITEL[oppetKort]}
          pagar={dialogSparar}
          onSpara={sparaOchStang}
          onKasta={stangUtanAtSpara}
          onAvbryt={() => setLamnar(false)}
        />
      ) : null}
    </>
  );
}

/** Den grona raden overst nar bostaden ar sald (docs/design.md,
 *  "Inställningssidan, ny form"). Hela raden leder till Deklaration. */
export const SALD_RAD_TEXT = "Försäljningen och underlaget finns under Deklaration.";
export const LAST_EFTER_FORSALJNINGEN = "Låst efter försäljningen";

function SaldRad({ datum }: { datum: string }) {
  return (
    <Link
      href="/export"
      data-sald-rad=""
      className="flex items-center gap-3 rounded-xl bg-bg-klart px-4 py-3 font-granssnitt text-sm text-text-klart transition-opacity hover:opacity-90"
    >
      <span className="min-w-0 flex-1">
        <b className="font-semibold">{`Såld ${datum}`}</b> {SALD_RAD_TEXT}
      </span>
      <span aria-hidden className="shrink-0 text-base">
        →
      </span>
    </Link>
  );
}

// Delad radkomponent for lasläget (docs/design.md, "Installningssidan":
// "samma form som kvittots detaljvy"). Ett tomt varde visas dampat som "Inte
// ifyllt" – inte tankstrecket kvittovyn anvander, det later som "okant"
// snarare an "inget angivet" for ett fritt valbart falt.
function Rad({
  etikett,
  varde,
  tomtText = "Inte ifyllt",
  fraga = false,
  under,
}: {
  etikett: string;
  varde: string | null;
  /** "Inte angiven" dar appen vantar pa ett svar – det kortet eller
   *  deklarationen fragar efter: agarandelen, kopeskillingen, kopkostnaderna,
   *  forsta agaren och ombildningen (docs/design.md, "Inställningssidan").
   *  Samma dampade ord som storlek placerar dem i fel klass. */
  tomtText?: string;
  /** Vardet ar en fraga som vantar, ocksa nar det finns – agarandelen nar
   *  andelarna inte gar ihop. */
  fraga?: boolean;
  /** En dampad rad under vardet, t.ex. att upplatelseformen ar last. */
  under?: string;
}) {
  const tomt = varde == null || varde.trim() === "";
  // "Inte angiven" ar en fraga appen vantar pa och har fragans form: orange
  // prick, --accent-mork, halvfet. "Inte ifyllt" ar dampat (docs/design.md,
  // "Inställningssidan, ny form"). Kriteriet ar detsamma som forut: raden
  // anger tomtText.
  const vantar = (tomt && tomtText === ANDEL_INTE_ANGIVEN) || (fraga && !tomt);
  const ton = vantar
    ? // Pricken ar ett ::before, sa att vardet star ensamt i sitt element.
      "font-medium text-accent-mork before:mr-1.5 before:inline-block before:h-1.5 before:w-1.5 before:rounded-full before:bg-accent before:align-middle before:content-['']"
    : tomt
      ? "text-text-sekundar"
      : "text-text-primar";
  return (
    // Pa datorn star etiketten i en fast kolumn och vardet direkt bredvid,
    // vansterstallt; pa telefon som forut.
    <div
      className="flex flex-wrap justify-between gap-x-3 py-1.5 sm:justify-start sm:[&>span:first-child]:w-[210px] sm:[&>span:first-child]:shrink-0"
      data-rad=""
      {...(vantar ? { "data-vantar": "" } : {})}
    >
      <span className="text-text-sekundar">{etikett}</span>
      <span className={`text-right sm:text-left ${ton}`}>{tomt ? tomtText : varde}</span>
      {under ? (
        <span className="basis-full text-right text-text-sekundar sm:pl-[calc(210px+0.75rem)] sm:text-left">{under}</span>
      ) : null}
    </div>
  );
}

/** Kortets skarm (docs/design.md, "Inställningssidan, ny form"): Avbryt i
 *  toppraden, kortets namn som titel och formularet i ett kort. */
function KortSkarm({ titel, onAvbryt, children }: { titel: string; onAvbryt: () => void; children: React.ReactNode }) {
  return (
    <Helskarm
      titel={titel}
      avbryt={
        <button type="button" onClick={onAvbryt} className={AVBRYT_KLASS}>
          Avbryt
        </button>
      }
    >
      <div className="rounded-xl border border-linje bg-yta-upphojd">{children}</div>
    </Helskarm>
  );
}

/** Spara i den fasta foten – den enda orange knappen pa kortets skarm. Ligger
 *  i formularet, sa att den skickar det. */
function SparaFot({ pagar }: { pagar: boolean }) {
  return (
    <FastFot>
      <button type="submit" disabled={pagar} className={PRIMARKNAPP_KLASS}>
        {pagar ? "Sparar…" : "Spara"}
      </button>
    </FastFot>
  );
}

function KortHuvud({
  titel,
  visaAndra,
  onAndra,
}: {
  titel: string;
  visaAndra: boolean;
  onAndra: () => void;
}) {
  return (
    <div className="flex items-center justify-between p-4 pb-0">
      <h2 className="font-rubrik text-base text-text-primar">{titel}</h2>
      {visaAndra ? (
        <button
          type="button"
          onClick={onAndra}
          // 44 px hog utan att kortets huvud vaxer: -my-3 tar tillbaka py-3.
          className="-my-3 py-3 font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar"
        >
          Ändra
        </button>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Bostaden: adress, ort, upplatelseform, identifiering och storlek –
// uppgifter om objektet, samma for alla som delar det.
// ---------------------------------------------------------------------------

const UPPLATELSEFORMER = [
  { varde: "bostadsratt" as const, etikett: "Bostadsrätt" },
  { varde: "fastighet" as const, etikett: "Villa eller radhus" },
];

function identifieringEtikett(arBostadsratt: boolean): string {
  return arBostadsratt ? "Föreningens namn" : "Fastighetsbeteckning";
}

// Bytet har tva foljder, och rutan namner bada: identifieringen, och att
// bostadsfragorna oppnas igen (sparaBostaden gor ett lagrat nej obesvarat,
// src/doman/bostadsfragor.ts). Andra meningen ar samma i bada riktningarna.
export function bytestext(mal: "bostadsratt" | "fastighet"): string {
  const nyEtikett = identifieringEtikett(mal === "bostadsratt");
  const gammalEtikett = identifieringEtikett(mal !== "bostadsratt").toLowerCase();
  return `Identifieringen behöver skrivas om – fältet blir "${nyEtikett}", och ${gammalEtikett} hör inte hemma där längre. Du får också svara på frågorna om bostaden igen, eftersom svaren beror på vad du äger.`;
}

// Tunn vaxlare: monterar ANTINGEN lasläget ELLER redigeringsformularet – ALDRIG
// samma komponent kvar med ett internt if. Bada skulle annars vara samma
// funktionskomponent, vars useState (upplatelseformVal, bytesforslag m.fl.)
// da hade OVERLEVT en stangning utan att spara – ett "Avbryt" hade sett ut
// att fungera men lamnat gamla, osparade varden kvar i faltet nasta gang
// kortet oppnades. Genom att lat- OCH redigeringslaget vara TVA SKILDA
// komponenter monterar React av redigeringsformularets tillstand helt nar
// `oppen` blir false, precis som ett riktigt "kasta" ska gora.
export function BostadenKort({
  data,
  oppen,
  formRef,
  onAndra,
  onAvbryt,
  onDirty,
  onKlar,
}: {
  data: BostadenData;
  oppen: boolean;
  formRef: React.RefObject<HTMLFormElement | null>;
  onAndra: () => void;
  onAvbryt: () => void;
  onDirty: () => void;
  onKlar: (fel: boolean) => void;
}) {
  return (
    <>
        <KortHuvud titel="Bostaden" visaAndra onAndra={onAndra} />
        <div className="p-4 font-granssnitt text-sm">
          <Rad etikett="Adress" varde={data.adress} />
          <Rad etikett="Ort" varde={data.ort} />
          <Rad
            etikett="Upplåtelseform"
            varde={
              UPPLATELSEFORMER.find((o) => o.varde === data.upplatelseform)
                ?.etikett ?? null
            }
            under={data.sald ? LAST_EFTER_FORSALJNINGEN : undefined}
          />
          <Rad
            etikett={identifieringEtikett(data.upplatelseform === "bostadsratt")}
            varde={data.identifiering}
          />
          <Rad etikett="Storlek" varde={data.storlek ? `${data.storlek} m²` : null} />
        </div>
      {oppen ? (
        <KortSkarm titel="Bostaden" onAvbryt={onAvbryt}>
          <BostadenEditForm
            data={data}
            formRef={formRef}
            onDirty={onDirty}
            onKlar={onKlar}
          />
        </KortSkarm>
      ) : null}
    </>
  );
}

function BostadenEditForm({
  data,
  formRef,
  onDirty,
  onKlar,
}: {
  data: BostadenData;
  formRef: React.RefObject<HTMLFormElement | null>;
  onDirty: () => void;
  onKlar: (fel: boolean) => void;
}) {
  const [resultat, action, pagar] = useActionState(sparaBostaden, START);
  // Meningen vid sitt falt, inte langst ned i kortet (docs/design.md, "När
  // ett formulär vägrar": ett langt formular tappar meningen utanfor skarmen).
  const { hanteraSubmit, felFor, markering, formularfel, rensa } =
    useFormularfel({ pagar, resultat, validera: ingenForhandskontroll, formRef });
  // Ett besked om underlaget ar inget sparande: kortet star kvar oppet.
  useNarKlar(pagar, Boolean(resultat.fel || resultat.underlag), onKlar);
  const underlagsfraga = useUnderlagsfraga(resultat.underlag, formRef);

  const [upplatelseformVal, setUpplatelseformVal] = useState(data.upplatelseform);
  const [bytesforslag, setBytesforslag] = useState<
    "bostadsratt" | "fastighet" | null
  >(null);
  const arBostadsratt = upplatelseformVal === "bostadsratt";

  return (
    <>
      {/* Skickas fran onSubmit, inte via action-propen: React nollstaller
          annars hela formularet till startvardena nar servern avvisar, och
          det hon skrev forsvinner (src/lib/skicka-utan-nollstallning.ts). */}
      <form
        ref={formRef}
        onSubmit={(e) => {
          hanteraSubmit(e);
          skickaUtanNollstallning(e, action);
        }}
        onChange={() => {
          onDirty();
          rensa();
        }}
        className="flex flex-col gap-5 p-4"
      >
        <AdressFalt
          obligatoriskt
          fel={felFor("adress")}
          forval={{
            adress: data.adress,
            ort: data.ort,
            platsId: data.platsId,
            lat: data.lat,
            lng: data.lng,
          }}
        />

        <div {...markering("upplatelseform")}>
          <span className="mb-1.5 block font-granssnitt text-sm text-text-sekundar">
            Vad äger du?
          </span>
          <div className="grid grid-cols-2 gap-2">
            {UPPLATELSEFORMER.map((o) => {
              const vald = upplatelseformVal === o.varde;
              return (
                <button
                  key={o.varde}
                  type="button"
                  aria-pressed={vald}
                  aria-disabled={data.sald}
                  onClick={() => {
                    // Last efter forsaljning (produktspec 4.8) – korten visas
                    // som valda men gar inte att andra. Fore forsaljningen
                    // kraver ett byte en bekraftelse i stallet for att sla
                    // igenom direkt.
                    if (data.sald || vald) return;
                    setBytesforslag(o.varde);
                  }}
                  className={[
                    "rounded-lg border-2 px-3 py-3 text-center font-granssnitt text-sm text-text-primar transition-colors",
                    vald
                      ? "border-text-primar bg-yta-nedsankt"
                      : "border-linje hover:border-text-dampad",
                    data.sald ? "cursor-default opacity-70" : "",
                  ].join(" ")}
                >
                  {o.etikett}
                </button>
              );
            })}
          </div>
          <input type="hidden" name="upplatelseform" value={upplatelseformVal} />
          {felFor("upplatelseform") ? (
            <p role="alert" className={`mt-1.5 ${FALTFEL_KLASS}`}>
              {felFor("upplatelseform")}
            </p>
          ) : null}

          {data.sald ? (
            <p className={`mt-1.5 ${HJALPTEXT_KLASS}`}>
              Låst efter försäljningen – underlaget är framtaget och blanketten
              vald.
            </p>
          ) : null}

          {bytesforslag ? (
            <BytUpplatelseformFraga
              text={bytestext(bytesforslag)}
              onByt={() => {
                setUpplatelseformVal(bytesforslag);
                setBytesforslag(null);
                onDirty();
              }}
              onAvbryt={() => setBytesforslag(null)}
            />
          ) : null}
        </div>

        <Falt
          etikett={identifieringEtikett(arBostadsratt)}
          hjalp={
            arBostadsratt
              ? "Står i årsredovisningen eller på överlåtelseavtalet."
              : 'Står på lagfarten eller köpekontraktet, t.ex. "Söderhamn Kvarnen 3:1".'
          }
        >
          <input
            type="text"
            name="identifiering"
            defaultValue={data.identifiering}
            className={INPUT_KLASS}
            placeholder={
              arBostadsratt ? "t.ex. Brf Ulriksborg" : "t.ex. Söderhamn Kvarnen 3:1"
            }
          />
        </Falt>

        <Falt etikett="Storlek" hjalp="Boarea i kvadratmeter." fel={felFor("storlek")}>
          <input
            type="text"
            name="storlek"
            {...markering("storlek")}
            // "decimal" ger telefonens tangentbord ett decimaltecken –
            // "numeric" saknar det, och 72,5 gick inte att skriva.
            inputMode="decimal"
            defaultValue={data.storlek}
            className={INPUT_KLASS}
            placeholder="t.ex. 72"
          />
        </Falt>

        <Formularfel fel={formularfel} />
        {underlagsfraga.falt}
        {underlagsfraga.dialog}

        <SparaFot pagar={pagar} />
      </form>
    </>
  );
}

// ---------------------------------------------------------------------------
// Delat mellan korten.
// ---------------------------------------------------------------------------

function orenTillKronsträng(oren: bigint | null): string {
  return oren != null ? formateraKronor(Number(oren)) : "";
}

function beloppTillFalt(oren: bigint | null): string {
  return formateraBeloppInmatning(oren != null ? String(oren / 100n) : "");
}

interface KortProps<T> {
  data: T;
  oppen: boolean;
  formRef: React.RefObject<HTMLFormElement | null>;
  onAndra: () => void;
  onAvbryt: () => void;
  onDirty: () => void;
  onKlar: (fel: boolean) => void;
}

// ---------------------------------------------------------------------------
// Forvarvet: inkopsdatum, kopeskilling, kopkostnader, agarandel, forsta
// agaren och ombildning fran hyresratt – hur bostaden blev nagons. Ombildningen
// star bredvid forsta agaren, sitt villkor, och visas bara nar den ar ja. Bara agarandelen ligger pa medlemskapet;
// de ovriga ligger pa bostaden och delas av alla som har tillgang. Kortet
// heter darfor Forvarvet och inte "Ditt forvarv", och raden overst sager det
// (docs/design.md, "Installningssidan").
// ---------------------------------------------------------------------------

// Hjalptexten till forsta agaren delas med /bostaden/fragor (src/lib/forsta-agaren.ts).
const HJALP_OMBILDNING =
  "Den som köpte sin hyresrätt vid ombildningen är formellt första ägare av bostadsrätten, men lägenheten fanns och var använd sedan tidigare – då gäller vanliga regler för reparationer.";

function ForvarvetIntro({ koptIn, delad }: { koptIn: boolean; delad: boolean }) {
  // Ensam agare har ingen att dela uppgifterna med, och meningen sa
  // ingenting (docs/design.md, "Inställningssidan, ny form").
  if (!koptIn && !delad) return null;
  return (
    <p className={`px-4 pt-2 ${HJALPTEXT_KLASS}`}>
      {koptIn ? (
        FORVARVET_INGRESS_KOPT_IN
      ) : (
        <>
          Uppgifterna gäller bostaden och delas av alla som har tillgång till den.
          Var och en bekräftar sina egna när bostaden markeras som såld.
        </>
      )}
    </p>
  );
}

// Den som kopt in sig (docs/design.md, "Den som köpt in sig ser sitt eget köp
// först", beslutat av Kristoffer 2026-12-05).
const FORVARVET_INGRESS_KOPT_IN =
  "Ditt köp gäller bara dig. Bostadens köpekontrakt och köpeskilling gäller den som köpte först, och delas av alla som har tillgång till bostaden.";
const RAD_DITT_KOP = "Ditt köp";
const RAD_DITT_PRIS = "Ditt pris för andelen";
const RAD_DINA_KOPKOSTNADER = "Dina köpkostnader";
const RAD_BOSTADENS_TILLTRADE = "Köpekontrakt när bostaden köptes";
const RAD_BOSTADENS_KOPESKILLING = "Köpeskilling när bostaden köptes";

const oren = (v: number | null) => (v === null ? null : BigInt(v));

function jaNejText(varde: boolean | null): string | null {
  return varde === null ? null : varde ? "Ja" : "Nej";
}

function tillJaNej(varde: boolean | null): "" | "ja" | "nej" {
  return varde === null ? "" : varde ? "ja" : "nej";
}

export function ForvarvetKort({ data, oppen, formRef, onAndra, onAvbryt, onDirty, onKlar }: KortProps<ForvarvetData>) {
  return (
    <>
        <KortHuvud titel="Förvärvet" visaAndra onAndra={onAndra} />
        <ForvarvetIntro koptIn={data.kop !== null} delad={data.delad ?? false} />
        <div className="p-4 font-granssnitt text-sm">
          {data.kop ? (
            <>
              <Rad etikett={RAD_DITT_KOP} varde={data.kop.datum} />
              <Rad etikett={RAD_DITT_PRIS} varde={orenTillKronsträng(oren(data.kop.prisOren))} />
              <Rad
                etikett={RAD_DINA_KOPKOSTNADER}
                varde={orenTillKronsträng(oren(data.kop.kopkostnaderOren))}
                tomtText={ANDEL_INTE_ANGIVEN}
              />
              <p className={`${HJALPTEXT_KLASS} pb-1.5`} data-las="kopet">
                {baraSaljarenAndrar(data.kop.saljare)}
              </p>
            </>
          ) : null}
          <Rad etikett={data.kop ? RAD_BOSTADENS_TILLTRADE : TILLTRADESFALTETS_ETIKETT} varde={data.inkopsdatum} />
          {/* Startsidans kort fragar efter den sa lange den saknas – appen
              vantar pa ett svar, och da ar den inte frivillig har heller
              (docs/design.md, "Inställningssidan"). */}
          <Rad
            etikett={data.kop ? RAD_BOSTADENS_KOPESKILLING : "Köpeskilling"}
            varde={orenTillKronsträng(data.kopeskillingOren)}
            tomtText={ANDEL_INTE_ANGIVEN}
          />
          {/* Deklarationen fragar efter kopkostnaderna sedan 2026-12-04
              (CLAUDE.md, "Köpkostnaderna"), sa tomt ar "Inte angiven".
              Bostadens ar den andras for den som kopt in sig – hennes star
              ovanfor. */}
          {data.kop ? null : (
            <Rad etikett="Köpkostnader" varde={orenTillKronsträng(data.kopkostnaderOren)} tomtText={ANDEL_INTE_ANGIVEN} />
          )}
          <Rad
            etikett="Ägarandel"
            varde={data.agarandelProcent === null ? null : formateraAndel(data.agarandelProcent)}
            tomtText={ANDEL_INTE_ANGIVEN}
            fraga={data.andelarGarInteIhop ?? false}
          />
          {/* Samma ord som agarandelen, av samma skal: obesvarad blockerar den
              genomgangen och styr hela reparationsgrenen, och "Inte ifyllt"
              placerar den bland de frivilliga falten (docs/design.md,
              "Inställningssidan"). */}
          <Rad
            etikett="Första ägaren"
            varde={jaNejText(data.bostadsfragor.forstaAgare)}
            tomtText={ANDEL_INTE_ANGIVEN}
          />
          {/* Raden finns nar fragan stalls – en bostadsratt dar forsta
              agaren ar ja – och sager "Inte angiven" nar den ar obesvarad,
              eftersom den da blockerar genomgangen. Annars syns kortet
              komplett medan underlaget vantar pa just den har fragan. Visas
              raden inte alls ar fragan inte aktuell, och da far ordet aldrig
              sta dar (docs/design.md, "Inställningssidan"). */}
          {ombildningStalls(data.bostadsfragor.upplatelseform, data.bostadsfragor.forstaAgare) ? (
            <Rad
              etikett="Ombildning från hyresrätt"
              varde={jaNejText(data.bostadsfragor.ombildning)}
              tomtText={ANDEL_INTE_ANGIVEN}
            />
          ) : null}
        </div>
      {oppen ? (
        <KortSkarm titel="Förvärvet" onAvbryt={onAvbryt}>
          <ForvarvetIntro koptIn={data.kop !== null} delad={data.delad ?? false} />
          <ForvarvetEditForm data={data} formRef={formRef} onDirty={onDirty} onKlar={onKlar} />
        </KortSkarm>
      ) : null}
    </>
  );
}

function ForvarvetEditForm({
  data,
  formRef,
  onDirty,
  onKlar,
}: Omit<KortProps<ForvarvetData>, "oppen" | "onAndra" | "onAvbryt">) {
  const [resultat, action, pagar] = useActionState(sparaForvarvet, START);
  // Meningen vid sitt falt, inte langst ned i kortet (docs/design.md).
  const { hanteraSubmit, felFor, markering, formularfel, rensa } =
    useFormularfel({ pagar, resultat, validera: ingenForhandskontroll, formRef });
  // Ett besked om underlaget ar inget sparande: kortet star kvar oppet.
  useNarKlar(pagar, Boolean(resultat.fel || resultat.underlag), onKlar);
  const underlagsfraga = useUnderlagsfraga(resultat.underlag, formRef);

  const [kopeskilling, setKopeskilling] = useState(() => beloppTillFalt(data.kopeskillingOren));
  // Hennes egna for den som kopt in sig – actionen sparar dem pa hennes kop.
  const [kopkostnader, setKopkostnader] = useState(() =>
    beloppTillFalt(data.kop ? oren(data.kop.kopkostnaderOren) : data.kopkostnaderOren),
  );
  // Inget forval nar en fraga ar obesvarad – ett tomt forsta agaren sparas
  // som tomt (sparaForvarvet skriver da inte falten alls), och ett ja kraver
  // ett ombildningssvar.
  const [forstaAgare, setForstaAgare] = useState(tillJaNej(data.bostadsfragor.forstaAgare));
  const [ombildning, setOmbildning] = useState(tillJaNej(data.bostadsfragor.ombildning));

  return (
    <form
      ref={formRef}
      action={action}
      onSubmit={hanteraSubmit}
      onChange={() => {
        onDirty();
        rensa();
      }}
      className="flex flex-col gap-5 p-4"
    >
      {data.kop ? (
        // Kopet andras av den som salde andelen, och bostadens tilltrade och
        // kopeskilling av den som agde bostaden fran tilltradet (docs/design.md,
        // beslutat av Kristoffer 2026-12-05): rader utan falt, och varfor.
        <>
          <div className="font-granssnitt text-sm">
            <Rad etikett={RAD_DITT_KOP} varde={data.kop.datum} />
            <Rad etikett={RAD_DITT_PRIS} varde={orenTillKronsträng(oren(data.kop.prisOren))} />
            <p className={`${HJALPTEXT_KLASS} pt-1`} data-las="kopet">
              {baraSaljarenAndrar(data.kop.saljare)}
            </p>
          </div>
          <div className="font-granssnitt text-sm">
            <Rad etikett={RAD_BOSTADENS_TILLTRADE} varde={data.inkopsdatum} />
            <Rad
              etikett={RAD_BOSTADENS_KOPESKILLING}
              varde={orenTillKronsträng(data.kopeskillingOren)}
              tomtText={ANDEL_INTE_ANGIVEN}
            />
            <p className={`${HJALPTEXT_KLASS} pt-1`} data-las="bostaden">
              {BARA_FORSTA_AGARNA_ANDRAR}
            </p>
          </div>
        </>
      ) : (
        <>
      <Falt
        etikett={TILLTRADESFALTETS_ETIKETT}
        obligatoriskt
        hjalp={KONTRAKTSDATUM_HJALPTEXT}
      >
        <DatumFalt
          name="inkopsdatum"
          defaultValue={data.inkopsdatum}
          framtidsFelmeddelande="Datumet kan inte ligga i framtiden."
          tidigtFelmeddelande={TILLTRADE_FORE_GRANSEN}
          fel={felFor("inkopsdatum")}
        />
      </Falt>

      <Falt
        etikett="Köpeskilling"
        hjalp="Står på köpekontraktet eller överlåtelseavtalet."
        fel={felFor("kopeskilling")}
      >
        <BeloppFalt
          name="kopeskilling"
          {...markering("kopeskilling")}
          value={kopeskilling}
          onValueChange={setKopeskilling}
          className={INPUT_KLASS}
          placeholder="t.ex. 3 250 000"
        />
      </Falt>
        </>
      )}

      <Falt
        etikett={data.kop ? RAD_DINA_KOPKOSTNADER : "Köpkostnader"}
        hjalp={KOPKOSTNADER_VAD[data.arBostadsratt ? "bostadsratt" : "fastighet"]}
        fel={felFor("kopkostnader")}
      >
        <BeloppFalt
          name="kopkostnader"
          {...markering("kopkostnader")}
          value={kopkostnader}
          onValueChange={setKopkostnader}
          className={INPUT_KLASS}
          placeholder="t.ex. 45 000"
        />
      </Falt>

      <Falt etikett="Ägarandel" hjalp="Anges i procent. Äger du hela bostaden själv är det 100.">
        {/* Tomt ar ett fel nar en andel redan ar angiven – den gar inte att ta
            tillbaka, bara att andra. Ar den inte angiven an far faltet sta
            tomt, och resten av kortet sparas anda (installningar/actions.ts). */}
        <AgarandelFalt
          name="agarandel"
          defaultValue={data.agarandelProcent === null ? "" : String(data.agarandelProcent).replace(".", ",")}
          tomtTillatet={data.agarandelProcent === null}
          fel={felFor("agarandel")}
        />
      </Falt>

      <div>
        <span className="mb-1.5 block font-granssnitt text-sm text-text-sekundar">
          Var du första ägaren av bostaden?
        </span>
        <div className="grid grid-cols-2 gap-2">
          <Kortval
            vald={forstaAgare === "ja"}
            text="Ja"
            onClick={() => {
              setForstaAgare("ja");
              onDirty();
            }}
          />
          <Kortval
            vald={forstaAgare === "nej"}
            text="Nej"
            onClick={() => {
              setForstaAgare("nej");
              onDirty();
            }}
          />
        </div>
        <p className={`mt-1.5 ${HJALPTEXT_KLASS}`}>{HJALP_FORSTA_AGARE}</p>
      </div>
      <input type="hidden" name="forsta_agare" value={forstaAgare} />

      {/* Ett nej nollstaller inte ombildningen (docs/design.md,
          "Installningssidan") – ett kvarlamnat ja ar ofarligt. Fragan stalls
          aldrig for en fastighet (src/doman/bostadsfragor.ts). */}
      {forstaAgare === "ja" && data.arBostadsratt ? (
        <div>
          <span className="mb-1.5 block font-granssnitt text-sm text-text-sekundar">
            Köptes bostaden i samband med ombildning från hyresrätt?
          </span>
          <div className="grid grid-cols-2 gap-2">
            <Kortval
              vald={ombildning === "ja"}
              text="Ja"
              onClick={() => {
                setOmbildning("ja");
                onDirty();
              }}
            />
            <Kortval
              vald={ombildning === "nej"}
              text="Nej"
              onClick={() => {
                setOmbildning("nej");
                onDirty();
              }}
            />
          </div>
          <p className={`mt-1.5 ${HJALPTEXT_KLASS}`}>{HJALP_OMBILDNING}</p>
          <input type="hidden" name="ombildning" value={ombildning} />
        </div>
      ) : null}

      <Formularfel fel={formularfel} />
      {underlagsfraga.falt}
      {underlagsfraga.dialog}
      <SparaFot pagar={pagar} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Ditt konto: inget lasläge – bara handlingar (docs/design.md,
// "Installningssidan").
//
// Ingen raderingsknapp (docs/design.md, "Samägande – medlemskapet":
// "Kontoradering sker inte i appen, utan på begäran"). Raden om hur man
// begar radering star dar knappen stod – en sida som tyst tappar "Radera
// konto" sager ingenting. Zip-exporten ar darmed det enda anvandaren sjalv
// gor direkt med sina filer, och den ar ingen fotnot till en radering langre.
// ---------------------------------------------------------------------------

function DittKontoKort({ bostadsnamn, harBostadstips }: { bostadsnamn: string; harBostadstips: boolean }) {
  return (
    <>
      <div className="p-4 pb-0">
        <h2 className="font-rubrik text-base text-text-primar">Ditt konto</h2>
      </div>
      <div className="flex flex-col gap-3 p-4">
        {/* Tva rader med ikonruta och pil, inte tva knappar (docs/design.md,
            "Inställningssidan, ny form"). */}
        <div className="flex flex-col">
          <ArkivexportKnapp bostadsnamn={bostadsnamn} />
          {/* Bara nar hon har sparade bostadstips (docs/design.md,
              "Bostadstips efter försäljningen"). */}
          <BostadstipsRad harData={harBostadstips} />
          <LoggaUtKnapp som="rad" />
        </div>

        <div className="flex flex-col items-start gap-3 border-t border-linje pt-3">
          <Link
            href="/integritetspolicy"
            className="-my-3 py-3 font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar"
          >
            Integritetspolicyn
          </Link>
          <p className="font-granssnitt text-sm text-text-sekundar">
            Vill du att kontot raderas? Mejla{" "}
            <a
              href={`mailto:${KONTAKTADRESS}`}
              className="underline underline-offset-2 hover:text-text-primar"
            >
              {KONTAKTADRESS}
            </a>{" "}
            från adressen du loggar in med. Du får svar av en människa inom
            några dagar, och besked om vad som tas bort innan något försvinner.
          </p>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Bekraftelsen nar ett annat kort oppnas medan det aktuella har osparade
// andringar (docs/design.md, "Installningssidan").
// ---------------------------------------------------------------------------

export interface BytKortProps {
  franKort: string;
  pagar: boolean;
  onSpara: () => void;
  onKasta: () => void;
  onAvbryt: () => void;
}

/** Sjalva rutan, utan portalen – exporterad sa att den gar att rendera i
 *  tester (tester/bekraftelserutor.test.ts). Samma form som "Inget kvitto
 *  bifogat" (src/components/sparfraga.tsx). */
export function BytKortRuta({
  franKort,
  pagar,
  onSpara,
  onKasta,
  onAvbryt,
}: BytKortProps) {
  return (
    <SparfragaRuta
      id="byt-kort-rubrik"
      rubrik="Osparade ändringar"
      primar={{
        text: pagar ? "Sparar…" : "Spara ändringarna",
        onClick: onSpara,
        disabled: pagar,
      }}
      dampade={[
        { text: "Kasta ändringarna", onClick: onKasta, disabled: pagar },
        { text: "Fortsätt redigera", onClick: onAvbryt, disabled: pagar },
      ]}
    >
      <p className={SPARFRAGA_TEXT}>
        Du har osparade ändringar i {franKort}. Vill du spara dem innan du
        fortsätter?
      </p>
    </SparfragaRuta>
  );
}

function BytKortDialog(props: BytKortProps) {
  return createPortal(<BytKortRuta {...props} />, document.body);
}

/**
 * Bekraftelsen innan upplatelseformen byts (produktspec 4.8). Ofarlig i sig –
 * inget sparas forran "Spara" – men den ser ut och beter sig som appens
 * ovriga bekraftelser (src/components/bekraftelsefraga.tsx). Ett <div>, inte
 * ett <form>: rutan ligger inuti kortets formular. Exporterad sa att den gar
 * att rendera i tester (tester/bekraftelserutor.test.ts).
 */
export function BytUpplatelseformFraga({
  text,
  onByt,
  onAvbryt,
}: {
  text: string;
  onByt: () => void;
  onAvbryt: () => void;
}) {
  return (
    <Bekraftelsefraga
      id="byt-upplatelseform-text"
      fraga={text}
      bekrafta={{ text: "Byt", onClick: onByt }}
      avbryt={{ text: "Avbryt", onClick: onAvbryt }}
      className="mt-2 rounded-lg bg-yta-nedsankt p-3"
    />
  );
}

/** Korten provar inga falt i forvag – servern sager vilket falt felet galler,
 *  och meningen visas dar (useFormularfel). */
function ingenForhandskontroll(): null {
  return null;
}

/** Ett fel som inte hor till nagot falt, ovanfor knapparna – med role="alert"
 *  och fokus (docs/design.md, "När ett formulär vägrar"). */
function Formularfel({ fel }: { fel: string | null }) {
  if (!fel) return null;
  return (
    <p
      role="alert"
      tabIndex={-1}
      {...{ [FORMULARFEL_ATTRIBUT]: "" }}
      className="font-granssnitt text-sm text-accent outline-none"
    >
      {fel}
    </p>
  );
}
