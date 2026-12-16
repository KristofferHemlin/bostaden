"use client";

// De fyra fragorna (docs/design.md, "Bostadstips efter försäljningen",
// beslutat 2026-12-16): var hon vill bo, vad hon vill kopa, antal rum och
// ungefarligt pris. Bara kommunen ar obligatorisk. "Visa sökningen" sparar
// svaren (sparaSokning) och leder sedan till forslagssidan med svaren i
// adressen. Gar sparandet inte star felet under knappen och hon kan forsoka
// igen; knappen ar otillganglig medan det pagar.
//
// Inga forval. Ingen kommun ar vald fran borjan, eftersom appen inte vet
// vilken kommun den salda bostaden ligger i, och priset ar tomt – ett forval
// ar ett svar ingen gav. Forsaljningspriset star som hjalp under priset.

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { sparaSokning } from "./actions";
import { BeloppFalt } from "@/components/belopp-falt";
import { Flerbostadshus, Radhus, Villa } from "@/components/bostadsikoner";
import { FALTFEL_KLASS, HJALPTEXT_KLASS } from "@/components/skarm";
import { VAGEN_IN_INPUT_KLASS, VAGEN_IN_PRIMARKNAPP } from "@/components/vagen-in";
import { kommunForKod } from "@/lib/bostadstips/kommuner";
import { HOGST_KOMMUNER, RUM_MAX, RUM_MIN, TYPORDNING, type Bostadstyp } from "@/lib/bostadstips/lankar";
import {
  FRAGA_KOMMUN,
  FRAGA_PRIS,
  FRAGA_RUM,
  FRAGA_TYP,
  KOMMUN_HJALP,
  KOMMUN_SAKNAS,
  KOMMUN_SOKFALT,
  PRIS_FRAN,
  PRIS_TILL,
  RUM_HJALP,
  RUM_HOGST,
  RUM_MINST,
  RUM_VALFRITT,
  TYP_HJALP,
  sokKommuner,
  tillParametrar,
  tolkaKronor,
  TYPER,
  SPARFEL,
  VISA_SOKNINGEN,
} from "@/lib/bostadstips/sokning";
import { forsokBorjaInskickning } from "@/lib/dubbelinskick";
import { formateraBeloppInmatning } from "@/lib/format";

const IKON: Record<Bostadstyp, () => React.ReactElement> = {
  bostadsratt: () => <Flerbostadshus />,
  villa: () => <Villa />,
  radhus: () => <Radhus />,
};

const ETIKETT_KLASS = "mb-1.5 block font-granssnitt text-sm text-text-sekundar";

export interface Forifyllt {
  kommunkoder: string[];
  typer: Bostadstyp[];
  rumMin: number | null;
  rumMax: number | null;
  prisFran: number | null;
  prisTill: number | null;
}

