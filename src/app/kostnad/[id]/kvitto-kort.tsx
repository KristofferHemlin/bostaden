"use client";

// Kvittots skarm (docs/design.md, "Kvittosidorna, ny form" och "Ett kvitto ar
// en skarm, inte tva"). Lasläget ar alltid utgangspunkten – sidan oppnas
// aldrig i redigerbart lage. Lasläget ar ett huvudkort ("{leverantör} ·
// {datum}", vad det gallde som rubrik, totalbeloppet stort och "{x} räknas
// med" till hoger), bilagan som en rad med miniatyr, uppgiftsraderna och sist
// ett kort med atgarderna: Ändra uppgifterna, Dela upp kvittot, Räkna inte
// med det och Ta bort kvittot.
//
// Andringslaget ar samma sida, ingen navigering, men det visas som ett lager
// over hela skarmen med topprad (Avbryt och titeln) och Spara fast i foten.
//
// Byggd som TVA SKILDA komponenter (LasVy och RedigeraVy), aldrig samma
// funktionskomponent med ett internt if – exakt monstret i
// installningar/kort.tsx. Ett internt if skulle lata RedigeraVy:s useState
// OVERLEVA en stangning utan att spara, sa "Avbryt" hade sett ut att fungera
// men lamnat gamla, osparade varden kvar i falten nasta gang.
//
// redigeraKostnad REDIRECTAR ALDRIG (se actions.ts): en lyckad sparning bara
// revalidatePath:ar, och `useNarKlar` vaxlar tillbaka till lasläget nar
// useActionState:s pagar-flagga gar fran sant till falskt utan fel.
//
// Privatfaltet ar ETT FALT I SAMMA FORMULAR som ovriga uppgifter, inte en
// egen sparning. redigeraKostnad tar emot bade det och de ovriga falten och
// gor bagge skrivningarna i SAMMA anrop – se kommentaren dar for varfor.

import { raderaKvittoFraga } from "@/lib/radera-kvitto-text";
import Link from "next/link";
import { type FormEvent, type ReactNode, useActionState, useEffect, useRef, useState } from "react";
import {
  redigeraKostnad,
  taBortKostnad,
  type KostnadRedigeraResultat,
} from "./actions";
import { RaknaInteMed } from "./rakna-inte-med";
import { VadGalldeKvittot } from "./vad-gallde-kvittot";
import { FORE_DITT_KOP } from "@/lib/raknas-inte-i-underlaget";
import { HOR_INTE_TILL_NAGOT_PROJEKT, RAKNAS_INTE_MED } from "@/lib/deklaration-text";
import { Bilagerad, Bilagor } from "./bilagor";
import { BeloppFalt } from "@/components/belopp-falt";
import { Kopeskillingsfraga } from "@/components/kopeskillingsfraga";
import { Bekraftelsefraga } from "@/components/bekraftelsefraga";
import { DatumFalt } from "@/components/datum-falt";
import { fortidigtDatumFel } from "@/lib/datum";
import { KvittodatumNotis } from "@/components/kvittodatum-notis";
import {
  Falt,
  HJALPTEXT_KLASS,
  INPUT_KLASS,
  Kort,
  Meddelanderuta,
  PRIMARKNAPP_KLASS,
  SEKUNDARKNAPP_KLASS,
} from "@/components/skarm";
import { JaNejSektion } from "@/components/kvitto/ja-nej";
import { AVBRYT_KLASS, FastFot, Topprad, ToppradInnehall } from "@/components/kvitto/topprad";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { FORMULARFEL_ATTRIBUT } from "@/lib/formularfel";
import { useFormularfel } from "@/lib/formularfel-klient";
import {
  formateraBeloppInmatning,
  formateraKronor,
  oreFranKronor,
  totalbeloppHjalptext,
} from "@/lib/format";
import {
  KVITTODATUM_ETIKETT,
  KVITTODATUM_HJALPTEXT,
  kvittodatumNotis,
  type Innehavsgranser,
} from "@/lib/kvittodatum-notis";
import type { Bilagevy } from "@/lib/lagring/bilagor";
import {
  AVDRAG_ETIKETT,
  AVDRAG_FRAGA,
  PRIVAT_DEL_HJALPTEXT,
  overKopeskillingen,
  totalbeloppetsFel,
} from "@/lib/kostnadsformular";
import { useNarKlar } from "@/lib/nar-klar";
import { skickaUtanNollstallning } from "@/lib/skicka-utan-nollstallning";
import { Projektalternativ, type Projektval } from "@/components/projektval";

