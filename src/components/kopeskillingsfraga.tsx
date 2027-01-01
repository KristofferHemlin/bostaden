"use client";

// Fragan nar ett kvitto ar pa mer an bostaden kostade (docs/design.md,
// "Frågan om ett belopp över köpeskillingen"). "Ändra beloppet" ar den tunga
// knappen – en siffra for mycket ar det vanliga fallet. "Beloppet stämmer"
// sparar alltid.

import { Sparfraga, SPARFRAGA_TEXT } from "@/components/sparfraga";
import {
  ANDRA_BELOPPET,
  BELOPPET_STAMMER,
  OVER_KOPESKILLINGEN_RUBRIK,
  overKopeskillingenText,
} from "@/lib/kostnadsformular";

export function Kopeskillingsfraga({
  belopp,
  kopeskilling,
  onAndra,
  onStammer,
}: {
  belopp: number;
  kopeskilling: number;
  onAndra: () => void;
  onStammer: () => void;
}) {
  return (
    <Sparfraga
      id="kopeskilling-rubrik"
      rubrik={OVER_KOPESKILLINGEN_RUBRIK}
      primar={{ text: ANDRA_BELOPPET, onClick: onAndra }}
      dampade={[{ text: BELOPPET_STAMMER, onClick: onStammer }]}
    >
      <p className={SPARFRAGA_TEXT}>{overKopeskillingenText(belopp, kopeskilling)}</p>
    </Sparfraga>
  );
}
