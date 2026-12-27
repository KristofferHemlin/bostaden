"use client";

// Registreringsflodet (docs/design.md, Registreringsflodet): ett steg i taget.
// TVA steg har – konto (e-post + losenord) och bostaden – och ett tredje pa en
// egen sida, fragan om paminnelser (./paminnelser). Kontot skapas nar steg 1
// skickas; da kommer felet for en redan registrerad adress pa forsta
// knapptrycket, efter tva falt, i stallet for efter hela bostaden. Inaktiva steg
// doljs HELT; att rendera bada under varandra gor flodet langre an ett vanligt
// formular och far forloppsindikatorn att saga emot det anvandaren ser.
//
// Alla falt ligger i samma formular sa att varden bevaras nar man bladdrar fram
// och tillbaka – bara det aktiva stegets div far en display-klass, ovriga far
// `hidden`. Det aktuella stegets obligatoriska falt valideras innan man kommer
// vidare; servern validerar samma sak defensivt.
//
// Ingen stjarna vid faltens etiketter sedan 2026-12-12 (forbattringslistan,
// punkt 1): alla falt i registreringen kravs, och dar sager markeringen
// ingenting – den gjorde bara formularet oklart. Tilltradesfaltet har heller
// ingen hjalptext under sig sedan samma dag (punkt 2).
//
// Ramen, forloppet, kravraden, korten for upplatelseform, rutan for en
// upptagen adress och den hopfallda "Varför frågar vi det här?" ar
// designforslaget som Kristoffer godkande 2026-12-13 (docs/design.md,
// "Registreringen efter designförslaget 2026-12-13").
//
// I lage `endastBostad` (inloggad utan bostad) visas bara bostadssteget.
//
// Med `nyBostad` ar det formularet for en bostad till (docs/design.md, "Att
// lägga till en bostad", 2026-12-14): bara bostadssteget, med en egen rubrik,
// "Avbryt" i ramen, hjalptexten om inbjudan under adressen och en ruta nar
// adressen redan ar en av hennes bostader. Det sparas av en egen action
// (src/app/bostader/actions.ts), inte av registreringens.
//
// Med `inbjudan` (via koden, docs/design.md "Att bjuda in en delagare") visas
// bara kontosteget, med adressen inbjudan galler ifylld och last – bostaden
// finns redan. Servern skickar vidare till inbjudan nar kontot ar skapat.

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { bytBostad } from "@/app/bostadsval/actions";
import { laggTillBostad } from "@/app/bostader/actions";
import {
  bytTillText,
  NY_BOSTAD_HJALP,
  NY_BOSTAD_RUBRIK,
  REDAN_DIN_RAD,
  redanDinText,
  redanEgenBostad,
  type EgenBostad,
} from "@/lib/bostader";
import { BeloppFalt } from "@/components/belopp-falt";
import { EpostLank } from "@/components/epost-lank";
import { LosenordFalt } from "@/components/losenord-falt";
import { Bekraftelseruta, Falt, FALTFEL_KLASS } from "@/components/skarm";
import {
  Bakatpil,
  Husmarke,
  VAGEN_IN_INPUT_KLASS,
  VAGEN_IN_PRIMARKNAPP,
  VAGEN_IN_TILLBAKA,
} from "@/components/vagen-in";
import { DatumFalt } from "@/components/datum-falt";
import { forsokBorjaInskickning, useDubbelinskickRef } from "@/lib/dubbelinskick";
import { lasEpostForFliken, sparaFranUpptagenAdress } from "@/lib/epost-for-fliken";
import { FORMULARFEL_ATTRIBUT } from "@/lib/formularfel";
import { useFormularfel } from "@/lib/formularfel-klient";
import { idagISverige, TILLTRADE_FORE_GRANSEN } from "@/lib/datum";
import { LOSENORD_MINSTA_LANGD } from "@/lib/losenord";
import { KOM_IGANG_UPPLYSNING } from "@/lib/paminnelser/texter";
import { slutforRegistrering, type RegistreringResultat } from "./actions";
import { Flerbostadshus, Villa } from "@/components/bostadsikoner";
import { AdressFalt } from "./adress-falt";
import { Forlopp, REGISTRERINGENS_STEG } from "./forlopp";
import { Ram } from "./ram";
import {
  bostadsstegetsFel,
  kontostegetsFel,
  TILLTRADESFALTETS_ETIKETT,
  KONTRAKTSDATUM_HJALPTEXT,
  type Registreringsfalt,
} from "./validering";

