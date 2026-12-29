// Fragetradet (produktspec 4.1, CLAUDE.md "Fragetradet per atgard"). Ren
// tolkning av UI-svaren pa fraga 2-5 till de falt som lagras pa projektet.
// Fraga 1 (namnet) och fraga 8 (motivering) ar fritext och kraver ingen
// tolkning. Fraga 6 (skick_forvarv) lagras rakt av – se tolkaSkickForvarv
// nedan. Fraga 7 (skick_forsaljning) stalls i forsaljningsflodet
// (src/app/forsaljning/skick) – behoverSkickForsaljning langst ned avgor
// urvalet dit, men fragan har ingen egen tolkningsfunktion har eftersom den
// atervander tolkaSkickForvarv rakt av (samma "0".."5"-format).
//
// Grenar som inte paverkar resultatet hoppas over: en ren grundforbattring
// (fraga 2 eller 3 = ja, eller fraga 4 = nytt) far aldrig fraga 5 eller 6 – de
// har ingen reparationsdel och skicket saknar da betydelse.

import type { Atgardstyp, Projekt } from "./typer";

export type JaNejSvar = "" | "ja" | "nej";
export type NyttEllerBigtSvar = "" | "nytt" | "bytt";
export type BattreEllerLiknandeSvar = "" | "battre" | "liknande";

/** UI-tillstandet for fraga 2-5. Fraga 1 (namn), 6 (skick) och 8 (motivering)
 *  ligger utanfor – de blockerar aldrig och tolkas inte har. */
export interface FragetradetSvar {
  /** Fraga 2: Byggde du något nytt som inte fanns tidigare? */
  byggdeNytt: JaNejSvar;
  /** Fraga 3: Ändrade du planlösningen? Stalls bara nar fraga 2 ar "nej". */
  andradePlanlosning: JaNejSvar;
  /** Fraga 4: Satte du in nytt, eller bytte du ut? Stalls bara nar fraga 2
   *  och 3 bada ar "nej". */
  nyttEllerBytt: NyttEllerBigtSvar;
  /** Fraga 5: Bättre kvalitet, eller liknande? Stalls bara nar fraga 4 ar "bytt". */
  battreEllerLiknande: BattreEllerLiknandeSvar;
  /** Oren. Fraga 5:s foljd – obligatorisk och > 0 nar svaret ar "battre". */
  merkostnad: number | null;
}

export const TOMT_FRAGETRADSSVAR: FragetradetSvar = {
  byggdeNytt: "",
  andradePlanlosning: "",
  nyttEllerBytt: "",
  battreEllerLiknande: "",
  merkostnad: null,
};

/** Fraga 3 stalls bara nar fraga 2 ar besvarad "nej" – svarar man "ja" ar det
 *  redan en grundforbattring och planlosningsfragan paverkar inget. */
export function fraga3Relevant(
  svar: Pick<FragetradetSvar, "byggdeNytt">,
): boolean {
  return svar.byggdeNytt === "nej";
}

/** Fraga 4 stalls bara nar bade fraga 2 och fraga 3 ar besvarade "nej". */
export function fraga4Relevant(
  svar: Pick<FragetradetSvar, "byggdeNytt" | "andradePlanlosning">,
): boolean {
  return fraga3Relevant(svar) && svar.andradePlanlosning === "nej";
}

/** Fraga 5 stalls bara nar fraga 4 ar besvarad "bytt". */
export function fraga5Relevant(
  svar: Pick<
    FragetradetSvar,
    "byggdeNytt" | "andradePlanlosning" | "nyttEllerBytt"
  >,
): boolean {
  return fraga4Relevant(svar) && svar.nyttEllerBytt === "bytt";
}

/**
 * Har atgarden en reparationsdel – och darmed ska fraga 6 (skick vid
 * forvarvet) stallas? Detsamma som fraga5Relevant: sa fort svaret pa fraga 4
 * ar "bytt" finns en reparationsdel, oavsett vad fraga 5 sedan svaras (battre
 * kvalitet lamnar en reparationsdel lika val som liknande kvalitet – bara
 * storleken pa den skiljer). En ren grundforbattring (fraga 2/3 = ja, eller
 * fraga 4 = nytt) har ingen, och da saknar skicket betydelse.
 */