const START: KostnadRedigeraResultat = {};

interface LasVarden {
  sammanfattningsnamn: string;
  /** Huvudkortets oversta rad: leverantoren, och datumet (betaldatumet,
   *  annars kvittots datum) som aldrig bryts. */
  huvudrad: { leverantor: string | null; datum: string | null };
  belopp: string;
  /** Formaterat ROT-belopp, eller null nar det ar tomt eller noll – da star
   *  raden inte dar (docs/design.md, "ROT-avdrag"). */
  rot: string | null;
  /** Kvittots datum – det som avgor vilket ar kvittot hor till – eller "–"
   *  nar kvittot saknar datum. */
  datum: string;
  leverantor: string;
  kvittodatumNotisText: string | null;
  /** Arbetena kvittot hor till, med lank till varje (beslutat av Kristoffer
   *  2026-12-27: "Hör till {arbete}" ar en lank till arbetet). */
  grupperingar: { id: string; namn: string }[];
  /** Arbeten dar kvittot ar det enda, som tas bort med det. */
  forsvinnerMed?: string[];
  /** Fler an lasaren ager bostaden. */
  delas?: boolean;
  /** Daterat fore lasarens eget kop: raden star i stallet for raknasMed. */
  foreDittKop?: boolean;
  /** "varav försäkringen … kr, avgår", eller null utan ersattning
   *  (docs/design.md, "Försäkringsärendet"). */
  forsakring: string | null;
  bidrag: string | null;
  /** Formaterad kronsträng, eller null nar inget av kvittot ar privat. */
  privatbelopp: string | null;
  /** "1 kr räknas med" nar nagot dragits av, annars null (raknasMedRad). */
  raknasMed: string | null;
  /** Ett kvitto utan projekt, som kan rakna (CLAUDE.md, "Kvittona efter
   *  försäljningen"): market star i stallet for raknasMed, och kortet
   *  "Vad gällde kvittot?" under huvudkortet. Null for alla andra. */
  utanProjekt: {
    projekt: { id: string; namn: string; underrad: string | null }[];
  } | null;
  /** "Tillagt av …" (src/lib/samagande.ts), eller null – ensam agare, eller
   *  ett aldre kvitto utan uppgift. Da star ingenting. */
  tillagtAv: string | null;
}

interface RedigeraVarden {
  leverantor: string;
  totalbelopp: string;
  totalbeloppVisning: number;
  dokumentdatum: string;
  projektId: string;
  rotUtnyttjat: string;
  anteckning: string;
}

export function KvittoKort({
  kostnadId,
  bilagor,
  raknasInte,
  projekt,
  sorteras,
  lasVarden,
  redigeraVarden,
  innehav,
  kopeskilling,
  privatDel,
}: {
  kostnadId: string;
  bilagor: Bilagevy[];
  /** Hon har valt att inte rakna med kvittot. */
  raknasInte: boolean;
  projekt: Projektval[];
  /** Lasaren har ett deklarationsforslag pa gang: arbetet gar att valja. */
  sorteras: boolean;
  lasVarden: LasVarden;
  redigeraVarden: RedigeraVarden;
  innehav: Innehavsgranser;
  /** Bostadens kopeskilling i oren, null nar den inte ar angiven. */
  kopeskilling: number | null;
  /**
   * Den kanoniska privata uppdelningen (enkelPrivatUppdelning pa servern):
   * en enda rad, eller tva – Privat plus resten. Styr HELA gruppen belopp,
   * projektkoppling och privatbelopp i andringslaget, med EXAKT samma villkor
   * som redigeraKostnad anvander. Null betyder ett genuint flerprojektfall som
   * bara gar att andra via /dela.
   *
   * Gruppen styrdes tidigare av ett annat villkor (en enda rad) an servern
   * anvande. Ett kvitto med privat del gick da inte att spara alls – servern
   * kravde beloppet som granssnittet doljde – och hade det gatt hade
   * projektkopplingen forsvunnit, eftersom projektlistan ocksa doldes.
   */
  privatDel: { forvalt: string } | null;
}) {
  const [redigerar, setRedigerar] = useState(false);

  return (
    <>
      <LasVy
        kostnadId={kostnadId}
        bilagor={bilagor}
        varden={lasVarden}
        raknasInte={raknasInte}
        dold={redigerar}
        onAndra={() => setRedigerar(true)}
      />
      {redigerar ? (
        <RedigeraVy
          kostnadId={kostnadId}
          bilageredigering={
            <Bilagor kostnadId={kostnadId} bilagor={bilagor} dolgUppladdningshjalp redigerbar />
          }
          projekt={projekt}
          sorteras={sorteras}
          varden={redigeraVarden}
          innehav={innehav}
          kopeskilling={kopeskilling}
          privatDel={privatDel}
          onAvbryt={() => setRedigerar(false)}
          onSparat={() => setRedigerar(false)}
        />
      ) : null}
    </>
  );
}

