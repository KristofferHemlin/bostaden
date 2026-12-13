"use client";

// "Välj bland dina kvitton" (docs/design.md, "Att lägga kvitton till ett projekt
// som redan finns"): samma kryssrutelista som projektskapandets sista steg
// (src/components/kvitto-kryssruta.tsx), och samma merkostnadsfalt – som
// visas nar projektet vantar pa fragan och de valda kvittona ger det ett
// belopp. Spärren provas fore inskickning med samma regel som servern.

import Link from "next/link";
import { useActionState, useState } from "react";
import { laggTillKvitton, type LaggTillKvittonResultat } from "./actions";
import { MerkostnadFalt } from "@/app/projekt/fragetradet";
import { KvittoKryssLista, type ValbartKvitto } from "@/components/kvitto-kryssruta";
import { FALTFEL_KLASS, HJALPTEXT_KLASS, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { AVBRYT_KLASS, FastFot, Topprad, ToppradInnehall } from "@/components/kvitto/topprad";
import { antalKvittonText } from "@/lib/kvittolista";
import { merkostnadFragasVid } from "@/doman/kvittokoppling";
import { FALTFEL_ATTRIBUT, FORMULARFEL_ATTRIBUT } from "@/lib/formularfel";
import { useFormularfel } from "@/lib/formularfel-klient";
import { provaLikvardigtByte } from "@/lib/fragetradet-formdata";
import { oreFranKronor } from "@/lib/format";

const START: LaggTillKvittonResultat = {};

/** Fotens knapp (docs/design.md, "Projektsidorna, ny form"): "Lägg till 2
 *  kvitton", "Lägg till 1 kvitto", och "Lägg till" nar inget ar valt. */
export function laggTillText(antal: number): string {
  return antal === 0 ? "Lägg till" : `Lägg till ${antalKvittonText(antal)}`;
}

export function LaggTillKvittonFormular({
  projektId,
  tillbaka,
  projekt,
  beloppFore,
  rotFore,
  kvitton,
}: {
  projektId: string;
  /** Dit Avbryt leder: dar hon kom ifran. Sparandet leder till projektet. */
  tillbaka: string;
  projekt: { atgardstyp: string | null; battre_kvalitet: boolean | null; merkostnad: number | null };
  /** Projektets belopp innan nagot lagts till, i oren. */
  beloppFore: number;
  /** Bar projektets kvitton redan ROT? Valjer bara merkostnadsfragans lydelse. */
  rotFore: boolean;
  kvitton: ValbartKvitto[];
}) {
  const [resultat, action, pagar] = useActionState(laggTillKvitton, START);
  const [valda, setValda] = useState<Set<string>>(new Set());
  const [likvardigtText, setLikvardigtText] = useState("");

  const valdaKvitton = kvitton.filter((k) => valda.has(k.id));
  const beloppEfter = beloppFore + valdaKvitton.reduce((s, k) => s + k.bidrag, 0);
  const harRot = rotFore || valdaKvitton.some((k) => k.rot);
  const fragas = merkostnadFragasVid(projekt, beloppEfter);

  const { formRef, hanteraSubmit, faltfel, formularfel, rensa } = useFormularfel<"kvitton" | "merkostnad">({
    pagar,
    resultat,
    validera: () => {
      if (valda.size === 0) return { fel: "Välj minst ett kvitto.", falt: "kvitton" };
      if (!fragas) return null;
      const svar = provaLikvardigtByte(oreFranKronor(likvardigtText), beloppEfter, harRot);
      return "fel" in svar ? { fel: svar.fel, falt: "merkostnad" } : null;
    },
  });

  function vaxla(id: string) {
    setValda((f) => {
      const ny = new Set(f);
      if (ny.has(id)) ny.delete(id);
      else ny.add(id);
      return ny;
    });
    rensa();
  }

  const topprad = (
    <Topprad
      titel="Välj bland dina kvitton"
      // Avbryt lamnar henne dar hon stod (docs/design.md, "Att välja till
      // kvitton slutar på projektsidan, men bara när något sparats").
      avbryt={
        <Link href={tillbaka} className={AVBRYT_KLASS}>
          Avbryt
        </Link>
      }
    />
  );

  if (kvitton.length === 0) {
    return (
      <>
        {topprad}
        <ToppradInnehall>
          <div className="rounded-xl border border-linje bg-yta-upphojd p-5">
            <p className={HJALPTEXT_KLASS}>Alla kvitton du lagt in hör redan till ett projekt.</p>
            <Link href={tillbaka} className={`${PRIMARKNAPP_KLASS} mt-4`}>
              Tillbaka
            </Link>
          </div>
        </ToppradInnehall>
      </>
    );
  }

  return (
    <>
      {topprad}
      <ToppradInnehall>
        <form
          ref={formRef}
          action={action}
          onSubmit={hanteraSubmit}
          noValidate
          className="flex flex-col gap-6 rounded-xl border border-linje bg-yta-upphojd p-5"
        >
          <input type="hidden" name="projekt_id" value={projektId} />
          <fieldset className="min-w-0" {...(faltfel?.falt === "kvitton" ? { [FALTFEL_ATTRIBUT]: "" } : {})}>
            <legend className={HJALPTEXT_KLASS}>Kvitton som inte är helt kopplade.</legend>
            <KvittoKryssLista kvitton={kvitton} valda={valda} onVaxla={vaxla} />
            {faltfel?.falt === "kvitton" ? (
              <p role="alert" className={`mt-1.5 ${FALTFEL_KLASS}`}>
                {faltfel.fel}
              </p>
            ) : null}
          </fieldset>
          {[...valda].map((id) => (
            <input key={id} type="hidden" name="kostnad_ider" value={id} />
          ))}

          {/* Projektet vantade pa merkostnaden, och nu finns ett belopp: fragan
              ar aktuell och stalls har, inte i en upplysning efterat. */}
          {fragas ? (
            <>
              <MerkostnadFalt
                varde={likvardigtText}
                fel={faltfel?.falt === "merkostnad" ? faltfel.fel : undefined}
                belopp={beloppEfter}
                harRot={harRot}
                onChange={(d) => {
                  setLikvardigtText(d.likvardigtText ?? "");
                  rensa();
                }}
              />
              <input type="hidden" name="likvardigt_byte" value={likvardigtText} />
            </>
          ) : null}

          {formularfel ? (
            <p role="alert" tabIndex={-1} {...{ [FORMULARFEL_ATTRIBUT]: "" }} className={`${FALTFEL_KLASS} outline-none`}>
              {formularfel}
            </p>
          ) : null}

          <FastFot>
            <button type="submit" disabled={pagar} className={PRIMARKNAPP_KLASS}>
              {pagar ? "Sparar…" : laggTillText(valda.size)}
            </button>
          </FastFot>
        </form>
      </ToppradInnehall>
    </>
  );
}