export function harReparationsdel(
  svar: Pick<
    FragetradetSvar,
    "byggdeNytt" | "andradePlanlosning" | "nyttEllerBytt"
  >,
): boolean {
  return fraga5Relevant(svar);
}

export interface FragetradetResultat {
  atgardstyp: Atgardstyp;
  battre_kvalitet: boolean | null;
  merkostnad: number | null;
}

/**
 * Tolkar fraga 2-5 till de falt som lagras pa projektet. Returnerar null om
 * tradet inte ar fardigsvarat, eller om merkostnaden saknas/ar <= 0 dar den
 * kravs (produktspec 4.1: obligatorisk och > 0 nar svaret ar "battre" –
 * Skatteverkets verktyg avvisar noll har).
 */
export function tolkaFragetradet(
  svar: FragetradetSvar,
): FragetradetResultat | null {
  if (svar.byggdeNytt === "ja") {
    return { atgardstyp: "nybyggnad", battre_kvalitet: null, merkostnad: null };
  }
  if (svar.byggdeNytt !== "nej") return null;

  if (svar.andradePlanlosning === "ja") {
    return { atgardstyp: "planlosning", battre_kvalitet: null, merkostnad: null };
  }
  if (svar.andradePlanlosning !== "nej") return null;

  if (svar.nyttEllerBytt === "nytt") {
    return { atgardstyp: "nytt_tillagg", battre_kvalitet: null, merkostnad: null };
  }
  if (svar.nyttEllerBytt !== "bytt") return null;

  if (svar.battreEllerLiknande === "liknande") {
    return { atgardstyp: "utbytt", battre_kvalitet: false, merkostnad: null };
  }
  if (svar.battreEllerLiknande === "battre") {
    if (svar.merkostnad === null || svar.merkostnad <= 0) return null;
    return { atgardstyp: "utbytt", battre_kvalitet: true, merkostnad: svar.merkostnad };
  }
  return null;
}

/**
 * Tolkar fraga 6:s inmatning ("" eller "0".."5") till ett heltal 0-5, eller
 * null om falit ar tomt eller inte gar att tolka som ett sadant heltal.
 */
export function tolkaSkickForvarv(text: string): number | null {
  const trimmad = text.trim();
  if (trimmad === "") return null;
  if (!/^[0-5]$/.test(trimmad)) return null;
  return Number.parseInt(trimmad, 10);
}

/**
 * Fraga 8 (motivering) visas bara nar svaret pa fraga 6 betyder nagot
 * (produktspec 4.1): ar skicket vid forvarvet 0, 1 eller 2 hanger ett stort
 * reparationsavdrag pa tva subjektiva siffror, och motiveringen blir en del
 * av bevisningen. Ar det 3 eller hogre blir avdraget litet anda, och da
 * finns inget att forsvara. Tar samma "0".."5"-text som skickForvarv i
 * FragetradetUIState – aldrig relevant nar atgarden saknar reparationsdel,
 * eftersom skickForvarv da alltid ar "".
 */
export function motiveringRelevant(skickForvarvText: string): boolean {
  return skickForvarvText === "0" || skickForvarvText === "1" || skickForvarvText === "2";
}

/**
 * Motsatsen till tolkaFragetradet: harleder fraga 2-5:s svar ur ett redan
 * lagrat projekt, sa att redigeringsformularet kan visa ratt gren forvald.
 * merkostnaden hor inte hemma har – den ar en textrepresentation (kronor) i
 * UI-lagret, inte ett fragetradssvar.
 */
export function harledFragetradetSvar(
  atgardstyp: Atgardstyp | null,
  battre_kvalitet: boolean | null,
): Pick<
  FragetradetSvar,
  "byggdeNytt" | "andradePlanlosning" | "nyttEllerBytt" | "battreEllerLiknande"
