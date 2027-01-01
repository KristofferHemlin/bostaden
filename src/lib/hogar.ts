// Kvittona i hogar (designforslaget "Hela resan", 2026-12-21, beslutat av
// Kristoffer samma dag): vid forsaljningen lagger hon kvittona i hogar i
// stallet for att skapa projekt. Projektet ligger kvar i databasen som den
// dolda ladan svaren sparas i – ett per kvitto eller per grupp hon svarar
// for pa en gang – och hogen lagras inte, den harleds ur svaren.
//
// Ren: ingenting har raknar ett belopp. Talen kommer ur samma berakning som
// forut, eftersom ett projekt skapat fran en hog ar ett projekt som vilket
// annat.

import type { Atgardstyp } from "@/doman/typer";
import { tolkaTillbaka } from "@/lib/tillbaka";

/** Sorteringsflodets titel (docs/design.md, "Sortera kvittona"). */
export const SORTERA_KVITTON = "Sortera kvitton";

/** Slutforsaljningens hogar, dit sorteringen leder tillbaka. */
export const HOGARNAS_ADRESS = "/hogar";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const HOGARNAS_MONSTER = new RegExp(`^/hogar(/${UUID})?(/valj)?$`);

/** Hogarna for en deklaration: slutforsaljningens, eller en delforsaljnings
 *  med dess id i adressen. */
export function hogarnasAdress(d: { slag: "slut" | "del"; id?: string }): string {
  return d.slag === "slut" ? HOGARNAS_ADRESS : `${HOGARNAS_ADRESS}/${d.id}`;
}

/** Sorteringen av just ett kvitto, fran deklarationens fraga om det. Efter
 *  svaret leder den tillbaka till fragorna, `tillbaka` (beslutat av Kristoffer
 *  2026-12-27; till dess till deklarationens hogar). */
export function sorteringAvKvittot(kostnadId: string, d: { slag: "slut" | "del"; id?: string }, tillbaka?: string): string {
  const bas = `${HOGARNAS_ADRESS}/svara?k=${kostnadId}${d.slag === "del" ? `&d=${d.id}` : ""}`;
  return tillbaka ? `${bas}&tillbaka=${encodeURIComponent(tillbaka)}` : bas;
}

/** En hogaradress ur formular eller adressfalt, eller null for allt annat –
 *  vardet styr en omdirigering och far inte kunna peka nagon annanstans. */
export function tolkaHogarnasAdress(varde: unknown): string | null {
  return typeof varde === "string" && HOGARNAS_MONSTER.test(varde) ? varde : null;
}

const KVITTOTS_MONSTER = new RegExp(`^/kostnad/${UUID}$`);

/** Dit hogflodet leder efter svaret eller Stäng: hogarna hon kom fran,
 *  kvittots sida nar hon borjade dar ("+ Ett nytt projekt", vagen tillbaka
 *  beslutad av Kristoffer 2026-12-16), eller deklarationens fragor nar hon kom
 *  fran en fraga om kvittot (Kristoffer 2026-12-27). Allt annat ar null. */
export function tolkaHogflodetsRetur(varde: unknown): string | null {
  return (
    tolkaHogarnasAdress(varde) ??
    tolkaTillbaka(varde) ??
    (typeof varde === "string" && KVITTOTS_MONSTER.test(varde) ? varde : null)
  );
}

export type Hog = "forbattring" | "delvis" | "reparation" | "vantar";

/** Hogen ett projekt ligger i, harledd ur fragetradets svar. "vantar" ar ett
 *  projekt utan svar – det finns inte i produktionen, men kan uppsta. */
export function hogFor(p: { atgardstyp: Atgardstyp | null; battre_kvalitet: boolean | null }): Hog {
  if (p.atgardstyp === null) return "vantar";
  if (p.atgardstyp !== "utbytt") return "forbattring";
  return p.battre_kvalitet === true ? "delvis" : "reparation";
}