function Rad({ etikett, varde }: { etikett: string; varde: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-text-sekundar">{etikett}</span>
      <span className="text-right text-text-primar">{varde}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Lasläget: ingen formular, ingen sparaknapp (docs/design.md, "Lasläget
// visar aldrig ett tomt formular").
// ---------------------------------------------------------------------------

const ATGARD_KLASS =
  "flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left font-granssnitt text-base text-text-primar transition-colors hover:bg-yta-nedsankt";

function LasVy({
  kostnadId,
  bilagor,
  varden,
  raknasInte,
  dold,
  onAndra,
}: {
  kostnadId: string;
  bilagor: Bilagevy[];
  varden: LasVarden;
  raknasInte: boolean;
  /** Andringslaget ligger over skarmen: lasläget doljs for skarmlasaren och
   *  stannar monterat, sa att det star kvar dar det var efter Avbryt. */
  dold: boolean;
  onAndra: () => void;
}) {
  const [radera, raderaAction, raderar] = useActionState(taBortKostnad, START);
  const [bekraftaRadera, setBekraftaRadera] = useState(false);
  const hanteraRaderaSubmit = useForhindraDubbelinskick(raderar);
  const { leverantor, datum } = varden.huvudrad;

  return (
    <div className="flex flex-col gap-4 sm:gap-5" aria-hidden={dold || undefined} inert={dold || undefined}>
      {/* Huvudkortet: vad, var och nar, och vad det kostade. */}
      <div data-huvudkort="">
      <Kort className="p-5">
        {leverantor || datum ? (
          <p className="font-granssnitt text-sm text-text-sekundar" data-huvudrad="">
            {leverantor}
            {leverantor && datum ? " · " : null}
            {datum ? <span className="whitespace-nowrap">{datum}</span> : null}
          </p>
        ) : null}
        {/* Kvittots namn ar sidans rubrik – det en skarmlasare meddelar nar
            sidan oppnas. */}
        <h1 className="mt-1 break-words font-rubrik text-xl text-text-primar">
          {varden.sammanfattningsnamn}
        </h1>
        {/* "Räknas med" under beloppet, aldrig bredvid (docs/design.md,
            "Kvittosidorna, ny form"). */}
        <div className="mt-3 flex flex-col gap-1">
          <p className="whitespace-nowrap font-rubrik text-3xl tabular-nums text-text-primar" data-totalbelopp="">
            {varden.belopp}
          </p>
          {raknasInte || varden.utanProjekt ? (
            <p className="font-granssnitt text-sm text-text-sekundar" data-utan-projekt="">
              {raknasInte ? RAKNAS_INTE_MED : HOR_INTE_TILL_NAGOT_PROJEKT}
            </p>
          ) : varden.foreDittKop ? (
            <p className="font-granssnitt text-sm text-text-sekundar" data-fore-ditt-kop="">
              {FORE_DITT_KOP}
            </p>
          ) : varden.raknasMed ? (
            <p className="font-granssnitt text-sm text-text-klart" data-raknas-med="">
              {varden.raknasMed}
            </p>
          ) : null}
        </div>
      </Kort>
      </div>

      {varden.utanProjekt && !raknasInte ? (
        <VadGalldeKvittot kostnadId={kostnadId} projekt={varden.utanProjekt.projekt} />
      ) : null}

      {/* Bilagan som en rad: miniatyr, "Kvittot" och antalet bilder. */}
      <Kort className="p-4">
        <Bilagerad bilagor={bilagor} />
      </Kort>

      <Kort className="p-4">
        <div className="space-y-2 font-granssnitt text-sm">
          <Rad etikett="Belopp" varde={varden.belopp} />
          {varden.rot ? <Rad etikett={AVDRAG_ETIKETT} varde={varden.rot} /> : null}
          {/* Kvittots datum, det som avgor aret. */}
          <Rad etikett={KVITTODATUM_ETIKETT} varde={varden.datum} />
          <Rad etikett="Leverantör" varde={varden.leverantor} />
        </div>
        {varden.kvittodatumNotisText ? (
          <p className="mt-2 font-granssnitt text-sm text-text-sekundar">
            {varden.kvittodatumNotisText}
          </p>
        ) : null}
        {varden.grupperingar.length > 0 ? (
          <p className="mt-2 font-granssnitt text-sm text-text-sekundar">
            Hör till{" "}
            {varden.grupperingar.map((g, i) => (
              <span key={g.id}>
                {i > 0 ? ", " : null}
                <Link href={`/projekt/${g.id}`} className="text-text-primar underline">
                  {g.namn}
                </Link>
              </span>
            ))}
          </p>
        ) : null}
        {/* Kvittots del av projektens forsakringsersattning, efter ROT och
            fore den privata delen (docs/design.md, "Försäkringsärendet"). */}
        {varden.forsakring ? (
          <p className="mt-2 font-granssnitt text-sm text-text-sekundar">
            {varden.forsakring}
          </p>
        ) : null}
        {/* Detsamma for bidraget (docs/design.md, "Frågan om bidrag"). */}
        {varden.bidrag ? <p className="mt-2 font-granssnitt text-sm text-text-sekundar">{varden.bidrag}</p> : null}
        {varden.privatbelopp ? (
          <p className="mt-2 font-granssnitt text-sm text-text-sekundar">
            {varden.privatbelopp} hörde inte till bostaden
          </p>
        ) : null}
        {varden.tillagtAv ? (
          <p className="mt-2 font-granssnitt text-sm text-text-sekundar">
            {varden.tillagtAv}
          </p>
        ) : null}
      </Kort>

      {/* Atgarderna samlade i ett kort (docs/design.md, "Kvittosidorna, ny
          form"). Ta bort ar i accent-mork, aldrig orange. */}
      <div data-atgarder="">
      <Kort className="divide-y divide-linje">
        <button type="button" onClick={onAndra} className={ATGARD_KLASS}>
          Ändra uppgifterna
        </button>
        <Link href={`/kostnad/${kostnadId}/dela`} className={ATGARD_KLASS}>
          Dela upp kvittot
        </Link>
        <RaknaInteMed
          kostnadId={kostnadId}
          raknasInte={raknasInte}
          forsvinnerMed={varden.forsvinnerMed}
          delas={varden.delas}
          knappKlass={ATGARD_KLASS}
        />
        {bekraftaRadera ? (
          <div className="p-4">
            <RaderaKvittoFraga
              kostnadId={kostnadId}
              forsvinnerMed={varden.forsvinnerMed}
              action={raderaAction}
              onSubmit={hanteraRaderaSubmit}
              raderar={raderar}
              fel={radera.fel}
              onAvbryt={() => setBekraftaRadera(false)}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setBekraftaRadera(true)}
            className={`${ATGARD_KLASS} text-accent-mork`}
          >
            Ta bort kvittot
          </button>
        )}
      </Kort>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Andringslaget: allt som gar att andra – belopp, datum, leverantor,
// anteckning, betaldatum, ROT och privatbeloppet, i ETT enda formular
// (bilagorna hanteras av <Bilagor> hos foraldern, som redan ligger utanfor
// bade lasläget och andringslaget).
// ---------------------------------------------------------------------------

export function RedigeraVy({
  kostnadId,
  bilageredigering,
  projekt,
  sorteras,
  varden,
  innehav,
  kopeskilling,
  privatDel,
  onAvbryt,
  onSparat,
}: {
  kostnadId: string;
  /** Bilagornas editor (Bilagor redigerbar), renderad av KvittoKort. Ett
   *  eget element in, sa att lagret inte kraver en router for att visas. */
  bilageredigering: ReactNode;
  projekt: Projektval[];
  sorteras: boolean;
  varden: RedigeraVarden;
  innehav: Innehavsgranser;
  /** Bostadens kopeskilling i oren, null nar den inte ar angiven. */
  kopeskilling: number | null;
  privatDel: { forvalt: string } | null;
  onAvbryt: () => void;
  onSparat: () => void;
}) {
  const [resultat, spara, sparar] = useActionState(redigeraKostnad, START);
  // Belopp, projektkoppling och privatbelopp hor ihop som EN grupp som
  // antingen ar hela redigerbar har eller hela last – samma villkor som
  // redigeraKostnad (se privatDel ovan).
  const beloppsgruppRedigerbar = privatDel !== null;
  useNarKlar(sparar, Boolean(resultat.fel), (fel) => {
    if (!fel) onSparat();
  });

  // En avvisning som galler ett falt star vid faltet, med role="alert",
  // aria-invalid och aria-describedby, och fokus flyttas dit (docs/design.md,
  // "När ett formulär vägrar"). Tidigare stod ROT-meningen ovanfor
  // Spara-knappen, nara tusen pixlar fran faltet, och faltet visade bara en
  // ram utan ord. Den gemensamma useFormularfel (src/lib/formularfel-klient.ts)
  // – inga falt provas i forvag, servern sager vilket falt felet galler.
  // Meningen doljs nar anvandaren andrar faltet; nasta svar visar den igen.
  const {
    formRef,
    hanteraSubmit: hanteraSparaSubmit,
    felFor,
    markering,
    formularfel,
    rensa,
  } = useFormularfel<NonNullable<KostnadRedigeraResultat["falt"]>>({
    pagar: sparar,
    resultat,
  });

  const [totalbelopp, setTotalbelopp] = useState(() =>
    formateraBeloppInmatning(varden.totalbelopp),
  );

  // Ett belopp over kopeskillingen: fragan galler ett ANDRAT belopp, inte det
  // som redan var sparat (docs/design.md, "Frågan om ett belopp över
  // köpeskillingen").
  const beloppBekraftatRef = useRef<number | null>(oreFranKronor(varden.totalbelopp));
  const [visaKopeskillingsfraga, setVisaKopeskillingsfraga] = useState(false);

  // "Vad gällde det?" – samma falt som i inmatningen, sparas i anteckning.
  const [anteckning, setAnteckning] = useState(varden.anteckning);

  // ROT-raden "Drogs ROT av på fakturan?" (docs/design.md, "ROT-avdrag"). Ett
  // enda falt, ROT-beloppet i kronor. Oppen fran start nar den redan har ett
  // varde, annars hopfalld. Far lamnas tom.
  const [rotOppen, setRotOppen] = useState(varden.rotUtnyttjat !== "");
  const [rotUtnyttjat, setRotUtnyttjat] = useState(() =>
    formateraBeloppInmatning(varden.rotUtnyttjat),
  );

  // Kvittodatum utanfor innehavet (docs/design.md): notisen provar
  // dokumentdatumet, inte betaldatumet – DatumFalt ar annars okontrollerad
  // har (submits via sitt eget dolda falt), sa vi haller ett eget spar av
  // vardet bara for notisen.
  const [dokumentdatum, setDokumentdatum] = useState(varden.dokumentdatum);

  // Privatfaltet – ett vanligt falt i SAMMA formular (docs/design.md, "Ett
  // kvitto ar en skarm, inte tva"). Tomt nar inget av kvittot ar privat.
  const [privatbelopp, setPrivatbelopp] = useState(() =>
    formateraBeloppInmatning(privatDel?.forvalt ?? ""),
  );
  // Ja/Nej-fragorna (docs/design.md, "Kvittosidorna, ny form"): Nej forvalt,
  // Ja nar faltet redan har ett varde. Ett fel vid faltet haller det oppet.
  const [privatJa, setPrivatJa] = useState(() => (privatDel?.forvalt ?? "") !== "");

  // Lagret ligger over sidan: sidan bakom scrollar inte medan det ar oppet,
  // och Escape gor samma sak som Avbryt.
  useEffect(() => {
    const tidigare = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function pahandelse(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector("[data-helskarm]")) onAvbryt();
    }
    document.addEventListener("keydown", pahandelse);
    return () => {
      document.body.style.overflow = tidigare;
      document.removeEventListener("keydown", pahandelse);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    // Ett lager over hela skarmen, med egen scroll (docs/design.md,
    // "Kvittosidorna, ny form"): topprad med Avbryt och titeln, ingen
    // flikrad, och Spara fast i foten. Samma sida – ingen navigering.
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="andra-kvittot-titel"
      data-andringslage=""
      className="fixed inset-0 z-40 overflow-y-auto bg-yta-bas"
    >
      <Topprad
        titel="Ändra kvittot"
        titelId="andra-kvittot-titel"
        avbryt={
          <button type="button" onClick={onAvbryt} disabled={sparar} className={AVBRYT_KLASS}>
            Avbryt
          </button>
        }
      />
      <ToppradInnehall>
      <Kort>
      {/* Bilagorna hanteras har, som forut: lagg till och ta bort. */}
      {bilageredigering}
      {/* Skickas fran onSubmit, inte via action-propen: React nollstaller
          annars formularet till startvardena nar servern avvisar, och det hon
          skrev forsvinner (src/lib/skicka-utan-nollstallning.ts). */}
      <form
        ref={formRef}
        id="andra-kvittot"
        onSubmit={(e) => {
          // Fore hanteraSparaSubmit, som laser mot dubbel inskickning.
          if (
            beloppsgruppRedigerbar &&
            overKopeskillingen({
              belopp: oreFranKronor(totalbelopp),
              kopeskilling,
              bekraftat: beloppBekraftatRef.current,
            }) &&
            totalbeloppetsFel(oreFranKronor(totalbelopp)) === null
          ) {
            e.preventDefault();
            setVisaKopeskillingsfraga(true);
            return;
          }
          hanteraSparaSubmit(e);
          skickaUtanNollstallning(e, spara);
        }}
        className="flex flex-col gap-5 border-t border-linje p-5"
      >
        <input type="hidden" name="kostnad_id" value={kostnadId} />

        {beloppsgruppRedigerbar ? (
          <Falt
            etikett="Totalbelopp"
            obligatoriskt
            hjalp={totalbeloppHjalptext(rotUtnyttjat)}
            fel={felFor("totalbelopp")}
          >
            <BeloppFalt
              name="totalbelopp"
              required
              {...markering("totalbelopp")}
              value={totalbelopp}
              onValueChange={(v) => {
                setTotalbelopp(v);
                rensa();
              }}
              className={INPUT_KLASS}
              placeholder="0,00"
            />
          </Falt>
        ) : (
          <div>
            <span className="mb-1.5 block font-granssnitt text-sm text-text-sekundar">
              Totalbelopp
            </span>
            <p className="font-rubrik text-base tabular-nums text-text-primar">
              {formateraKronor(varden.totalbeloppVisning)}
            </p>
          </div>
        )}

        {/* "Drogs ROT av på fakturan?" – ett enda fält, etiketterat
            "ROT-avdrag", ROT-beloppet i kronor (docs/design.md, "ROT-avdrag").
            Knapp med chevron, öppen från start när fältet redan har ett
            värde. */}
        <JaNejSektion
          etikett={AVDRAG_FRAGA}
          ja={rotOppen || felFor("rot_utnyttjat") !== undefined}
          onSvar={(ja) => {
            setRotOppen(ja);
            rensa();
          }}
        >
          <Falt
            etikett={AVDRAG_ETIKETT}
            hjalp="Beloppet står på fakturan som det avdrag som redan dragits av. Anges i kronor, inte procent."
            fel={felFor("rot_utnyttjat")}
          >
            <BeloppFalt
              name="rot_utnyttjat"
              {...markering("rot_utnyttjat")}
              value={rotUtnyttjat}
              onValueChange={(v) => {
                setRotUtnyttjat(v);
                rensa();
              }}
              className={INPUT_KLASS}
              placeholder="0,00"
            />
          </Falt>
        </JaNejSektion>

        {/* Samma namn och hjalptext som i formularet (docs/design.md,
            "Fältet heter Kvittots datum överallt"). */}
        <Falt etikett={KVITTODATUM_ETIKETT} obligatoriskt hjalp={KVITTODATUM_HJALPTEXT}>
          <DatumFalt
            name="dokumentdatum"
            defaultValue={varden.dokumentdatum}
            tidigtFelmeddelande={fortidigtDatumFel("Datum")}
            fel={felFor("dokumentdatum")}
            onChange={(iso) => {
              setDokumentdatum(iso);
              rensa();
            }}
          />
        </Falt>
        <KvittodatumNotis datum={dokumentdatum} notis={kvittodatumNotis(dokumentdatum, innehav)} />

        <Falt etikett="Leverantör" obligatoriskt fel={felFor("leverantor")}>
          <input
            type="text"
            name="leverantor"
            required
            {...markering("leverantor")}
            onChange={rensa}
            defaultValue={varden.leverantor}
            className={INPUT_KLASS}
            placeholder="t.ex. Bygghandeln Bromma"
          />
        </Falt>

        {/* "Vad gällde det?" – samma etikett, hjalptext och placeholder som i
            inmatningen (produktspec 4.7: bar bevisningen nar kvitto saknas,
            och ar fragetradets forval for atgardens namn). */}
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

        {/* Projektkopplingen visas bara nar bostaden har minst ett projekt
            (docs/design.md, "Ett kvitto ar en skarm, inte tva"): en rullista
            vars enda alternativ ar "– inget arbete –" gar inte att anvanda
            och star bara i vagen for den som vill ratta ett belopp. Finns
            inga projekt visas INGEN rullista alls – inte ens ett meddelande
            i dess stalle. */}
        {/* Utan ett deklarationsforslag pa gang visas inget arbete, och
            kopplingen som redan finns skickas med orord. */}
        {beloppsgruppRedigerbar && !sorteras && varden.projektId !== "" ? (
          <input type="hidden" name="projekt_id" value={varden.projektId} />
        ) : null}
        {beloppsgruppRedigerbar && sorteras && projekt.length > 0 ? (
          <Falt etikett="Arbete" fel={felFor("projekt_id")}>
            <select
              name="projekt_id"
              {...markering("projekt_id")}
              onChange={rensa}
              defaultValue={varden.projektId}
              className={INPUT_KLASS}
            >
              <option value="">– inte sorterat –</option>
              <Projektalternativ projekt={projekt} />
            </select>
          </Falt>
        ) : null}

        {!beloppsgruppRedigerbar ? (
          <Meddelanderuta>
            Det här kvittot är uppdelat på flera rader. Leverantör och datum
            ändrar du här. Belopp och projektkoppling ligger på raderna –{" "}
            <Link
              href={`/kostnad/${kostnadId}/dela`}
              className="underline hover:text-accent-mork"
            >
              dela upp kvittot
            </Link>{" "}
            för att ändra dem.
          </Meddelanderuta>
        ) : null}

        {/* Privatfragan – ett vanligt falt bland de andra i SAMMA formular,
            inte en utfallbar sektion och inte en egen sparning
            (docs/design.md, "Ett kvitto ar en skarm, inte tva"). Formular far
            inte nastlas, sa den maste ligga har och inte i ett eget <form> –
            redigeraKostnad tar emot bade detta falt och de ovriga och gor
            bagge skrivningarna (inklusive omskrivningen av kostnadsraderna) i
            SAMMA anrop. Visas bara nar enkelPrivatUppdelning kanner igen
            radernas form; ett genuint flerprojektfall lanker i stallet till
            uppdelningsvyn (nedan, utanfor formuläret). */}
        {privatDel ? (
          <JaNejSektion
            etikett="Var något på kvittot privat?"
            ja={privatJa || felFor("privatbelopp") !== undefined}
            onSvar={(ja) => {
              setPrivatJa(ja);
              rensa();
            }}
          >
          <Falt
            etikett="Privat del"
            hjalp={PRIVAT_DEL_HJALPTEXT}
            fel={felFor("privatbelopp")}
          >
            <BeloppFalt
              name="privatbelopp"
              {...markering("privatbelopp")}
              value={privatbelopp}
              onValueChange={(v) => {
                setPrivatbelopp(v);
                rensa();
              }}
              className={INPUT_KLASS}
              placeholder="t.ex. 400"
            />
          </Falt>
          </JaNejSektion>
        ) : null}

        {/* Bara ett fel som inte hor till nagot falt star har – ovriga star
            vid sitt falt. */}
        {formularfel ? (
          <p
            role="alert"
            tabIndex={-1}
            {...{ [FORMULARFEL_ATTRIBUT]: "" }}
            className="font-granssnitt text-sm text-accent outline-none"
          >
            {formularfel}
          </p>
        ) : null}

      </form>

      {/* Ett genuint flerprojektfall har ingen kanonisk uppdelning for
          privatfaltet ovan att kanna igen – enda vagen att markera nagot som
          privat da ar uppdelningsvyn. Ren navigering, ingen <form>. */}
      {!privatDel ? (
        <div className="border-t border-linje p-4">
          <Link
            href={`/kostnad/${kostnadId}/dela`}
            className={SEKUNDARKNAPP_KLASS}
          >
            Var något på kvittot privat?
          </Link>
        </div>
      ) : null}
      </Kort>
      </ToppradInnehall>

      {/* Spara fast i foten, synlig hela tiden – skarmens enda orange. */}
      <FastFot>
        <button type="submit" form="andra-kvittot" disabled={sparar} className={PRIMARKNAPP_KLASS}>
          {sparar ? "Sparar…" : "Spara ändringarna"}
        </button>
      </FastFot>
      {visaKopeskillingsfraga && kopeskilling !== null ? (
        <Kopeskillingsfraga
          belopp={oreFranKronor(totalbelopp) ?? 0}
          kopeskilling={kopeskilling}
          onAndra={() => {
            setVisaKopeskillingsfraga(false);
            formRef.current?.querySelector<HTMLInputElement>('input[name="totalbelopp"]')?.focus();
          }}
          onStammer={() => {
            beloppBekraftatRef.current = oreFranKronor(totalbelopp);
            setVisaKopeskillingsfraga(false);
            formRef.current?.requestSubmit();
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Fragan innan kvittot raderas, med alla sina bilagor – den mest forstorande
 * handlingen i appen. Appens enda form for en bekraftelse (src/components/
 * bekraftelsefraga.tsx). Exporterad sa att den gar att rendera i tester
 * (tester/bekraftelserutor.test.ts).
 */
export function RaderaKvittoFraga({
  kostnadId,
  forsvinnerMed = [],
  action,
  onSubmit,
  raderar,
  fel,
  onAvbryt,
}: {
  kostnadId: string;
  /** Arbeten dar kvittot ar det enda (src/lib/tomma-arbeten.ts). */
  forsvinnerMed?: string[];
  action: (formData: FormData) => void;
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  raderar: boolean;
  fel?: string;
  onAvbryt: () => void;
}) {
  return (
    <Bekraftelsefraga
      id="bekrafta-kvitto-text"
      fraga={raderaKvittoFraga(forsvinnerMed)}
      fel={fel}
      form={{
        action,
        onSubmit,
        dolda: <input type="hidden" name="kostnad_id" value={kostnadId} />,
      }}
      bekrafta={{
        text: raderar ? "Tar bort…" : "Ja, ta bort kvittot",
        submit: true,
        disabled: raderar,
      }}
      avbryt={{ text: "Avbryt", onClick: onAvbryt }}
    />
  );
}
