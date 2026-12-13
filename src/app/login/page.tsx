"use client";

// Inloggningssidan (docs/design.md, Inloggningssidan). Tre vagar med tre olika
// tyngder: "Logga in" ar primarknappen (orange), "Glomt losenordet?" en
// dampad, centrerad textlank under den, och "Skapa konto" en sandknapp i full
// bredd under avdelaren "Ny här?". Att skapa konto ar ett eget flode
// (/registrera), inte en andra knapp i formularet. Inloggning med e-postlank
// ar borttagen (2026-10-01).
//
// Ramen ar designforslaget fran 2026-12-13: likadan pa telefon och dator, ett
// centrerat kort under husmarket, och "← Till startsidan" uppe till vanster.
// Klistrat mot overkanten ser sidan ut som en vy som inte hunnit ladda klart.
//
// Laget "Välkommen tillbaka": hon kommer fran rutan "Du har redan ett konto" i
// registreringen. Rubriken och raden byter, markoren star i losenordet, och
// avdelaren och Skapa konto visas inte.

import Link from "next/link";
import { TJANSTENS_NAMN } from "@/lib/kontakt";
import { useSearchParams } from "next/navigation";
import { Suspense, useActionState, useEffect, useState } from "react";
import { hanteraAuth, type AuthResultat } from "./actions";
import {
  INLOGGNINGENS_UNDERRAD,
  VALKOMMEN_TILLBAKA,
  VALKOMMEN_TILLBAKA_RAD,
} from "./lydelser";
import { EpostLank } from "@/components/epost-lank";
import { LosenordFalt } from "@/components/losenord-falt";
import { Falt } from "@/components/skarm";
import {
  Bakatpil,
  CentreradRam,
  VAGEN_IN_INPUT_KLASS,
  VAGEN_IN_PRIMARKNAPP,
  VAGEN_IN_SANDKNAPP,
  VAGEN_IN_TILLBAKA,
} from "@/components/vagen-in";
import { fyllEpostfaltFranFliken, lasOchGlomFranUpptagenAdress } from "@/lib/epost-for-fliken";
import { useFormularfel } from "@/lib/formularfel-klient";
import { FORMULARFEL_ATTRIBUT } from "@/lib/formularfel";
import { inloggningsfelFranLank } from "@/lib/inloggning";
import { inloggningensFel } from "@/lib/inloggningsfalt";
import { skickaUtanNollstallning } from "@/lib/skicka-utan-nollstallning";

const START: AuthResultat = {};

export default function LoginSida() {
  // useSearchParams kraver en Suspense-grans i Next 15.
  return (
    <Suspense>
      <LoginInnehall />
    </Suspense>
  );
}

const LANK_KLASS =
  "font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar";

