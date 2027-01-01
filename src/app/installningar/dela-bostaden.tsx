"use client";

// Kortet Tillgang (docs/design.md, "Installningssidan" och "Att bjuda in en
// delagare"): vilka som har bostaden, deras andelar och summan, och raden for
// att bjuda in nagon. Hos en ensam agare ar det en enda rad – det ar inte
// brus, det ar dar inbjudan bor.
//
// Inbjudan i tur och ordning, pa plats i kortet:
//   1. texten om att den inbjudna ser allt, ovanfor adressen och andelarna –
//      bada andelarna, med summan synlig medan man skriver. Ett tryck in.
//   2. QR-koden och lanken att kopiera – ingenting skickas
//
// Steget satter BADA andelarna. Den egna kan redan vara angiven – ofta 100 %
// – och ett steg som bara fragade efter den inbjudnas kunde da inte ge henne
// nagot utan att summan sprangde 100 %. Ar den inte angiven borjar faltet
// tomt, aldrig pa 100. Summan provas pa servern
// (src/lib/inbjudan.ts); har visas den bara. Den far garna vara under 100 % –
// kortet namner det utan att kalla det ett fel.

import { SidansBostad } from "@/components/sidans-bostad";
import Link from "next/link";
import { useActionState, useRef, useState, type ReactNode } from "react";
import { AgarandelFalt } from "@/components/agarandel-falt";
import { ARK_TEXTKNAPP_KLASS, Ark } from "@/components/ark";
import { BeloppFalt } from "@/components/belopp-falt";
import { DatumFalt } from "@/components/datum-falt";
import { ValKnappar } from "@/components/val-knappar";
import { AndelarGarInteIhop } from "@/components/andelar-gar-inte-ihop";
import { Inbjudningsark } from "@/app/inbjudan/inbjudningsark";
import {
  INBJUDAN_FINNS_ANDA,
  INBJUDAN_SKAPAD,
  MEJLET_GICK_INTE,
  SKRAPPOSTEN,
  SPARREN,
  SPARREN_SKAL,
  VISA_KODEN_FORTARE,
  mejlatTill,
  visasIgenInteMejlad,
  visasIgenMejlad,
} from "@/lib/inbjudningsmejl-text";
import {
  ANNAT_STODS_INTE,
  FEL_FORE_TILLTRADET,
  FORKLARING_HUR,
  FORKLARING_NYCKLAR,
  FRAGA_HUR,
  FRAGA_NAR,
  HJALP_NAR,
  FRAGA_NYCKLAR,
  FRAGA_PRIS,
  INFO_HUR,
  INFO_NYCKLAR,
  SVAR_ANNAT,
  SVAR_KOP,
  SVAR_SAMMA_DAG,
  SVAR_SENARE,
  kopetForeTilltradet,
  prisPlatshallare,
} from "@/lib/agarperioder-text";
import { oreFranKronor } from "@/lib/format";
import {
  FALTFEL_KLASS,
  Falt,
  HJALPTEXT_KLASS,
  INPUT_KLASS,
  PRIMARKNAPP_KLASS,
  SEKUNDARKNAPP_KLASS,
} from "@/components/skarm";
import { agarandelFel, agarandelFranText } from "@/lib/agarandel";
import { useForhindraDubbelinskick } from "@/lib/dubbelinskick";
import { useGlomtSvar } from "@/lib/formularfel-klient";
import { skickaUtanNollstallning } from "@/lib/skicka-utan-nollstallning";
import {
  andelssummaNotis,
  andelssummaVidInbjudan,
  formateraAndel,
  formateraAndelEllerInteAngiven,
  forslagVidAterkallelse,
  HOGSTA_ANDELSSUMMA,
  summeraAndelar,
} from "@/lib/samagande";
import {
  aterkallaInbjudanAction,
  skapaInbjudanAction,
  visaInbjudanAction,
  type InbjudanResultat,
} from "@/app/inbjudan/actions";

export interface TillgangData {
  /** Alla medlemmar, den inloggade forst. `andel` ar null nar den inte ar angiven. */
  medlemmar: { epost: string; du: boolean; andel: number | null }[];
  /** Raden under varje medlem, per e-postadress: hur hon fick sin andel
   *  (hurAndelenKomText). Saknas en post star ingen rad. */
  hur?: Record<string, string>;
  /** Utestaende inbjudningar. `andel` ar null for inbjudningar fran innan
   *  andelen fragades. `franDig`: den inloggade bjod in – hennes andel
   *  sanktes da, och forslaget vid en aterkallelse lagger tillbaka inbjudans. */
  inbjudningar: { id: string; epost: string; andel: number | null; franDig: boolean }[];
  /** Bostadens koppeskilling i oren, for platshallaren i prisfaltet. null nar
   *  den inte ar angiven. */
  kopeskillingOren?: number | null;
  /** Bostadens inkopsdatum (AAAA-MM-DD): ett kop pa eller fore det
   *  avvisas vid faltet. */
  inkopsdatum?: string | null;
}

