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

import { useActionState, useState } from "react";
import { AgarandelFalt } from "@/components/agarandel-falt";
import { Bekraftelsefraga } from "@/components/bekraftelsefraga";
import { BeloppFalt } from "@/components/belopp-falt";
import { DatumFalt } from "@/components/datum-falt";
import { ValKnappar } from "@/components/val-knappar";
import {
  ANNAT_STODS_INTE,
  FRAGA_HUR,
  FRAGA_NAR,
  FRAGA_NYCKLAR,
  FRAGA_PRIS,
  SVAR_ANNAT,
  SVAR_KOP,
  SVAR_SAMMA_DAG,
  SVAR_SENARE,
  kopetsInnebord,
} from "@/lib/agarperioder-text";
import {
  FALTFEL_KLASS,
  Falt,
  HJALPTEXT_KLASS,
  INPUT_KLASS,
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
  /** Utestaende inbjudningar. `andel` ar null for inbjudningar fran innan
   *  andelen fragades. `franDig`: den inloggade bjod in – hennes andel
   *  sanktes da, och forslaget vid en aterkallelse lagger tillbaka inbjudans. */
  inbjudningar: { id: string; epost: string; andel: number | null; franDig: boolean }[];
}

/** Texten overst i inbjudningsformularet: vad som delas (docs/design.md, "Att
 *  bjuda in en delägare"). Visas av SkapaInbjudan, och darmed bade i kortet
 *  Tillgang och i erbjudandet efter andelsfragan pa startsidan. */
export const INBJUDAN_SER_ALLT =
  "Den du bjuder in ser allt: varje kvitto, varje belopp, hela historiken och underlaget. Ni ser samma bostad, och båda kan lägga in nya kvitton.";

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
              <div key={m.epost} className="flex justify-between gap-3 py-1.5">
                <span className="min-w-0 break-words text-text-primar">
                  {m.du ? `${m.epost} (du)` : m.epost}
                </span>
                <span className="shrink-0 tabular-nums text-text-primar">
                  {formateraAndelEllerInteAngiven(m.andel)}
                </span>
              </div>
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
            {notis ? <p className={HJALPTEXT_KLASS}>{notis}</p> : null}
          </div>
        ) : null}

        {steg === "vila" ? (
          <button type="button" onClick={() => setSteg("formular")} className={SEKUNDARKNAPP_KLASS}>
            Bjud in någon till bostaden
          </button>
        ) : (
          <SkapaInbjudan
            egenAndel={egen}
            ovriga={[
              ...data.medlemmar.filter((m) => !m.du).map((m) => m.andel),
              ...data.inbjudningar.map((i) => i.andel),
            ]}
            onKlar={() => setSteg("vila")}
          />
        )}
      </div>
    </>
  );
}