function LoginInnehall() {
  const [resultat, action, pagar] = useActionState(hanteraAuth, START);
  // Varje avvisning har en mening vid sitt falt (docs/design.md, "När ett
  // formulär vägrar") – inte webblasarens `required`, som pa manga telefoner
  // bara flyttar fokus utan ett ord. Kommer man inte in spelar resten ingen
  // roll.
  const { formRef, hanteraSubmit, felFor, markering, formularfel, rensa } =
    useFormularfel({ pagar, resultat, validera: inloggningensFel });
  // Fran rutan for en upptagen adress i registreringen. Lases efter
  // monteringen – sessionStorage finns inte pa servern – och en gang.
  const [valkommenTillbaka, setValkommenTillbaka] = useState(false);
  // Adressen fran registreringen, Glomt losenordet eller en inbjudan foljer
  // med i flikens tillstand – aldrig i URL:en (src/lib/epost-for-fliken.ts).
  useEffect(() => {
    fyllEpostfaltFranFliken(formRef.current);
    if (lasOchGlomFranUpptagenAdress()) {
      setValkommenTillbaka(true);
      const losenord = formRef.current?.elements.namedItem("losenord");
      if (losenord instanceof HTMLInputElement) losenord.focus();
    }
  }, [formRef]);
  // Losenordet toms bara nar det kan ha varit fel (docs/design.md,
  // Inloggningssidan) – och fallet lases ur orsaken, aldrig ur meningens
  // text. Vid allt annat star det kvar: formularet skickar fran onSubmit, sa
  // React nollstaller det inte (src/lib/skicka-utan-nollstallning.ts). Varje
  // svar fran servern ar ett nytt objekt, sa tva fel i rad tommer bada
  // gangerna.
  useEffect(() => {
    if (resultat.orsak !== "uppgifter") return;
    const losenord = formRef.current?.elements.namedItem("losenord");
    if (losenord instanceof HTMLInputElement) losenord.value = "";
  }, [resultat, formRef]);
  const sokparametrar = useSearchParams();
  // /auth/callback skickar hit med ?fel=lank nar en lank inte gick att losa in.
  // Ett eget fel fran ett inloggningsforsok gar fore – det ar nyare.
  const lankfel = inloggningsfelFranLank(sokparametrar.get("fel"));
  // Fel e-post eller losenord star i en egen ruta med vagen till Glomt
  // losenordet – lases ur orsaken, aldrig ur meningen. Ovriga fel som forut.
  const felUppgifter = formularfel !== null && resultat.orsak === "uppgifter";

  return (
    <CentreradRam
      tillbaka={
        <Link href="/" className={VAGEN_IN_TILLBAKA}>
          <Bakatpil /> Till startsidan
        </Link>
      }
      rubrik={valkommenTillbaka ? VALKOMMEN_TILLBAKA : TJANSTENS_NAMN}
      underrad={valkommenTillbaka ? VALKOMMEN_TILLBAKA_RAD : INLOGGNINGENS_UNDERRAD}
    >
      <form
        ref={formRef}
        onSubmit={(e) => {
          hanteraSubmit(e);
          skickaUtanNollstallning(e, action);
        }}
        noValidate
        className="flex flex-col gap-4"
      >
        <Falt etikett="E-post" fel={felFor("epost")}>
          <input
            type="email"
            name="epost"
            autoComplete="email"
            required
            {...markering("epost")}
            onChange={rensa}
            // Adressen fran en avvisning – utan den toms faltet nar
            // actionen korts.
            defaultValue={resultat.epost ?? ""}
            className={VAGEN_IN_INPUT_KLASS}
          />
        </Falt>

        <LosenordFalt
          etikett="Lösenord"
          fel={felFor("losenord")}
          name="losenord"
          autoComplete="current-password"
          required
          {...markering("losenord")}
          onChange={rensa}
          inputKlass={VAGEN_IN_INPUT_KLASS}
        />

        {/* Fel som inte hor till ett falt – fel e-post eller losenord
            (vilket sags medvetet inte), en lank som inte gick att losa in,
            eller ingen kontakt med inloggningen. */}
        {felUppgifter ? (
          // Meningen bar role="alert" och lases upp ensam; lanken ar en vag
          // vidare, inte en del av beskedet. Fokus gar till rutan.
          <div
            tabIndex={-1}
            {...{ [FORMULARFEL_ATTRIBUT]: "" }}
            data-fel-uppgifter=""
            className="rounded-lg bg-fel-yta px-3 py-3 font-granssnitt text-sm text-accent-mork outline-none"
          >
            <p role="alert">{formularfel}</p>
            <EpostLank
              href="/losenord/glomt"
              formular={formRef}
              className="-mb-2 inline-flex min-h-[36px] items-center font-medium text-accent-mork underline underline-offset-2"
            >
              Glömt lösenordet?
            </EpostLank>
          </div>
        ) : formularfel || lankfel ? (
          <p
            role="alert"
            tabIndex={-1}
            {...{ [FORMULARFEL_ATTRIBUT]: "" }}
            className="font-granssnitt text-sm text-accent outline-none"
          >
            {formularfel ?? lankfel}
          </p>
        ) : null}

        <button type="submit" disabled={pagar} className={VAGEN_IN_PRIMARKNAPP}>
          {pagar ? "Loggar in…" : "Logga in"}
        </button>

        {/* Glomt losenord: en egen lank som sager just det, under Logga in
            (docs/design.md, Inloggningssidan). */}
        <EpostLank
          href="/losenord/glomt"
          formular={formRef}
          className={`-my-1 flex min-h-[44px] items-center justify-center ${LANK_KLASS}`}
        >
          Glömt lösenordet?
        </EpostLank>
      </form>

      {valkommenTillbaka ? null : (
        <>
          {/* Avdelaren "Ny här?" skiljer det som galler ett konto hon har fran
              vagen till ett nytt. */}
          <div className="my-4 flex items-center gap-3">
            <span aria-hidden className="h-px flex-1 bg-linje" />
            <span className="font-granssnitt text-sm text-text-sekundar">Ny här?</span>
            <span aria-hidden className="h-px flex-1 bg-linje" />
          </div>
          {/* Skapa konto: sandknapp i full bredd, samma form och hojd som
              primarknappen men utan orange – en vag in i produkten, inte
              handlingen den har sidan finns for. */}
          <EpostLank href="/registrera" formular={formRef} className={VAGEN_IN_SANDKNAPP}>
            Skapa konto
          </EpostLank>
        </>
      )}
    </CentreradRam>
  );
}
