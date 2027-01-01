// Delforsaljningen: den som salt en del av bostaden till en delagare har en
// egen forsaljning att deklarera, for det ar hon salde den (CLAUDE.md,
// "Delägare som fick sina andelar vid olika tillfällen", "Delförsäljningen").
//
// Talen ar den salda andelens:
//   forsaljningspris  = vad kopet kostade delagaren
//   inkopspris        = hennes inkopspris for den salda andelen
//   forbattringar     = kvittona fore delforsaljningen, med den salda andelen
//   resultat          = forsaljningspris - forsaljningsutgifter
//                       - inkopspris - forbattringar, som Skatteverket
//
// Forbattringarna raknas med samma berakning som underlaget (byggK6aExport),
// pa en kopia dar forsaljningen ar delforsaljningen: femarsfonstret utgar fran
// dess ar och troskeln provas per kalenderar for hela bostaden, pa kvittona
// fore delforsaljningen. Varje kvitto raknas med den del av det som salde –
// min(andelen hon agde pa kvittots datum, andelen fore forsaljningen) minus
// andelen efter. Resten av kvittot ar hennes kvar, och raknas med den del hon
// ager vid slutforsaljningen, sa att de tva tillsammans aldrig overstiger
// andelen hon agde da.
//
// En forbattrande reparation raknas med skickfaktorn mellan projektets
// skick_forvarv – ett svar for alla som agde bostaden nar arbetet gjordes –
// och skicket DEN DAG HON SALDE ANDELEN (skick_vid_delforsaljning). Skicket
// vid slutforsaljningen ar ett annat tal och anvands aldrig har. Obesvarat
// ger 0 kr for den reparationen; fragan star i delforsaljningens checklista,
// och beloppen visas inte forran den ar besvarad (src/doman/deklarationer.ts).
//
// Medan bostadsfragorna ar obesvarade raknas delforsaljningen en gang per
// mojligt svar, som resten av underlaget (src/doman/vantande-underlag.ts), och
// visar de tal som blir lika i bada. Ett tal som skiljer sig star som saknat,
// och resultatet med det. Svaret nollar bara reparationsdelar, sa
// grundforbattringarna ar i regel kanda redan nu (CLAUDE.md, "Ett okänt svar
// döljer bara det det ändrar").
//
// Ren: ingen databas.

import { avrundaUppatTillKronor } from "./berakningar";
import { andelPaDatum, bostadensAnskaffning, kopetsAnskaffning, type Agarperiod } from "./agarperioder";
import { projektSomBidragsfraganGaller } from "./bidragsfragan";
import { bostadsfragornaKanAndra } from "./forsta-agaren-fragan";
import { byggK6aExport, VantarPaBostadsfragor, type K6aExport, type K6aIndata } from "./export-k6a";
import { medSvar } from "./vantande-underlag";

export interface Delforsaljning {
  /** Agarperiodens id, nar perioden har ett. */
  id: string | null;
  /** "YYYY-MM-DD" */
  datum: string;
  ar: number;
  /** Procent av bostaden som salde. */
  sald_andel: number;
  /** Oren. Null nar priset inte finns. */
  forsaljningspris: number | null;
  /** Oren. Null nar inkopspriset inte gar att rakna ut. */
  inkopspris: number | null;
  /** Oren. Null ar obesvarat, 0 ett svar. */
  forsaljningsutgifter: number | null;
  /** Null ar obesvarat. */
  redan_deklarerad: boolean | null;
  /** Oren, avrundat uppat till hela kronor. Null nar underlaget vantar (t.ex.
   *  pa bostadsfragorna). */
  grundforbattringar: number | null;
  /** Oren, avrundat uppat till hela kronor. */
  reparationer: number | null;
  /** Atgarderna med en forbattrande reparation fore delforsaljningen som
   *  ger henne ett underlag, med skicket den dag hon salde andelen. null =
   *  obesvarat: reparationen raknas med 0 kr tills dess. */
  skickfragor: { projekt_id: string; atgard: string; skick: number | null }[];
  /** Svaret om forsta agaren kan andra ett tal i den har delforsaljningen
   *  (src/doman/forsta-agaren-fragan.ts, Kristoffer 2026-12-22). */
  bostadsfragorKanAndra: boolean;
  /** Arbetena fragan om bidrag galler (src/doman/bidragsfragan.ts). */
  bidragsprojekt: ReadonlySet<string>;
  /** forsaljningspris - forsaljningsutgifter - inkopspris - forbattringar,
   *  i oren. Negativt ar en forlust. Null nar nagot av talen saknas. */
  resultat: number | null;
}

function sorterade(perioder: readonly Agarperiod[]): Agarperiod[] {
  return [...perioder].sort((a, b) => (a.fran < b.fran ? -1 : a.fran > b.fran ? 1 : 0));
}

/** Kvittots datum – samma som andelen provas pa. */
function kvittodatum(k: K6aIndata["kostnader"][number]): string | null {
  return k.dokumentdatum;
}

/**
 * Indatan for en delforsaljning: kvittona fore den, forsaljningen flyttad
 * till den, och perioder som ger varje kvitto den salda delen av det.
 */
