"use client";

// Svaren for de valda kvittona (designforslaget "Hela resan", D5–D7): samma
// fragetrad som projektflodet, en fraga per skarm, sedan merkostnaden och
// forsakringen och vilken hog svaren leder till. Inget namn fragas – namnet
// satts ur kvittona (src/lib/hogar.ts). Nar nagot byttes ut kommer efter
// skicket ett frivilligt steg, "Vad rörde arbetet?" (forslag A, valt av
// Kristoffer 2026-12-26): svaret ordnar fragan om samma del vid
// forsaljningen och paverkar ingen berakning. Det som
// sparas ar ett projekt, med samma tolkning och samma transaktion som
// projektflodet (laggIHog), sa talen blir desamma.
//
// Tillbakalanken leder till listan; ingenting ar sparat i databasen forran hon
// trycker Spara, och listan har kvar kvittona. Det hon besvarat ligger
// kvar i webblasaren som ett utkast (src/lib/hogens-utkast.ts) och gar att
// kasta med Börja om. "Tillbaka" gar en fraga bakat.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { laggIHog, raknaInteMedKvittona, type RaknasInteResultat } from "../actions";
import type { SkapaProjektResultat } from "@/app/projekt/actions";
import {
  Fraga,
  FragetradetDoldaFalt,
  Kortval,
  MerkostnadFalt,
  TOMMA_SVAR,
  fragetradetsFragor,
  fragetradetsValidering,
  type FragetradetUIState,
} from "@/app/projekt/fragetradet";
import { ForsakringDoldaFalt, Forsakringsfragan } from "@/app/projekt/forsakringsfragan";
import { BostadsdelFraga } from "@/app/projekt/bostadsdel-fraga";
import type { BostadsdelSvar } from "@/doman/bostadsdel";
import {
  SammaDelDoldaFalt,
  SammaDelISorteringen,
  TOMT_SAMMA_DEL_SVAR,
  type SammaDelSvarUI,
  type SorteringensKandidatVy,
} from "./samma-del-i-sorteringen";
import type { Upplatelseform } from "@/doman/typer";
import { FALTFEL_KLASS, INPUT_KLASS, Meddelanderuta, PRIMARKNAPP_KLASS, SEKUNDARKNAPP_KLASS } from "@/components/skarm";
import type { ValbartKvitto } from "@/components/kvitto-kryssruta";
import { atgardFranSvar, type Kopstillfalle } from "@/doman/fragetradet";

/** Steget om vad arbetet rorde finns bara nar nagot byttes ut – det ar bara
 *  da arbetet har en reparationsdel som fragan om samma del kan galla. */
function harDelsteg(s: FragetradetUIState): boolean {
  return atgardFranSvar(s)?.atgardstyp === "utbytt";
}
import { ARBETET_KOMMER_ATT_HETA, BYT_NAMN, HOGARNAS_ADRESS, HOGENS_NAMN, hogFor } from "@/lib/hogar";
import { DELA_UPP_LANK } from "@/lib/dela-upp";
import { formateraKronor } from "@/lib/format";
import { sorteringensPrivatRad } from "@/lib/kvittolista";
import { FORMULARFEL_ATTRIBUT } from "@/lib/formularfel";
import { useFormularfel } from "@/lib/formularfel-klient";
import type { FragetradetFaltnamn } from "@/lib/fragetradet-formdata";
import { forsakringValidering, type ForsakringUIState } from "@/lib/forsakring-formdata";
import { FORDROJNING_MS } from "@/lib/fordrojning";
import {
  TOM_FORSAKRING,
  glomHogensUtkast,
  hogensUtkastNyckel,
  lasHogensUtkast,
  sparaHogensUtkast,
} from "@/lib/hogens-utkast";
import { raknaInteMedHjalp, raknaInteMedText } from "@/lib/deklaration-text";

const START: SkapaProjektResultat = {};
const START_INTE: RaknasInteResultat = {};
const TEXTLANK_KLASS =
  "min-h-[44px] font-granssnitt text-base text-text-primar underline underline-offset-2 hover:text-text-sekundar";
const STEGKORT_KLASS = "flex flex-col gap-6 rounded-xl border border-linje bg-yta-upphojd p-5";

