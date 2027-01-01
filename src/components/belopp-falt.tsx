"use client";

// Beloppsfalt som formaterar lopande medan man skriver (docs/design.md,
// Typografi). Sjalva tolkningen bor i formateraBeloppInmatning; har ligger bara
// det som kraver DOM:en – att markoren stannar dar anvandaren har den och att
// radering bakat genom avgransarna fungerar.
//
// Markoren bevaras genom att rakna "signifikanta" tecken (siffror och
// decimalkommat) fore markoren, formatera om, och sedan placera markoren efter
// lika manga signifikanta tecken i den nya strangen. Avgransarna glider da
// forbi utan att markoren fastnar.
//
// Backspace/Delete precis vid en avgransare skulle annars kannas dott: tecknet
// tas bort och formateringen satter tillbaka det. Da tas i stallet siffran pa
// andra sidan avgransaren bort, vilket ar det anvandaren menade.
//
// Skrivs tecken sist i faltet tolkas hela det hon skrivit, inte det som visas.
// "1.020,95" visas pa vagen som "1,02", och tolkades nasta tecken ur det blev
// beloppet 102,95 kr (funnet i genomtestningen 2027-01-01). Inklistrat var det
// ratt hela tiden; nu ger samma tecken samma belopp.
//
// Ett otydligt belopp ("1,020.95") gissas aldrig: det hon skrev star kvar,
// faltet blir rott med en mening, och formularet skickas inte.

import { useEffect, useId, useRef, useState } from "react";
import type { InputHTMLAttributes } from "react";
import { FALTFEL_KLASS } from "@/components/skarm";
import { OTYDLIGT_BELOPP } from "@/lib/belopp-text";
import { formateraBeloppInmatning, otydligtBelopp, pabyrjadeTusental } from "@/lib/format";

const SIGNIFIKANT = /[\d,]/;
const AVGRANSARE = /[\s ]/;

function antalSignifikanta(text: string): number {
  return (text.match(/[\d,]/g) ?? []).length;
}

/** Hur manga signifikanta tecken markoren ska sta efter nar texten formaterats.
 *  Formateringen kan lagga till ett: punkten som blir decimalkomma, och nollan
 *  fore ett inledande decimaltecken. Raknades de inte hamnade markoren fore
 *  kommat, och 1020.95 blev 102 095 kr (funnet 2027-01-01 i produktionen). */
function signifikantaForeMarkoren(ra: string, markor: number): number {
  const fore = ra.slice(0, markor);
  const punktBlirKomma =
    !ra.includes(",") && fore.includes(".") && formateraBeloppInmatning(ra).includes(",");
  const nollaForst = /^[^\d]*[.,]/.test(fore) && formateraBeloppInmatning(ra).startsWith("0,");
  return antalSignifikanta(fore) + (punktBlirKomma ? 1 : 0) + (nollaForst ? 1 : 0);
}

function positionEfterSignifikanta(text: string, antal: number): number {
  if (antal <= 0) return 0;
  let sedda = 0;
  for (let i = 0; i < text.length; i++) {
    if (SIGNIFIKANT.test(text[i])) {
      sedda += 1;
      if (sedda === antal) return i + 1;
    }
  }
  return text.length;
}

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type" | "inputMode"
> & {
  value: string;
  onValueChange: (varde: string) => void;
  /** "kr" fast till hoger inne i faltet, med klassen for avstandet. */
  enhet?: { text: string; klass: string };
};

