"use client";

// Fragan om bidrag (docs/design.md, "Frågan om bidrag", Kristoffer
// 2027-01-01): nej sparas av sig sjalvt, ja leder till vilket arbete och hur
// mycket, en sak per skarm. Inget sparas forran det sista beloppet.

import { useSidansBostad } from "@/components/sidans-bostad";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Kortval } from "@/app/projekt/fragetradet";
import { BeloppFalt } from "@/components/belopp-falt";
import { Falt, HJALPTEXT_KLASS, INPUT_KLASS, PRIMARKNAPP_KLASS } from "@/components/skarm";
import type { Bidragsprojekt } from "@/doman/deklarationer";
import {
  BIDRAG_ANDRAT,
  BIDRAG_FALT,
  BIDRAG_FALT_HJALP,
  BIDRAG_RAD,
  bidragBetalade,
  bidragetsFel,
  hurMycketBidrag,
  KVAR_EFTER_BIDRAGET,
  VALJ_ETT_ARBETE,
  VILKET_ARBETE,
  VILKET_ARBETE_FLERA,
} from "@/lib/bidrag-text";
import { NASTA } from "@/lib/deklaration-text";
import { SIDANS_BOSTAD } from "@/lib/sidans-bostad";
import { FORDROJNING_MS } from "@/lib/fordrojning";
import { formateraBeloppInmatning, formateraKronor, oreFranKronor } from "@/lib/format";
import { sparaBidrag, type DeklarationssvarResultat } from "./deklaration-actions";
import { somText, useMedVidare, type Vidare } from "./deklaration-svar";

const START: DeklarationssvarResultat = {};

const underrad = (p: Bidragsprojekt) => [p.ar, formateraKronor(p.betalt)].filter((x) => x !== null).join(" · ");

