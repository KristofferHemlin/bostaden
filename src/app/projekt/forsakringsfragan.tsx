"use client";

// Fragan om forsakringsarendet (docs/design.md, "Försäkringsärendet";
// CLAUDE.md, "Försäkringsersättningen hör till projektet", 2026-12-09).
// Ingen forval och inte obligatorisk: obesvarat raknas som nej. Svaret
// skickas i de dolda falten forsakringsarende och forsakringsersattning, som
// tolkaForsakringFormData laser pa servern.

import { BeloppFalt } from "@/components/belopp-falt";
import { Falt, HJALPTEXT_KLASS, INPUT_KLASS } from "@/components/skarm";
import { formateraBeloppInmatning, oreFranKronor } from "@/lib/format";
import { FALTFEL_ATTRIBUT } from "@/lib/formularfel";
import {
  FORSAKRING_ETIKETT,
  FORSAKRING_FRAGA,
  FORSAKRING_HJALP,
  FORSAKRING_HJALPTEXT,
  FORSAKRING_JA,
  FORSAKRING_NEJ,
  forsakringResultatRad,
  type ForsakringUIState,
} from "@/lib/forsakring-formdata";
import { Fraga, Kortval } from "./fragetradet";

export function Forsakringsfragan({
  varde,
  onChange,
  betalt,
  fel,
  hjalpBakomLank = false,
}: {
  /** Se <Fraga> – projektets fragor sedan 2026-12-13. */
  hjalpBakomLank?: boolean;
  varde: ForsakringUIState;
  onChange: (nytt: ForsakringUIState) => void;
  /** Vad hon betalade for projektet, efter ROT, i oren – gransen. */
  betalt: number;
  fel?: string;
}) {
  const ore = varde.arende === "ja" ? oreFranKronor(varde.text) : null;
  return (
    <div className="flex flex-col gap-4">
      <Fraga rubrik={FORSAKRING_FRAGA} hjalp={FORSAKRING_HJALP} hjalpBakomLank={hjalpBakomLank}>
        <Kortval
          vald={varde.arende === "ja"}
          text={FORSAKRING_JA}
          onClick={() => onChange({ ...varde, arende: "ja" })}
        />
        <Kortval
          vald={varde.arende === "nej"}
          text={FORSAKRING_NEJ}
          onClick={() => onChange({ ...varde, arende: "nej" })}
        />
      </Fraga>
      {varde.arende === "ja" ? (
        <div>
          <Falt etikett={FORSAKRING_ETIKETT} hjalp={FORSAKRING_HJALPTEXT} fel={fel}>
            <BeloppFalt
              aria-invalid={fel ? true : undefined}
              {...(fel ? { [FALTFEL_ATTRIBUT]: "" } : {})}
              value={varde.text}
              onValueChange={(text) => onChange({ ...varde, text: formateraBeloppInmatning(text) })}
              className={INPUT_KLASS}
              placeholder="t.ex. 40 000"
            />
          </Falt>
          {/* Vad som blir kvar, sa snart talet gar att lasa – resultatet i
              stallet for en gissad grans, som ROT-raden. */}
          {ore !== null && ore > 0 && ore <= betalt ? (
            <p className={`mt-1.5 ${HJALPTEXT_KLASS}`}>{forsakringResultatRad(betalt, ore)}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Svaret i formularet. Utelamnas komponenten star falten anda, sa att
 *  ett svar som inte visas inte heller skickas – se anroparen. */
export function ForsakringDoldaFalt({ varde }: { varde: ForsakringUIState }) {
  return (
    <>
      <input type="hidden" name="forsakringsarende" value={varde.arende} />
      <input type="hidden" name="forsakringsersattning" value={varde.arende === "ja" ? varde.text : ""} />
    </>
  );
}