const START: RegistreringResultat = {};

/** Forklaringsraden under rubriken i steg 1 (docs/design.md,
 *  Registreringsflodet). Steg 2 har ingen. */
export const KONTOSTEGETS_UNDERRAD =
  "Sedan lägger du upp bostaden, och efter det sparar du ditt första kvitto.";

/** Det den hopfallda raden under "Spara bostad" sager. */
export const VARFOR_BOSTADEN =
  "Datumet avgör vilka kvitton som räknas med, och köpeskillingen behövs för att räkna fram vinsten när du säljer.";

const UPPLATELSEFORMER = [
  { varde: "bostadsratt", etikett: "Bostadsrätt", Ikon: Flerbostadshus },
  { varde: "fastighet", etikett: "Villa eller radhus", Ikon: Villa },
] as const;

export function RegistreraFlode({
  endastBostad: baraBostaden = false,
  inbjudan,
  underrad,
  nyBostad,
}: {
  endastBostad?: boolean;
  inbjudan?: { id: string; epost: string };
  underrad?: string;
  /** En bostad till: hennes egna bostader, och dit Avbryt leder. */
  nyBostad?: { egna: EgenBostad[]; avbryt: string };
}) {
  // Laget lases en gang, nar flodet oppnas. Steg 1 skapar en session, och da
  // renderas sidan om som inloggad utan bostad mitt i flodet: utan det har
  // forsvann forloppet och Bakåt i steg 2.
  const [borjarMedBostaden] = useState(baraBostaden);
  const endastBostad = borjarMedBostaden || Boolean(nyBostad);
  const [resultat, action, pagar] = useActionState(nyBostad ? laggTillBostad : slutforRegistrering, START);
  // Adressen som den star, for att kanna igen en som redan ar hennes.
  const [adressNu, setAdressNu] = useState({ adress: "", platsId: "" });
  const redan = nyBostad ? redanEgenBostad(adressNu, nyBostad.egna) : null;
  const [byter, startaByte] = useTransition();
  const pagarRef = useDubbelinskickRef(pagar);

  const forstaSteg = endastBostad ? 2 : 1;
  const [steg, setSteg] = useState(forstaSteg);
  // Kontot finns redan: inloggad (endastBostad) eller skapat i steg 1. Da gar
  // steg 1 bara vidare utan att traffa servern pa nytt.
  const [kontoRedan, setKontoRedan] = useState(endastBostad);

  const [epost, setEpost] = useState(inbjudan?.epost ?? "");
  // Adressen fran inloggningen foljer med i flikens tillstand – aldrig i URL:en
  // (src/lib/epost-for-fliken.ts). Lases efter monteringen, eftersom
  // sessionStorage inte finns pa servern. En inbjudans adress ar last och gar
  // fore.
  useEffect(() => {
    if (inbjudan || endastBostad) return;
    const franFliken = lasEpostForFliken();
    if (franFliken) setEpost((nu) => nu || franFliken);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [losenord, setLosenord] = useState("");
  // Inget forval (docs/design.md, Registreringsflodet: "ett förval är ett
  // svar användaren inte gav"). Ett hus som registrerades utan att nagon
  // tryckte pa kortet blev forut en bostadsratt – och det syns aldrig mer.
  const [upplatelseform, setUpplatelseform] = useState("");
  const [kopeskilling, setKopeskilling] = useState("");

  // Varje avvisning har en mening vid sitt falt, med aria-invalid och
  // bindning, och fokus flyttas dit (docs/design.md, "När ett formulär
  // vägrar"). Registreringen ar det forsta en ny anvandare moter – att fastna
  // dar ar samma sak som att inte komma in. Samma regler och meningar som
  // servern (./validering.ts), och servern sager vilket falt ett fel galler.
  // Flodet har tva steg och skickar sjalv, sa det provar sjalv och anropar
  // visaFel i stallet for att anvanda hookens hanteraSubmit.
  const { formRef, visaFel, felFor, markering, formularfel, rensa } =
    useFormularfel<Registreringsfalt>({ pagar, resultat });

  // Adressen har redan ett konto (docs/design.md, "Adressen har redan ett
  // konto"): en ruta under E-post i stallet for felraden, och losenordet,
  // knappen och villkoren doljs. Rutan hanger pa samma fel som felraden
  // gjorde, sa den forsvinner nar hon andrar nagot – adressen gallde ju den
  // gamla adressen – eller trycker "Det är inte min adress – ändra".
  const upptagen = Boolean(resultat.epostUpptagen) && felFor("epost") !== undefined;
  const epostRef = useRef<HTMLInputElement | null>(null);
  const loggaInRef = useRef<HTMLAnchorElement | null>(null);
  useEffect(() => {
    if (upptagen) loggaInRef.current?.focus();
  }, [upptagen]);

  // Steg 1 skickades och kontot skapades pa servern – ga till bostadssteget.
  useEffect(() => {
    if (resultat.kontoSkapat) {
      setKontoRedan(true);
      // Kontot finns, sa losenordet behovs inte langre nagonstans i flodet
      // och ska inte ligga kvar i sidan (fynd 3, testrundan 2026-12-27).
      setLosenord("");
      setSteg(2);
      rensa();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resultat]);

  // Hela formularet lases som FormData – aven stegets dolda falt och
  // adressfaltet, som ager sitt eget varde.
  function validera(s: number, formular: HTMLFormElement) {
    const data = new FormData(formular);
    return s === 1
      ? kontostegetsFel(data)
      : bostadsstegetsFel(data, idagISverige());
  }

  function hanteraSubmit(e: React.FormEvent<HTMLFormElement>) {
    // Medan rutan for en upptagen adress visas finns ingen knapp att skicka
    // med – men Enter i e-postfaltet skickar anda. Det ska inte forsoka skapa
    // samma konto igen.
    if (upptagen || redan) {
      e.preventDefault();
      return;
    }
    // Steg 1 nar kontot redan finns: bladdra vidare utan serveranrop. Kontot
    // ar skapat och losenordsfaltet borta, sa steget provas inte igen.
    if (steg === 1 && kontoRedan) {
      e.preventDefault();
      rensa();
      setSteg(2);
      return;
    }
    const fel = validera(steg, e.currentTarget);
    if (fel) {
      e.preventDefault();
      visaFel(fel);
      return;
    }
    // Skydd mot dubbel inskickning (CLAUDE.md, "Ingen knapp får skickas två
    // gånger") – se src/lib/dubbelinskick.ts. Gäller bara härifrån och ner:
    // stegen ovan (validering, bläddring utan serveranrop) rör aldrig
    // servern och ska inte spärras av ett tidigare pågående anrop.
    if (!forsokBorjaInskickning(pagarRef)) {
      e.preventDefault();
      return;
    }
    // Ovriga fall lamnas till formularets action:
    //  steg 1 -> skapaKonto, effekten ovan byter till steg 2
    //  steg 2 -> spara bostaden
    rensa();
  }

  function gaBak() {
    rensa();
    setSteg((s) => Math.max(forstaSteg, s - 1));
  }

  function andraAdressen() {
    rensa();
    epostRef.current?.focus();
  }

  const visaForloppet = !nyBostad && !inbjudan;
  const synligKlass = "flex flex-col gap-5";
  const losenordetRacker = losenord.length >= LOSENORD_MINSTA_LANGD;
  // Sidrubriken foljer steget (docs/design.md, Registreringsflodet).
  const rubrik = steg === 1 ? "Skapa konto" : nyBostad ? NY_BOSTAD_RUBRIK : "Lägg upp din bostad";
  // Raden under rubriken: anroparens (inbjudan, endastBostad) gar fore; i
  // tvastegsflodet har bara steg 1 en.
  const raden = underrad ?? (steg === 1 ? KONTOSTEGETS_UNDERRAD : undefined);

  return (
    <Ram
      sidofalt={steg === 1 ? "konto" : "bostad"}
      loggaIn={steg === 1 && !kontoRedan && !inbjudan ? { epost } : undefined}
      avbryt={nyBostad?.avbryt}
    >
      <form
        ref={formRef}
        action={action}
        onSubmit={hanteraSubmit}
        onChange={rensa}
        noValidate
      >
        {inbjudan ? <input type="hidden" name="inbjudan_id" value={inbjudan.id} /> : null}
        {/* Vilket steg servern ska hantera. */}
        <input type="hidden" name="fas" value={steg === 1 ? "konto" : "bostad"} />
        {/* Kontot skapas i steg 1; authId bars vidare till steg 2 (utan
            e-postbekraftelse finns ingen session att lasa det ur). */}
        {resultat.authId ? (
          <input type="hidden" name="authId" value={resultat.authId} />
        ) : null}
        <input
          type="hidden"
          name="harSession"
          value={resultat.harSession ? "1" : "0"}
        />

        {/* Den grona raden om priset – samma tre pastaenden som landningssidans
            prisrad. Inte pa dator, dar det morka faltet sager det. */}
        {steg === 1 ? (
          <p className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-bg-klart px-3 py-1.5 font-granssnitt text-sm font-medium text-text-klart lg:hidden">
            <span aria-hidden>✓</span> Gratis. Inget kort, ingen bindning.
          </p>
        ) : null}

        {visaForloppet ? (
          <div className={`mb-3 flex min-h-[44px] items-center ${steg > forstaSteg ? "justify-between" : ""}`}>
            {steg > forstaSteg ? (
              <button type="button" onClick={gaBak} className={VAGEN_IN_TILLBAKA}>
                <Bakatpil /> Bakåt
              </button>
            ) : null}
            <Forlopp steg={steg} av={REGISTRERINGENS_STEG} />
          </div>
        ) : null}

        <header className="mb-5">
          <h1 className="font-rubrik text-[28px] leading-tight text-text-primar">{rubrik}</h1>
          {raden ? (
            <p className="mt-1.5 font-granssnitt text-sm text-text-sekundar">{raden}</p>
          ) : null}
        </header>

        {/* Kortet. Pa dator ar formularet utan kort – hoger halva ar redan
            --yta-upphojd. */}
        <div className="flex flex-col gap-5 rounded-xl border border-linje bg-yta-upphojd p-5 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0">
          {/* STEG 1 – KONTO */}
          <div className={steg === 1 ? synligKlass : "hidden"}>
            <Falt etikett="E-post" fel={upptagen ? undefined : felFor("epost")}>
              <input
                ref={epostRef}
                type="email"
                name="epost"
                autoComplete="email"
                {...(upptagen ? {} : markering("epost"))}
                value={epost}
                onChange={(e) => setEpost(e.target.value)}
                readOnly={Boolean(inbjudan)}
                className={VAGEN_IN_INPUT_KLASS}
              />
              {inbjudan ? (
                <p className="mt-1.5 font-granssnitt text-sm text-text-sekundar">
                  Inbjudan gäller den här adressen.
                </p>
              ) : null}
            </Falt>

            {upptagen ? (
              <>
                <div
                  role="alert"
                  className="flex flex-col items-center gap-3 rounded-[14px] border border-linje bg-yta-bas px-4 py-5 text-center"
                >
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-yta-upphojd">
                    <Husmarke storlek={24} />
                  </span>
                  <p className="font-rubrik text-xl text-text-primar">Du har redan ett konto</p>
                  {/* Till inloggningen med adressen i flikens tillstand, och en
                      markering att hon kommer harifran – inloggningen visar
                      da "Välkommen tillbaka". */}
                  <EpostLank
                    ref={loggaInRef}
                    href="/login"
                    epost={epost}
                    vidTryck={sparaFranUpptagenAdress}
                    className={VAGEN_IN_PRIMARKNAPP}
                  >
                    Logga in
                  </EpostLank>
                </div>
                <button
                  type="button"
                  onClick={andraAdressen}
                  className="-mt-2 inline-flex min-h-[44px] items-center justify-center font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar"
                >
                  Det är inte min adress – ändra
                </button>
              </>
            ) : null}

            {/* Losenordet doljs medan rutan visas, men bar sitt varde.
                Attributet hidden och ingen layoutklass: en klass som satter
                display skulle vinna over attributet.
                Avstangt utanfor steg 1: ett avstangt falt skickas inte, sa
                losenordet foljer inte med bostaden i steg 2 (fynd 13,
                testrundan 2026-12-21). Nar kontot ar skapat finns faltet inte
                alls, och vardet ar tomt: losenordet ska inte ligga kvar i
                sidan (fynd 3, testrundan 2026-12-27). */}
            {kontoRedan ? null : (
              <div hidden={upptagen}>
                <LosenordFalt
                  etikett="Lösenord"
                  fel={felFor("losenord")}
                  name="losenord"
                  disabled={steg !== 1}
                  autoComplete="new-password"
                  {...markering("losenord")}
                  value={losenord}
                  onChange={(e) => setLosenord(e.target.value)}
                  inputKlass={VAGEN_IN_INPUT_KLASS}
                />
                <Kravrad uppfyllt={losenordetRacker} />
              </div>
            )}
          </div>

          {/* STEG 2 – BOSTADEN */}
          <div className={steg === 2 ? "flex flex-col gap-4" : "hidden"}>
            <div
              role="group"
              aria-labelledby="upplatelseform-etikett"
              {...markering("upplatelseform")}
            >
              <span
                id="upplatelseform-etikett"
                className="mb-1.5 block font-granssnitt text-sm text-text-sekundar"
              >
                Vad äger du?
              </span>
              <div className="grid grid-cols-2 gap-2">
                {UPPLATELSEFORMER.map((o) => {
                  const vald = upplatelseform === o.varde;
                  return (
                    <button
                      key={o.varde}
                      type="button"
                      aria-pressed={vald}
                      onClick={() => {
                        setUpplatelseform(o.varde);
                        rensa();
                      }}
                      className={[
                        "flex h-[92px] flex-col items-center justify-center gap-1.5 rounded-xl border-2 px-2 text-center transition-colors",
                        vald
                          ? "border-text-primar bg-yta-nedsankt"
                          : "border-linje hover:border-text-dampad",
                      ].join(" ")}
                    >
                      <o.Ikon />
                      <span className="font-granssnitt text-sm text-text-primar">
                        {o.etikett}
                      </span>
                    </button>
                  );
                })}
              </div>
              <input type="hidden" name="upplatelseform" value={upplatelseform} />
              {/* Tva knappar, inte ett falt – meningen meddelas och fokus gar
                  till forsta knappen, men aria-invalid hor till inmatning. */}
              {felFor("upplatelseform") ? (
                <p role="alert" className={`mt-1.5 ${FALTFEL_KLASS}`}>
                  {felFor("upplatelseform")}
                </p>
              ) : null}
            </div>

            {/* Kopekontraktets datum (CLAUDE.md, "Datumen", 2026-12-21) –
                gransen for vilka utgifter som ar dina. */}
            <Falt etikett={TILLTRADESFALTETS_ETIKETT} hjalp={KONTRAKTSDATUM_HJALPTEXT}>
              <DatumFalt
                name="inkopsdatum"
                fel={felFor("inkopsdatum")}
                framtidsFelmeddelande="Datumet kan inte ligga i framtiden."
                tidigtFelmeddelande={TILLTRADE_FORE_GRANSEN}
              />
            </Falt>

            <AdressFalt
              fel={felFor("adress")}
              inputKlass={VAGEN_IN_INPUT_KLASS}
              ortSomRad
              narAdressenAndras={nyBostad ? setAdressNu : undefined}
              underFaltet={
                nyBostad ? (
                  <>
                    <p className="mt-1.5 font-granssnitt text-sm text-text-sekundar" data-ny-bostad-hjalp="">
                      {NY_BOSTAD_HJALP}
                    </p>
                    {redan ? (
                      // Adressen ar redan hennes (docs/design.md, "Att lägga
                      // till en bostad"): rutan sager det med ord, och "Spara
                      // bostad" ar avstangd sa lange den star. Lanken byter
                      // till den bostaden, som vaxlaren gor.
                      <div
                        role="status"
                        data-redan-din=""
                        className="mt-3 rounded-[14px] border border-linje bg-yta-bas px-4 py-3"
                      >
                        <p className="font-granssnitt text-sm font-semibold text-text-primar">{redanDinText(redan.namn)}</p>
                        <p className="mt-0.5 font-granssnitt text-sm text-text-sekundar">{REDAN_DIN_RAD}</p>
                        <button
                          type="button"
                          disabled={byter}
                          onClick={() =>
                            startaByte(async () => {
                              const fd = new FormData();
                              fd.set("bostad_id", redan.id);
                              await bytBostad({}, fd);
                            })
                          }
                          className="-my-1.5 mt-0 inline-flex min-h-[44px] items-center font-granssnitt text-sm font-medium text-text-primar underline underline-offset-2 disabled:opacity-60"
                        >
                          {bytTillText(redan.namn)}
                        </button>
                      </div>
                    ) : null}
                  </>
                ) : undefined
              }
            />

            {/* Obligatorisk sedan 2026-11-04 – inget konto skapas utan ett tal
                (docs/design.md, "Ägarandelen frågas från startsidan"). "kr"
                star fast till hoger inne i faltet. */}
            <Falt etikett="Köpeskilling" fel={felFor("kopeskilling")}>
              <KronorFalt
                name="kopeskilling"
                {...markering("kopeskilling")}
                value={kopeskilling}
                onValueChange={setKopeskilling}
              />
            </Falt>
          </div>

          {/* Ett fel som inte hor till nagot falt – t.ex. ingen kontakt med
              inloggningstjansten. Ovriga star vid sitt falt. */}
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
          {resultat.meddelande ? (
            <Bekraftelseruta>{resultat.meddelande}</Bekraftelseruta>
          ) : null}

          {/* Knappen och villkoren finns inte medan rutan for en upptagen
              adress visas – det finns inget att skapa. */}
          {upptagen && steg === 1 ? null : (
          <div className="flex flex-col gap-3">
            <button type="submit" disabled={pagar || redan !== null} className={VAGEN_IN_PRIMARKNAPP}>
              {steg === 1 && !kontoRedan
                ? pagar
                  ? "Skapar konto…"
                  : "Skapa konto"
                : steg === 1
                  ? "Nästa"
                  : pagar
                    ? "Sparar…"
                    : "Spara bostad"}
            </button>

            {/* Undertexten under knappen i steg 1 (docs/design.md,
                "Användarvillkoren godkänns med en mening"). Ingen kryssruta:
                villkoren godkanns genom att kontot skapas, och
                integritetspolicyn lases men godkanns inte – behandlingen
                bygger pa avtal, inte samtycke. Lankarna oppnas i en ny flik sa
                att det paborjade formularet inte forsvinner. */}
            {steg === 1 ? (
              <>
              <p className="text-center font-granssnitt text-sm text-text-sekundar">
                Genom att skapa ett konto godkänner du{" "}
                <Link href="/villkor" target="_blank" className="underline">
                  användarvillkoren
                </Link>{" "}
                och bekräftar att du har läst{" "}
                <Link
                  href="/integritetspolicy"
                  target="_blank"
                  className="underline"
                >
                  integritetspolicyn
                </Link>
                .
              </p>
              {/* Utan den har raden far mejlet Kom igång inte skickas: att den
                  stod har sparas nar kontot skapas (sparaUpplysningen). */}
              {kontoRedan ? null : (
                <p className="text-center font-granssnitt text-sm text-text-sekundar">{KOM_IGANG_UPPLYSNING}</p>
              )}
              </>
            ) : null}
          </div>
          )}

          {/* Varfor bostaden fragas – hopfalld, under en tunn linje. */}
          {steg === 2 ? (
            <details className="group border-t border-linje pt-1">
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 font-granssnitt text-sm text-text-sekundar hover:text-text-primar [&::-webkit-details-marker]:hidden">
                <InfoIkon />
                Varför frågar vi det här?
              </summary>
              <p className="pb-1 font-granssnitt text-sm text-text-sekundar">
                {VARFOR_BOSTADEN}
              </p>
            </details>
          ) : null}
        </div>

        {/* Vagen till inloggningen under kortet – pa telefon. Pa dator star
            den uppe till hoger. */}
        {steg === 1 && !kontoRedan && !inbjudan ? (
          <p className="mt-5 text-center font-granssnitt text-sm text-text-sekundar lg:hidden">
            Har du redan ett konto?{" "}
            <EpostLank
              href="/login"
              epost={epost}
              className="-my-3 inline-flex min-h-[44px] items-center font-semibold text-text-primar underline underline-offset-2"
            >
              Logga in
            </EpostLank>
          </p>
        ) : null}
      </form>
    </Ram>
  );
}

/**
 * Kravraden under losenordet: en tom ring tills losenordet har minst 8 tecken,
 * sedan en fylld bock. Formen bar beskedet och fargen forstarker det, och for
 * upplasare star det i ord (CLAUDE.md, "Ett besked som bara bärs av en färg
 * finns inte").
 */
export function Kravrad({ uppfyllt }: { uppfyllt: boolean }) {
  return (
    <p
      data-kravrad={uppfyllt ? "uppfyllt" : "ej"}
      className="mt-2 flex items-center gap-2 font-granssnitt text-sm text-text-sekundar"
    >
      <span
        aria-hidden
        className={[
          "grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full text-[11px] font-bold leading-none",
          uppfyllt ? "bg-bg-klart text-text-klart" : "border-[1.5px] border-sand-mork",
        ].join(" ")}
      >
        {uppfyllt ? "✓" : null}
      </span>
      Minst {LOSENORD_MINSTA_LANGD} tecken
      <span className="sr-only">{uppfyllt ? " – uppfyllt" : " – inte uppfyllt än"}</span>
    </p>
  );
}

/** Beloppsfaltet med "kr" fast till hoger inne i faltet. Tar emot Falts
 *  bindning (aria-invalid, aria-describedby) och skickar den till faltet. */
function KronorFalt(props: React.ComponentProps<typeof BeloppFalt>) {
  return (
    <div className="relative">
      <BeloppFalt {...props} className={`${VAGEN_IN_INPUT_KLASS} pr-12`} />
      <span
        aria-hidden
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 font-granssnitt text-base text-text-sekundar"
      >
        kr
      </span>
    </div>
  );
}

function InfoIkon() {
  return (
    <svg
      viewBox="0 0 20 20"
      width={18}
      height={18}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      aria-hidden
      className="shrink-0"
    >
      <circle cx="10" cy="10" r="8" />
      <path d="M10 9v5" strokeLinecap="round" />
      <circle cx="10" cy="6.3" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
