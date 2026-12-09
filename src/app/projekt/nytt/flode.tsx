"use client";

// Projektflodet (docs/design.md, "Att skapa ett projekt"): tre steg i ett
// formular – vad gjorde du och vilken del av bostaden, fragetradet, vilka
// kvitton som horde hit – och ett enda sparande sist (skapaProjekt), som
// leder till projektlistan. Fragorna ar
// fragetradets egna komponenter (src/app/projekt/fragetradet.tsx), samma som
// genomgangens fas 2 och redigeringen, sa att de stalls ordagrant likadant.
//
// Tillstandet mellan stegen (CLAUDE.md, "Tillståndet mellan två steg"): det
// finns bara har. Ingenting skrivs till databasen forran Spara, sa ett
// halvfardigt projekt – utan namn, utan svar – kan inte dyka upp i
// projektlistan, pa kvittots sida, i valen "Koppla till projekt" eller i
// Återstår. Det som skrivits ligger kvar i webblasaren som ett utkast
// (localStorage, per bostad), och den som gar darifran och kommer tillbaka
// hamnar dar hon var. Utkastet ar en bekvamlighet, inte ett sparat svar: det
// syns ingen annanstans, rakar det vara borta borjar flodet tomt, och det tas
// bort nar projektet sparats.
//
// Alla steg ar renderade hela tiden och bara det aktuella syns. Da skickas
// varje stegs falt med i samma formular, och ett fel som servern hittar i
// ett tidigare steg gar att visa vid sin fraga: flodet byter till det steget
// och fokus flyttas dit (docs/design.md, "När ett formulär vägrar").

import { useRouter } from "next/navigation";
import { type KeyboardEvent, useActionState, useEffect, useState } from "react";
import { skapaProjekt, type SkapaProjektResultat } from "../actions";
import { BostadsdelFraga } from "../bostadsdel-fraga";
import { Projektsammanfattning } from "./sammanfattning";
import {
  Fragetradet,
  FragetradetDoldaFalt,
  MerkostnadFalt,
  NamnFalt,
  TOMMA_SVAR,
  fragetradetsValidering,
  type FragetradetUIState,
} from "../fragetradet";
import {
  Avdelningsrubrik,
  FALTFEL_KLASS,
  HJALPTEXT_KLASS,
  Meddelanderuta,
  PRIMARKNAPP_KLASS,
} from "@/components/skarm";
import { KvittoKryssLista, type ValbartKvitto } from "@/components/kvitto-kryssruta";
import { BOSTADSDELAR, type BostadsdelSvar } from "@/doman/bostadsdel";
import type { Upplatelseform } from "@/doman/typer";
import { FORMULARFEL_ATTRIBUT } from "@/lib/formularfel";
import { useFormularfel } from "@/lib/formularfel-klient";
import type { FragetradetFaltnamn } from "@/lib/fragetradet-formdata";
import { forsakringValidering, type ForsakringUIState } from "@/lib/forsakring-formdata";
import { ForsakringDoldaFalt, Forsakringsfragan } from "../forsakringsfragan";

const TOM_FORSAKRING: ForsakringUIState = { arende: "", text: "" };

const START: SkapaProjektResultat = {};

/** Antalet steg. Fast, oavsett gren – det ar stegen som raknas, inte
 *  fragorna, vars antal varierar (docs/design.md, "Ange aldrig hur många
 *  frågorna är"). */
export const ANTAL_STEG = 3;
type Steg = 1 | 2 | 3;

/** Steget dar varje fraga star – dit flodet gar nar svaret avvisas. */
const STEG_FOR_FALT: Record<FragetradetFaltnamn, Steg> = {
  namn: 1,
  byggde_nytt: 2,
  andrade_planlosning: 2,
  nytt_eller_bytt: 2,
  battre_eller_liknande: 2,
  // Merkostnaden stalls i kvittosteget, nar beloppet finns.
  merkostnad: 3,
  skick_forvarv: 2,
  // Forsakringsfragan stalls ocksa i kvittosteget, nar beloppet finns.
  forsakringsersattning: 3,
};

