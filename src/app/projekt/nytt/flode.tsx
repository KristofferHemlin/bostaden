"use client";

// Projektflodet (docs/design.md, "Att skapa ett projekt" och "Projektsidorna,
// ny form"): tre steg i ett formular – vad gjorde du och vilken del av
// bostaden, fragetradet en fraga per skarm, vilka kvitton som horde hit – och
// ett enda sparande sist (skapaProjekt), som leder till projektlistan. En
// topprad med Avbryt och en stegindikator overst, knapparna fast i foten. Fragorna ar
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
// Stegens svar skickas alltid med i samma formular (namnet och fragetradet i
// dolda falt), och ett fel som servern hittar i ett tidigare steg gar att
// visa vid sin fraga: flodet byter till det steget och den fragan, och fokus
// flyttas dit (docs/design.md, "När ett formulär vägrar").

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, useActionState, useEffect, useRef, useState } from "react";
import { skapaProjekt, type SkapaProjektResultat } from "../actions";
import { BostadsdelFraga } from "../bostadsdel-fraga";
import { Projektsammanfattning } from "./sammanfattning";
import {
  Fraga,
  FragetradetDoldaFalt,
  Kortval,
  MerkostnadFalt,
  NamnFalt,
  TOMMA_SVAR,
  fragetradetsFragor,
  fragetradetsValidering,
  type Fragedef,
  type FragetradetUIState,
} from "../fragetradet";
import {
  FALTFEL_KLASS,
  HJALPTEXT_KLASS,
  Meddelanderuta,
  PRIMARKNAPP_KLASS,
  SEKUNDARKNAPP_KLASS,
} from "@/components/skarm";
import {
  AVBRYT_KLASS,
  FastFot,
  PROJEKTSTEGEN,
  Stegindikator,
  Topprad,
  ToppradInnehall,
} from "@/components/kvitto/topprad";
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

/** Kortet varje steg star i, som inmatningens formular. */
const STEGKORT_KLASS = "flex flex-col gap-6 rounded-xl border border-linje bg-yta-upphojd p-5";

/** Hur lange ett valt svar star markerat innan nasta fraga kommer
 *  (docs/design.md, "En valfråga går vidare av sig själv"). */
export const FORDROJNING_MS = 350;

/** Den forsta obesvarade fragan, eller den sista nar alla ar besvarade. */
function forstaObesvarade(fragor: Fragedef[]): number {
  const i = fragor.findIndex((f) => !f.alternativ.some((a) => a.vald));
  return i < 0 ? Math.max(0, fragor.length - 1) : i;
}