export function Fragor({ forifyllt, prisHjalp }: { forifyllt: Forifyllt; prisHjalp: string | null }) {
  const router = useRouter();
  const [valda, setValda] = useState<string[]>(forifyllt.kommunkoder);
  const [sok, setSok] = useState("");
  const [typer, setTyper] = useState<Bostadstyp[]>(forifyllt.typer);
  const [rumMin, setRumMin] = useState<number | null>(forifyllt.rumMin);
  const [rumMax, setRumMax] = useState<number | null>(forifyllt.rumMax);
  const [fran, setFran] = useState(forifyllt.prisFran === null ? "" : formateraBeloppInmatning(String(forifyllt.prisFran)));
  const [till, setTill] = useState(forifyllt.prisTill === null ? "" : formateraBeloppInmatning(String(forifyllt.prisTill)));
  const [fel, setFel] = useState(false);
  const [sparar, setSparar] = useState(false);
  const [sparfel, setSparfel] = useState(false);
  const sparr = useRef(false);
  const sokRef = useRef<HTMLInputElement | null>(null);
  const felId = useId();
  const hjalpId = useId();

  const fulla = valda.length >= HOGST_KOMMUNER;
  const traffar = fulla ? [] : sokKommuner(sok, valda);

  function valj(kod: string) {
    setValda((v) => (v.includes(kod) || v.length >= HOGST_KOMMUNER ? v : [...v, kod]));
    setSok("");
    setFel(false);
    sokRef.current?.focus();
  }

  // Flera typer far vara valda; ordningen ar alltid fragans.
  function vaxlaTyp(t: Bostadstyp) {
    setTyper((v) => TYPORDNING.filter((x) => (x === t ? !v.includes(t) : v.includes(x))));
  }

  function taBort(kod: string) {
    setValda((v) => v.filter((k) => k !== kod));
    sokRef.current?.focus();
  }

  async function visa(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (valda.length === 0) {
      setFel(true);
      sokRef.current?.focus();
      return;
    }
    if (!forsokBorjaInskickning(sparr)) return;
    let prisFran = tolkaKronor(fran);
    let prisTill = tolkaKronor(till);
    if (prisFran !== null && prisTill !== null && prisFran > prisTill) [prisFran, prisTill] = [prisTill, prisFran];
    let [min, max] = [rumMin, rumMax];
    if (min !== null && max !== null && min > max) [min, max] = [max, min];
    const parametrar = tillParametrar({ kommunkoder: valda, typer, rumMin: min, rumMax: max, prisFran, prisTill });
    setSparar(true);
    setSparfel(false);
    let ok = false;
    try {
      ok = (await sparaSokning(parametrar)).ok;
    } catch {
      ok = false;
    }
    if (ok) {
      router.push(`/bostadstips/forslag?${parametrar}`);
      return;
    }
    sparr.current = false;
    setSparar(false);
    setSparfel(true);
  }

  return (
    <form onSubmit={visa} noValidate className="flex flex-col gap-5">
      {/* 1. Var vill du bo? */}
      <fieldset>
        <legend className="mb-2 font-granssnitt text-base font-semibold text-text-primar">{FRAGA_KOMMUN}</legend>
        {valda.length > 0 ? (
          <ul className="mb-2 flex flex-wrap gap-2" data-valda-kommuner="">
            {valda.map((kod) => {
              const namn = kommunForKod(kod)?.namn ?? kod;
              return (
                <li key={kod}>
                  <span className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-text-primar bg-yta-nedsankt pl-4 pr-1 font-granssnitt text-sm text-text-primar">
                    {namn}
                    <button
                      type="button"
                      onClick={() => taBort(kod)}
                      aria-label={`Ta bort ${namn}`}
                      className="grid h-9 w-9 place-items-center rounded-full hover:bg-sand"
                    >
                      <span aria-hidden>×</span>
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : null}
        {fulla ? null : (
          <label className="block">
            <span className={ETIKETT_KLASS}>{KOMMUN_SOKFALT}</span>
            <input
              ref={sokRef}
              type="text"
              autoComplete="off"
              value={sok}
              onChange={(e) => setSok(e.target.value)}
              aria-invalid={fel || undefined}
              aria-describedby={fel ? felId : hjalpId}
              className={VAGEN_IN_INPUT_KLASS}
              data-kommunsok=""
            />
          </label>
        )}
        {traffar.length > 0 ? (
          <ul className="mt-1 overflow-hidden rounded-lg border border-linje bg-yta-upphojd" data-kommuntraffar="">
            {traffar.map((k) => (
              <li key={k.kod} className="border-b border-linje last:border-b-0">
                <button
                  type="button"
                  onClick={() => valj(k.kod)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-3 px-3 text-left font-granssnitt text-base text-text-primar hover:bg-yta-nedsankt"
                >
                  <span>{k.namn}</span>
                  <span className="text-sm text-text-sekundar">{k.lan}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {fel ? (
          <p id={felId} role="alert" className={`mt-1.5 ${FALTFEL_KLASS}`}>
            {KOMMUN_SAKNAS}
          </p>
        ) : (
          <p id={hjalpId} className={`mt-1.5 ${HJALPTEXT_KLASS}`}>
            {KOMMUN_HJALP}
          </p>
        )}
      </fieldset>

      {/* 2. Vad vill du kopa? En eller flera; ett nytt tryck tar bort valet. */}
      <div role="group" aria-labelledby={`${hjalpId}-typ`}>
        <span id={`${hjalpId}-typ`} className={ETIKETT_KLASS}>
          {FRAGA_TYP}
        </span>
        <div className="grid grid-cols-3 gap-2">
          {TYPER.map((t) => {
            const vald = typer.includes(t.varde);
            const Ikon = IKON[t.varde];
            return (
              <button
                key={t.varde}
                type="button"
                aria-pressed={vald}
                onClick={() => vaxlaTyp(t.varde)}
                className={[
                  "flex h-[92px] flex-col items-center justify-center gap-1.5 rounded-xl border-2 px-2 text-center transition-colors",
                  vald ? "border-text-primar bg-yta-nedsankt" : "border-linje hover:border-text-dampad",
                ].join(" ")}
              >
                <Ikon />
                <span className="font-granssnitt text-sm text-text-primar">{t.text}</span>
              </button>
            );
          })}
        </div>
        <p className={`mt-1.5 ${HJALPTEXT_KLASS}`}>{TYP_HJALP}</p>
      </div>

      {/* 3. Antal rum: minst och hogst, som hos Hemnet och Booli. Bada valfria. */}
      <div role="group" aria-labelledby={`${hjalpId}-rum`}>
        <span id={`${hjalpId}-rum`} className={ETIKETT_KLASS}>
          {FRAGA_RUM}
        </span>
        <div className="grid grid-cols-2 gap-2">
          <RumVal etikett={RUM_MINST} varde={rumMin} onAndra={setRumMin} data="minst" />
          <RumVal etikett={RUM_HOGST} varde={rumMax} onAndra={setRumMax} data="hogst" />
        </div>
        <p className={`mt-1.5 ${HJALPTEXT_KLASS}`}>{RUM_HJALP}</p>
      </div>

      {/* 4. Ungefarligt pris. Bada falten far vara tomma. */}
      <div role="group" aria-labelledby={`${hjalpId}-pris`}>
        <span id={`${hjalpId}-pris`} className={ETIKETT_KLASS}>
          {FRAGA_PRIS}
        </span>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className={ETIKETT_KLASS}>{PRIS_FRAN}</span>
            <KronorFalt value={fran} onValueChange={setFran} />
          </label>
          <label className="block">
            <span className={ETIKETT_KLASS}>{PRIS_TILL}</span>
            <KronorFalt value={till} onValueChange={setTill} />
          </label>
        </div>
        {prisHjalp ? <p className={`mt-1.5 ${HJALPTEXT_KLASS}`}>{prisHjalp}</p> : null}
      </div>

      <button type="submit" disabled={sparar} className={VAGEN_IN_PRIMARKNAPP}>
        {VISA_SOKNINGEN}
      </button>
      {sparfel ? (
        <p role="alert" className={FALTFEL_KLASS}>
          {SPARFEL}
        </p>
      ) : null}
    </form>
  );
}

/** Ett av rumsvalen: Valfritt eller 1–5. */
function RumVal({
  etikett,
  varde,
  onAndra,
  data,
}: {
  etikett: string;
  varde: number | null;
  onAndra: (v: number | null) => void;
  data: string;
}) {
  return (
    <label className="block">
      <span className={ETIKETT_KLASS}>{etikett}</span>
      <select
        value={varde === null ? "" : String(varde)}
        onChange={(e) => onAndra(e.target.value === "" ? null : Number(e.target.value))}
        className={VAGEN_IN_INPUT_KLASS}
        data-rum={data}
      >
        <option value="">{RUM_VALFRITT}</option>
        {Array.from({ length: RUM_MAX - RUM_MIN + 1 }, (_, i) => RUM_MIN + i).map((n) => (
          <option key={n} value={n}>
            {`${n} rum`}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Beloppsfaltet med "kr" i faltet, som kopeskillingen i registreringen. */
function KronorFalt(props: React.ComponentProps<typeof BeloppFalt>) {
  return (
    <div className="relative">
      <BeloppFalt {...props} className={`${VAGEN_IN_INPUT_KLASS} pr-10`} />
      <span
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-granssnitt text-base text-text-sekundar"
      >
        kr
      </span>
    </div>
  );
}
