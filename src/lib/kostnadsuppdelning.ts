// Steg 10: uppdelning av ett kvitto pa radniva (produktspec 5 "Kostnadsrad",
// 4.2). tolkaUppdelning tar formularets rader som text och ger tillbaka domanens
// radform – eller ett fel att visa. Invarianterna som valideras:
//
//   * Summan av radernas belopp MASTE vara lika med kostnadens totalbelopp.
//     "Kostnad och rader har alltid samma total" (produktspec 5).
//   * En rads fordelning far summera till mindre an 100 % – resten ar okopplat
//     och raknas inte in. En rad utan mal ger darfor tom fordelning.
//   * Ett delat kvitto har minst tva rader; tomma extrafalt ignoreras.
//
// ROT och forsakringsersattning begransar inte uppdelningen: de fordelas
// proportionellt over radernas del av bostaden, aven mellan olika projekt
// (CLAUDE.md, Berakningen). Att de ryms i bostadsdelen provas av anroparen
// (avdragensFel i src/lib/kostnadsformular.ts), eftersom bara den kanner
// kvittots avdrag.
//
// Ingen ny berakningsregel: sjalva bidraget och den proportionella ROT-/
// forsakringsreduktionen over raderna raknas av src/doman/berakningar.ts.

import type { Kostnad, Kostnadsrad } from "@/doman/typer";
import { andelFranProcent, formateraKronor, oreFranKronor } from "@/lib/format";

export interface UppdelningsradIndata {
  artikel: string;
  belopp: string;
  /** "" = okopplat, "privat", annars ett projekt-id. */
  mal: string;
  /** Andel i procent for en projektkoppling. Tomt = 100 %. Ignoreras for privat/okopplat. */
  andel: string;
}

export type UppdelningsResultat =
  | { rader: Kostnadsrad[]; projektIder: string[] }
  | { fel: string };

export function tolkaUppdelning(
  indata: UppdelningsradIndata[],
  totalbelopp: number,
  /** Vad formuläret kallar sina rader: "Del" från sorteringen. */
  radnamn: "Rad" | "Del" = "Rad",
): UppdelningsResultat {
  // En rad ar "ifylld" sa fort artikel eller belopp har innehall. Ett tomt
  // extrafalt som anvandaren lade till men inte fyllde i ska inte blockera.
  const ifyllda = indata.filter(
    (r) => r.artikel.trim() !== "" || r.belopp.trim() !== "",
  );
  if (ifyllda.length < 2) {
    return { fel: radnamn === "Del" ? "Skriv minst två delar." : "Ett delat kvitto behöver minst två rader." };
  }

  const rader: Kostnadsrad[] = [];
  const projektIder = new Set<string>();
  let summa = 0;

  for (const [i, r] of ifyllda.entries()) {
    const nr = i + 1;

    const artikel = r.artikel.trim();
    if (artikel === "") {
      return { fel: radnamn === "Del" ? `Del ${nr}: skriv vad delen gäller.` : `Rad ${nr}: fyll i vad raden avser.` };
    }

    const belopp = oreFranKronor(r.belopp);
    if (belopp === null || belopp <= 0) {
      return { fel: `${radnamn} ${nr}: fyll i ett belopp större än noll.` };
    }
    summa += belopp;

    let fordelningar: Kostnadsrad["fordelningar"] = [];
    if (r.mal === "privat") {
      fordelningar = [{ projekt_id: null, privat: true, andel: 1 }];
    } else if (r.mal !== "") {
      const andel = r.andel.trim() === "" ? 1 : andelFranProcent(r.andel);
      if (andel === null || andel <= 0) {
        return { fel: `Rad ${nr}: andelen måste vara mellan 1 och 100 %.` };
      }
      fordelningar = [{ projekt_id: r.mal, privat: false, andel }];
      projektIder.add(r.mal);
    }

    rader.push({ artikel, belopp, fordelningar });
  }

  if (summa !== totalbelopp) {
    return {
      fel:
        radnamn === "Del"
          ? `Delarna blir ${formateraKronor(summa)}, men kvittot är på ${formateraKronor(totalbelopp)}. Ändra beloppen så att de går ihop.`
          : `Radernas belopp summerar till ${formateraKronor(summa)}, men kvittot ` +
            `är på ${formateraKronor(totalbelopp)}. Justera raderna så att de går ihop.`,
    };
  }

  return { rader, projektIder: [...projektIder] };
}

