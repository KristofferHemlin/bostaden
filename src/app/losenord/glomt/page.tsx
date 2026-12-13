"use client";

// Glomt losenord (docs/design.md, Inloggningssidan). Fragar efter adressen och
// svarar alltid likadant – om adressen finns hos oss ar ett mejl pa vag – och
// sager vad man gor om inget kommer. Sedan 2026-12-13 ersatts formularet av en
// bekraftelse nar lanken skickats: "Kolla mejlen", beskedet och sandknappen
// "Skicka igen om 42 s". "Ändra adressen" tar tillbaka formularet med
// adressen ifylld, sa att en felstavning gar att ratta.
//
// Efter ett utskick vilar "Skicka igen" i en minut (SKICKA_IGEN_EFTER_MS). Den
// som trycker igen har inte gjort fel, hen ar otalig – darfor en dampad rad och
// inget felmeddelande. Vilan raknas har i webblasaren, inte ur serverns svar:
// Supabases minutsparr slar bara till for en adress som har ett konto, och ett
// eget besked for den skulle avsloja just det. Vilan galler adressen som just
// fick sitt utskick – andras faltet gar knappen att trycka pa direkt. Den bars
// i fliken och haller efter en omladdning, raknad fran utskicket (forbattring
// 32, 2026-12-09); beskedet om utskicket visas inte igen.

import { useActionState, useEffect, useState } from "react";
import { EpostLank } from "@/components/epost-lank";
import { Falt, HJALPTEXT_KLASS } from "@/components/skarm";
import {
  Bakatpil,
  VAGEN_IN_INPUT_KLASS,
  VAGEN_IN_PRIMARKNAPP,
  VAGEN_IN_SANDKNAPP,
  VAGEN_IN_TILLBAKA,
} from "@/components/vagen-in";
import {
  fyllEpostfaltFranFliken,
  glomAterstallningsvila,
  lasAterstallningsvila,
  sparaAterstallningsvila,
  type Aterstallningsvila,
} from "@/lib/epost-for-fliken";
import { useFormularfel } from "@/lib/formularfel-klient";
import { FORMULARFEL_ATTRIBUT } from "@/lib/formularfel";
import { glomtLosenordFel } from "@/lib/inloggningsfalt";
import { begarAterstallning, type GlomtResultat } from "../actions";
import { AterstallningsRam, TILLBAKA_TILL_INLOGGNINGEN } from "../ram";
import { SKICKA_IGEN_EFTER_MS, VANTA_MED_NY_LANK } from "./vila";

const START: GlomtResultat = {};