> {
  if (atgardstyp === "nybyggnad") {
    return {
      byggdeNytt: "ja",
      andradePlanlosning: "",
      nyttEllerBytt: "",
      battreEllerLiknande: "",
    };
  }
  if (atgardstyp === "planlosning") {
    return {
      byggdeNytt: "nej",
      andradePlanlosning: "ja",
      nyttEllerBytt: "",
      battreEllerLiknande: "",
    };
  }
  if (atgardstyp === "nytt_tillagg") {
    return {
      byggdeNytt: "nej",
      andradePlanlosning: "nej",
      nyttEllerBytt: "nytt",
      battreEllerLiknande: "",
    };
  }
  if (atgardstyp === "utbytt") {
    return {
      byggdeNytt: "nej",
      andradePlanlosning: "nej",
      nyttEllerBytt: "bytt",
      battreEllerLiknande:
        battre_kvalitet === true
          ? "battre"
          : battre_kvalitet === false
            ? "liknande"
            : "",
    };
  }
  return {
    byggdeNytt: "",
    andradePlanlosning: "",
    nyttEllerBytt: "",
    battreEllerLiknande: "",
  };
}

// Skickskalan (CLAUDE.md, "Skickskalan"): Skatteverkets egna etiketter,
// ordagrant, avlasta i deras e-tjanst 2026-10-18. Index = skickvardet 0-5.
//
// Orden ar inte en textfraga. Talet gar rakt in i (forsaljning − forvarv) / 5,
// och vi uppmuntrar anvandaren att kontrollera sina tva tal mot Skatteverkets
// tjanst – samma siffra maste da betyda samma sak i bada. Appen visade tidigare
// "Slitet", "Normalt" och "Gott" for 2–4, dar Skatteverket sager "Ganska bra",
// "Bra" och "Nästan nytt": ett badrum man kallade slitet hamnade pa 2 har och
// narmare 1 dar. Bytt 2026-10-19, medan all data annu var testdata – efter
// lansering hade bytet tyst omtolkat varje lagrat svar.
//
// Delas mellan fragetradet.tsx (fraga 6), skicket vid forsaljningen och
// projektets detaljvy – den enda platsen dar skalan star i ord.
export const SKICK_ORD = [
  "Mycket dåligt skick",
  "Dåligt skick",
  "Ganska bra skick",
  "Bra skick",
  "Nästan nytt skick",
  "Nytt skick",
] as const;

/**
 * Kategoritexten for listor och detaljvyer. En atgard kan bidra till bade
 * grundforbattring och reparation samtidigt (produktspec 5: utbytt mot
 * battre kvalitet ger merkostnaden som grundforbattring och resten som
 * reparation) – darfor tre mojliga texter, inte tva.
 */
export function atgardKategoriText(
  atgardstyp: Atgardstyp | null,
  battre_kvalitet: boolean | null,
): string {
  if (atgardstyp === null) return "Väntar på frågor";
  if (atgardstyp !== "utbytt") return "Grundförbättring";
  return battre_kvalitet ? "Grundförbättring och reparation" : "Reparation";
}

/** Fraga 2-4:s svar, sammanfattat till en rad (produktspec 4.1) – samma
 *  lydelse pa projektets sida och i projektflodets sammanfattning. */
export const ATGARDSTYP_TEXT: Record<Atgardstyp, string> = {
  nybyggnad: "Byggde något nytt",
  planlosning: "Ändrade planlösningen",
  nytt_tillagg: "Satte in något nytt",
  utbytt: "Bytte ut något som fanns",
};

/**
 * Atgardens slag ur svaren, utan merkostnaden – for att visa vad svaren
 * raknas som innan merkostnaden ar besvarad (projektflodets sammanfattning,
 * docs/design.md: "Sista steget sammanfattar innan det sparar"). Null nar
 * tradet inte ar fardigsvarat. Lagrar ingenting: det ar tolkaFragetradet som
 * avgor vad som sparas.
 */