export type { ValbartKvitto };

// ---- Utkastet ---------------------------------------------------------------

interface Utkast {
  /** 2 sedan stegen blev tre (2026-11-19). Ett utkast utan den ar fran
   *  fyra steg, dar namnet och delen var var sitt. */
  version?: 2;
  steg: Steg;
  namn: string;
  bostadsdelar: BostadsdelSvar[];
  svar: FragetradetUIState;
  valda: string[];
  /** Forsakringsfragan (2026-12-09). Saknas i ett aldre utkast: obesvarad. */
  forsakring?: ForsakringUIState;
}

export function utkastNyckel(bostadId: string): string {
  return `kvittobo:nytt-projekt:${bostadId}`;
}

function arTomt(u: Omit<Utkast, "steg">): boolean {
  return (
    u.namn.trim() === "" &&
    u.bostadsdelar.length === 0 &&
    u.valda.length === 0 &&
    JSON.stringify(u.svar) === JSON.stringify(TOMMA_SVAR) &&
    (u.forsakring?.arende ?? "") === ""
  );
}

/** Laser utkastet, eller null. Ett utkast som inte gar att lasa – trasigt,
 *  fran en aldre form, eller en webblasare som vagrar – ar inget utkast. */
function lasUtkast(nyckel: string, kvittoIder: Set<string>): Utkast | null {
  try {
    const text = window.localStorage.getItem(nyckel);
    if (!text) return null;
    const u = JSON.parse(text) as Partial<Utkast>;
    // Ett utkast fran fyra steg: namnet (1) och delen (2) star nu pa samma
    // skarm, sa allt efter flyttar ett steg bakat.
    const sparat = Number(u.steg);
    const steg: Steg =
      u.version === 2
        ? [1, 2, 3].includes(sparat) ? (sparat as Steg) : 1
        : sparat === 3 ? 2 : sparat === 4 ? 3 : 1;
    const svar = { ...TOMMA_SVAR };
    for (const k of Object.keys(TOMMA_SVAR) as (keyof FragetradetUIState)[]) {
      const v = u.svar?.[k];
      // merkostnad ar alltid null i flodet (FragetradetUIState). Ett utkast
      // fran fore 2026-11-18 kan bara merkostnadText – en merkostnad, inte
      // svaret pa vad ett likvardigt byte hade kostat. Den lases inte: att
      // visa den i det vanda faltet vore ett annat tal.
      if (k === "merkostnad") continue;
      if (typeof v === "string") {
        (svar as Record<string, unknown>)[k] = v;
      }
    }
    return {
      steg,
      namn: typeof u.namn === "string" ? u.namn : "",
      bostadsdelar: Array.isArray(u.bostadsdelar)
        ? u.bostadsdelar.filter((d): d is BostadsdelSvar =>
            BOSTADSDELAR.includes(d?.del) && (d.fritext === null || typeof d.fritext === "string"),
          )
        : [],
      svar,
      // Ett kvitto som hunnit kopplas nagon annanstans finns inte langre i
      // listan och ska inte heller skickas.
      valda: Array.isArray(u.valda) ? u.valda.filter((id) => kvittoIder.has(id)) : [],
      forsakring:
        u.forsakring && ["", "ja", "nej"].includes(u.forsakring.arende) && typeof u.forsakring.text === "string"
          ? { arende: u.forsakring.arende, text: u.forsakring.text }
          : TOM_FORSAKRING,
    };
  } catch {
    return null;
  }
}

function sparaUtkast(nyckel: string, u: Utkast): void {
  try {
    // Ett tomt utkast finns inte – samma regel som for kvitton.
    if (arTomt(u)) window.localStorage.removeItem(nyckel);
    else window.localStorage.setItem(nyckel, JSON.stringify(u));
  } catch {
    // Utan lagring blir flodet som utan utkast: det som skrivits finns kvar
    // tills sidan lamnas.
  }
}

