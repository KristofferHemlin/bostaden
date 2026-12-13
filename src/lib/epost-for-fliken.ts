// Adressen som foljer med mellan vagarna in (docs/design.md, Inloggningssidan,
// beslutet 2026-10-21): inloggning, registrering och glomt losenord.
//
// Bars i sessionStorage – flikens eget tillstand. Den overlever en omladdning
// och bakatknappen, och forsvinner nar fliken stangs. ALDRIG i en URL: en adress
// i adressraden hamnar i webblasarhistoriken, i serverloggar och i
// referrer-huvuden. Losenordet bars aldrig, varken har eller nagon annanstans.
//
// Skrivs nar en av lankarna mellan sidorna trycks (src/components/epost-lank.tsx)
// och lases nar malsidan monteras. Lagringen kan saknas eller kasta (privat
// lage, blockerad webbplatsdata) – da foljer adressen helt enkelt inte med.

const NYCKEL = "kvittobo.epost";

export function sparaEpostForFliken(epost: string): void {
  try {
    const rensad = epost.trim();
    // Ett tomt falt bar inget vidare – och en gammal adress ska inte dyka upp
    // igen efter att anvandaren suddat den.
    if (rensad) sessionStorage.setItem(NYCKEL, rensad);
    else sessionStorage.removeItem(NYCKEL);
  } catch {
    // Ingen lagring: adressen foljer inte med, inget annat paverkas.
  }
}

export function lasEpostForFliken(): string {
  try {
    return sessionStorage.getItem(NYCKEL) ?? "";
  } catch {
    return "";
  }
}

/**
 * Fyller ett okontrollerat e-postfalt med flikens adress – men bara om faltet
 * ar tomt, sa att en adress som redan star dar (fran en avvisning) gar fore.
 * Kors efter monteringen: sessionStorage finns inte pa servern, och ett
 * forifyllt varde i forsta renderingen skulle skilja sig fran serverns HTML.
 */
export function fyllEpostfaltFranFliken(formular: HTMLFormElement | null): void {
  const falt = formular?.elements.namedItem("epost");
  if (!(falt instanceof HTMLInputElement) || falt.value) return;
  falt.value = lasEpostForFliken();
}

// Vilan efter ett aterstallningsutskick (src/app/losenord/glomt/page.tsx):
// adressen och nar vilan tar slut. I fliken, sa att spärren haller aven efter
// en omladdning (forbattring 32, beslutat av Kristoffer 2026-12-09).
const VILA = "kvittobo.aterstallning.vila";

export interface Aterstallningsvila {
  adress: string;
  /** Millisekunder sedan epoken, Date.now(). */
  tills: number;
}

export function sparaAterstallningsvila(vila: Aterstallningsvila): void {
  try {
    sessionStorage.setItem(VILA, JSON.stringify(vila));
  } catch {
    // Ingen lagring: vilan galler bara tills sidan laddas om.
  }
}

/** Vilan om den fortfarande pagar, annars null – och en utgangen glomms. */
export function lasAterstallningsvila(nu: number): Aterstallningsvila | null {
  try {
    const text = sessionStorage.getItem(VILA);
    if (!text) return null;
    const v = JSON.parse(text) as Partial<Aterstallningsvila>;
    if (typeof v.adress === "string" && typeof v.tills === "number" && v.tills > nu) {
      return { adress: v.adress, tills: v.tills };
    }
    sessionStorage.removeItem(VILA);
    return null;
  } catch {
    return null;
  }
}

export function glomAterstallningsvila(): void {
  try {
    sessionStorage.removeItem(VILA);
  } catch {
    // Ingen lagring: inget att glomma.
  }
}

/**
 * Glommer flikens adress, och vilans adress med den. Kors vid utloggning (src/components/logga-ut-knapp.tsx),
 * beslutat av Kristoffer 2026-12-08: nasta person i samma flik ska inte mota
 * den forra personens adress ifylld.
 */
export function glomEpostForFliken(): void {
  try {
    sessionStorage.removeItem(NYCKEL);
    sessionStorage.removeItem(FRAN_UPPTAGEN);
  } catch {
    // Ingen lagring: inget att glomma.
  }
  glomAterstallningsvila();
}

// Markeringen att hon kommer fran rutan "Du har redan ett konto" i
// registreringen (docs/design.md, "Adressen har redan ett konto"). Inloggningen
// visar da laget "Välkommen tillbaka". I fliken, som adressen – aldrig i en
// URL – och den lases en gang.
const FRAN_UPPTAGEN = "kvittobo.fran-upptagen-adress";

export function sparaFranUpptagenAdress(): void {
  try {
    sessionStorage.setItem(FRAN_UPPTAGEN, "1");
  } catch {
    // Ingen lagring: inloggningen visar sitt vanliga lage.
  }
}

/** Om hon kommer fran rutan – och glommer markeringen, sa att den galler en gang. */
export function lasOchGlomFranUpptagenAdress(): boolean {
  try {
    const finns = sessionStorage.getItem(FRAN_UPPTAGEN) === "1";
    sessionStorage.removeItem(FRAN_UPPTAGEN);
    return finns;
  } catch {
    return false;
  }
}
