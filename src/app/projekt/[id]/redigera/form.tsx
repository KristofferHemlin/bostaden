"use client";

// Projektsidans del Frågorna (produktspec 6.4, docs/design.md, "Projektsidan
// ändras i delar"): fragetradet, merkostnaden, skicket och "Hur vet du det?".
// Namnet och delen av bostaden hor till Vad och var och stalls inte har –
// utom namnet for ett projekt utan svar, dar det ar fragetradets forsta
// fraga (docs/design.md, "Projekt som skapades före omläggningen").
// Fragorna kommer fran <FragetradetFalt> – samma komponent som genomgangens
// fas 2, sa fragorna aldrig glider isar mellan flodena.

import type { Kopstillfalle } from "@/doman/fragetradet";
import Link from "next/link";
import { useActionState, useRef, useState, type FormEvent } from "react";
import { redigeraProjekt, type ProjektResultat } from "../../actions";
import {
  FragetradetFalt,
  fragetradetsValidering,
  type FragetradetVarden,
} from "../../fragetradet";
import { useFormularfel } from "@/lib/formularfel-klient";
import type { FragetradetFaltnamn } from "@/lib/fragetradet-formdata";
import { forsakringValidering, type ForsakringUIState } from "@/lib/forsakring-formdata";
import { ForsakringDoldaFalt, Forsakringsfragan } from "../../forsakringsfragan";
import {
  FALTFEL_KLASS,
  Meddelanderuta,
  PRIMARKNAPP_KLASS,
  SEKUNDARKNAPP_KLASS,
} from "@/components/skarm";
import { AVBRYT_KLASS, FastFot, Topprad, ToppradInnehall } from "@/components/kvitto/topprad";
import { FORMULARFEL_ATTRIBUT } from "@/lib/formularfel";
import { tolkaFragetradetSvaren } from "@/lib/fragetradet-formdata";
import {
  ARKETS_RUBRIK,
  BEHALL_SOM_DET_VAR,
  SPARA_ANDRINGEN,
  andringarVidSparande,
  type Svarslage,
} from "@/lib/andringsarket";

const START: ProjektResultat = {};