export default function GlomtLosenordSida() {
  const [resultat, action, pagar] = useActionState(begarAterstallning, START);
  // Meningen vid faltet, aldrig webblasarens tysta `required` (docs/design.md,
  // "När ett formulär vägrar").
  const { formRef, hanteraSubmit, felFor, markering, formularfel, rensa } =
    useFormularfel({ pagar, resultat, validera: glomtLosenordFel });
  // Vilan efter ett utskick. Ett nytt resultat ar ett nytt objekt aven nar
  // adressen ar densamma, sa varje utskick startar en ny minut. skrivetNu ar
  // null tills faltet andrats efter utskicket.
  // kvar: hur lange vilan har kvar nar den borjar galla har – en hel minut
  // efter ett utskick, resten av den efter en omladdning.
  const [vila, setVila] = useState<(Aterstallningsvila & { kvar: number }) | null>(null);
  const [skrivetNu, setSkrivetNu] = useState<string | null>(null);
  // Formularet i stallet for bekraftelsen, efter "Ändra adressen".
  const [andraAdressen, setAndraAdressen] = useState(false);
  // Klockan for nedrakningen i knappen, en gang i sekunden medan vilan pagar.
  const [nu, setNu] = useState(() => Date.now());
  useEffect(() => {
    // Adressen fran inloggningen foljer med i flikens tillstand – aldrig i
    // URL:en (src/lib/epost-for-fliken.ts).
    fyllEpostfaltFranFliken(formRef.current);
    // En vila fran fore en omladdning: den galler adressen i faltet, inte ett
    // resultat som den har monteringen aldrig fick.
    const forut = lasAterstallningsvila(Date.now());
    if (!forut) return;
    const falt = formRef.current?.elements.namedItem("epost");
    setSkrivetNu(falt instanceof HTMLInputElement ? falt.value : "");
    setVila({ ...forut, kvar: forut.tills - Date.now() });
  }, [formRef]);
  useEffect(() => {
    if (!resultat.skickatTill) return;
    const ny = { adress: resultat.skickatTill, tills: Date.now() + SKICKA_IGEN_EFTER_MS };
    sparaAterstallningsvila(ny);
    setVila({ ...ny, kvar: SKICKA_IGEN_EFTER_MS });
    setSkrivetNu(null);
    setAndraAdressen(false);
    setNu(Date.now());
  }, [resultat]);
  useEffect(() => {
    if (!vila) return;
    const t = setTimeout(() => {
      setVila(null);
      glomAterstallningsvila();
    }, Math.max(0, vila.kvar));
    const klocka = setInterval(() => setNu(Date.now()), 1000);
    return () => {
      clearTimeout(t);
      clearInterval(klocka);
    };
  }, [vila]);
  const vantar =
    vila !== null &&
    (skrivetNu === null ? resultat.skickatTill === vila.adress : skrivetNu.trim() === vila.adress);
  const bekraftelse = Boolean(resultat.skickatTill) && !andraAdressen;
  const sekunderKvar = vila ? Math.max(1, Math.ceil((vila.tills - nu) / 1000)) : 0;

  return (
    <AterstallningsRam
      rubrik="Glömt lösenordet"
      underrad="Vi skickar en länk där du väljer ett nytt lösenord."
      tillbaka={
        <EpostLank href="/login" formular={formRef} className={VAGEN_IN_TILLBAKA}>
          <Bakatpil /> {TILLBAKA_TILL_INLOGGNINGEN}
        </EpostLank>
      }
    >
      <form
        ref={formRef}
        action={action}
        onSubmit={hanteraSubmit}
        noValidate
        className="flex flex-col gap-4"
      >
        {bekraftelse ? (
          // Bekraftelsen. Sager aldrig om adressen finns hos oss.
          <div className="flex flex-col items-center text-center" role="status">
            <input type="hidden" name="epost" value={resultat.skickatTill} />
            <span
              aria-hidden
              className="grid h-14 w-14 place-items-center rounded-full bg-bg-klart text-text-klart"
            >
              <Mejlikon />
            </span>
            <h2 className="mt-3 font-rubrik text-xl text-text-primar">Kolla mejlen</h2>
            <p className="mt-2 font-granssnitt text-sm text-text-sekundar">
              Om {resultat.skickatTill} finns hos oss är ett mejl på väg, med en
              länk där du väljer ett nytt lösenord. Kommer inget inom några
              minuter: titta i skräpposten, och kontrollera att adressen är rätt
              stavad.
            </p>
          </div>
        ) : (
          <Falt etikett="E-post" fel={felFor("epost")}>
            <input
              type="email"
              name="epost"
              autoComplete="email"
              required
              {...markering("epost")}
              onChange={(e) => {
                rensa();
                setSkrivetNu(e.target.value);
              }}
              defaultValue={resultat.skickatTill ?? resultat.epost ?? ""}
              className={VAGEN_IN_INPUT_KLASS}
            />
          </Falt>
        )}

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

        {bekraftelse ? (
          <>
            {/* Overksam i sextio sekunder och raknar ned i knappen – den som
                trycker igen har inte gjort fel, hon ar otalig. */}
            <button
              type="submit"
              disabled={pagar || vantar}
              className={VAGEN_IN_SANDKNAPP}
            >
              {pagar ? "Skickar…" : vantar ? `Skicka igen om ${sekunderKvar} s` : "Skicka igen"}
            </button>
            <button
              type="button"
              onClick={() => {
                rensa();
                setAndraAdressen(true);
              }}
              className="-mt-2 flex min-h-[44px] items-center justify-center font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar"
            >
              Ändra adressen
            </button>
          </>
        ) : (
          <>
            <button
              type="submit"
              disabled={pagar || vantar}
              className={VAGEN_IN_PRIMARKNAPP}
            >
              {pagar ? "Skickar…" : resultat.skickatTill || vantar ? "Skicka igen" : "Skicka länk"}
            </button>
            {vantar ? <p className={HJALPTEXT_KLASS}>{VANTA_MED_NY_LANK}</p> : null}
          </>
        )}
      </form>
    </AterstallningsRam>
  );
}

function Mejlikon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={26}
      height={26}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="M3.5 7l8.5 6 8.5-6" />
    </svg>
  );
}