function glomUtkast(nyckel: string): void {
  try {
    window.localStorage.removeItem(nyckel);
  } catch {
    // Se ovan.
  }
}

// ---- Flodet -----------------------------------------------------------------

const TEXTLANK_KLASS =
  "text-center font-granssnitt text-sm text-text-sekundar underline hover:text-text-primar";

export function NyttProjektFlode({
  bostadId,
  upplatelseform,
  kvitton,
  flerAgare,
}: {
  /** Fler an en medlem – se <Fragetradet>. */
  flerAgare: boolean;
  bostadId: string;
  /** Avgor vilka knappar bostadsdelsfragan visar – inget annat. */
  upplatelseform: Upplatelseform;
  /** Kvitton som annu inte hor till nagot projekt, i den ordning de visas. */
  kvitton: ValbartKvitto[];
}) {
  const router = useRouter();
  const nyckel = utkastNyckel(bostadId);
  const [resultat, action, pagar] = useActionState(skapaProjekt, START);
  const klar = resultat.skapat !== undefined;

  const [steg, setSteg] = useState<Steg>(1);
  const [namn, setNamn] = useState("");
  const [bostadsdelar, setBostadsdelar] = useState<BostadsdelSvar[]>([]);
  const [svar, setSvar] = useState<FragetradetUIState>(TOMMA_SVAR);
  const [valda, setValda] = useState<Set<string>>(new Set());
  const [forsakring, setForsakring] = useState<ForsakringUIState>(TOM_FORSAKRING);
  // Bostadsdelsfragan har sitt eget tillstand och laser sitt startvarde en
  // gang; ett aterlast utkast ger den en ny instans.
  const [instans, setInstans] = useState(0);
  const [utkastLast, setUtkastLast] = useState(false);
  // Flodet borjade pa ett sparat utkast. Da sager skarmen det och erbjuder
  // Börja om (docs/design.md, "Och ett utkast går alltid att kasta").
  const [franUtkast, setFranUtkast] = useState(false);

  const valdaKvitton = kvitton.filter((k) => valda.has(k.id));
  const valtBelopp = valdaKvitton.reduce((s, k) => s + k.bidrag, 0);
  // Bara for merkostnadsfragans lydelse – "fore ROT-avdraget" ar brus utan ROT.
  const valtHarRot = valdaKvitton.some((k) => k.rot);
  // Vad hon betalade for de valda, efter ROT – forsakringsfragans grans.
  const valtBetalt = Math.round(valdaKvitton.reduce((s, k) => s + k.betalt, 0));
  const visaForsakring = valtBetalt > 0;

  const { formRef, hanteraSubmit, visaFel, faltfel, formularfel, rensa } =
    useFormularfel<FragetradetFaltnamn>({
      pagar: pagar || klar,
      resultat,
      validera: (formData) => {
        const fel =
          fragetradetsValidering(valtBelopp, valtHarRot)(formData) ??
          (visaForsakring ? forsakringValidering(valtBetalt)(formData) : null);
        if (fel) setSteg(STEG_FOR_FALT[fel.falt]);
        return fel;
      },
    });

  // Utkastet lases efter forsta renderingen – localStorage finns inte pa
  // servern, och sidan ska se likadan ut dar som i webblasarens forsta bild.
  useEffect(() => {
    const u = lasUtkast(nyckel, new Set(kvitton.map((k) => k.id)));
    if (u) {
      setSteg(u.steg);
      setNamn(u.namn);
      setBostadsdelar(u.bostadsdelar);
      setSvar(u.svar);
      setValda(new Set(u.valda));
      setForsakring(u.forsakring ?? TOM_FORSAKRING);
      setInstans((n) => n + 1);
      setFranUtkast(!arTomt(u));
    }
    setUtkastLast(true);
    // Bara vid start: ett utkast som andras medan flodet ar oppet ar vart eget.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!utkastLast || klar) return;
    sparaUtkast(nyckel, { version: 2, steg, namn, bostadsdelar, svar, valda: [...valda], forsakring });
  }, [utkastLast, klar, nyckel, steg, namn, bostadsdelar, svar, valda, forsakring]);

  // Sparat: utkastet ar besvarat, och listan ar dit hon ska – inte
  // projektets sida, som hade visat sammanfattningen hon nyss last en gang
  // till (docs/design.md, "Och sparandet leder till projektlistan").
  useEffect(() => {
    if (!resultat.skapat) return;
    glomUtkast(nyckel);
    // Ett byte med obesvarade bostadsfragor leder till dem (CLAUDE.md,
    // Skickskalan, beslutat 2026-12-03); annars listan.
    router.replace(resultat.nasta ?? "/projekt");
  }, [resultat.skapat, resultat.nasta, nyckel, router]);

  // Ett fel fran servern i ett tidigare steg visas dar fragan star.
  useEffect(() => {
    if (resultat.falt) setSteg(STEG_FOR_FALT[resultat.falt]);
  }, [resultat]);

  // Varje nytt steg borjar overst (docs/design.md, "Varje nytt steg i ett
  // flerstegsflode borjar overst").
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [steg]);

  /** Nasta: steget provas med samma tolkning som servern, utom merkostnadens
   *  tak – det beror pa kvittona, som valjs sist, och provas vid Spara. */
  function vidare() {
    if (steg === 1 || steg === 2) {
      const fel = fragetradetsValidering(Number.POSITIVE_INFINITY, false)(
        new FormData(formRef.current!),
      );
      if (fel && STEG_FOR_FALT[fel.falt] <= steg) {
        setSteg(STEG_FOR_FALT[fel.falt]);
        visaFel(fel);
        return;
      }
    }
    rensa();
    setSteg((s) => Math.min(ANTAL_STEG, s + 1) as Steg);
  }

  function tillbaka() {
    rensa();
    setSteg((s) => Math.max(1, s - 1) as Steg);
  }

  // Enter i ett textfalt skickar annars hela formularet fran forsta steget.
  function hanteraTangent(e: KeyboardEvent<HTMLFormElement>) {
    if (
      e.key === "Enter" &&
      steg < ANTAL_STEG &&
      e.target instanceof HTMLInputElement
    ) {
      e.preventDefault();
      vidare();
    }
  }

  /** Kastar utkastet och borjar fran forsta steget med tomma falt. */
  function borjaOm() {
    glomUtkast(nyckel);
    setSteg(1);
    setNamn("");
    setBostadsdelar([]);
    setSvar(TOMMA_SVAR);
    setValda(new Set());
    setForsakring(TOM_FORSAKRING);
    setInstans((n) => n + 1);
    setFranUtkast(false);
    rensa();
  }

  function vaxla(id: string) {
    setValda((f) => {
      const ny = new Set(f);
      if (ny.has(id)) ny.delete(id);
      else ny.add(id);
      return ny;
    });
    rensa();
  }

  return (
    <form
      ref={formRef}
      action={action}
      onSubmit={(e) => {
        if (steg < ANTAL_STEG) {
          e.preventDefault();
          vidare();
          return;
        }
        hanteraSubmit(e);
      }}
      onKeyDown={hanteraTangent}
      noValidate
      className="flex flex-col"
    >
      <div className="border-b border-linje px-4 py-3">
        <Avdelningsrubrik>
          {steg} av {ANTAL_STEG}
        </Avdelningsrubrik>
      </div>

      <div className="flex flex-col gap-6 p-5">
        {franUtkast ? (
          <Meddelanderuta>Det här är ett utkast du började på tidigare.</Meddelanderuta>
        ) : null}

        {/* Namnet och delen pa samma skarm (docs/design.md, "Namnet och
            delen av bostaden står på samma skärm"): bada svarar pa vad hon
            gjorde, och var. Delen ar frivillig och star under namnet, sa att
            Nästa hoppar over den utan att hon forst trycker sig forbi den.
            hidden sitter pa ett eget skal: i Tailwind 3 vinner .flex over
            [hidden], och steget hade synts i alla steg. */}
        <div hidden={steg !== 1}>
          <div className="flex flex-col gap-6">
            <NamnFalt
              varde={namn}
              fel={faltfel?.falt === "namn" ? faltfel.fel : undefined}
              onChange={(v) => {
                setNamn(v);
                rensa();
              }}
            />
            {/* Ingen validering – den kan inte stoppa projektet. */}
            <BostadsdelFraga
              key={instans}
              upplatelseform={upplatelseform}
              initial={bostadsdelar}
              onAndring={setBostadsdelar}
            />
          </div>
        </div>

        {/* Fraga 2 och framat, med all grenning. Raden om hela beloppet visas
            inte: kvittona ar inte valda an, och beloppet finns inte. */}
        <div hidden={steg !== 2}>
          <Fragetradet
            varden={svar}
            fel={faltfel}
            // Merkostnaden behover ett belopp, och kvittona valjs i sista steget.
            merkostnadsfragan={undefined}
            flerAgare={flerAgare}
            onChange={(delvis) => {
              setSvar((s) => ({ ...s, ...delvis }));
              rensa();
            }}
          />
        </div>

        {/* Sammanfattningen ovanfor kvittona (docs/design.md, "Sista steget
            sammanfattar innan det sparar"): knappen under ar "Spara
            projektet", och det hon sparar ska sta ovanfor den. */}
        {steg === ANTAL_STEG ? (
          <Projektsammanfattning
            namn={namn}
            bostadsdelar={bostadsdelar}
            svar={svar}
            skickForvarv={svar.skickForvarv}
            flerAgare={flerAgare}
          />
        ) : null}

        <fieldset hidden={steg !== ANTAL_STEG} className="min-w-0">
          <legend className="font-rubrik text-lg text-text-primar">
            {namn.trim()
              ? `Vilka kvitton hörde till ”${namn.trim()}”?`
              : "Vilka kvitton hörde hit?"}
          </legend>
          {kvitton.length > 0 ? (
            <>
              <p className={`mt-1 ${HJALPTEXT_KLASS}`}>
                Kvitton som inte är helt kopplade. Du kan spara utan att välja
                något och koppla kvitton till projektet senare.
              </p>
              <KvittoKryssLista kvitton={kvitton} valda={valda} onVaxla={vaxla} />
            </>
          ) : (
            <p className={`mt-1 ${HJALPTEXT_KLASS}`}>
              Alla kvitton du lagt in hör redan till ett projekt. Spara, så kan
              du koppla kvitton hit när du lagt in dem.
            </p>
          )}
        </fieldset>

        {/* Merkostnaden, fraga 5:s foljd, stalls bara nar de valda kvittona
            har ett belopp att vaga den mot. Utan skjuts den upp, och
            projektet bar en upplysning tills ett kvitto kopplats
            (docs/design.md, "Att skapa ett projekt"). */}
        {steg === ANTAL_STEG && svar.battreEllerLiknande === "battre" && valtBelopp > 0 ? (
          <MerkostnadFalt
            varde={svar.likvardigtText}
            fel={faltfel?.falt === "merkostnad" ? faltfel.fel : undefined}
            belopp={valtBelopp}
            harRot={valtHarRot}
            onChange={(delvis) => {
              setSvar((s) => ({ ...s, ...delvis }));
              rensa();
            }}
          />
        ) : null}

        {/* Forsakringsfragan, sist, under kvittona och merkostnaden – bara
            nar de valda kvittona har nagot hon betalat (docs/design.md,
            "Försäkringsärendet"). Utan stalls den inte, och dess falt skickas
            inte: projektet far fragan i Frågorna nar det fatt ett belopp. */}
        {steg === ANTAL_STEG && visaForsakring ? (
          <Forsakringsfragan
            varde={forsakring}
            betalt={valtBetalt}
            fel={faltfel?.falt === "forsakringsersattning" ? faltfel.fel : undefined}
            onChange={(nytt) => {
              setForsakring(nytt);
              rensa();
            }}
          />
        ) : null}
        {visaForsakring ? <ForsakringDoldaFalt varde={forsakring} /> : null}

        <input type="hidden" name="namn" value={namn} />
        <FragetradetDoldaFalt svar={svar} />
        {/* Fraga 8 stalls inte i flodet (docs/design.md, "Hur vet du det?"
            hör inte till flödet). Ett utkast fran fore flytten kan bara ett
            svar, och det skickas med – ingen ska tappa det hon skrivit. */}
        {svar.motivering.trim() ? (
          <input type="hidden" name="motivering" value={svar.motivering} />
        ) : null}
        {[...valda].map((id) => (
          <input key={id} type="hidden" name="kostnad_ider" value={id} />
        ))}

        {formularfel ? (
          <p
            role="alert"
            tabIndex={-1}
            {...{ [FORMULARFEL_ATTRIBUT]: "" }}
            className={`${FALTFEL_KLASS} outline-none`}
          >
            {formularfel}
          </p>
        ) : null}

        {/* Nasta och Spara ar tva olika knappar, och nycklarna gor att React
            aldrig ateranvander den ena som den andra. Utan dem stod de pa
            samma plats i tradet, och React bytte bara type pa samma <button>:
            vid ett riktigt klick pa Nasta i fragesteget hann uppdateringen
            till kvittosteget koras fore knappens standardhandling, knappen var da redan
            type="submit", och formularet skickades – projektet sparades utan
            att kvittosteget visats. Uppmatt i produktionen 2026-11-16;
            framkallat i tester/projekt-nytt-steg4-webblasare.test.ts. */}
        {steg < ANTAL_STEG ? (
          <button key="nasta" type="button" onClick={vidare} className={PRIMARKNAPP_KLASS}>
            Nästa
          </button>
        ) : (
          <button key="spara" type="submit" disabled={pagar || klar} className={PRIMARKNAPP_KLASS}>
            {pagar || klar ? "Sparar…" : "Spara projektet"}
          </button>
        )}

        {steg > 1 ? (
          <button type="button" onClick={tillbaka} className={TEXTLANK_KLASS}>
            Tillbaka
          </button>
        ) : null}

        {/* Tva sorters kontroller, inte tre (docs/design.md, "Ett flöde har
            två sorters kontroller"): Nasta med Tillbaka under for att rora
            sig i flodet, tillbakalanken i huvudet for att lamna det. Ingen
            "Fortsätt senare" – utkastet sparas hur hon an lamnar sidan, och
            beskedet far hon nar hon kommer tillbaka. Borja om star kvar:
            ett utkast ska alltid ga att kasta. */}
        {franUtkast ? (
          <button type="button" onClick={borjaOm} className={TEXTLANK_KLASS}>
            Börja om
          </button>
        ) : null}

        {/* Friskrivningen star inte har sedan 2026-11-22 (docs/design.md,
            "Friskrivningen står inte i frågeträdet") – den bor pa exportvyn.
            I stallet en dampad rad om varfor fragorna stalls, en gang och i
            forsta steget: fragan uppstar nar fragorna borjar, och flodet ar
            linjart. Lydelsen vaktas av tester/projekt-nytt-flode.test.ts. */}
        {steg === 1 ? (
          <div className="border-t border-linje pt-4">
            <p className="font-granssnitt text-sm text-text-sekundar">
              Frågorna följer Skatteverkets regler för vad som får dras av när du säljer.
            </p>
          </div>
        ) : null}
      </div>
    </form>
  );
}