/** Kortet runt inbjudans formular. */
const FORMULARKORT_KLASS = "rounded-xl border border-linje bg-yta-upphojd p-5 font-granssnitt text-sm";

// 44 px hog (docs/design.md, "Vad 44 px-regeln gäller").
const TEXTLANK_KLASS =
  "inline-flex min-h-[44px] items-center font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar";

export function TillgangKort({ data }: { data: TillgangData }) {
  // Den grona raden efter en aterkallelse (docs/design.md, "Återkallelsen
  // frågar först"). Den bor har, eftersom inbjudans rad forsvinner nar sidan
  // revalideras.
  const [aterkallad, setAterkallad] = useState<{ epost: string; andel: number | null } | null>(null);
  const delad = data.medlemmar.length > 1 || data.inbjudningar.length > 0;
  // En andel som inte ar angiven hoppas over i summan – den ar varken noll
  // eller hundra (src/lib/samagande.ts, summeraAndelar).
  const summa = summeraAndelar([
    ...data.medlemmar.map((m) => m.andel),
    ...data.inbjudningar.map((i) => i.andel),
  ]);
  const egen = data.medlemmar.find((m) => m.du)?.andel ?? null;
  const notis = andelssummaNotis(summa, [
    ...data.medlemmar.map((m) => ({ vem: m.du ? "du" : m.epost, andel: m.andel })),
    ...data.inbjudningar.map((i) => ({ vem: i.epost, andel: i.andel, inbjudan: true })),
  ]);

  return (
    <>
      <div className="p-4 pb-0">
        <h2 className="font-rubrik text-base text-text-primar">Tillgång</h2>
      </div>
      <div className="flex flex-col gap-3 p-4 font-granssnitt text-sm">
        {aterkallad ? (
          <p className="flex items-start gap-2.5 text-[15px] text-text-primar" data-aterkallad="" role="status">
            <span
              aria-hidden
              className="mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-bg-klart text-[13px] text-text-klart"
            >
              ✓
            </span>
            <span>{aterkalladText(aterkallad.epost, aterkallad.andel)}</span>
          </p>
        ) : null}
        {delad ? (
          <div>
            {data.medlemmar.map((m) => (
              <PersonRad
                key={m.epost}
                epost={m.epost}
                namn={m.du ? `${m.epost} (du)` : m.epost}
                andel={m.andel}
                under={data.hur?.[m.epost] ? <p className="text-text-sekundar">{data.hur[m.epost]}</p> : null}
              />
            ))}
            {data.inbjudningar.map((i) => (
              <UtestaendeInbjudan
                key={i.id}
                id={i.id}
                epost={i.epost}
                andel={i.andel}
                egen={egen}
                franDig={i.franDig}
                andra={[
                  ...data.medlemmar.filter((m) => !m.du).map((m) => ({ epost: m.epost, andel: m.andel })),
                  ...data.inbjudningar.filter((a) => a.id !== i.id).map((a) => ({ epost: a.epost, andel: a.andel })),
                ]}
                onAterkallad={(epost, andel) => setAterkallad({ epost, andel })}
                forslag={forslagVidAterkallelse({
                  egen,
                  inbjudan: i.andel,
                  franDig: i.franDig,
                  ovriga: [
                    ...data.medlemmar.filter((m) => !m.du).map((m) => m.andel),
                    ...data.inbjudningar.filter((a) => a.id !== i.id).map((a) => a.andel),
                  ],
                })}
              />
            ))}
            <div className="flex justify-between gap-3 border-t border-linje py-1.5">
              <span className="text-text-sekundar">Summa</span>
              <span className="tabular-nums text-text-primar">{formateraAndel(summa)}</span>
            </div>
            {notis && summa > HOGSTA_ANDELSSUMMA ? (
              <AndelarGarInteIhop text={notis} />
            ) : notis ? (
              <p className={HJALPTEXT_KLASS}>{notis}</p>
            ) : null}
          </div>
        ) : null}

        {/* En egen sida i samma form som steget Bjud in en delägare
            (docs/design.md, "Bjud in från Inställningar"). */}
        <Link href="/installningar/bjud-in" className={SEKUNDARKNAPP_KLASS}>
          {BJUD_IN_KNAPP}
        </Link>
      </div>
    </>
  );
}

/** Knappen i kortet Tillgang, och rubriken pa sidan den leder till. */
export const BJUD_IN_KNAPP = "Bjud in någon till bostaden";
/** Faltet for den egna andelen pa inbjudningssidan i installningarna. */
export const DIN_ANDEL = "Din andel";
export const DIN_ANDEL_HJALP = "Ändra den om ni delar på ägandet.";
/** Hjalptexten och rutan nar bostaden redan har andra delagare (docs/design.md,
 *  "När bostaden redan har andra delägare"). */
export const DIN_ANDEL_HJALP_FLERA = "Ändra den om den nya delägaren får en del av din.";
export const INGET_KVAR =
  "Andelarna är redan 100 %. Vill du ge den nya delägaren något, sänk din andel ovan. De andras andelar ändrar de själva.";