export function SkapaInbjudan({
  egenAndel,
  ovriga,
  avbrytText = "Avbryt",
  onKlar,
}: {
  /** null nar den inte ar angiven – faltet borjar da tomt. */
  egenAndel: number | null;
  /** Andelar som redan ar tagna av andra medlemmar och utestaende inbjudningar.
   *  null = inte angiven, och raknas inte i summan. */
  ovriga: (number | null)[];
  /** Erbjudandet efter andelsfragan sager "Hoppa över" – det avbryter inget. */
  avbrytText?: string;
  onKlar: () => void;
}) {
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
  // Nar delagaren fick sin andel (src/doman/agarperioder.ts). "Ja, samma dag"
  // ar forvalt och beter sig exakt som innan fragan fanns.
  const [nycklar, setNycklar] = useState<"samma" | "senare">("samma");
  const [hur, setHur] = useState<"kop" | "annat" | "">("");
  const [kopdatum, setKopdatum] = useState("");
  const [kopPris, setKopPris] = useState("");

  if (resultat.ok) return <Inbjudningskod resultat={resultat} onKlar={onKlar} />;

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

  return (
    // Skickas fran onSubmit, inte via action-propen: React nollstaller annars
    // formularet nar servern avvisar, och e-postadressen forsvinner
    // (src/lib/skicka-utan-nollstallning.ts).
    <form
      onSubmit={(e) => {
        // Knappen ar avstangd over taket; det har stoppar ocksa Enter i ett
        // falt. Servern vagrar anda (src/lib/inbjudan.ts).
        if (overSumma) {
          e.preventDefault();
          return;
        }
        hanteraSubmit(e);
        skickaUtanNollstallning(e, action);
      }}
      onChange={svar.glom}
      className="flex flex-col gap-4"
    >
      {/* Upplysningen fore beslutet, ovanfor falten pa samma skarm – inte ett
          eget steg med Fortsätt. Den hor till formularet och forsvinner med
          det nar inbjudan ar skapad: nar QR-koden visas ar beslutet fattat
          (docs/design.md, "Att bjuda in en delägare"). Galler bade kortet
          Tillgang och erbjudandet pa startsidan, som bada visar det har
          formularet. */}
      <p className="text-text-primar">{INBJUDAN_SER_ALLT}</p>
      <Falt
        etikett="E-postadress"
        hjalp="Adressen personen loggar in med. Bara den adressen kan använda inbjudan."
      >
        <input type="email" name="epost" autoComplete="off" className={INPUT_KLASS} placeholder="namn@exempel.se" />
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
      <ValKnappar
        fraga={FRAGA_NYCKLAR}
        name="nycklar"
        varde={nycklar}
        val={[
          { varde: "samma", text: SVAR_SAMMA_DAG },
          { varde: "senare", text: SVAR_SENARE },
        ]}
        onVal={setNycklar}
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
        />
      ) : null}
      {/* "På annat sätt" raknas som samma dag – bodelning, gava och arv ar
          medvetet uppskjutna. */}
      {nycklar === "senare" && hur === "annat" ? <p className={HJALPTEXT_KLASS}>{ANNAT_STODS_INTE}</p> : null}
      {nycklar === "senare" && hur === "kop" ? (
        <>
          <Falt etikett={FRAGA_NAR}>
            <DatumFalt
              name="kopdatum"
              onChange={setKopdatum}
              framtidsFelmeddelande="Datumet kan inte ligga i framtiden."
            />
          </Falt>
          <Falt etikett={FRAGA_PRIS}>
            <BeloppFalt
              name="kop_pris"
              value={kopPris}
              onValueChange={setKopPris}
              className={INPUT_KLASS}
              placeholder="t.ex. 500 000"
            />
          </Falt>
          {kopdatum !== "" && egen !== undefined && inbjuden !== undefined ? (
            <p className={HJALPTEXT_KLASS}>
              {kopetsInnebord({ salt: inbjuden, kvar: egen, ar: Number(kopdatum.slice(0, 4)) })}
            </p>
          ) : null}
        </>
      ) : null}
      <p className={HJALPTEXT_KLASS}>
        Andelen avgör vad som står i ditt deklarationsunderlag, och bekräftas när bostaden markeras som såld.
      </p>
      {svar.aktuellt && !svar.aktuellt.ok && svar.aktuellt.fel ? (
        <p role="alert" className={FALTFEL_KLASS}>{svar.aktuellt.fel}</p>
      ) : null}
      {/* Sekundarknappen har ingen egen stil for avstangt lage; samma
          nedtoning som primarknappen, sa att en spärrad knapp inte ser tand ut. */}
      <button
        type="submit"
        disabled={pagar || overSumma !== null}
        className={`${SEKUNDARKNAPP_KLASS} disabled:opacity-60`}
      >
        {pagar ? "Skapar…" : "Skapa inbjudan"}
      </button>
      <button type="button" onClick={onKlar} className={`${TEXTLANK_KLASS} self-start`}>
        {avbrytText}
      </button>
    </form>
  );
}

export function Inbjudningskod({
  resultat,
  onKlar,
}: {
  resultat: Extract<InbjudanResultat, { ok: true }>;
  onKlar: () => void;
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
      <p className="text-text-primar">
        Visa koden för {resultat.epost}, eller skicka länken själv. Appen skickar
        ingenting.
      </p>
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
      <button type="button" onClick={onKlar} className={`${TEXTLANK_KLASS} self-start`}>
        Klar
      </button>
    </div>
  );
}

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
// QR-kod, och ett satt att aterkalla den. Inget mejl skickas – utan vagen
// tillbaka har den som stangde fliken en inbjudan som finns i databasen och
// ingenstans pa hennes skarm.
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
    <div className="flex flex-col gap-1 py-1.5">
      <div className="flex justify-between gap-3">
        <span className="min-w-0 break-words text-text-primar">{epost}</span>
        <span className="shrink-0 tabular-nums text-text-primar">
          {formateraAndelEllerInteAngiven(andel)}
        </span>
      </div>
      <p className="text-text-sekundar">{INBJUDAN_VANTAR}</p>

      {kod.ok && !dold ? (
        <div className="py-2">
          <Inbjudningskod resultat={kod} onKlar={() => setDold(true)} />
        </div>
      ) : fragar ? null : (
        <div className="flex flex-wrap gap-x-4">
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
          <button type="button" onClick={() => setFragar(true)} className={TEXTLANK_KLASS}>
            Återkalla
          </button>
        </div>
      )}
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