export const HOGENS_NAMN: Record<Hog, string> = {
  forbattring: "Förbättring",
  delvis: "Förbättring och reparation",
  reparation: "Reparation och underhåll",
  vantar: "Väntar på svar",
};

/** Hur hogarna listas: forbattringar forst, som ruta 4 fore ruta 5. */
export const HOGARNAS_ORDNING: Hog[] = ["forbattring", "delvis", "reparation", "vantar"];

/** Rubrikens langsta langd, sa att en lang anteckning inte blir ett namn som
 *  bryter listan. */
const MAX_NAMN = 80;

/** Ovanfor namnet i sorteringen (docs/design.md, "Sortera kvittona"). */
export const ARBETET_KOMMER_ATT_HETA = "Arbetet kommer att heta";
/** Lanken vid namnet i sorteringen och pa arbetets sida. */
export const BYT_NAMN = "Byt namn";

/**
 * Det dolda projektets namn, ur kvittona hon valde (designforslaget, avsnittet
 * Datamodellen): kvittonas gemensamma "Vad gällde det?", annars det forsta
 * kvittots, annars leverantoren, annars "Kvitton". Namnet visas bara som
 * rubrik dar en hog listas; det avgor inget tal.
 */
export function namnForHog(
  kvitton: readonly { anteckning: string | null; leverantor: string | null }[],
  /** Namnet hon skrev under "Byt namn". Tomt ar inget namn, och da galler
   *  forslaget (docs/design.md, "Sortera kvittona", 2026-12-23). */
  eget?: string | null,
): string {
  const rensa = (s: string | null) => (s ?? "").trim().replace(/\s+/g, " ");
  const egetRensat = rensa(eget ?? null);
  if (egetRensat !== "") return egetRensat.length > MAX_NAMN ? `${egetRensat.slice(0, MAX_NAMN - 1).trimEnd()}…` : egetRensat;
  const anteckningar = kvitton.map((k) => rensa(k.anteckning)).filter((s) => s !== "");
  const gemensam =
    anteckningar.length === kvitton.length && anteckningar.length > 0 && anteckningar.every((a) => a === anteckningar[0])
      ? anteckningar[0]
      : null;
  const namn =
    gemensam ??
    anteckningar[0] ??
    kvitton.map((k) => rensa(k.leverantor)).find((s) => s !== "") ??
    "Kvitton";
  return namn.length > MAX_NAMN ? `${namn.slice(0, MAX_NAMN - 1).trimEnd()}…` : namn;
}

/**
 * Det namnet tas ur, storst belopp forst: ett arbete heter efter sitt storsta
 * kvitto, inte efter det som rakade vara aldst (UX-granskningen 2027-01-01).
 * En del av en delad faktura heter som delen. Samma ordning pa sidan och nar
 * hon sparar, sa att namnet hon ser ar det som sparas.
 */
export function namnkallor(
  kvitton: readonly {
    id: string;
    anteckning: string | null;
    leverantor: string | null;
    totalbelopp: number | null;
    rader: readonly { id: string; artikel: string; belopp: number }[];
  }[],
  delar: (kostnadId: string) => ReadonlySet<string> | null,
): { anteckning: string | null; leverantor: string | null }[] {
  return kvitton
    .flatMap((k) => {
      const valda = delar(k.id);
      if (valda === null) return [{ id: k.id, belopp: k.totalbelopp ?? 0, anteckning: k.anteckning, leverantor: k.leverantor }];
      return k.rader
        .filter((r) => valda.has(r.id))
        .map((r) => ({ id: r.id, belopp: r.belopp, anteckning: r.artikel, leverantor: k.leverantor }));
    })
    .sort((a, b) => b.belopp - a.belopp || a.id.localeCompare(b.id))
    .map(({ anteckning, leverantor }) => ({ anteckning, leverantor }));
}

/** Sidans rubrik (docs/design.md, "Sortera kvittona"). */
export const SORTERA_KVITTONA = "Sortera kvittona";