export function NyttProjektFlode({
  bostadId,
  upplatelseform,
  kvitton,
  flerAgare,
  forvalt = null,
  aterTill = null,
}: {
  /** Fler an en medlem – se <Fragetradet>. */
  flerAgare: boolean;
  /** Ett kvitto som ar valt fran borjan – fran deklarationens kvittofraga
   *  (CLAUDE.md, "Kvittona efter försäljningen"). Flodet borjar da utan
   *  utkast och sparar inget, sa att det utkast som finns ligger kvar. */
  forvalt?: string | null;
  /** Deklarationen eller kvittots sida, dit Avbryt och sparandet leder
   *  (src/lib/tillbaka.ts). */
  aterTill?: string | null;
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
  const [valda, setValda] = useState<Set<string>>(new Set(forvalt ? [forvalt] : []));
  const [forsakring, setForsakring] = useState<ForsakringUIState>(TOM_FORSAKRING);
  // Fragan som visas i steg 2 – en fraga per skarm.
  const [fragaNr, setFragaNr] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fragekortRef = useRef<HTMLDivElement>(null);
  // Bostadsdelsfragan har sitt eget tillstand och laser sitt startvarde en
  // gang; ett aterlast utkast ger den en ny instans.
  const [instans, setInstans] = useState(0);
  const [utkastLast, setUtkastLast] = useState(false);
  // Flodet borjade pa ett sparat utkast. Da sager skarmen det och erbjuder
  // Börja om (docs/design.md, "Och ett utkast går alltid att kasta").
  const [franUtkast, setFranUtkast] = useState(false);

  const fragor = fragetradetsFragor(svar, flerAgare);
  const nr = Math.min(fragaNr, fragor.length - 1);
  const aktuell = fragor[nr];
  const aktuellBesvarad = aktuell.alternativ.some((a) => a.vald);

  const valdaKvitton = kvitton.filter((k) => valda.has(k.id));
  const valtBelopp = valdaKvitton.reduce((s, k) => s + k.bidrag, 0);
  // Bara for merkostnadsfragans lydelse – "fore ROT-avdraget" ar brus utan ROT.
  const valtHarRot = valdaKvitton.some((k) => k.rot);
  // Vad hon betalade for de valda, efter ROT – forsakringsfragans grans.
  const valtBetalt = Math.round(valdaKvitton.reduce((s, k) => s + k.betalt, 0));
  const visaForsakring = valtBetalt > 0;

  /** Flodet till det steg – och i steg 2 den fraga – dar ett falt star. */
  function gaTillFalt(falt: FragetradetFaltnamn) {
    const s = STEG_FOR_FALT[falt];
    setSteg(s);
    if (s === 2) {
      const i = fragor.findIndex((f) => f.falt === falt);
      if (i >= 0) setFragaNr(i);
    }
  }

  const { formRef, hanteraSubmit, visaFel, faltfel, formularfel, rensa } =
    useFormularfel<FragetradetFaltnamn>({
      pagar: pagar || klar,
      resultat,
      validera: (formData) => {
        const fel =
          fragetradetsValidering(valtBelopp, valtHarRot)(formData) ??
          (visaForsakring ? forsakringValidering(valtBetalt)(formData) : null);
        if (fel) gaTillFalt(fel.falt);
        return fel;
      },
    });

  // Utkastet lases efter forsta renderingen – localStorage finns inte pa
  // servern, och sidan ska se likadan ut dar som i webblasarens forsta bild.
  useEffect(() => {
    if (forvalt) return;
    const u = lasUtkast(nyckel, new Set(kvitton.map((k) => k.id)));
    if (u) {
      setSteg(u.steg);
      setNamn(u.namn);
      setBostadsdelar(u.bostadsdelar);
      setSvar(u.svar);
      setFragaNr(forstaObesvarade(fragetradetsFragor(u.svar, flerAgare)));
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
    if (!utkastLast || klar || forvalt) return;
    sparaUtkast(nyckel, { version: 2, steg, namn, bostadsdelar, svar, valda: [...valda], forsakring });
  }, [utkastLast, klar, nyckel, steg, namn, bostadsdelar, svar, valda, forsakring]);

  // Sparat: utkastet ar besvarat, och listan ar dit hon ska – inte
  // projektets sida, som hade visat sammanfattningen hon nyss last en gang
  // till (docs/design.md, "Och sparandet leder till projektlistan").
  useEffect(() => {
    if (!resultat.skapat) return;
    if (!forvalt) glomUtkast(nyckel);
    // Ett byte med obesvarade bostadsfragor leder till dem (CLAUDE.md,
    // Skickskalan, beslutat 2026-12-03); annars listan.
    router.replace(resultat.nasta ?? "/projekt");
  }, [resultat.skapat, resultat.nasta, nyckel, router]);

  // Ett fel fran servern i ett tidigare steg visas dar fragan star.
  useEffect(() => {
    if (resultat.falt) gaTillFalt(resultat.falt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultat]);

  // Varje nytt steg borjar overst (docs/design.md, "Varje nytt steg i ett
  // flerstegsflode borjar overst").
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [steg]);

  // En ny fraga i steg 2 borjar ocksa overst, och fokus flyttas till den, sa
  // att den som lyssnar pa sidan hor att fragan bytts.
  const forstaFraga = useRef(true);
  useEffect(() => {
    if (steg !== 2) return;
    if (forstaFraga.current) {
      forstaFraga.current = false;
      return;
    }
    window.scrollTo(0, 0);
    fragekortRef.current?.focus({ preventScroll: true });
  }, [steg, nr]);

  // En vantande overgang hor till den fraga den startades fran.
  useEffect(() => () => avbrytOvergang(), []);
  function avbrytOvergang() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }

  /** Fran fraga `fran` med svaren `s`: nasta fraga, eller kvittosteget nar
   *  det inte finns fler. */
  function framat(s: FragetradetUIState, fran: number) {
    avbrytOvergang();
    const lista = fragetradetsFragor(s, flerAgare);
    if (fran + 1 < lista.length) {
      setFragaNr(fran + 1);
    } else {
      setSteg(3);
    }
  }

  /** Ett tryck pa ett svar: markeras, och efter ett kort ogonblick kommer
   *  nasta fraga (docs/design.md, "En valfråga går vidare av sig själv"). */
  function svara(andring: Partial<FragetradetUIState>) {
    const nytt = { ...svar, ...andring };
    setSvar(nytt);
    rensa();
    avbrytOvergang();
    const fran = nr;
    timer.current = setTimeout(() => framat(nytt, fran), FORDROJNING_MS);
  }

  /** Nasta: steg 1 provas med samma tolkning som servern. Steg 2 gar vidare
   *  fran en besvarad fraga utan att andra den. */
  function vidare() {
    if (steg === 1) {
      const fel = fragetradetsValidering(Number.POSITIVE_INFINITY, false)(
        new FormData(formRef.current!),
      );
      if (fel && STEG_FOR_FALT[fel.falt] === 1) {
        visaFel(fel);
        return;
      }
      rensa();
      setFragaNr(forstaObesvarade(fragor));
      setSteg(2);
      return;
    }
    if (steg === 2) {
      rensa();
      framat(svar, nr);
    }
  }

  function tillbaka() {
    rensa();
    avbrytOvergang();
    if (steg === 2 && nr > 0) {
      setFragaNr(nr - 1);
      return;
    }
    if (steg === 3) setFragaNr(Math.max(0, fragor.length - 1));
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
    avbrytOvergang();
    setSteg(1);
    setNamn("");
    setBostadsdelar([]);
    setSvar(TOMMA_SVAR);
    setFragaNr(0);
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

  // Fragor hon redan svarat pa, fore den som visas (docs/design.md, "Steg 2
  // ställer en fråga per skärm").
  const besvarade = fragor.slice(0, nr).flatMap((f, i) => {
    const valt = f.alternativ.find((a) => a.vald);
    return valt ? [{ i, kort: f.kort, svar: valt.kortSvar }] : [];
  });

  return (
    <>
      <Topprad
        titel="Berätta vad du gjort"
        // Avbryt leder dit flodet startades, som tillbakalanken gjorde. Det
        // som skrivits ligger kvar som utkast.
        avbryt={
          <Link href={aterTill ?? "/projekt"} className={AVBRYT_KLASS}>
            Avbryt
          </Link>
        }
        steg={<Stegindikator aktuellt={steg} steg={PROJEKTSTEGEN} />}
      />
      <ToppradInnehall>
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
          className="flex flex-col gap-5"
        >
          {franUtkast ? (
            <Meddelanderuta>Det här är ett utkast du började på tidigare.</Meddelanderuta>
          ) : null}

          {/* Steg 1: namnet och delen pa samma skarm (docs/design.md, "Namnet
              och delen av bostaden står på samma skärm"). Delen ar frivillig
              och ett falt som oppnar ett ark. hidden sitter pa ett eget skal:
              i Tailwind 3 vinner .flex over [hidden]. */}
          <div hidden={steg !== 1}>
            <div className={STEGKORT_KLASS}>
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
                lage="ark"
                upplatelseform={upplatelseform}
                initial={bostadsdelar}
                onAndring={setBostadsdelar}
              />
              {/* En dampad rad om varfor fragorna stalls, en gang och i forsta
                  steget (docs/design.md, "Friskrivningen står inte i
                  frågeträdet"). Lydelsen vaktas av
                  tester/projekt-nytt-flode.test.ts. */}
              {steg === 1 ? (
                <div className="border-t border-linje pt-4">
                  <p className="font-granssnitt text-sm text-text-sekundar">
                    Frågorna följer Skatteverkets regler för vad som får dras av när du säljer.
                  </p>
                </div>
              ) : null}
            </div>
          </div>

          {/* Steg 2: en fraga per skarm, de besvarade i en kompakt ruta
              ovanfor (docs/design.md, "Projektsidorna, ny form"). Raden om
              hela beloppet visas inte: kvittona ar inte valda an. */}
          {steg === 2 ? (
            <>
              {besvarade.length > 0 ? (
                <ul
                  aria-label="Dina svar hittills"
                  data-besvarade=""
                  className="flex flex-col gap-1 rounded-xl border border-linje bg-yta-upphojd px-4 py-3 font-granssnitt text-sm"
                >
                  {besvarade.map((b) => (
                    <li key={b.i} className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0">
                        <span className="text-text-sekundar">{b.kort}:</span>{" "}
                        <span className="text-text-primar">{b.svar}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          avbrytOvergang();
                          rensa();
                          setFragaNr(b.i);
                        }}
                        className="-my-3 min-h-[44px] shrink-0 text-text-sekundar underline underline-offset-2 hover:text-text-primar"
                      >
                        Ändra<span className="sr-only"> {b.kort.toLowerCase()}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              <div ref={fragekortRef} tabIndex={-1} className={`${STEGKORT_KLASS} outline-none`} data-fragekort="">
                <Fraga
                  key={aktuell.falt}
                  stor
                  hjalpBakomLank
                  rubrik={aktuell.rubrik}
                  hjalp={aktuell.hjalp}
                  fel={faltfel?.falt === aktuell.falt ? faltfel.fel : undefined}
                >
                  {aktuell.alternativ.map((a) => (
                    <Kortval key={a.text} stor={aktuell.stora} vald={a.vald} text={a.text} onClick={() => svara(a.andring)} />
                  ))}
                </Fraga>
              </div>
            </>
          ) : null}

          {/* Steg 3: sammanfattningen ovanfor kvittona (docs/design.md, "Sista
              steget sammanfattar innan det sparar"), sedan kvittona,
              merkostnaden och forsakringen. */}
          <div hidden={steg !== ANTAL_STEG}>
            <div className={STEGKORT_KLASS}>
              {steg === ANTAL_STEG ? (
                <Projektsammanfattning
                  namn={namn}
                  bostadsdelar={bostadsdelar}
                  svar={svar}
                  skickForvarv={svar.skickForvarv}
                  flerAgare={flerAgare}
                />
              ) : null}

              <fieldset className="min-w-0">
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

              {/* Merkostnaden, fraga 5:s foljd, stalls bara nar de valda
                  kvittona har ett belopp att vaga den mot (docs/design.md,
                  "Att skapa ett projekt"). */}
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

              {/* Forsakringsfragan, sist – bara nar de valda kvittona har
                  nagot hon betalat (docs/design.md, "Försäkringsärendet"). */}
              {steg === ANTAL_STEG && visaForsakring ? (
                <Forsakringsfragan
                  varde={forsakring}
                  betalt={valtBetalt}
                  hjalpBakomLank
                  fel={faltfel?.falt === "forsakringsersattning" ? faltfel.fel : undefined}
                  onChange={(nytt) => {
                    setForsakring(nytt);
                    rensa();
                  }}
                />
              ) : null}
            </div>
          </div>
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
          {aterTill ? <input type="hidden" name="tillbaka" value={aterTill} /> : null}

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

          {/* Börja om star kvar: ett utkast ska alltid ga att kasta. */}
          {franUtkast ? (
            <button type="button" onClick={borjaOm} className={TEXTLANK_KLASS}>
              Börja om
            </button>
          ) : null}

          {/* Knapparna fast i foten (docs/design.md, "Projektsidorna, ny
              form"). Nasta och Spara ar tva olika knappar, och nycklarna gor
              att React aldrig ateranvander den ena som den andra. Utan dem
              stod de pa samma plats i tradet, och React bytte bara type pa
              samma <button>: vid ett riktigt klick pa Nasta hann
              uppdateringen till kvittosteget koras fore knappens
              standardhandling, knappen var da redan type="submit", och
              formularet skickades. Uppmatt i produktionen 2026-11-16;
              framkallat i tester/projekt-nytt-steg4-webblasare.test.ts.
              En obesvarad valfraga har bara Tillbaka. */}
          <FastFot>
            <div className="flex gap-3">
              {steg > 1 ? (
                <button key="tillbaka" type="button" onClick={tillbaka} className={`${SEKUNDARKNAPP_KLASS} flex-1`}>
                  Tillbaka
                </button>
              ) : null}
              {steg === 1 || (steg === 2 && aktuellBesvarad) ? (
                <button key="nasta" type="button" onClick={vidare} className={`${PRIMARKNAPP_KLASS} flex-1`}>
                  Nästa
                </button>
              ) : steg === ANTAL_STEG ? (
                <button key="spara" type="submit" disabled={pagar || klar} className={`${PRIMARKNAPP_KLASS} flex-1`}>
                  {pagar || klar ? "Sparar…" : "Spara projektet"}
                </button>
              ) : null}
            </div>
          </FastFot>
        </form>
      </ToppradInnehall>
    </>
  );
}