export interface EnkelPrivatUppdelning {
  /** Nuvarande privatbelopp i oren, 0 nar kvittot inte ar delat. */
  privatbelopp: number;
  /** Artikelnamnet pa den ovriga (icke-privata) delen, bevaras vid omsparning. */
  ovrigArtikel: string;
  /** Projektet den ovriga delen ar kopplad till, eller null nar den ar okopplad. */
  projektId: string | null;
}

/**
 * Kanoniska formen privatfaltet pa kvittots detaljvy kanner igen och kan
 * andra (produktspec 5, "Kostnadsrad": "det vanliga fallet far inte krava
 * bokforing"): antingen en enda rad utan privat del (arEnkelKostnad), eller
 * exakt de tva rader faltet sjalvt skapar – en helt privat och en ovrig rad
 * med hogst en fordelning pa hela sitt belopp.
 *
 * Allt annat – flera projekt, en delad andel, fler an tva rader – ar en
 * uppdelning gjord fran /dela och hanteras bara dar; funktionen ger null och
 * faltet later kostnaden ostord.
 */
export function enkelPrivatUppdelning(
  kostnad: Kostnad,
): EnkelPrivatUppdelning | null {
  if (kostnad.totalbelopp === null) return null; // utkast

  function ovrig(rad: Kostnadsrad): EnkelPrivatUppdelning | null {
    if (rad.fordelningar.length > 1) return null;
    const f = rad.fordelningar[0];
    if (f && (f.privat || f.andel !== 1)) return null;
    return {
      privatbelopp: 0,
      ovrigArtikel: rad.artikel,
      projektId: f?.projekt_id ?? null,
    };
  }

  if (kostnad.rader.length === 1) {
    return ovrig(kostnad.rader[0]);
  }
  if (kostnad.rader.length !== 2) return null;

  const privatRad = kostnad.rader.find(
    (r) =>
      r.fordelningar.length === 1 &&
      r.fordelningar[0].privat &&
      r.fordelningar[0].andel === 1,
  );
  const ovrigRad = kostnad.rader.find((r) => r !== privatRad);
  if (!privatRad || !ovrigRad) return null;

  const resultat = ovrig(ovrigRad);
  if (!resultat) return null;
  return { ...resultat, privatbelopp: privatRad.belopp };
}

export type RedigeringRaderResultat =
  | { rader: Kostnadsrad[] }
  | { fel: string };

/**
 * Motstycket till enkelPrivatUppdelning: bygger de rader kostnaden ska ha
 * EFTER en sparning i kvittots andringslage, dar totalbelopp, projektkoppling
 * och privatbelopp ar ETT FALT BLAND DE ANDRA i SAMMA formular (docs/design.md,
 * "Ett kvitto ar en skarm, inte tva") – inte en egen sparning. Anropas av
 * redigeraKostnad (kostnad/[id]/actions.ts), som skriver de returnerade
 * raderna och kostnadens ovriga falt i EN OCH SAMMA transaktion, sa att ett
 * andrat falt (t.ex. leverantoren som `artikel` foljer) och ett satt
 * privatbelopp aldrig kan sla ut varandra genom att komma fran tva olika
 * sparningar.
 *
 * `privatbelopp` 0 ger en enda rad; ett positivt belopp ger tva (Privat +
 * den ovriga delen), symmetriskt med hur enkelPrivatUppdelning laser tillbaka
 * dem.
 */
export function byggRedigeradeRader({
  totalbelopp,
  artikel,
  projektId,
  privatbelopp,
}: {
  totalbelopp: number;
  artikel: string;
  projektId: string | null;
  privatbelopp: number;
}): RedigeringRaderResultat {
  if (privatbelopp > 0 && privatbelopp >= totalbelopp) {
    return {
      fel:
        'Privatbeloppet måste vara mindre än kvittots totalbelopp. Är allt ' +
        'privat väljer du "Räkna inte med det" på kvittots sida.',
    };
  }

  const ovrigFordelning: Kostnadsrad["fordelningar"] = projektId
    ? [{ projekt_id: projektId, privat: false, andel: 1 }]
    : [];

  if (privatbelopp <= 0) {
    return {
      rader: [{ artikel, belopp: totalbelopp, fordelningar: ovrigFordelning }],
    };
  }

  return {
    rader: [
      {
        artikel: "Privat",
        belopp: privatbelopp,
        fordelningar: [{ projekt_id: null, privat: true, andel: 1 }],
      },
      {
        artikel,
        belopp: totalbelopp - privatbelopp,
        fordelningar: ovrigFordelning,
      },
    ],
  };
}
