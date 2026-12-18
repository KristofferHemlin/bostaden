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

import { useActionState, useState, type ReactNode } from "react";
import { Helskarm } from "@/components/helskarm";
import { AVBRYT_KLASS, FastFot, Stegindikator } from "@/components/kvitto/topprad";
import { AgarandelFalt } from "@/components/agarandel-falt";
import { Bekraftelsefraga } from "@/components/bekraftelsefraga";
import { BeloppFalt } from "@/components/belopp-falt";
import { DatumFalt } from "@/components/datum-falt";
import { ValKnappar } from "@/components/val-knappar";
import { AndelarGarInteIhop } from "@/components/andelar-gar-inte-ihop";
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
  /** Bostadens tilltradesdatum (AAAA-MM-DD): ett kop pa eller fore det
   *  avvisas vid faltet. */
  tilltradesdatum?: string | null;
}

/** Texten overst i inbjudningsformularet: vad som delas (docs/design.md, "Att
 *  bjuda in en delägare"). Visas av SkapaInbjudan, och darmed bade i kortet
 *  Tillgang och i erbjudandet efter andelsfragan pa startsidan. */
export const INBJUDAN_SER_ALLT =
  "Den du bjuder in ser allt: varje kvitto, varje belopp, hela historiken och underlaget. Ni ser samma bostad, och båda kan lägga in nya kvitton.";

/** Kortet runt inbjudans formular. */
const FORMULARKORT_KLASS = "rounded-xl border border-linje bg-yta-upphojd p-5 font-granssnitt text-sm";

// 44 px hog (docs/design.md, "Vad 44 px-regeln gäller").
const TEXTLANK_KLASS =
  "inline-flex min-h-[44px] items-center font-granssnitt text-sm text-text-sekundar underline underline-offset-2 hover:text-text-primar";

export function TillgangKort({ data }: { data: TillgangData }) {
  const [steg, setSteg] = useState<"vila" | "formular">("vila");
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

        <button type="button" onClick={() => setSteg("formular")} className={SEKUNDARKNAPP_KLASS}>
          Bjud in någon till bostaden
        </button>
        {/* Inbjudan ar en egen skarm i samma form som Nytt kvitto
            (docs/design.md, "Inställningssidan, ny form"). */}
        {steg === "formular" ? (
          <SkapaInbjudan
            somSkarm
            egenAndel={egen}
            kopeskillingOren={data.kopeskillingOren ?? null}
            tilltradesdatum={data.tilltradesdatum ?? null}
            ovriga={[
              ...data.medlemmar.filter((m) => !m.du).map((m) => m.andel),
              ...data.inbjudningar.map((i) => i.andel),
            ]}
            onKlar={() => setSteg("vila")}
          />
        ) : null}
      </div>
    </>
  );
}

/** Inbjudans tva steg i installningarna (docs/design.md, "Inställningssidan,
 *  ny form"). */
export const INBJUDAN_STEGEN = ["Andelarna", "Tillträdet"] as const;