export function BeloppFalt({ value, onValueChange, enhet, ...rest }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const onskadMarkor = useRef<number | null>(null);
  /** Det hon skrivit, tecken for tecken, och hur det visas. Galler bara sa
   *  lange faltet visar just det. */
  const skrivet = useRef<{ ra: string; visas: string } | null>(null);

  const meddelandeId = useId();
  // Mitt i "1.000.000" vantar meningen tills hon lamnar faltet eller sparar.
  const [klar, setKlar] = useState(false);
  const otydligt = otydligtBelopp(value);
  const visaOtydligt = otydligt && (klar || !pabyrjadeTusental(value));

  // Ett otydligt belopp far aldrig skickas. Sparren bor har och inte i varje
  // formular: den stoppar inskickningen innan den nar React.
  useEffect(() => {
    const formular = inputRef.current?.form;
    if (!otydligt || !formular) return;
    const stoppa = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      setKlar(true);
      inputRef.current?.focus();
    };
    formular.addEventListener("submit", stoppa);
    return () => formular.removeEventListener("submit", stoppa);
  }, [otydligt]);

  useEffect(() => {
    if (onskadMarkor.current !== null && inputRef.current) {
      const pos = onskadMarkor.current;
      inputRef.current.setSelectionRange(pos, pos);
      onskadMarkor.current = null;
    }
  });

  function tillampa(ra: string, signifikantaFore: number, teckenFore = Number.POSITIVE_INFINITY) {
    const formaterat = formateraBeloppInmatning(ra);
    const pos = otydligtBelopp(ra)
      ? Math.min(teckenFore, formaterat.length)
      : positionEfterSignifikanta(formaterat, signifikantaFore);
    if (formaterat === value) {
      // Formateringen andrade inget (t.ex. ett bokstavstecken som stroks) –
      // da kommer ingen omrendering och markoren maste rattas direkt i DOM:en.
      if (inputRef.current) {
        inputRef.current.value = formaterat;
        inputRef.current.setSelectionRange(pos, pos);
      }
      return;
    }
    onskadMarkor.current = pos;
    onValueChange(formaterat);
  }

  function hanteraAndring(e: React.ChangeEvent<HTMLInputElement>) {
    setKlar(false);
    const ra = e.target.value;
    const markor = e.target.selectionStart ?? ra.length;
    const forut = skrivet.current?.visas === value ? skrivet.current.ra : value;
    if (markor === ra.length && ra.length > value.length && ra.startsWith(value)) {
      const hela = forut + ra.slice(value.length);
      skrivet.current = { ra: hela, visas: formateraBeloppInmatning(hela) };
      tillampa(hela, Number.POSITIVE_INFINITY);
      return;
    }
    skrivet.current = null;
    tillampa(ra, signifikantaForeMarkoren(ra, markor), ra.slice(0, markor).replace(/[^\d.,]/g, "").length);
  }

  function hanteraTangent(e: React.KeyboardEvent<HTMLInputElement>) {
    const el = e.currentTarget;
    const start = el.selectionStart ?? 0;
    const slut = el.selectionEnd ?? 0;
    if (start !== slut) return; // markering – lat onChange sköta det

    if (
      e.key === "Backspace" &&
      start > 0 &&
      AVGRANSARE.test(el.value[start - 1] ?? "")
    ) {
      // Ta bort siffran fore avgransaren, inte avgransaren.
      e.preventDefault();
      const ra = el.value.slice(0, start - 2) + el.value.slice(start);
      tillampa(ra, antalSignifikanta(el.value.slice(0, start - 2)));
    } else if (
      e.key === "Delete" &&
      start < el.value.length &&
      AVGRANSARE.test(el.value[start] ?? "")
    ) {
      // Ta bort siffran efter avgransaren.
      e.preventDefault();
      const ra = el.value.slice(0, start) + el.value.slice(start + 2);
      tillampa(ra, antalSignifikanta(el.value.slice(0, start)));
    }
  }

  const falt = (
    <input
      {...rest}
      ref={inputRef}
      type="text"
      inputMode="decimal"
      value={value}
      onChange={hanteraAndring}
      onKeyDown={hanteraTangent}
      onBlur={(e) => {
        setKlar(true);
        rest.onBlur?.(e);
      }}
      {...(visaOtydligt ? { "aria-invalid": true, "aria-describedby": meddelandeId } : {})}
    />
  );
  return (
    <>
      {enhet ? (
        <span className="relative block">
          {falt}
          <span
            aria-hidden
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 font-granssnitt text-base text-text-sekundar ${enhet.klass}`}
          >
            {enhet.text}
          </span>
        </span>
      ) : (
        falt
      )}
      {visaOtydligt ? (
        <span id={meddelandeId} role="alert" className={`mt-1 block ${FALTFEL_KLASS}`}>
          {OTYDLIGT_BELOPP}
        </span>
      ) : null}
    </>
  );
}