export function RedigeraProjektForm({
  projektId,
  tillbaka,
  aterTill = null,
  varden,
  medNamn,
  projektetsBelopp,
  projektetHarRot,
  projektetsSumma,
  merkostnadAndrad,
  skickForsaljning,
  kop,
  forsakring,
  titel,
  sparat,
  sparatSkickForsaljning = null,
}: {
  /** De sparade svaren – arket "Det här ändras om du sparar" jamfor med dem
   *  (src/lib/andringsarket.ts). */
  sparat: Svarslage;
  /** Det sparade skicket vid forsaljningen, null utan svar. */
  sparatSkickForsaljning?: number | null;
  /** Topradens titel: "Frågorna", eller "Berätta vad du gjort" for ett
   *  projekt utan svar. */
  titel: string;
  /** Forsakringsfragan, sist i Frågorna (docs/design.md,
   *  "Försäkringsärendet"). Utelamnad nar projektet inte har nagot hon
   *  betalat – da stalls den inte, och ett sparat svar ror ingen. */
  forsakring?: { betalt: number; initial: ForsakringUIState; andrad: string | null };
  /** Fler an en medlem – se <Fragetradet>. */
  kop: Kopstillfalle;
  projektId: string;
  /** Dit Avbryt leder: dar hon kom ifran. Sparandet leder till projektet. */
  tillbaka: string;
  /** En deklarations adress nar hon kom fran dess fraga: sparandet leder
   *  dit i stallet (CLAUDE.md, "Kvittona efter försäljningen"). */
  aterTill?: string | null;
  varden: FragetradetVarden;
  /** Namnfragan, bara for ett projekt utan svar – se ovan. */
  medNamn: boolean;
  /** Projektets belopp i oren, fore ROT – merkostnaden maste vara mindre. */
  projektetsBelopp: number;
  /** Bar nagot av projektets kvitton ROT? Valjer merkostnadsfragans lydelse. */
  projektetHarRot: boolean;
  /** Projektets summa i oren, efter ROT – visas under ett svar som gor hela
   *  beloppet till grundforbattring. */
  projektetsSumma: number;
  /** Fragan som stalls igen nar projektet andrats sedan merkostnaden
   *  besvarades (CLAUDE.md, steg 2), eller null. */
  merkostnadAndrad: string | null;
  /** Fraga 7 – se FragetradetFalt. Utelamnad fore forsaljningen. */
  skickForsaljning?: string;
}) {
  const [resultat, spara, sparar] = useActionState(redigeraProjekt, START);
  const [forsakringSvar, setForsakringSvar] = useState<ForsakringUIState>(
    forsakring?.initial ?? { arende: "", text: "" },
  );
  const {
    formRef,
    hanteraSubmit: hanteraSparaSubmit,
    faltfel,
    formularfel,
    rensa: rensaFel,
  } = useFormularfel<FragetradetFaltnamn>({
    pagar: sparar,
    resultat,
    validera: (formData) =>
      fragetradetsValidering(projektetsBelopp, projektetHarRot)(formData) ??
      (forsakring ? forsakringValidering(forsakring.betalt)(formData) : null),
  });

  // Arket (designforslaget "Hela resan", F7–F8): visas i stallet for att
  // spara nar andringen far foljder, och sparar forst nar hon bekraftat.
  const [ark, setArk] = useState<string[] | null>(null);
  const bekraftat = useRef(false);
  function hanteraSubmit(e: FormEvent<HTMLFormElement>) {
    if (!bekraftat.current) {
      const tolkat = tolkaFragetradetSvaren(new FormData(e.currentTarget), {
        belopp: projektetsBelopp,
        harRot: projektetHarRot,
      });
      // Ett svar som inte gar att tolka visas som fel av den vanliga vagen.
      if (!("fel" in tolkat)) {
        const rader = andringarVidSparande({
          fore: sparat,
          efter: tolkat,
          belopp: projektetsBelopp,
          skickForsaljning: sparatSkickForsaljning,
        });
        if (rader.length > 0) {
          e.preventDefault();
          setArk(rader);
          return;
        }
      }
    }
    bekraftat.current = false;
    hanteraSparaSubmit(e);
  }

  return (
    <>
      {/* Topprad med Avbryt och titeln, Spara fast i foten (docs/design.md,
          "Projektsidorna, ny form"). Avbryt lamnar henne dar hon stod. */}
      <Topprad
        titel={titel}
        avbryt={
          <Link href={tillbaka} className={AVBRYT_KLASS}>
            Avbryt
          </Link>
        }
      />
      <ToppradInnehall>
        <form
          ref={formRef}
          action={spara}
          onSubmit={hanteraSubmit}
          noValidate
          className="flex flex-col gap-6 rounded-xl border border-linje bg-yta-upphojd p-5"
        >
          <input type="hidden" name="projekt_id" value={projektId} />
          {aterTill ? <input type="hidden" name="tillbaka" value={aterTill} /> : null}

          {/* Omfragningen (CLAUDE.md, steg 2): det gamla svaret star forifyllt
              nedan, och att spara det – andrat eller inte – ar svaret. */}
          {merkostnadAndrad ? <Meddelanderuta>{merkostnadAndrad}</Meddelanderuta> : null}
          {/* Samma omfragning for forsakringsersattningen; fragan star
              nedanfor, sa ingen lank (docs/design.md, "Försäkringsärendet"). */}
          {forsakring?.andrad ? <Meddelanderuta>{forsakring.andrad}</Meddelanderuta> : null}

          {/* Fragorna under varandra: hon andrar ett svar, och en fraga per
              skarm hade tvingat henne att stega sig fram till det
              (docs/design.md, "Projektsidorna, ny form"). Hjalptexterna bakom
              lanken. */}
          <FragetradetFalt
            initial={varden}
            fel={faltfel}
            onAndring={() => {
              rensaFel();
              // Ett nytt svar gor arket inaktuellt.
              setArk(null);
            }}
            helaBeloppet={projektetsSumma}
            // Utan belopp att vaga den mot skjuts merkostnadsfragan upp
            // (docs/design.md, "Att skapa ett projekt"); ett givet svar star kvar.
            merkostnadsfragan={
              projektetsBelopp > 0
                ? { belopp: projektetsBelopp, harRot: projektetHarRot }
                : undefined
            }
            skickForsaljning={skickForsaljning}
            kop={kop}
            utanNamn={!medNamn}
            hjalpBakomLank
            // Fraga 8 hor hemma har (docs/design.md, "Det hör hemma i Ändra
            // projektet"); ett sparat svar visas alltid.
            motiveringsfragan={{ harSparatSvar: varden.motivering.trim() !== "" }}
          />

          {forsakring ? (
            <>
              <Forsakringsfragan
                varde={forsakringSvar}
                betalt={forsakring.betalt}
                hjalpBakomLank
                fel={faltfel?.falt === "forsakringsersattning" ? faltfel.fel : undefined}
                onChange={(nytt) => {
                  setForsakringSvar(nytt);
                  setArk(null);
                  rensaFel();
                }}
              />
              <ForsakringDoldaFalt varde={forsakringSvar} />
            </>
          ) : null}

          {/* Bara fel som inte hor till nagon fraga star har – resten star vid
              sin fraga (docs/design.md, "Nar ett formular vagrar"). */}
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

          {ark ? (
            <section
              role="dialog"
              aria-modal="false"
              aria-labelledby="andringsarket"
              className="fixed inset-x-0 bottom-0 z-30 border-t border-linje bg-yta-upphojd pb-[env(safe-area-inset-bottom)] shadow-lg"
              data-andringsark=""
            >
              <div className="mx-auto flex max-w-md flex-col gap-3 px-4 py-4">
                <h2 id="andringsarket" className="font-rubrik text-lg text-text-primar">
                  {ARKETS_RUBRIK}
                </h2>
                <ul className="flex flex-col gap-2 font-granssnitt text-base text-text-primar">
                  {ark.map((r) => (
                    <li key={r} className="border-l-2 border-sand-mork pl-3">
                      {r}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={sparar}
                  onClick={() => {
                    bekraftat.current = true;
                    setArk(null);
                    formRef.current?.requestSubmit();
                  }}
                  className={PRIMARKNAPP_KLASS}
                >
                  {SPARA_ANDRINGEN}
                </button>
                <Link href={tillbaka} className={SEKUNDARKNAPP_KLASS}>
                  {BEHALL_SOM_DET_VAR}
                </Link>
              </div>
            </section>
          ) : (
            <FastFot>
              <button type="submit" disabled={sparar} className={PRIMARKNAPP_KLASS}>
                {sparar ? "Sparar…" : "Spara ändringar"}
              </button>
            </FastFot>
          )}
        </form>
      </ToppradInnehall>
    </>
  );
}