export function atgardFranSvar(
  svar: FragetradetSvar,
): { atgardstyp: Atgardstyp; battre_kvalitet: boolean | null } | null {
  if (svar.byggdeNytt === "ja") return { atgardstyp: "nybyggnad", battre_kvalitet: null };
  if (svar.byggdeNytt !== "nej") return null;
  if (svar.andradePlanlosning === "ja") return { atgardstyp: "planlosning", battre_kvalitet: null };
  if (svar.andradePlanlosning !== "nej") return null;
  if (svar.nyttEllerBytt === "nytt") return { atgardstyp: "nytt_tillagg", battre_kvalitet: null };
  if (svar.nyttEllerBytt !== "bytt") return null;
  if (svar.battreEllerLiknande === "battre") return { atgardstyp: "utbytt", battre_kvalitet: true };
  if (svar.battreEllerLiknande === "liknande") return { atgardstyp: "utbytt", battre_kvalitet: false };
  return null;
}

/** Fraga 7 – samma lydelse i forsaljningsflodet och i projektets
 *  redigering, sa att de inte kan glida isar. */
export const SKICK_FORSALJNING_FRAGA =
  "Hur var skicket på det du bytt ut eller renoverat när du sålde bostaden?";
/**
 * Vilket kop skickfragan galler for lasaren (CLAUDE.md, "Skicket när var och
 * en köpte", beslutat av Kristoffer 2026-12-29): bostadens kop for den som
 * fick sin andel da, ensam ("bostaden") eller med fler samma dag ("ni"), och
 * hennes eget kop for den som kopt in sig senare ("andelen").
 */
export type Kopstillfalle = "bostaden" | "ni" | "andelen";

export function kopstillfalle(p: { kopteInSig: boolean; sammaDagAntal: number }): Kopstillfalle {
  if (p.kopteInSig) return "andelen";
  return p.sammaDagAntal > 1 ? "ni" : "bostaden";
}

/** Lydelserna for skickfragorna per kop (docs/design.md, "Skickfrågan frågar
 *  om läsarens eget köp"). Testerna laser dem ur design.md. */
export const SKICK_KOP_TEXT: Record<
  Kopstillfalle,
  { fraga: string; hjalp: string; hjalpForsaljning: string; etikett: string }
> = {
  bostaden: {
    fraga: "Hur var skicket när du köpte bostaden?",
    hjalp:
      "Jämför med hur det såg ut när du köpte bostaden, inte dagen innan du åtgärdade det här. Skicket vid försäljningen jämförs mot detta värde när bostaden säljs.",
    hjalpForsaljning:
      "Jämför med hur det såg ut när du köpte bostaden, inte med hur det såg ut precis innan du gjorde det här. Ditt svar då visas ovan.",
    etikett: "Skick när du köpte",
  },
  ni: {
    fraga: "Hur var skicket när ni köpte bostaden?",
    hjalp: "Jämför med hur det såg ut när ni köpte bostaden, inte dagen innan arbetet. Svaret gäller er som köpte då.",
    hjalpForsaljning: "Jämför med hur det såg ut när ni köpte bostaden. Ert svar då visas ovan.",
    etikett: "Skick när ni köpte",
  },
  andelen: {
    fraga: "Hur var skicket när du köpte din andel?",
    hjalp: "Jämför med hur det såg ut när du köpte din andel, inte dagen innan arbetet. Svaret gäller bara dig.",
    hjalpForsaljning: "Jämför med hur det såg ut när du köpte din andel. Ditt svar då visas ovan.",
    etikett: "Skick när du köpte din andel",
  },
};

/** Vardet pa projektsidan nar lasarens svar om sitt kop saknas. */
export const SKICK_KOP_INTE_BESVARAT = "Inte besvarat";

/**
 * Behover atgarden fraga 7 – skicket vid forsaljningen (produktspec 4.1)?
 * Bara atgarder med en reparationsdel har ett "fore" att jamfora mot; en ren
 * grundforbattring (nybyggnad/planlosning/nytt_tillagg, eller en hog som
 * annu inte klassificerats) hoppar over fragan helt, precis som den hoppar
 * over fraga 6. Redan besvarade atgarder ska inte fragas igen – darav
 * villkoret pa skick_forsaljning, inte bara pa atgardstyp.
 */
export function behoverSkickForsaljning(
  projekt: Pick<Projekt, "atgardstyp" | "skick_forsaljning">,
): boolean {
  return projekt.atgardstyp === "utbytt" && projekt.skick_forsaljning === null;
}