export function indataForDelforsaljning(
  indata: K6aIndata,
  forsaljning: { datum: string; fore: number; efter: number },
): K6aIndata {
  const perioder = indata.agarperioder ?? [];
  const sald = forsaljning.fore - forsaljning.efter;
  const skick = indata.skick_vid_delforsaljning?.[forsaljning.datum] ?? {};
  return {
    ...indata,
    bostad: { ...indata.bostad, forsaljningsdatum: forsaljning.datum },
    medlemskap: { agarandel: sald },
    // Skicket den dag andelen salde – aldrig skicket vid slutforsaljningen.
    // Markeringen om samma del galler bara slutforsaljningen (Kristoffer
    // 2026-12-26): nar andelen salde fanns inte de arbeten som gjordes
    // senare, sa det som da var den senaste gangen kan ha blivit en tidigare
    // gang forst efterat. Delforsaljningen fragar inte om samma del – en
    // kand lucka nar samma del gjorts om tva ganger fore den.
    projekt: indata.projekt.map((p) => ({
      ...p,
      skick_forsaljning: skick[p.id] ?? null,
      tidigare_gang_samma_del: false,
    })),
    kostnader: indata.kostnader.filter((k) => {
      const d = kvittodatum(k);
      return d !== null && d < forsaljning.datum;
    }),
    agarperioder: sorterade(perioder)
      .filter((p) => p.fran < forsaljning.datum)
      .map((p) => ({ ...p, andel: Math.max(0, Math.min(p.andel, forsaljning.fore) - forsaljning.efter) })),
  };
}

/** Lasarens delforsaljningar, aldst forst. Tom for den som aldrig salt en andel. */
export function delforsaljningar(
  indata: K6aIndata,
  kopeskilling: number | null,
  /** Bostadens kopkostnader vid tilltradet (CLAUDE.md, "Köpkostnaderna"). */
  kopkostnader: number | null,
): Delforsaljning[] {
  const perioder = sorterade(indata.agarperioder ?? []);
  const forsta = perioder[0];
  const ut: Delforsaljning[] = [];
  for (let i = 1; i < perioder.length; i++) {
    const p = perioder[i];
    const fore = andelPaDatum(perioder.slice(0, i), p.fran);
    if (p.forvarvssatt !== "salde_del" || !(p.andel < fore)) continue;
    const sald = fore - p.andel;
    const ar = Number(p.fran.slice(0, 4));

    // Inkopspriset for den salda delen, kopkostnaderna inraknade: hennes
    // eget kop om hon kopt in sig, annars bostadens kopeskilling. Resten av
    // kopkostnaderna foljer med andelen hon behaller (CLAUDE.md,
    // "Delförsäljningen").
    const anskaffning = forsta.forvarvssatt === "kop" ? kopetsAnskaffning(forsta) : bostadensAnskaffning(kopeskilling, kopkostnader);
    const inkopspris =
      anskaffning === null
        ? null
        : forsta.forvarvssatt === "kop"
          ? Math.round((anskaffning * sald) / forsta.andel)
          : Math.round((anskaffning * sald) / 100);

    const del = indataForDelforsaljning(indata, { datum: p.fran, fore, efter: p.andel });
    const svar = indata.skick_vid_delforsaljning?.[p.fran] ?? {};
    // En fraga per atgard med ett underlag kvar efter tidsgranserna och
    // troskeln – bara dar kan svaret andra ett tal.
    const fragorUr = (ex: K6aExport): Delforsaljning["skickfragor"] => {
      const ut: Delforsaljning["skickfragor"] = [];
      for (const r of ex.sida2.rader) {
        if (r.belopp_individuellt <= 0 || r.projekt_id === undefined) continue;
        if (ut.some((f) => f.projekt_id === r.projekt_id)) continue;
        ut.push({ projekt_id: r.projekt_id, atgard: r.atgard, skick: svar[r.projekt_id] ?? null });
      }
      return ut;
    };
    const tal = (ex: K6aExport) => ({
      grund: avrundaUppatTillKronor(ex.ruta4_individuellt),
      rep: avrundaUppatTillKronor(ex.ruta5_individuellt),
    });

    let grund: number | null = null;
    let rep: number | null = null;
    let skickfragor: Delforsaljning["skickfragor"] = [];
    try {
      try {
        const ex = byggK6aExport(del);
        ({ grund, rep } = tal(ex));
        skickfragor = fragorUr(ex);
      } catch (fel) {
        if (!(fel instanceof VantarPaBostadsfragor)) throw fel;
        // Bostadsfragorna ar obesvarade: bada svaren, och det som ar lika.
        const nej = medSvar(del, false);
        const ja = medSvar(del, true);
        const a = tal(nej);
        const b = tal(ja);
        grund = a.grund === b.grund ? a.grund : null;
        rep = a.rep === b.rep ? a.rep : null;
        // Fragan om skicket ar meningsfull om nagot av svaren ger en
        // reparation – "inte nybyggd" ger alltid minst lika manga.
        skickfragor = fragorUr(nej);
      }
    } catch {
      // Nagot annat hindrar berakningen (t.ex. en ogiltig andel) – talen
      // visas inte, och resultatet med dem. Exportvyn visar sjalv felet.
    }

    const forsaljningspris = p.forsaljningspris ?? null;
    const forsaljningsutgifter = p.forsaljningsutgifter ?? null;
    const resultat =
      forsaljningspris === null ||
      forsaljningsutgifter === null ||
      inkopspris === null ||
      grund === null ||
      rep === null
        ? null
        : forsaljningspris - forsaljningsutgifter - inkopspris - grund - rep;
    ut.push({
      id: p.id ?? null,
      datum: p.fran,
      ar,
      sald_andel: sald,
      forsaljningspris,
      inkopspris,
      forsaljningsutgifter,
      redan_deklarerad: p.redan_deklarerad ?? null,
      grundforbattringar: grund,
      reparationer: rep,
      skickfragor,
      bostadsfragorKanAndra: bostadsfragornaKanAndra(del),
      bidragsprojekt: projektSomBidragsfraganGaller(del),
      resultat,
    });
  }
  return ut;
}