const EPOST_MONSTER = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SkapaInbjudan({
  egenAndel,
  ovriga,
  avbrytText = "Avbryt",
  egenAndelFalt = false,
  flerDelagare = false,
  kopeskillingOren = null,
  inkopsdatum = null,
  ovanfor,
  kort,
  onKlar,
  uppdateraInteSidorna = false,
}: {
  /** Bostadens koppeskilling i oren: platshallaren i prisfaltet ar den
   *  ganger delagarens andel (docs/design.md, "Steget Bjud in en delägare"). */
  kopeskillingOren?: number | null;
  /** Bostadens inkopsdatum (AAAA-MM-DD). Ett kop pa eller fore det sags
   *  vid datumfaltet sa snart det ar ifyllt, och Skapa inbjudan ar avstangd
   *  sa lange (docs/design.md, "Delägare som fick sina andelar vid olika
   *  tillfällen"). */
  inkopsdatum?: string | null;
  /** Steget: rubriken och raden om vad som delas, ovanfor formularet. De ar
   *  en upplysning fore beslutet och forsvinner med formularet. */
  ovanfor?: ReactNode;
  /** null nar den inte ar angiven – faltet borjar da tomt. */
  egenAndel: number | null;
  /** Andelar som redan ar tagna av andra medlemmar och utestaende inbjudningar.
   *  null = inte angiven, och raknas inte i summan. */
  ovriga: (number | null)[];
  /** Steget efter andelsfragan sager "Inte nu" – det avbryter inget. */
  avbrytText?: string;
  /** Installningarna: den egna andelen ar ett falt, forst bland andelarna
   *  (docs/design.md, "Bjud in från Inställningar"). I steget efter
   *  andelsfragan ar den redan sparad och skickas med som den ar. */
  egenAndelFalt?: boolean;
  /** Bostaden har redan andra delagare eller vantande inbjudningar: rutan nar
   *  inget ar kvar, platshallaren som det som ryms och hjalptexten om att
   *  delen tas fran hennes (docs/design.md, "När bostaden redan har andra
   *  delägare"). */
  flerDelagare?: boolean;
  /** Kortet overst, med andelarna som de star i falten medan hon skriver
   *  (null = tomt eller ogiltigt). Forsvinner med formularet. */
  kort?: (andelar: { egen: number | null; inbjuden: number; ovriga: number }) => ReactNode;
  onKlar: () => void;
  /** Steget Bjud in en delagare: servern uppdaterar inga sidor efter en
   *  skapad inbjudan, sa att skarmen med koden star kvar
   *  (src/app/inbjudan/actions.ts). */
  uppdateraInteSidorna?: boolean;
}) {
  const [epost, setEpost] = useState("");
  const [resultat, action, pagar] = useActionState<InbjudanResultat, FormData>(
    skapaInbjudanAction,
    {},
  );
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  // Serverns fel galler det hon skickade: andrar hon nagot forsvinner det.
  const svar = useGlomtSvar(resultat);
  // Tomt nar den egna andelen inte ar angiven – aldrig 100 som gissning.
  const [egenText, setEgenText] = useState(egenAndel === null ? "" : String(egenAndel).replace(".", ","));
  const [inbjudenText, setInbjudenText] = useState("");
  // Nar delagaren fick sin andel (src/doman/agarperioder.ts). Inget forval
  // sedan 2026-12-18 (docs/design.md, "Delägare som fick sina andelar vid
  // olika tillfällen"): Skapa inbjudan ar avstangd tills fragan ar besvarad.
  const [nycklar, setNycklar] = useState<"samma" | "senare" | "">("");
  const [hur, setHur] = useState<"kop" | "annat" | "">("");
  const [kopdatum, setKopdatum] = useState("");
  const [kopPris, setKopPris] = useState("");

  if (resultat.ok) {
    return (
      <div className={FORMULARKORT_KLASS}>
        <Inbjudningskod resultat={resultat} onKlar={onKlar} />
      </div>
    );
  }

  // Summan medan man skriver. Ett tomt eller ogiltigt falt raknas inte – det
  // har sitt eget felmeddelande under faltet.
  const egen = agarandelFranText(egenText);
  const inbjuden = inbjudenText.trim() === "" ? undefined : agarandelFranText(inbjudenText);
  const summa = summeraAndelar([...ovriga, egen ?? null, inbjuden ?? null]);
  const ovrigaSumma = summeraAndelar(ovriga);
  // Over taket bar tre saker beskedet, och ingen av dem ar en farg
  // (docs/design.md, "Summan av andelarna får inte överstiga 100 %"): en
  // mening vid faltet, faltet market ogiltigt, och en inbjudan som inte gar att
  // skapa. Meningen och regeln ar serverns egna (andelssummaVidInbjudan), sa att
  // de tva sidorna inte kan vagra olika. Under 100 % ar tillatet.
  const overSumma = andelssummaVidInbjudan(summa);
  // Nasta i forsta steget: en giltig adress, andelar utan fel och summan
  // under taket. Felen ar desamma som forut och star vid sina falt.
  const egenOgiltig = egenText.trim() !== "" && agarandelFel(egenText) !== null;
  const inbjudenOgiltig = inbjudenText.trim() !== "" && agarandelFel(inbjudenText) !== null;
  const kanGaVidare = EPOST_MONSTER.test(epost.trim()) && overSumma === null && !egenOgiltig && !inbjudenOgiltig;
  // Varje fraga som syns ar besvarad (docs/design.md, "Steget Bjud in en
  // delägare"). Servern provar samma sak och sager vad som saknas.
  const kopPrisOren = oreFranKronor(kopPris);
  const kopForeTilltradet = kopetForeTilltradet(kopdatum, inkopsdatum);
  const fragornaBesvarade =
    nycklar === "samma" ||
    (nycklar === "senare" &&
      (hur === "annat" || (hur === "kop" && kopdatum !== "" && !kopForeTilltradet && kopPrisOren !== null && kopPrisOren > 0)));
  // Steget har ingen Nasta: allt prövas på en gång. Den inbjudnas andel maste
  // vara ifylld, inte bara giltig.
  const kanSkapa =
    overSumma === null && fragornaBesvarade && kanGaVidare && inbjudenText.trim() !== "" && egen !== undefined;

  // Fragorna om nar och hur delagaren fick sin andel – samma i installningarnas
  // andra steg och i steget efter andelsfragan.
  const fragorna = (
    <>
      <ValKnappar
        fraga={FRAGA_NYCKLAR}
        name="nycklar"
        varde={nycklar}
        val={[
          { varde: "samma", text: SVAR_SAMMA_DAG },
          { varde: "senare", text: SVAR_SENARE },
        ]}
        onVal={setNycklar}
        info={{ namn: INFO_NYCKLAR, text: FORKLARING_NYCKLAR }}
      />
      {nycklar === "senare" ? (
        <ValKnappar
          fraga={FRAGA_HUR}
          name="hur_andelen"
          varde={hur}
          val={[
            { varde: "kop", text: SVAR_KOP },
            { varde: "annat", text: SVAR_ANNAT },
          ]}
          onVal={setHur}
          info={{ namn: INFO_HUR, text: FORKLARING_HUR }}
        />
      ) : null}
      {/* "På annat sätt" raknas som samma dag – bodelning, gava och arv ar
          medvetet uppskjutna. Meningen star alltid: den sager att appen raknar
          annorlunda an hon kan tro, och hor aldrig bakom en informationsknapp. */}
      {nycklar === "senare" && hur === "annat" ? <p className="text-text-primar">{ANNAT_STODS_INTE}</p> : null}
      {nycklar === "senare" && hur === "kop" ? (
        <>
          <Falt etikett={FRAGA_NAR} hjalp={HJALP_NAR}>
            <DatumFalt
              name="kopdatum"
              onChange={setKopdatum}
              framtidsFelmeddelande="Datumet kan inte ligga i framtiden."
              fel={kopForeTilltradet ? FEL_FORE_TILLTRADET : undefined}
            />
          </Falt>
          {/* Ingen mening under priset sedan 2026-12-18: det den sa star i
              delforsaljningens deklaration. Platshallaren ar ett exempel ur
              koppeskillingen, aldrig ett varde. */}
          <Falt etikett={FRAGA_PRIS}>
            <BeloppFalt
              name="kop_pris"
              value={kopPris}
              onValueChange={setKopPris}
              className={INPUT_KLASS}
              placeholder={prisPlatshallare(kopeskillingOren, inbjuden)}
            />
          </Falt>
        </>
      ) : null}
    </>
  );

  const serverfel =
    svar.aktuellt && !svar.aktuellt.ok && svar.aktuellt.fel ? (
      <p role="alert" className={FALTFEL_KLASS}>{svar.aktuellt.fel}</p>
    ) : null;

  // Det som ar kvar nar den egna och ovrigas andelar ar dragna, under det
  // tomma andelsfaltet.
  const resten = 100 - (egen ?? 0) - ovrigaSumma;
  // Med andra delagare: det som ryms ar platshallaren, och nar ingenting ryms
  // star rutan direkt i stallet for Resten.
  const kvar = Math.round(resten * 100) / 100;
  const ingetKvar = flerDelagare && kvar <= 0;
  const platshallare = flerDelagare ? (kvar > 0 ? `t.ex. ${String(kvar).replace(".", ",")}` : "") : undefined;

  return (
    <>
      {kort?.({
        egen: egen ?? null,
        inbjuden: inbjuden ?? 0,
        ovriga: ovrigaSumma,
      })}
      {ovanfor}
      {/* Skickas fran onSubmit, inte via action-propen: React nollstaller annars
          formularet nar servern avvisar, och e-postadressen forsvinner
          (src/lib/skicka-utan-nollstallning.ts). */}
      <form
        onSubmit={(e) => {
          // Knappen ar avstangd tills allt ar besvarat; det har stoppar ocksa
          // Enter i ett falt. Servern vagrar anda (src/lib/inbjudan.ts).
          if (!kanSkapa) {
            e.preventDefault();
            return;
          }
          hanteraSubmit(e);
          skickaUtanNollstallning(e, action);
        }}
        onChange={svar.glom}
        className={`${FORMULARKORT_KLASS} flex flex-col gap-4`}
      >
        {uppdateraInteSidorna ? <input type="hidden" name="uppdatera_sidorna" value="nej" /> : null}
        {egenAndelFalt ? null : (
          // Den egna andelen ar redan sparad och ar inget falt har; den
          // skickas med som den sparades.
          <input type="hidden" name="egen_andel" value={egenText} />
        )}
        <Falt etikett="Delägarens e-post">
          <input
            type="email"
            name="epost"
            autoComplete="off"
            className={INPUT_KLASS}
            placeholder="namn@exempel.se"
            onChange={(e) => setEpost(e.currentTarget.value)}
          />
        </Falt>
        {/* Pa datorn star de tva andelsfalten pa samma rad, nar den egna ar
            ett falt (docs/design.md, "Bjud in från Inställningar"). */}
        <div className={egenAndelFalt ? "flex flex-col gap-4 sm:grid sm:grid-cols-2 sm:items-start sm:gap-x-4" : "contents"}>
          {egenAndelFalt ? (
            <Falt etikett={DIN_ANDEL} hjalp={flerDelagare ? DIN_ANDEL_HJALP_FLERA : DIN_ANDEL_HJALP}>
              <AgarandelFalt name="egen_andel" defaultValue={egenText} onVarde={setEgenText} />
            </Falt>
          ) : null}
          <div>
            <Falt etikett="Delägarens andel">
              <AgarandelFalt
                name="inbjuden_andel"
                onVarde={setInbjudenText}
                fel={overSumma ?? undefined}
                felSomRuta
                platshallare={platshallare}
              />
            </Falt>
            {inbjudenText.trim() === "" && resten > 0 ? (
              <span
                data-resten=""
                className="mt-2 inline-flex min-h-[36px] items-center rounded-full border border-sand-mork px-3.5 text-sm text-text-primar"
              >
                {`Resten: ${formateraAndel(resten)}`}
              </span>
            ) : null}
          </div>
          {inbjudenText.trim() === "" && ingetKvar ? (
            <div data-inget-kvar="" className="sm:col-span-2 [&>div]:mt-0">
              <AndelarGarInteIhop text={INGET_KVAR} />
            </div>
          ) : null}
        </div>
        {fragorna}
        {serverfel}
        <div className="flex flex-col gap-1 pt-1">
          <button type="submit" disabled={pagar || !kanSkapa} className={PRIMARKNAPP_KLASS}>
            {pagar ? "Skapar…" : "Skapa inbjudan"}
          </button>
          <button
            type="button"
            onClick={onKlar}
            className="inline-flex min-h-[44px] items-center justify-center self-center px-3 font-granssnitt text-base text-text-primar underline underline-offset-4"
          >
            {avbrytText}
          </button>
        </div>
        <SidansBostad />
      </form>
    </>
  );
}

