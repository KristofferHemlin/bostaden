// Vad det betyder att ett kvitto kopplas till ett projekt. Varje rad far den
// del som annu inte hor till nagot – varken till ett projekt eller som privat
// – i projektet: en rad utan fordelning far hela sin andel, en rad som till
// 60 % hor till Badrum far sina aterstaende 40 %. Det som redan hor till andra
// projekt, och en privat del, rors aldrig (docs/design.md, "Ett delvis
// kopplat kvitto", beslutat av Kristoffer 2026-12-09). Till dess kopplades
// bara helt okopplade kvitton.
//
// Ren doman, sa att samma regel kan anvandas bade for att skriva kopplingen
// (src/lib/kvittokoppling.ts) och for att rakna ut i forvag vad kvittona
// bidrar med till projektets belopp – det merkostnaden ska vara mindre an.

import { projektetsBetaldaOavrundat } from "./forsakring";
import { projektetsBelopp, projektetsBeloppHarRot } from "./atgardsberakning";
import type { Kostnad, Kostnadsrad } from "./typer";

/**
 * Den del av raden som varken hor till ett projekt eller ar privat, 0..1.
 * Avrundad till andelskolumnens fyra decimaler, sa att 1 − 0,6 blir 0,4 och
 * inte 0,40000000000000002.
 */
export function friAndel(rad: {
  fordelningar: readonly Pick<Kostnadsrad["fordelningar"][number], "andel">[];
}): number {
  const tagen = rad.fordelningar.reduce((s, f) => s + f.andel, 0);
  return Math.max(0, Math.round((1 - tagen) * 10_000) / 10_000);
}

/** Raden kan kopplas: nagot av den hor varken till ett projekt eller ar privat. */
export function radGarAttKoppla(rad: {
  fordelningar: readonly Pick<Kostnadsrad["fordelningar"][number], "andel">[];
}): boolean {
  return friAndel(rad) > 0;
}

/**
 * Kvittot kan hamtas till ett projekt: det ligger inte bland det som inte hor
 * till bostaden, och minst en rad har nagot kvar att koppla. Med `projektId`
 * ar ett kvitto som redan hor till just det projektet inte med – det star
 * redan i projektets lista. Ett utkast har inga rader och kan alltsa inte
 * kopplas forran det kompletterats.
 */
export function kvittoGarAttKoppla(kostnad: Kostnad, projektId?: string): boolean {
  if (kostnad.arkiverad) return false;
  if (projektId !== undefined && kostnad.rader.some((r) => r.fordelningar.some((f) => f.projekt_id === projektId))) {
    return false;
  }
  return kostnad.rader.some(radGarAttKoppla);
}

/**
 * Kvittot som det ser ut nar det kopplats till projektet – for att rakna pa,
 * aldrig for att lagra. Ett kvitto som inte gar att koppla kommer tillbaka
 * oforandrat.
 */
export function kopplatTillProjekt(kostnad: Kostnad, projektId: string): Kostnad {
  if (!kvittoGarAttKoppla(kostnad, projektId)) return kostnad;
  return {
    ...kostnad,
    rader: kostnad.rader.map((rad) =>
      radGarAttKoppla(rad)
        ? { ...rad, fordelningar: [...rad.fordelningar, { projekt_id: projektId, privat: false, andel: friAndel(rad) }] }
        : rad,
    ),
  };
}

/**
 * Det ett delvis kopplat kvitto redan har i andra projekt, och det som blir
 * kvar att koppla – radernas belopp fore ROT, samma bas som projektets belopp
 * (docs/design.md, "Ett delvis kopplat kvitto"). Den privata delen ingar i
 * ingetdera. `projekt` ar de andra projekten i den ordning de forst forekommer.
 */
export function kvittotsDelar(kostnad: Kostnad): { hosAndra: number; fritt: number; projekt: string[] } {
  let hosAndra = 0;
  let fritt = 0;
  const projekt: string[] = [];
  for (const rad of kostnad.rader) {
    for (const f of rad.fordelningar) {
      if (f.projekt_id === null) continue;
      hosAndra += rad.belopp * f.andel;
      if (!projekt.includes(f.projekt_id)) projekt.push(f.projekt_id);
    }
    fritt += rad.belopp * friAndel(rad);
  }
  return { hosAndra: Math.round(hosAndra), fritt: Math.round(fritt), projekt };
}

// Ett id som aldrig finns i databasen – bara for att rakna pa en koppling som
// inte gjorts an.
const OSPARAT_PROJEKT = "osparat-projekt";

/**
 * Projektets belopp om de har kvittona kopplades till ett nytt projekt:
 * projektetsBelopp (src/doman/atgardsberakning.ts), fore ROT, utan privata
 * rader och utan obetalda kvitton. Det tal merkostnaden ska vara mindre an
 * och sparas mot (CLAUDE.md, steg 2) – innan projektet finns.
 */
export function beloppOmKopplade(kostnader: readonly Kostnad[]): number {
  return projektetsBelopp(
    kostnader.map((k) => kopplatTillProjekt(k, OSPARAT_PROJEKT)),
    OSPARAT_PROJEKT,
  );
}

/**
 * Vad hon betalade for kvittona, efter ROT, om de kopplades till ett nytt
 * projekt – forsakringsfragans grans innan projektet finns (CLAUDE.md,
 * 2026-12-09). Oavrundat: flodet summerar de valda och avrundar, som
 * projektetsBetalda pa servern.
 */
export function betaltOmKoppladeOavrundat(kostnader: readonly Kostnad[]): number {
  return projektetsBetaldaOavrundat(
    kostnader.map((k) => kopplatTillProjekt(k, OSPARAT_PROJEKT)),
    OSPARAT_PROJEKT,
  );
}

/** Bar nagot av kvittona ROT, om de kopplades – se projektetsBeloppHarRot. */
export function harRotOmKopplade(kostnader: readonly Kostnad[]): boolean {
  return projektetsBeloppHarRot(
    kostnader.map((k) => kopplatTillProjekt(k, OSPARAT_PROJEKT)),
    OSPARAT_PROJEKT,
  );
}

/**
 * Stalls merkostnadsfragan nar kvitton laggs till ett projekt? Bara for
 * battre kvalitet utan svar, och bara nar projektet da far ett belopp att
 * vaga den mot (docs/design.md, "Att skapa ett projekt": fragan stalls bara
 * nar det finns ett belopp att dela).
 */
export function merkostnadFragasVid(
  projekt: { atgardstyp: string | null; battre_kvalitet: boolean | null; merkostnad: number | null },
  beloppEfter: number,
): boolean {
  return (
    projekt.atgardstyp === "utbytt" &&
    projekt.battre_kvalitet === true &&
    projekt.merkostnad === null &&
    beloppEfter > 0
  );
}