const EPOST_MONSTER = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SkapaInbjudan({
  egenAndel,
  ovriga,
  avbrytText = "Avbryt",
  somSkarm = false,
  kopeskillingOren = null,
  tilltradesdatum = null,
  ovanfor,
  onKlar,
}: {
  /** Bostadens koppeskilling i oren: platshallaren i prisfaltet ar den
   *  ganger delagarens andel (docs/design.md, "Steget Bjud in en delägare"). */
  kopeskillingOren?: number | null;
  /** Bostadens tilltradesdatum (AAAA-MM-DD). Ett kop pa eller fore det sags
   *  vid datumfaltet sa snart det ar ifyllt, och Skapa inbjudan ar avstangd
   *  sa lange (docs/design.md, "Delägare som fick sina andelar vid olika
   *  tillfällen"). */
  tilltradesdatum?: string | null;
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
  /** Installningarna: en egen skarm med tva steg och fast fot. Steget efter
   *  andelsfragan har formularet pa en skarm, utan den egna andelen som falt
   *  (docs/design.md, "Steget Bjud in en delägare"). */
  somSkarm?: boolean;
  onKlar: () => void;
}) {
  const [steg, setSteg] = useState<1 | 2>(1);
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
    if (!somSkarm) {
      return (
        <div className={FORMULARKORT_KLASS}>
          <Inbjudningskod resultat={resultat} onKlar={onKlar} />
        </div>
      );
    }
    // Koden och lanken som forut, och foten "Klar" tillbaka till
    // installningarna.
    return (
      <Helskarm titel="Bjud in" avbryt={<span aria-hidden />}>
        <div className="rounded-xl border border-linje bg-yta-upphojd p-5 font-granssnitt text-sm">
          <Inbjudningskod resultat={resultat} onKlar={onKlar} utanKlar />
        </div>
        <FastFot>
          <button type="button" onClick={onKlar} className={PRIMARKNAPP_KLASS}>
            Klar
          </button>
        </FastFot>
      </Helskarm>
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
  const kopForeTilltradet = kopetForeTilltradet(kopdatum, tilltradesdatum);
  const fragornaBesvarade =
    nycklar === "samma" ||
    (nycklar === "senare" &&
      (hur === "annat" || (hur === "kop" && kopdatum !== "" && !kopForeTilltradet && kopPrisOren !== null && kopPrisOren > 0)));
  // Steget har ingen Nasta: allt prövas på en gång. Den inbjudnas andel maste
  // vara ifylld, inte bara giltig.
  const kanSkapa =
    overSumma === null &&
    fragornaBesvarade &&
    (somSkarm || (kanGaVidare && inbjudenText.trim() !== "" && egen !== undefined));

  const steg1 = (
    <>
      <p className="text-text-primar">{INBJUDAN_SER_ALLT}</p>
      <Falt
        etikett="E-postadress"
        hjalp="Adressen personen loggar in med. Bara den adressen kan använda inbjudan."
      >
        <input
          type="email"
          name="epost"
          autoComplete="off"
          className={INPUT_KLASS}
          placeholder="namn@exempel.se"
          onChange={(e) => setEpost(e.currentTarget.value)}
        />
      </Falt>
      <Falt etikett="Din ägarandel" hjalp="Ändra den om ni delar på ägandet.">
        <AgarandelFalt name="egen_andel" defaultValue={egenText} onVarde={setEgenText} />
      </Falt>
      <Falt etikett="Den inbjudnas ägarandel">
        <AgarandelFalt name="inbjuden_andel" onVarde={setInbjudenText} fel={overSumma ?? undefined} />
      </Falt>
      <div className="flex justify-between gap-3">
        <span className="text-text-sekundar">
          {ovrigaSumma > 0 ? `Tillsammans, med övrigas ${formateraAndel(ovrigaSumma)}` : "Tillsammans"}
        </span>
        {/* Fargen forstarker, meningen vid faltet ovan bar beskedet. */}
        <span className={`tabular-nums ${summa > HOGSTA_ANDELSSUMMA ? "text-accent" : "text-text-primar"}`}>
          {formateraAndel(summa)}
        </span>
      </div>
    </>
  );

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
          <Falt etikett={FRAGA_NAR}>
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

  const steg2 = (
    <>
      {fragorna}
      <p className={HJALPTEXT_KLASS}>
        Andelen avgör vad som står i ditt deklarationsunderlag, och bekräftas när bostaden markeras som såld.
      </p>
      {serverfel}
    </>
  );

  if (somSkarm) {
    return (
      <Helskarm
        titel="Bjud in"
        avbryt={
          <button type="button" onClick={onKlar} className={AVBRYT_KLASS}>
            Avbryt
          </button>
        }
        steg={<Stegindikator aktuellt={steg} steg={INBJUDAN_STEGEN} />}
      >
        <form
          onSubmit={(e) => {
            // Enter i forsta steget gar vidare, det skickar inte.
            if (steg === 1) {
              e.preventDefault();
              if (kanGaVidare) setSteg(2);
              return;
            }
            if (!kanSkapa) {
              e.preventDefault();
              return;
            }
            hanteraSubmit(e);
            skickaUtanNollstallning(e, action);
          }}
          onChange={svar.glom}
          className={FORMULARKORT_KLASS}
        >
          {/* Bada stegen ligger kvar i formularet, sa att allt skickas med.
              Det doljda skalet har ingen layoutklass: en display-klass pa
              samma element skulle vinna over hidden. */}
          <div hidden={steg !== 1} data-inbjudan-steg="1">
            <div className="flex flex-col gap-4">{steg1}</div>
          </div>
          <div hidden={steg !== 2} data-inbjudan-steg="2">
            <div className="flex flex-col gap-4">{steg2}</div>
          </div>
          <FastFot>
            {steg === 1 ? (
              <button
                key="nasta"
                type="button"
                disabled={!kanGaVidare}
                onClick={() => setSteg(2)}
                className={PRIMARKNAPP_KLASS}
              >
                Nästa
              </button>
            ) : (
              <div key="skapa" className="flex gap-3">
                <button type="button" onClick={() => setSteg(1)} className={SEKUNDARKNAPP_KLASS}>
                  Tillbaka
                </button>
                <button type="submit" disabled={pagar || !kanSkapa} className={PRIMARKNAPP_KLASS}>
                  {pagar ? "Skapar…" : "Skapa inbjudan"}
                </button>
              </div>
            )}
          </FastFot>
        </form>
      </Helskarm>
    );
  }

  // Det som ar kvar nar den egna och ovrigas andelar ar dragna, under det
  // tomma andelsfaltet.
  const resten = 100 - (egen ?? 0) - ovrigaSumma;

  return (
    <>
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
        {/* Den egna andelen ar redan sparad och ar inget falt har; den skickas
            med som den sparades. */}
        <input type="hidden" name="egen_andel" value={egenText} />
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
        <div>
          <Falt etikett="Delägarens andel">
            <AgarandelFalt name="inbjuden_andel" onVarde={setInbjudenText} fel={overSumma ?? undefined} felSomRuta />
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

  async function kopiera() {
    try {
      await navigator.clipboard.writeText(resultat.lank);
      setKopierad("ja");
    } catch {
      setKopierad("fel");
    }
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

/** Fragan fore en aterkallelse, ordagrant ur docs/design.md ("Återkallelsen
 *  frågar först"); tester/aterkalla-inbjudan-fragar.test.ts laser den dar. */
export function aterkallaFraga(epost: string): string {
  return `Återkalla inbjudan till ${epost}? Länken och QR-koden slutar fungera, och vill du bjuda in igen skapar du en ny inbjudan.`;
}
export const ATERKALLA_JA = "Ja, återkalla";

/** Faltet i fragan (docs/design.md, "Och frågan tar med din andel"). */
export const ATERKALLA_ANDEL_ETIKETT = "Din ägarandel";
export const ATERKALLA_ANDEL_HJALP = "Din andel när inbjudan är återkallad. Lämnar du fältet tomt ändras den inte.";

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
  forslag,
}: {
  id: string;
  epost: string;
  andel: number | null;
  /** Forslaget i faltet "Din ägarandel" (forslagVidAterkallelse); null = tomt. */
  forslag: number | null;
}) {
  const [resultat, action, pagar] = useActionState(aterkallaInbjudanAction, {});
  const hanteraSubmit = useForhindraDubbelinskick(pagar);
  const [kod, visaKod, hamtar] = useActionState<InbjudanResultat, FormData>(visaInbjudanAction, {});
  const hanteraVisa = useForhindraDubbelinskick(hamtar);
  // Koden visas tills hon trycker Klar. Ett nytt tryck pa "Visa länken igen"
  // visar den igen.
  const [dold, setDold] = useState(false);
  // Återkallelsen fragar forst (docs/design.md, "Återkallelsen frågar
  // först"). Felet star i fragan, sa att den som svarat ja ser att det inte
  // blev gjort.
  const [fragar, setFragar] = useState(false);
  // Faltets text, for att stanga av ja-svaret medan den ar ogiltig: felet
  // star redan under faltet, och ett tryck skulle bara ge samma fel en gang
  // till fran servern. Tomt ar inget fel har – det lamnar andelen orord.
  const [andelText, setAndelText] = useState(forslag === null ? "" : String(forslag).replace(".", ","));
  const andelOgiltig = andelText.trim() !== "" && agarandelFel(andelText) !== null;
  // Serverns fel galler andelen hon skickade, inte den hon skriver sedan.
  const svar = useGlomtSvar(resultat);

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
            {kod.ok && !dold ? null : fragar ? null : (
              // Länkarna står på en egen rad, så att ingen rad börjar med en
              // punkt när raden inte ryms (uppmätt vid 390 px). De har 44 px
              // tryckyta, och -my-2.5 hindrar att den gör raden 44 px hög.
              <span className="-my-2.5 inline-flex items-center gap-x-1.5 whitespace-nowrap">
                <form
                  action={visaKod}
                  onSubmit={(e) => {
                    hanteraVisa(e);
                    setDold(false);
                  }}
                >
                  <input type="hidden" name="inbjudan_id" value={id} />
                  <button type="submit" disabled={hamtar} className={TEXTLANK_KLASS}>
                    {hamtar ? "Hämtar…" : VISA_LANKEN_IGEN}
                  </button>
                </form>
                <span aria-hidden>·</span>
                <button type="button" onClick={() => setFragar(true)} className={TEXTLANK_KLASS}>
                  Återkalla
                </button>
              </span>
            )}
          </div>
        }
      />

      {kod.ok && !dold ? (
        <div className="py-2">
          <Inbjudningskod resultat={kod} onKlar={() => setDold(true)} />
        </div>
      ) : null}
      {fragar ? (
        <Bekraftelsefraga
          id={`bekrafta-aterkalla-${id}`}
          fraga={aterkallaFraga(epost)}
          fel={svar.aktuellt?.fel}
          form={{
            action,
            onSubmit: hanteraSubmit,
            dolda: <input type="hidden" name="inbjudan_id" value={id} />,
          }}
          // Den egna andelen sanktes nar inbjudan skapades; fragan tar med
          // den, forifylld med ett forslag hon ser och kan ratta. Tomt lamnar
          // den orord (docs/design.md, "Och frågan tar med din andel").
          falt={
            <Falt etikett={ATERKALLA_ANDEL_ETIKETT} hjalp={ATERKALLA_ANDEL_HJALP}>
              <AgarandelFalt
                name="egen_andel"
                defaultValue={andelText}
                onVarde={(t) => {
                  setAndelText(t);
                  svar.glom();
                }}
                tomtTillatet
              />
            </Falt>
          }
          bekrafta={{ text: pagar ? "Återkallar…" : ATERKALLA_JA, submit: true, disabled: pagar || andelOgiltig }}
          avbryt={{ text: "Avbryt", onClick: () => setFragar(false), disabled: pagar }}
          className="py-2"
        />
      ) : null}
      {!kod.ok && kod.fel ? <p role="alert" className={FALTFEL_KLASS}>{kod.fel}</p> : null}
    </div>
  );
}