export function Inbjudningskod({
  resultat,
  onKlar,
  utanKlar = false,
}: {
  resultat: Extract<InbjudanResultat, { ok: true }>;
  onKlar: () => void;
  /** Skarmen har "Klar" i sin fasta fot. */
  utanKlar?: boolean;
}) {
  const [kopierad, setKopierad] = useState<"ja" | "fel" | null>(null);
  const lankfalt = useRef<HTMLInputElement | null>(null);

  // Clipboard API:t forst. Vagrar det – Claude-appens inbyggda webblasare
  // avvisar varje skrivning med NotAllowedError, uppmatt 2026-12-18 – kopieras
  // lanken fran faltet med execCommand, som dar fungerar. Felet visas bara nar
  // bada vagrar (tester/inbjudan-kopiera-dom.test.ts).
  async function kopiera() {
    const knapp = document.activeElement;
    try {
      await navigator.clipboard.writeText(resultat.lank);
      setKopierad("ja");
      return;
    } catch {
      // Vidare till faltet nedan.
    }
    const falt = lankfalt.current;
    let ok = false;
    if (falt) {
      falt.focus();
      falt.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      if (knapp instanceof HTMLElement) knapp.focus();
    }
    setKopierad(ok ? "ja" : "fel");
  }

  return (
    <div className="flex flex-col gap-3">
      <Mejlrad resultat={resultat} />
      {/* SVG:en genereras pa servern ur lanken (qrcode) – ingen anvandartext i den. */}
      <div
        className="mx-auto w-full max-w-[240px] [&>svg]:h-auto [&>svg]:w-full"
        aria-label="QR-kod till inbjudan"
        role="img"
        dangerouslySetInnerHTML={{ __html: resultat.qrSvg }}
      />
      <input
        ref={lankfalt}
        readOnly
        value={resultat.lank}
        onFocus={(e) => e.currentTarget.select()}
        className={INPUT_KLASS}
        aria-label="Länk till inbjudan"
      />
      <button type="button" onClick={kopiera} className={SEKUNDARKNAPP_KLASS}>
        {kopierad === "ja" ? "Länken är kopierad" : "Kopiera länken"}
      </button>
      {kopierad === "fel" ? (
        <p role="alert" className={FALTFEL_KLASS}>Länken gick inte att kopiera – markera den och kopiera själv.</p>
      ) : null}
      <p className={HJALPTEXT_KLASS}>
        {resultat.harKonto
          ? `${resultat.epost} har redan ett konto. Inbjudan dyker upp på startsidan nästa gång någon loggar in med adressen.`
          : `Inbjudan dyker också upp på startsidan när någon loggar in med ${resultat.epost}.`}
      </p>
      {utanKlar ? null : (
        <button type="button" onClick={onKlar} className={`${TEXTLANK_KLASS} self-start`}>
          Klar
        </button>
      )}
    </div>
  );
}