export function HogFlode({
  kvitton,
  kop,
  hogarna = HOGARNAS_ADRESS,
  namnForslag,
  upplatelseform,
  sammaDel,
  delaUpp = null,
}: {
  /** Adressen till "Dela upp kvittot", nar hon svarar for ett enda kvitto. */
  delaUpp?: string | null;
  /** Fragan om samma del (./samma-del-i-sorteringen.tsx): de andra arbetena
   *  med en reparationsdel som hon ager nagot av, och de valda kvittonas
   *  senaste datum. Utan kandidater stalls fragan inte. */
  sammaDel?: { kandidater: SorteringensKandidatVy[]; nyttSenast: string | null };
  /** Vilka knappar fragan om vad arbetet rorde visar (bostadsdelarFor). */
  upplatelseform: Upplatelseform;
  /** Namnet arbetet far om hon inte byter det (src/lib/hogar.ts, namnForHog). */
  namnForslag: string;
  kvitton: ValbartKvitto[];
  /** Vilket kop skickfragan galler (CLAUDE.md, "Skicket när var och en köpte"). */
  kop: Kopstillfalle;
  /** De hogar hon kom fran: slutforsaljningens eller en delforsaljnings
   *  (src/lib/hogar.ts). Stang och sparandet leder dit. */
  hogarna?: string;
}) {
  const router = useRouter();
  const [resultat, action, pagar] = useActionState(laggIHog, START);
  const [inte, inteAction, intePagar] = useActionState(raknaInteMedKvittona, START_INTE);
  const klar = resultat.skapat !== undefined || inte.klar === true;

  const [svar, setSvar] = useState<FragetradetUIState>(TOMMA_SVAR);
  const [forsakring, setForsakring] = useState<ForsakringUIState>(TOM_FORSAKRING);
  const [fragaNr, setFragaNr] = useState(0);
  const [sista, setSista] = useState(false);
  // Steget om vad arbetet rorde, mellan fragetradet och sista skarmen.
  const [delsteg, setDelsteg] = useState(false);
  const [delar, setDelar] = useState<BostadsdelSvar[]>([]);
  const [sammaDelSvar, setSammaDelSvar] = useState<SammaDelSvarUI>(TOMT_SAMMA_DEL_SVAR);
  const fragaSammaDel = (sammaDel?.kandidater.length ?? 0) > 0;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nyckel = hogensUtkastNyckel(kvitton.map((k) => k.id));
  const [utkastLast, setUtkastLast] = useState(false);
  // Flodet borjade pa ett sparat utkast. Da sager skarmen det och erbjuder
  // Börja om (docs/design.md, "Och ett utkast går alltid att kasta").
  const [franUtkast, setFranUtkast] = useState(false);

  const fragor = fragetradetsFragor(svar, kop);
  const nr = Math.min(fragaNr, fragor.length - 1);
  const aktuell = fragor[nr];
  const aktuellBesvarad = aktuell.alternativ.some((a) => a.vald);

  const belopp = kvitton.reduce((s, k) => s + k.bidrag, 0);
  const harRot = kvitton.some((k) => k.rot);
  // "Byt namn" oppnar faltet; tomt ar inget namn, och da sparas forslaget.
  const [byterNamn, setByterNamn] = useState(false);
  const [egetNamn, setEgetNamn] = useState(namnForslag);
  const privatRad = sorteringensPrivatRad(kvitton.reduce((s, k) => s + k.privat, 0));
  const betalt = Math.round(kvitton.reduce((s, k) => s + k.betalt, 0));
  const visaForsakring = betalt > 0;
  const atgard = atgardFranSvar(svar);

  const { formRef, hanteraSubmit, faltfel, formularfel, rensa } = useFormularfel<FragetradetFaltnamn>({
    pagar: pagar || klar,
    resultat,
    validera: (formData) => {
      const fel =
        fragetradetsValidering(belopp, harRot)(formData) ??
        (visaForsakring ? forsakringValidering(betalt)(formData) : null);
      if (fel) {
        const i = fragor.findIndex((f) => f.falt === fel.falt);
        if (i >= 0) {
          setSista(false);
          setDelsteg(false);
          setFragaNr(i);
        }
      }
      return fel;
    },
  });

  // Bara vid start: ett utkast som andras medan flodet ar oppet ar vart eget.
  useEffect(() => {
    const u = lasHogensUtkast(nyckel);
    if (u) {
      setSvar(u.svar);
      setForsakring(u.forsakring);
      setFragaNr(u.fragaNr);
      setSista(u.sista);
      setDelsteg(u.delsteg);
      setDelar(u.delar);
      setFranUtkast(true);
    }
    setUtkastLast(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Sparas vid varje andring, och pa nytt nar ett sandande kom tillbaka med
  // ett fel: utkastet glomdes nar hon skickade (nedan), och det hon svarat
  // ska finnas kvar om sparandet inte gick igenom.
  useEffect(() => {
    if (!utkastLast || klar) return;
    sparaHogensUtkast(nyckel, { svar, forsakring, fragaNr: nr, sista, delsteg, delar });
  }, [utkastLast, klar, nyckel, svar, forsakring, nr, sista, delsteg, delar, resultat, inte]);

  useEffect(() => {
    if (!resultat.skapat) return;
    glomHogensUtkast(nyckel);
    router.replace(resultat.nasta ?? hogarna);
  }, [resultat.skapat, resultat.nasta, router, hogarna, nyckel]);
  useEffect(() => {
    if (!inte.klar) return;
    glomHogensUtkast(nyckel);
    router.replace(hogarna);
  }, [inte.klar, router, hogarna, nyckel]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [nr, sista, delsteg]);
  useEffect(() => () => avbryt(), []);

  function avbryt() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }

  function framat(s: FragetradetUIState, fran: number) {
    avbryt();
    const lista = fragetradetsFragor(s, kop);
    if (fran + 1 < lista.length) setFragaNr(fran + 1);
    else if (harDelsteg(s)) setDelsteg(true);
    else setSista(true);
  }

  function svara(andring: Partial<FragetradetUIState>) {
    const nytt = { ...svar, ...andring };
    setSvar(nytt);
    rensa();
    avbryt();
    const fran = nr;
    timer.current = setTimeout(() => framat(nytt, fran), FORDROJNING_MS);
  }

  /** Kastar utkastet och borjar fran forsta fragan med tomma svar. */
  function borjaOm() {
    glomHogensUtkast(nyckel);
    avbryt();
    rensa();
    setSvar(TOMMA_SVAR);
    setForsakring(TOM_FORSAKRING);
    setFragaNr(0);
    setSista(false);
    setDelsteg(false);
    setDelar([]);
    setSammaDelSvar(TOMT_SAMMA_DEL_SVAR);
    setFranUtkast(false);
  }

  function tillbaka() {
    rensa();
    avbryt();
    if (sista && harDelsteg(svar)) {
      setSista(false);
      setDelsteg(true);
      return;
    }
    if (sista || delsteg) {
      setSista(false);
      setDelsteg(false);
      setFragaNr(Math.max(0, fragor.length - 1));
      return;
    }
    if (nr > 0) setFragaNr(nr - 1);
  }

  return (
    <>
        <form
          ref={formRef}
          action={action}
          onSubmit={(e) => {
            if (!sista) {
              e.preventDefault();
              return;
            }
            hanteraSubmit(e);
            // Utkastet glomms nar hon skickar, inte nar svaret kommer: ett
            // lyckat sparande kan leda bort fran sidan innan svaret nar hit
            // (sidan skickar vidare nar kvittona inte langre ar valbara), och
            // da glomdes det aldrig. Uppmatt i genomklickningen 2026-12-21.
            if (!e.defaultPrevented) glomHogensUtkast(nyckel);
          }}
          noValidate
          className="flex flex-col gap-5"
        >
          {franUtkast ? (
            <div data-utkast="">
              <Meddelanderuta>Det här är ett utkast du började på tidigare.</Meddelanderuta>
            </div>
          ) : null}

          {/* Beloppet ar det merkostnadsfragan och andringsarket raknar med:
              kvittona utan det som inte horde till bostaden, fore ROT. Skiljer
              det sig fran kvittona sager raden under varfor (docs/design.md,
              "Sortera kvittona", 2026-12-23; till dess kvittonas totalsumma). */}
          <div data-valda="">
            {/* Namnet som sparas, fran forsta fragan (docs/design.md,
                "Sortera kvittona", 2026-12-23; till dess "{forsta} och {n}
                till", och arbetet fick ett annat namn nar det sparades). */}
            <p className="font-granssnitt text-sm text-text-sekundar">{ARBETET_KOMMER_ATT_HETA}</p>
            {byterNamn ? (
              <input
                type="text"
                name="namn"
                aria-label={ARBETET_KOMMER_ATT_HETA}
                value={egetNamn}
                onChange={(e) => setEgetNamn(e.target.value)}
                autoFocus
                className={`mt-1 ${INPUT_KLASS}`}
                data-arbetets-namn-falt=""
              />
            ) : (
              <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
                <span className="break-words font-rubrik text-xl text-text-primar" data-arbetets-namn="">
                  {namnForslag}
                </span>
                <button
                  type="button"
                  onClick={() => setByterNamn(true)}
                  className="-my-3 inline-flex min-h-[44px] items-center font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar"
                >
                  {BYT_NAMN}
                </button>
              </p>
            )}
            <p className="mt-1 font-granssnitt text-sm text-text-sekundar" data-valda-antal="">
              {kvitton.length !== 1 ? `${kvitton.length} kvitton` : kvitton[0].id === kvitton[0].kostnadId ? "1 kvitto" : kvitton[0].underrad} ·{" "}
              {formateraKronor(belopp)}
            </p>
            {privatRad ? (
              <p className="font-granssnitt text-sm text-text-sekundar" data-valda-privat="">
                {privatRad}
              </p>
            ) : null}
          </div>

          {/* Steget om vad arbetet rorde. Det ligger kvar dolt pa sista
              skarmen, sa att svaret och dess dolda falt foljer med nar hon
              sparar; utan ett byte finns det inte, och da skickas ingenting.
              Det yttre skalet har ingen layoutklass, eftersom en sadan vinner
              over hidden (CLAUDE.md, "Ett dolt element är dolt först när
              appens riktiga CSS mäter det"). */}
          {harDelsteg(svar) ? (
            <div hidden={!delsteg || sista}>
              <div className={STEGKORT_KLASS} data-delsteg="">
                <BostadsdelFraga upplatelseform={upplatelseform} initial={delar} onAndring={setDelar} lage="steg" />
                {fragaSammaDel && sammaDel ? (
                  <SammaDelISorteringen
                    kandidater={sammaDel.kandidater}
                    nyttSenast={sammaDel.nyttSenast}
                    delar={delar}
                    varde={sammaDelSvar}
                    onAndring={(v) => {
                      setSammaDelSvar(v);
                      rensa();
                    }}
                  />
                ) : null}
              </div>
            </div>
          ) : null}

          {delsteg && !sista ? null : !sista ? (
            <div className={STEGKORT_KLASS} data-fragekort="">
              <Fraga
                key={aktuell.falt}
                stor
                hjalpBakomLank
                hjalpAlltid={aktuell.hjalpAlltid}
                rubrik={aktuell.rubrik}
                hjalp={aktuell.hjalp}
                fel={faltfel?.falt === aktuell.falt ? faltfel.fel : undefined}
              >
                {aktuell.alternativ.map((a) => (
                  <Kortval key={a.text} stor={aktuell.stora} vald={a.vald} text={a.text} onClick={() => svara(a.andring)} />
                ))}
              </Fraga>
            </div>
          ) : (
            <div className={STEGKORT_KLASS}>
              {svar.battreEllerLiknande === "battre" && atgard?.atgardstyp === "utbytt" ? (
                <MerkostnadFalt
                  varde={svar.likvardigtText}
                  fel={faltfel?.falt === "merkostnad" ? faltfel.fel : undefined}
                  belopp={belopp}
                  harRot={harRot}
                  onChange={(delvis) => {
                    setSvar((s) => ({ ...s, ...delvis }));
                    rensa();
                  }}
                />
              ) : null}
              {visaForsakring ? (
                <Forsakringsfragan
                  varde={forsakring}
                  betalt={betalt}
                  hjalpBakomLank
                  fel={faltfel?.falt === "forsakringsersattning" ? faltfel.fel : undefined}
                  onChange={(nytt) => {
                    setForsakring(nytt);
                    rensa();
                  }}
                />
              ) : null}
              {atgard ? (
                <p className="flex items-baseline justify-between gap-3 border-t border-linje pt-3 font-granssnitt text-sm text-text-sekundar" data-hamnar-i="">
                  <span>Sorteras under</span>
                  <span className="font-medium text-text-primar">{HOGENS_NAMN[hogFor(atgard)]}</span>
                </p>
              ) : null}
            </div>
          )}

          {visaForsakring ? <ForsakringDoldaFalt varde={forsakring} /> : null}
          <FragetradetDoldaFalt svar={svar} />
          {fragaSammaDel && harDelsteg(svar) ? <SammaDelDoldaFalt varde={sammaDelSvar} /> : null}
          {kvitton.map((k) => (
            <input key={k.id} type="hidden" name="kostnad_ider" value={k.id} />
          ))}
          <input type="hidden" name="hogarna" value={hogarna} />

          {formularfel ? (
            <p role="alert" tabIndex={-1} {...{ [FORMULARFEL_ATTRIBUT]: "" }} className={`${FALTFEL_KLASS} outline-none`}>
              {formularfel}
            </p>
          ) : null}

          {/* Andra vagen ut ur fragan: "Räkna inte med det", samma ord och
              hjalptext som pa kvittots sida och i deklarationen (docs/design.md,
              Kristoffer 2026-12-23; till dess "Det hör inte till bostaden").
              Ett eget formular, sa att fragetradets falt inte foljer med. */}
          {!sista && !delsteg && nr === 0 ? (
            <div className="flex flex-col items-start" data-rakna-inte-med="">
              <button
                type="submit"
                form="raknas-inte"
                disabled={intePagar || klar}
                className={`${TEXTLANK_KLASS} self-start`}
              >
                {raknaInteMedText(kvitton.length)}
              </button>
              <p className="font-granssnitt text-sm text-text-sekundar">{raknaInteMedHjalp(kvitton.length)}</p>
            </div>
          ) : null}
          {delaUpp && !sista && !delsteg && nr === 0 ? (
            <Link href={delaUpp} className={`${TEXTLANK_KLASS} inline-flex items-center self-start`} data-dela-upp="">
              {DELA_UPP_LANK}
            </Link>
          ) : null}
          {/* Börja om star kvar: ett utkast ska alltid ga att kasta. Den
              flyttar henne inte i flodet och ar ingen navigering
              (docs/design.md, "Och undantaget som inte är ett"). */}
          {franUtkast ? (
            <button type="button" onClick={borjaOm} className={`${TEXTLANK_KLASS} self-start`}>
              Börja om
            </button>
          ) : null}
          {inte.fel ? (
            <p role="alert" className={FALTFEL_KLASS}>
              {inte.fel}
            </p>
          ) : null}

          {/* I flodet, inte fast: flikraden star kvar i underkanten (docs/
              design.md, "Deklarationsförslaget"). */}
            <div className="flex gap-3" data-stegknappar="">
              {nr > 0 || sista || delsteg ? (
                <button key="tillbaka" type="button" onClick={tillbaka} className={`${SEKUNDARKNAPP_KLASS} flex-1`}>
                  Tillbaka
                </button>
              ) : null}
              {sista ? (
                <button key="spara" type="submit" disabled={pagar || klar} className={`${PRIMARKNAPP_KLASS} flex-1`}>
                  {pagar || klar ? "Sparar…" : "Spara"}
                </button>
              ) : delsteg ? (
                // Steget ar frivilligt: Nästa fungerar utan svar.
                <button
                  key="nasta-delsteg"
                  type="button"
                  onClick={() => {
                    rensa();
                    setSista(true);
                  }}
                  className={`${PRIMARKNAPP_KLASS} flex-1`}
                >
                  Nästa
                </button>
              ) : aktuellBesvarad ? (
                <button
                  key="nasta"
                  type="button"
                  onClick={() => {
                    rensa();
                    framat(svar, nr);
                  }}
                  className={`${PRIMARKNAPP_KLASS} flex-1`}
                >
                  Nästa
                </button>
              ) : null}
            </div>
        </form>
        <form id="raknas-inte" action={inteAction} onSubmit={() => glomHogensUtkast(nyckel)} hidden>
          {kvitton.map((k) => (
            <input key={k.id} type="hidden" name="kostnad_ider" value={k.id} />
          ))}
          <input type="hidden" name="hogarna" value={hogarna} />
        </form>
    </>
  );
}