export function BidragSvar({
  deklaration,
  projekt,
  fraga,
  hjalp,
  ni,
  vidare,
}: {
  deklaration: string;
  projekt: Bidragsprojekt[];
  fraga: string;
  hjalp: string;
  ni: boolean;
  vidare: Vidare;
}) {
  const sidansBostad = useSidansBostad();
  const [resultat, action, sparar] = useActionState(useMedVidare(sparaBidrag, vidare), START);
  // Det gamla svaret star ifyllt, ocksa nar arbetet andrats sedan dess.
  const fore = projekt.filter((p) => (p.bidrag ?? 0) > 0);
  const [svar, setSvar] = useState<"" | "ja" | "nej">(
    fore.length > 0 ? "ja" : projekt.every((p) => p.bidrag !== null) ? "nej" : "",
  );
  const [valda, setValda] = useState<ReadonlySet<string>>(
    new Set(projekt.length === 1 ? [projekt[0].id] : fore.map((p) => p.id)),
  );
  const [texter, setTexter] = useState<Record<string, string>>(
    Object.fromEntries(fore.map((p) => [p.id, somText(p.bidrag)])),
  );
  /** "fraga", "arbete" eller platsen bland de valda arbetena. */
  const [steg, setSteg] = useState<"fraga" | "arbete" | number>("fraga");
  const [fel, setFel] = useState<string | null>(null);
  const rubrik = useRef<HTMLHeadingElement>(null);
  const forsta = useRef(true);
  // Varje steg ar en ny fraga: fokus till dess rubrik, sa att en upplasare
  // hor den. Inte nar sidan oppnas.
  useEffect(() => {
    if (forsta.current) forsta.current = false;
    else rubrik.current?.focus();
  }, [steg]);

  const urval = projekt.filter((p) => valda.has(p.id));
  const ga = (till: typeof steg) => {
    setFel(null);
    setSteg(till);
  };
  const spara = (s: "ja" | "nej") => {
    const fd = new FormData();
    fd.set("deklaration", deklaration);
    fd.set("svar", s);
    // Svaret skickas utan formular, och maste sjalv saga vilken bostad sidan
    // visade: annars hamnade det pa den som en annan flik bytt till (funnet i
    // genomtestningen 2027-01-01).
    if (sidansBostad) fd.set(SIDANS_BOSTAD, sidansBostad);
    if (s === "ja") for (const p of urval) fd.set(`bidrag-${p.id}`, texter[p.id] ?? "");
    startTransition(() => action(fd));
  };
  const pagar = useRef(false);
  const valj = (s: "ja" | "nej") => {
    if (pagar.current || sparar) return;
    setSvar(s);
    // Markeringen hinner synas, som i de andra valfragorna.
    pagar.current = true;
    setTimeout(() => {
      pagar.current = false;
      if (s === "nej") spara("nej");
      else ga(projekt.length > 1 ? "arbete" : 0);
    }, FORDROJNING_MS);
  };
  const H1 = (text: string) => (
    <h1 ref={rubrik} tabIndex={-1} className="font-rubrik text-xl text-text-primar outline-none">
      {text}
    </h1>
  );
  const felet = (text: string | null | undefined) =>
    text ? (
      <p role="alert" className="font-granssnitt text-sm text-accent">
        {text}
      </p>
    ) : null;
  const bak = (till: typeof steg) => (
    <button
      type="button"
      onClick={() => ga(till)}
      disabled={sparar}
      className="min-h-[44px] self-center px-3 font-granssnitt text-sm font-medium text-text-primar underline underline-offset-2 hover:text-accent-mork"
    >
      Tillbaka
    </button>
  );

  if (steg === "fraga") {
    return (
      <div className="flex flex-col gap-3" data-svar="bidrag" data-steg="fraga">
        {H1(fraga)}
        <p className="rounded-lg bg-sand px-3 py-2 font-granssnitt text-sm text-text-primar">{hjalp}</p>
        {fore.some((p) => p.bas !== p.betalt) ? (
          <p className="font-granssnitt text-sm text-text-primar" data-bidrag-andrat="">
            {BIDRAG_ANDRAT}
          </p>
        ) : null}
        <div role="group" aria-label={fraga} className="flex flex-col gap-2">
          <Kortval vald={svar === "nej"} text="Nej" onClick={() => valj("nej")} />
          <Kortval vald={svar === "ja"} text="Ja" onClick={() => valj("ja")} />
        </div>
        {felet(resultat.fel)}
      </div>
    );
  }

  if (steg === "arbete") {
    return (
      <div className="flex flex-col gap-3" data-svar="bidrag" data-steg="arbete">
        {H1(VILKET_ARBETE)}
        <p className={HJALPTEXT_KLASS}>{VILKET_ARBETE_FLERA}</p>
        <div role="group" aria-label={VILKET_ARBETE} className="flex flex-col gap-2">
          {projekt.map((p) => (
            <label
              key={p.id}
              className={`flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border-2 px-4 py-3 font-granssnitt text-base text-text-primar ${
                valda.has(p.id) ? "border-text-primar bg-yta-nedsankt" : "border-linje hover:border-text-dampad"
              }`}
            >
              <input
                type="checkbox"
                checked={valda.has(p.id)}
                onChange={(e) => {
                  const nya = new Set(valda);
                  if (e.target.checked) nya.add(p.id);
                  else nya.delete(p.id);
                  setValda(nya);
                  setFel(null);
                }}
                className="mt-0.5 h-5 w-5 shrink-0 accent-text-primar"
              />
              <span className="min-w-0">
                <span className="block break-words">{p.namn}</span>
                <span className="mt-0.5 block text-sm text-text-sekundar">{underrad(p)}</span>
              </span>
            </label>
          ))}
        </div>
        {felet(fel)}
        <button
          type="button"
          onClick={() => (urval.length === 0 ? setFel(VALJ_ETT_ARBETE) : ga(0))}
          className={PRIMARKNAPP_KLASS}
        >
          {NASTA}
        </button>
        {bak("fraga")}
      </div>
    );
  }

  const p = urval[steg];
  const text = texter[p.id] ?? "";
  const ore = oreFranKronor(text);
  const sista = steg === urval.length - 1;
  const rad = "flex items-baseline justify-between gap-3 py-2";
  return (
    <form
      className="flex flex-col gap-4"
      data-svar="bidrag"
      data-steg="belopp"
      onSubmit={(e) => {
        e.preventDefault();
        if (sparar) return;
        const f = bidragetsFel(ore, p.betalt, ni);
        if (f) return setFel(f);
        if (sista) spara("ja");
        else ga(steg + 1);
      }}
    >
      <div>
        <p className="font-granssnitt text-sm text-text-sekundar">{[p.namn, p.ar].filter((x) => x !== null).join(" · ")}</p>
        {H1(hurMycketBidrag(ni))}
      </div>
      <Falt etikett={BIDRAG_FALT} hjalp={BIDRAG_FALT_HJALP} fel={fel ?? resultat.fel}>
        <BeloppFalt
          key={p.id}
          autoComplete="off"
          aria-invalid={fel ? true : undefined}
          value={text}
          onValueChange={(t) => {
            setFel(null);
            setTexter({ ...texter, [p.id]: formateraBeloppInmatning(t) });
          }}
          className={INPUT_KLASS}
        />
      </Falt>
      {/* Resultatet i stallet for en gissad grans, som vid forsakringen. */}
      <dl className="divide-y divide-linje font-granssnitt text-sm text-text-primar" data-bidragets-rader="">
        <div className={rad}>
          <dt>{bidragBetalade(ni)}</dt>
          <dd className="whitespace-nowrap tabular-nums">{formateraKronor(p.betalt)}</dd>
        </div>
        {ore !== null && ore > 0 && ore <= p.betalt ? (
          <>
            <div className={rad}>
              <dt>{BIDRAG_RAD}</dt>
              <dd className="whitespace-nowrap tabular-nums">−{formateraKronor(ore)}</dd>
            </div>
            <div className={`${rad} font-medium`}>
              <dt>{KVAR_EFTER_BIDRAGET}</dt>
              <dd className="whitespace-nowrap tabular-nums">{formateraKronor(p.betalt - ore)}</dd>
            </div>
          </>
        ) : null}
      </dl>
      <button type="submit" disabled={sparar} className={PRIMARKNAPP_KLASS}>
        {sparar ? "Sparar…" : sista ? vidare.knapp : NASTA}
      </button>
      {bak(steg > 0 ? steg - 1 : projekt.length > 1 ? "arbete" : "fraga")}
    </form>
  );
}