// Raden om mejlet, overst ovanfor koden (docs/design.md, "Inbjudningsmejlet").
// En just skapad inbjudan har rubriken och utfallet av mejlet; en lank som
// visas igen sager om den har mejlats.
function Mejlrad({ resultat }: { resultat: Extract<InbjudanResultat, { ok: true }> }) {
  if (resultat.mejl === undefined) {
    return (
      <p className="text-text-primar" data-mejlrad="">
        {resultat.mejlad ? visasIgenMejlad(resultat.epost) : visasIgenInteMejlad(resultat.epost)}
      </p>
    );
  }
  return (
    <>
      <h2 className="font-rubrik text-2xl leading-tight text-text-primar">{INBJUDAN_SKAPAD}</h2>
      {resultat.mejl === "skickat" ? (
        <>
          <p className="flex items-start gap-2.5 text-[15px] text-text-primar" data-mejlrad="skickat" role="status">
            <span
              aria-hidden
              className="mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-bg-klart text-[13px] text-text-klart"
            >
              ✓
            </span>
            <span>
              <b className="font-semibold">{mejlatTill(resultat.epost)}</b> {SKRAPPOSTEN}
            </span>
          </p>
          <p className="text-text-primar">{VISA_KODEN_FORTARE}</p>
        </>
      ) : (
        <div data-mejlrad={resultat.mejl} role="status">
          <AndelarGarInteIhop
            text={
              resultat.mejl === "sparr"
                ? `${SPARREN} ${SPARREN_SKAL} ${INBJUDAN_FINNS_ANDA}`
                : `${MEJLET_GICK_INTE} ${INBJUDAN_FINNS_ANDA}`
            }
          />
        </div>
      )}
    </>
  );
}

