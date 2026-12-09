// Forsakringsfragans tolkning och avvisningar (docs/design.md,
// "Försäkringsärendet"). Delas av projektflodet och Frågorna, i webblasaren
// och pa servern, sa att gransen och lydelsen inte kan glida isar.

import {
  formateraBeloppInmatning,
  formateraKronor,
  oreFranKronor,
  orenTillFaltHelaKronor,
} from "@/lib/format";

/** docs/design.md, "Försäkringsärendet": fragan. */
export const FORSAKRING_FRAGA = "Är det här ett försäkringsärende?";
/** docs/design.md, "Försäkringsärendet": fragans hjalpruta. */
export const FORSAKRING_HJALP =
  "Betalade ett försäkringsbolag något av kostnaderna, till exempel efter en vattenskada eller ett inbrott? Har du inte fått någon ersättning är svaret nej.";
export const FORSAKRING_JA = "Ja, försäkringen betalade";
export const FORSAKRING_NEJ = "Nej";
/** docs/design.md, "Försäkringsärendet": beloppsfaltets etikett. */
export const FORSAKRING_ETIKETT = "Hur mycket betalade försäkringen?";
/** docs/design.md, "Försäkringsärendet": beloppsfaltets hjalptext. */
export const FORSAKRING_HJALPTEXT =
  "Beloppet står i ersättningsbeskedet. Självrisken räknas inte – den betalade du själv. Har skadan delats på flera projekt: skriv den del av ersättningen som gäller det här.";

/** docs/design.md, "Försäkringsärendet": upplysningen nar projektets
 *  kvitton andrats efter svaret. Lanken "Svara på frågan" star bara pa
 *  projektsidan. */
export const FORSAKRING_ANDRAD =
  "Projektet har ändrats sedan du svarade. Stämmer försäkringsersättningen fortfarande?";

/** Raden under faltet: "Du betalade själv 120 000 kr. 40 000 kr räknas med."
 *  (docs/design.md, "Försäkringsärendet"). Raknas med ar aldrig under noll. */
export function forsakringResultatRad(betalt: number, ersattning: number): string {
  return `Du betalade själv ${formateraKronor(betalt)}. ${formateraKronor(Math.max(0, betalt - ersattning))} räknas med.`;
}

/** Svaret som det star i formularet: "ja", "nej" eller "" (obesvarat), och
 *  beloppet som text. */
export interface ForsakringUIState {
  arende: "" | "ja" | "nej";
  text: string;
}

/** Ett sparat svar som formularets startvarde: null ar obesvarat, 0 nej. */
export function forsakringUIFranSparat(ersattning: number | null): ForsakringUIState {
  if (ersattning == null) return { arende: "", text: "" };
  if (ersattning <= 0) return { arende: "nej", text: "" };
  return { arende: "ja", text: formateraBeloppInmatning(orenTillFaltHelaKronor(ersattning)) };
}

/** docs/design.md, "Försäkringsärendet": svaret ar Ja men beloppet saknas eller ar noll. */
export const FORSAKRING_MASTE_ANGES =
  "Ange hur mycket försäkringen betalade, mer än 0 kr. Betalade den ingenting är svaret Nej.";

/** docs/design.md, "Försäkringsärendet": beloppet ar storre an det hon betalade. */
export function forsakringOverBetaltFel(betalt: number): string {
  const tal = formateraKronor(betalt);
  return `Det är mer än du betalade för projektet, ${tal}. Har skadan delats på flera projekt: skriv den del av ersättningen som gäller det här. Betalade försäkringen mer än arbetet kostade, skriv ${tal} – det som blev över minskar bostadens inköpspris när du säljer, och det räknar appen inte ut.`;
}

/** Gransen 0 < ersattning ≤ betalt for ett Ja (CLAUDE.md). Ett nej sparas som 0. */
export function provaForsakring(
  ersattning: number | null,
  betalt: number,
): { forsakringsersattning: number } | { fel: string } {
  if (ersattning === null || ersattning <= 0) return { fel: FORSAKRING_MASTE_ANGES };
  if (ersattning > betalt) return { fel: forsakringOverBetaltFel(betalt) };
  return { forsakringsersattning: ersattning };
}

/**
 * Fragan ur ett formular: `forsakringsarende` ar "ja", "nej" eller tomt, och
 * `forsakringsersattning` beloppet i kronor. Saknas faltet stalldes fragan
 * inte, och svaret ska lamnas ororat (`undefined`). Obesvarat ger null, nej
 * ger 0.
 */
export function tolkaForsakringFormData(
  formData: FormData,
  betalt: number,
): { forsakringsersattning: number | null | undefined } | { fel: string; falt: "forsakringsersattning" } {
  if (!formData.has("forsakringsarende")) return { forsakringsersattning: undefined };
  const arende = String(formData.get("forsakringsarende") ?? "");
  if (arende === "nej") return { forsakringsersattning: 0 };
  if (arende !== "ja") return { forsakringsersattning: null };
  const prov = provaForsakring(oreFranKronor(String(formData.get("forsakringsersattning") ?? "")), betalt);
  return "fel" in prov ? { fel: prov.fel, falt: "forsakringsersattning" } : prov;
}

/** Klientens provning, samma som serverns: ett fel med faltet det galler. */
export function forsakringValidering(betalt: number) {
  return (formData: FormData): { fel: string; falt: "forsakringsersattning" } | null => {
    const t = tolkaForsakringFormData(formData, betalt);
    return "fel" in t ? t : null;
  };
}