/** Initialerna i personens ruta: forsta bokstaven i upp till tva delar av
 *  adressens namn – anna.berg@ ger AB, sara@ ger S. */
export function initialer(epost: string): string {
  const delar = epost.split("@")[0].split(/[._-]+/).filter(Boolean);
  return delar
    .slice(0, 2)
    .map((d) => d[0]!.toUpperCase())
    .join("");
}

function Avatar({ epost, streckad = false }: { epost: string; streckad?: boolean }) {
  return (
    <span
      aria-hidden
      data-avatar={streckad ? "streckad" : ""}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-granssnitt text-sm font-medium text-text-primar ${
        streckad ? "border border-dashed border-sand-mork" : "bg-yta-nedsankt"
      }`}
    >
      {initialer(epost)}
    </span>
  );
}

// En person i kortet Tillgang (docs/design.md, "Inställningssidan, ny form"):
// rutan med initialer, adressen och andelen, och en dampad rad under.
function PersonRad({
  epost,
  namn,
  andel,
  streckad = false,
  under,
}: {
  epost: string;
  namn: string;
  andel: number | null;
  streckad?: boolean;
  under: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 py-2" data-person="">
      <Avatar epost={epost} streckad={streckad} />
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-3">
          <span className="min-w-0 break-words text-text-primar">{namn}</span>
          <span className="shrink-0 tabular-nums text-text-primar">{formateraAndelEllerInteAngiven(andel)}</span>
        </div>
        {under}
      </div>
    </div>
  );
}

/** Andelar over 100 %: dagens mening i en ruta, med den forsta meningen i
 *  fetstil (docs/design.md, "Inställningssidan, ny form"). */
/** Vagen tillbaka till samma lank och kod – i kortet Tillgang och i raden pa
 *  startskarmen (src/app/inbjudan/vantande-inbjudan.tsx). */
export const VISA_LANKEN_IGEN = "Visa länken igen";

// Aterkallelsens ark (docs/design.md, "Återkallelsen frågar först" och "Och
// frågan tar med din andel"; arket beslutat av Kristoffer 2026-12-18).
// Lydelserna star i tabellen dar och provas i tester/aterkalla-ark-dom.test.ts.
export function aterkallaRubrik(epost: string): string {
  return `Återkalla inbjudan till ${epost}?`;
}
export const ATERKALLA_MENING = "Länken och QR-koden slutar fungera. Vill du bjuda in igen skapar du en ny inbjudan.";
export const ATERKALLA_LISTA = "Andelarna efter återkallelsen";
export const ATERKALLA_DU = "Du";
export const ATERKALLA_INGEN_ANDEL = "ingen andel";
export const ATERKALLA_FALT = "Din andel efter återkallelsen";
export function aterkallaHjalpTillbaka(epost: string, andel: number): string {
  return `${epost} skulle ha fått ${formateraAndel(andel)}. Den läggs tillbaka på din andel – ändra om ni äger bostaden på annat sätt.`;
}
export const ATERKALLA_HJALP = "Ändra den om ni äger bostaden på annat sätt.";
export const ATERKALLA_KNAPP = "Återkalla inbjudan";
export function aterkalladText(epost: string, andel: number | null): string {
  const forsta = `Inbjudan till ${epost} är återkallad.`;
  return andel === null ? forsta : `${forsta} Din andel är ${formateraAndel(andel)}.`;
}

/** Raden "Väntar på svar" – skiljer en inbjudan fran ett medlemskap vid en
 *  blick (docs/design.md, "Att bjuda in en delägare"). */
export const INBJUDAN_VANTAR = "Väntar på svar";

// En utestaende inbjudan i kortet Tillgang (docs/design.md, "Att bjuda in en
// delägare"): adressen, "Väntar på svar", en vag tillbaka till samma lank och
// QR-kod, och ett satt att aterkalla den. Mejlet kan ha hamnat fel eller inte
// gatt fram, och lanken kan behova skickas pa annat satt.
function UtestaendeInbjudan({
  id,
  epost,
  andel,
  egen,
  franDig,
  andra,
  forslag,
  onAterkallad,
}: {
  id: string;
  epost: string;
  andel: number | null;
  /** Den inloggades andel nu. */
  egen: number | null;
  franDig: boolean;
  /** De andra medlemmarna och de andra vantande inbjudningarna, i kortets ordning. */
  andra: { epost: string; andel: number | null }[];
  /** Forslaget i faltet (forslagVidAterkallelse); null = tomt. */
  forslag: number | null;
  onAterkallad: (epost: string, andel: number | null) => void;
}) {
  // "Visa länken igen" och "Återkalla" oppnar var sitt ark (docs/design.md,
  // "Väntande inbjudan i ett ark" och "Återkallelsen frågar först"), och
  // fokus gar tillbaka till knappen nar arket stangs.
  const [visar, setVisar] = useState(false);
  const [fragar, setFragar] = useState(false);
  const visaKnapp = useRef<HTMLButtonElement | null>(null);
  const aterkallaKnapp = useRef<HTMLButtonElement | null>(null);

  return (
    <div className="flex flex-col gap-1">
      {/* Streckad ruta, och raden under adressen bar "Väntar på svar" och de
          tva lankarna (docs/design.md, "Inställningssidan, ny form"). */}
      <PersonRad
        epost={epost}
        namn={epost}
        andel={andel}
        streckad
        under={
          <div className="flex flex-col items-start text-text-sekundar">
            <span>{INBJUDAN_VANTAR}</span>
            {/* Länkarna står på en egen rad, så att ingen rad börjar med en
                punkt när raden inte ryms (uppmätt vid 390 px). De har 44 px
                tryckyta, och -my-2.5 hindrar att den gör raden 44 px hög. */}
            <span className="-my-2.5 inline-flex items-center gap-x-1.5 whitespace-nowrap">
              <button
                ref={visaKnapp}
                type="button"
                aria-haspopup="dialog"
                data-inbjudan={id}
                onClick={() => setVisar(true)}
                className={TEXTLANK_KLASS}
              >
                {VISA_LANKEN_IGEN}
              </button>
              <span aria-hidden>·</span>
              <button
                ref={aterkallaKnapp}
                type="button"
                aria-haspopup="dialog"
                onClick={() => setFragar(true)}
                className={TEXTLANK_KLASS}
              >
                Återkalla
              </button>
            </span>
          </div>
        }
      />

      {visar ? (
        <Inbjudningsark
          inbjudanId={id}
          epost={epost}
          onStang={() => {
            setVisar(false);
            visaKnapp.current?.focus();
          }}
        />
      ) : null}
      {fragar ? (
        <AterkallaArk
          id={id}
          epost={epost}
          andel={andel}
          egen={egen}
          franDig={franDig}
          andra={andra}
          forslag={forslag}
          onStang={() => {
            setFragar(false);
            aterkallaKnapp.current?.focus();
          }}
          onAterkallad={(ny) => {
            setFragar(false);
            onAterkallad(epost, ny);
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Arket for en aterkallelse: fragan som rubrik, meningen om lanken, listan med
 * andelarna efter aterkallelsen, faltet for den egna andelen och Återkalla
 * inbjudan med Avbryt under. Faltet ar forifyllt med ett forslag hon ser och
 * kan ratta; tomt ar ett fel har, till skillnad fran andra andelsfalt, och en
 * summa over 100 % star i samma ruta som i inbjudan. Hur forslaget raknas
 * fram (forslagVidAterkallelse) ar oforandrat.
 */
export function AterkallaArk({
  id,
  epost,
  andel,
  egen,
  franDig,
  andra,
  forslag,
  onStang,
  onAterkallad,
}: {
  id: string;
  epost: string;
  andel: number | null;
  egen: number | null;
  franDig: boolean;
  andra: { epost: string; andel: number | null }[];
  forslag: number | null;
  onStang: () => void;
  onAterkallad: (andel: number | null) => void;
}) {
  // Efter ett lyckat svar stangs arket och kortet far den grona raden. Ett
  // ref, sa att atgarden alltid ser den senaste anroparen.
  const klar = useRef(onAterkallad);
  klar.current = onAterkallad;
  const [resultat, action, pagar] = useActionState<{ fel?: string }, FormData>(async (foreg, fd) => {
    const r = await aterkallaInbjudanAction(foreg, fd);
    if (!r.fel) klar.current(agarandelFranText(String(fd.get("egen_andel") ?? "")) ?? null);
    return r;
  }, {});
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  // Serverns fel galler andelen hon skickade, inte den hon skriver sedan.
  const svar = useGlomtSvar(resultat);
  const [text, setText] = useState(forslag === null ? "" : String(forslag).replace(".", ","));

  const ny = agarandelFranText(text);
  const ogiltig = agarandelFel(text) !== null;
  const summa = summeraAndelar([...andra.map((a) => a.andel), ny ?? null]);
  const overSumma = ny === undefined ? null : andelssummaVidInbjudan(summa);
  const kanAterkalla = !ogiltig && ny !== undefined && overSumma === null;
  const tillbaka = franDig && andel !== null && egen !== null && forslag !== null && forslag > egen;

  return (
    <Ark rubrik={aterkallaRubrik(epost)} onStang={onStang} data="aterkalla-ark">
      <p className="text-[15px] text-text-primar">{ATERKALLA_MENING}</p>

      <section data-andel-efter="" className="flex flex-col gap-1.5">
        <h3 className="font-granssnitt text-xs font-medium uppercase tracking-[0.06em] text-text-sekundar">
          {ATERKALLA_LISTA}
        </h3>
        <ul className="overflow-hidden rounded-lg border border-linje">
          <AterkallaRad namn={ATERKALLA_DU}>
            {formateraAndelEllerInteAngiven(egen)}
            {ny !== undefined && ny !== egen ? (
              <>
                {" → "}
                <b className="font-semibold">{formateraAndel(ny)}</b>
              </>
            ) : null}
          </AterkallaRad>
          {andra.map((a) => (
            <AterkallaRad key={a.epost} namn={a.epost}>
              {formateraAndelEllerInteAngiven(a.andel)}
            </AterkallaRad>
          ))}
          <AterkallaRad namn={epost}>
            {andel === null ? null : (
              <>
                <s>{formateraAndel(andel)}</s>{" "}
              </>
            )}
            <span className="text-text-sekundar">{ATERKALLA_INGEN_ANDEL}</span>
          </AterkallaRad>
        </ul>
      </section>

      {/* Skickas fran onSubmit, inte via action-propen: React nollstaller annars
          formularet nar servern avvisar (src/lib/skicka-utan-nollstallning.ts). */}
      <form
        onSubmit={(e) => {
          if (!kanAterkalla) {
            e.preventDefault();
            return;
          }
          hanteraSubmit(e);
          skickaUtanNollstallning(e, action);
        }}
        className="flex flex-col gap-3"
      >
        <input type="hidden" name="inbjudan_id" value={id} />
        <Falt etikett={ATERKALLA_FALT} hjalp={tillbaka ? aterkallaHjalpTillbaka(epost, andel) : ATERKALLA_HJALP}>
          <AgarandelFalt
            name="egen_andel"
            defaultValue={text}
            onVarde={(t) => {
              setText(t);
              svar.glom();
            }}
            fel={overSumma ?? undefined}
            felSomRuta
          />
        </Falt>
        {svar.aktuellt?.fel ? (
          <p role="alert" className={FALTFEL_KLASS}>
            {svar.aktuellt.fel}
          </p>
        ) : null}
        {/* Avbryt under knappen, också på datorn (beslutat av Kristoffer
            2026-12-18). */}
        <div className="flex flex-col gap-1 pt-1">
          <button type="submit" disabled={pagar || !kanAterkalla} className={PRIMARKNAPP_KLASS}>
            {pagar ? "Återkallar…" : ATERKALLA_KNAPP}
          </button>
          <button type="button" onClick={onStang} disabled={pagar} className={ARK_TEXTKNAPP_KLASS}>
            Avbryt
          </button>
        </div>
        <SidansBostad />
      </form>
    </Ark>
  );
}

function AterkallaRad({ namn, children }: { namn: string; children: ReactNode }) {
  return (
    <li className="flex items-baseline justify-between gap-3 border-b border-linje bg-yta-nedsankt/40 px-3 py-2.5 last:border-b-0">
      <span data-namn="" className="min-w-0 break-words text-text-primar">
        {namn}
      </span>
      <span data-andel="" className="shrink-0 tabular-nums text-text-primar">
        {children}
      </span>
    </li>
  );
}
