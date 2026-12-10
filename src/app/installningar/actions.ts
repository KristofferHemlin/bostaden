"use server";

// Installningssidan (docs/design.md, "Installningssidan"): fyra kort, varav tva
// med uppgifter som andras har – Bostaden och Forvarvet – och tva FRISTAENDE
// server actions, en per kort. (Tillgang andras via inbjudan,
// src/app/inbjudan/actions.ts; Ditt konto har inga uppgifter.) Sparas
// Bostaden far Forvarvet aldrig roras, inte ens med ett standardvarde for ett falt som inte
// skickades med. Det har ar den viktigaste punkten i hela sidan: samma fel
// har funnits forut, dar EN gemensam sparning for hela sidan tyst kunde
// markera bostadsfragorna som besvarade nar vilken installning som helst
// sparades. (Undantaget ar ett byte av upplatelseform, som gor ett lagrat nej
// obesvarat igen – se sparaBostaden.) Losningen ar strukturell, inte en extra kontroll – varje action
// skriver ENDAST de falt som hor till dess eget kort i `data`-objektet, och
// Prisma rör aldrig ett falt som inte star dar.
//
// Korten ar indelade efter vem uppgiften handlar om, inte vad den beskriver.
// Bostaden beskriver objektet. Forvarvet beskriver hur bostaden blev nagons:
// tilltradesdatum, kopeskilling, kopkostnader, agarandelen, forsta agaren och
// ombildningen – den sista star bredvid sitt villkor. Bara agarandelen ligger
// pa medlemskapet; de ovriga ligger pa bostaden och delas av alla som har
// tillgang.
//
// Upplatelseform och tilltradesdatum satts vid registreringen och visas
// medvetet inte i toppraden, men maste ga att se och andra har – tilltrades-
// datumet ar baslinjen for hela skickbedomningen. Bada ar OBLIGATORISKA.
//
// Upplatelseformen gar att byta fram till forsaljningen, aldrig efter
// (produktspec 4.8). Klienten later ett byte kraeva en bekraftelse och lasar
// kortet nar bostaden ar sald, men den kontrollen ar bara UX – servern nekar
// har ocksa ett byte nar forsaljningsdatum finns, oavsett vad formularet
// faktiskt skickar.

import { arBekraftat, underlagsbeskedVidAndring } from "@/lib/underlagsbesked-server";
import type { Underlagsbesked } from "@/lib/underlagsbesked";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import {
  lagringAvBostadsfragor,
  lagringVidBytAvUpplatelseform,
  tolkaBostadsfragesvar,
} from "@/doman/bostadsfragor";
import { ANDEL_SAKNAS, agarandelFel, agarandelFranText } from "@/lib/agarandel";
import { skrivEgenAndel } from "@/lib/egen-andel";
import { fortidigtDatumFel, idagISverige, PABORJAT_SUFFIX, TIDIGASTE_DATUM } from "@/lib/datum";
import { oreFranKronor } from "@/lib/format";
import { lasarensKop } from "@/lib/agarperioder";
import { FOND_KOP_FOR_STOR } from "@/lib/foreningstal-text";
import { BARA_FORSTA_AGARNA_ANDRAR } from "@/lib/delforsaljning-andring";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { tolkaGeokod } from "@/app/registrera/koordinater";
import { adressfel } from "@/app/registrera/validering";

export interface InstallningarResultat {
  fel?: string;
  /** Andringen flyttar underlaget och ar inte bekraftad: ingenting ar sparat,
   *  och kortet visar beskedet (docs/design.md, "Beskedet när ett värde
   *  ändrar vilka kvitton som räknas"). "Spara ändå" skickar igen med
   *  bekraftelsen. */
  underlag?: Underlagsbesked;
  /** Faltet felet galler – kortet visar meningen vid faltet och inte langst
   *  ned (docs/design.md, "När ett formulär vägrar"). */
  falt?:
    | "upplatelseform"
    | "storlek"
    | "adress"
    | "kapitaltillskott"
    | "tilltradesdatum"
    | "kopeskilling"
    | "kopkostnader"
    | "inre_fond_kop"
    | "agarandel";
}

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

function las(formData: FormData, nyckel: string): string {
  return String(formData.get(nyckel) ?? "").trim();
}

// Storleken: ett positivt tal med hogst en decimal (docs/design.md,
// "Inställningssidan"). Komma och punkt ar decimaltecken, mellanslag
// tusentalsavgransare i tregrupper – "1 200", aldrig "12 00". Till 2026-11-09
// togs allt som inte var en siffra bort, sa "72,5" och "72 m2" sparades som
// 725 och 722; allt som inte ar ett sadant tal avvisas nu i stallet.
//
// Returnerar talet som text for Prisma (kolumnen ar numeric(6,1), sa en
// decimal ryms och storsta vardet ar 99 999,9), null vid tomt falt och
// undefined nar texten inte ar ett giltigt tal.
const STORLEK = /^(\d{1,3}(?: \d{3})+|\d+)(?:[.,](\d))?$/;
const STORSTA_STORLEK = 99_999.9;

const STORLEK_AVVISAD =
  "Skriv boarean i kvadratmeter, med högst en decimal – till exempel 72 eller 72,5.";

function storlekFranText(text: string): string | null | undefined {
  if (text === "") return null;
  const m = STORLEK.exec(text.replace(/\s+/g, " "));
  if (!m) return undefined;
  const heltal = Number(m[1]!.replace(/ /g, ""));
  const tal = m[2] === undefined ? String(heltal) : `${heltal}.${m[2]}`;
  const varde = Number(tal);
  return varde > 0 && varde <= STORSTA_STORLEK ? tal : undefined;
}

// Belopp i oren som BigInt, eller null vid tomt falt. Returnerar undefined nar
// texten inte gar att tolka som ett positivt belopp.
/** `nollTillatet`: 0 kr ar ett svar for kopkostnaderna (CLAUDE.md,
 *  "Köpkostnaderna": "Null är obesvarat och 0 kr är ett svar"), men aldrig for
 *  kopeskillingen. Uppmatt 2026-12-07: med 0 som ogiltigt gick kortet inte att
 *  spara for den som svarat 0 i checklistan. */
function beloppFranText(
  text: string,
  nollTillatet = false,
): bigint | null | undefined {
  if (text === "") return null;
  const oren = oreFranKronor(text);
  if (oren === null || oren < 0 || (oren === 0 && !nollTillatet)) return undefined;
  return BigInt(oren);
}

function revalideraBostadssidor() {
  revalidatePath("/installningar");
  revalidatePath("/");
  // Tilltradesdatum ar baslinjen for fraga 3 och femarsfonstret, och
  // upplatelseform styr blankettnamnet – bada paverkar dessa sidor.
  revalidatePath("/export");
}

/**
 * Kortet Bostaden: adress, ort, upplatelseform, identifiering, storlek och
 * kapitaltillskott. Skriver ENDAST dessa falt pa `bostad`.
 *
 * Kapitaltillskott finns bara for bostadsratt – ett falt som uteblir, inte ett
 * kort som forsvinner. Det foljer upplatelseformen i SAMMA sparning: byts
 * formen till fastighet nollstalls det, oavsett vad formularet skulle raka
 * innehalla.
 */
export async function sparaBostaden(
  _foreg: InstallningarResultat,
  formData: FormData,
): Promise<InstallningarResultat> {
  const { anvandareId, bostadId, agarandel: egenAndel } = await kravBostad();

  const upplatelseform = las(formData, "upplatelseform");
  if (upplatelseform !== "bostadsratt" && upplatelseform !== "fastighet") {
    return { fel: "Välj bostadsrätt eller villa/radhus.", falt: "upplatelseform" };
  }

  const storlek = storlekFranText(las(formData, "storlek"));
  if (storlek === undefined) {
    return { fel: STORLEK_AVVISAD, falt: "storlek" };
  }

  // Upplatelseformen ar last efter forsaljning (produktspec 4.8): ett byte da
  // skulle gora ett redan framtaget underlag och en redan vald blankett osann
  // i efterhand. Kontrolleras HAR, inte bara i granssnittet, eftersom
  // formularet alltid skickar med hela sitt varde – aven nar kortet ar last
  // och anvandaren inte kunnat andra det.
  const bostadNu = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
    select: {
      upplatelseform: true,
      forsaljningsdatum: true,
      nybyggd_vid_forvarv: true,
      ombildning_fran_hyresratt: true,
    },
  });
  if (bostadNu.forsaljningsdatum && upplatelseform !== bostadNu.upplatelseform) {
    return {
      fel: "Upplåtelseformen går inte att ändra efter försäljningen – underlaget är framtaget och blanketten vald.",
      falt: "upplatelseform",
    };
  }

  // Adressen ar obligatorisk overallt dar den satts (docs/design.md,
  // Registreringsflodet och Skrivbordsvyn) – samma regel och meddelande som i
  // registreringen. En aldre bostad utan adress moter kravet forsta gangen
  // kortet sparas; ingenting annat blockeras, och den som inte ror kortet
  // marker inget.
  const adress = las(formData, "adress");
  const felIAdress = adressfel(adress);
  if (felIAdress) return { fel: felIAdress, falt: "adress" };
  const ort = las(formData, "ort");
  const geokod = tolkaGeokod(
    las(formData, "place_id"),
    las(formData, "latitud"),
    las(formData, "longitud"),
  );

  const identifieringText = las(formData, "identifiering");
  const identifiering = identifieringText === "" ? null : identifieringText;

  // Kapitaltillskotten ar en lista pa en egen sida sedan 2026-12-10
  // (CLAUDE.md, "Bostadsrättens föreningstal"); kolumnen
  // bostad.kapitaltillskott skrivs inte langre.

  // Ett byte av upplatelseform flyttar den bakre gransen och nollstaller
  // lagrade nej i bostadsfragorna – bada sags innan bytet sparas. Priset i
  // talen raknas med svaren kvar; nollstallningen ar en egen rad.
  const nollstallning = lagringVidBytAvUpplatelseform(
    bostadNu.upplatelseform,
    upplatelseform as "bostadsratt" | "fastighet",
    bostadNu,
  );
  if (upplatelseform !== bostadNu.upplatelseform) {
    const nyForm = upplatelseform as "bostadsratt" | "fastighet";
    const besked = await underlagsbeskedVidAndring(
      bostadId,
      anvandareId,
      egenAndel,
      { upplatelseform: nyForm, ...nollstallning },
      { forTalen: { upplatelseform: nyForm }, bostadsfragorNollstalls: Object.keys(nollstallning).length > 0 },
    );
    if (besked && !arBekraftat(formData, besked)) return { underlag: besked };
  }

  await prisma.bostad.update({
    where: { id: bostadId },
    data: {
      adress,
      ort: ort || null,
      place_id: geokod.place_id,
      latitud: geokod.latitud,
      longitud: geokod.longitud,
      upplatelseform: upplatelseform as "bostadsratt" | "fastighet",
      identifiering,
      storlek,
      // Ett byte av upplatelseform oppnar bostadsfragorna igen
      // (src/doman/bostadsfragor.ts) – den enda gang det har kortet ror
      // svaren, och da bara genom att gora ett nej obesvarat, aldrig ett ja.
      ...nollstallning,
    },
  });

  revalideraBostadssidor();
  return {};
}

/**
 * Kortet Forvarvet: tilltradesdatum, kopeskilling, kopkostnader, forsta
 * agaren, ombildningen (bostad) och agarandelen (medlemskap). Skriver ENDAST
 * dessa.
 *
 * Ombildningen har en enda uppgift: att upphava forsta agaren. Den fragas och
 * skrivs bara nar forsta agaren ar ja. Ett nej nollstaller den INTE
 * (docs/design.md, "Installningssidan") – ett kvarlamnat ja paverkar ingen
 * utrakning, eftersom villkoret bara provas nar bostaden var nybyggd.
 *
 * Forsta agaren och ombildningen saknar forval nar de ar obesvarade, och ett
 * tomt forsta agaren skrivs inte. Ett aktivt val ar ett svar, var det an gors:
 * genomgangen lovar att svaren kan andras har, och de skrivs efter samma
 * villkor som i genomgangen (src/doman/bostadsfragor.ts).
 *
 * Agarandelen provas mot de andras pa servern: en andring som tar summan over
 * 100 % avvisas (src/lib/egen-andel.ts, samma prov som bekraftelsen vid
 * forsaljningen, men med andelssummaVidAndrings undantag). Utestaende
 * inbjudningar raknas med – de har redan sin andel reserverad.
 *
 * Ett tomt falt andrar ingenting, pa varje rad, och stoppar inte resten av
 * kortet (docs/design.md, "Kortet Förvärvet"; CLAUDE.md, testlistan, andrat
 * 2026-11-23). En sparad andel star kvar och en obesvarad forblir obesvarad;
 * man tar inte tillbaka sitt svar, man skriver ett nytt tal. Samma for
 * tilltradesdatumet, kopeskillingen och kopkostnaderna.
 */
export async function sparaForvarvet(
  _foreg: InstallningarResultat,
  formData: FormData,
): Promise<InstallningarResultat> {
  const { anvandareId, bostadId, agarandel: egenAndel } = await kravBostad();

  // Ett tomt falt andrar ingenting, pa varje rad i kortet (docs/design.md,
  // "Kortet Förvärvet", andrat 2026-11-23). Tilltradesdatumet far inte bli
  // tomt, och kravet galler vardet, inte sparandet: ett tomt falt lamnar det
  // sparade datumet orort och resten av kortet sparas. Till dess avvisades hela
  // kortet. Ett paborjat men ofullstandigt datum ar daremot inte tomt – det
  // avvisas vid faltet, annars ignorerades det hon skrev.
  const tilltradesdatum = las(formData, "tilltradesdatum");
  const tilltradetTomt = tilltradesdatum === "" && las(formData, `tilltradesdatum${PABORJAT_SUFFIX}`) === "";
  if (!tilltradetTomt) {
    if (!DATUM.test(tilltradesdatum)) {
      return { fel: "Fyll i hela tillträdesdatumet: år, månad och dag.", falt: "tilltradesdatum" };
    }
    if (tilltradesdatum < TIDIGASTE_DATUM) {
      return { fel: fortidigtDatumFel("Tillträdesdatum"), falt: "tilltradesdatum" };
    }
    if (tilltradesdatum > idagISverige()) {
      return { fel: "Tillträdesdatum kan inte ligga i framtiden.", falt: "tilltradesdatum" };
    }
  }

  const kopeskilling = beloppFranText(las(formData, "kopeskilling"));
  if (kopeskilling === undefined) {
    return {
      fel: "Köpeskilling anges som ett belopp, t.ex. 3 250 000.",
      falt: "kopeskilling",
    };
  }

  const kopkostnader = beloppFranText(las(formData, "kopkostnader"), true);
  if (kopkostnader === undefined) {
    return {
      fel: "Köpkostnader anges som ett belopp, t.ex. 45 000.",
      falt: "kopkostnader",
    };
  }

  // Inre reparationsfonden vid kopet, bara for en bostadsratt (CLAUDE.md,
  // "Bostadsrättens föreningstal"): 0 kr ar ett svar, tomt andrar ingenting,
  // och fonden ar mindre an det som betalades – kopeskillingen, eller hennes
  // pris for andelen om hon kopt in sig.
  const fondText = las(formData, "inre_fond_kop");
  const inreFondKop = beloppFranText(fondText, true);
  if (inreFondKop === undefined) {
    return { fel: "Fonden anges som ett belopp, t.ex. 12 000.", falt: "inre_fond_kop" };
  }

  // undefined = faltet ar tomt; provas mot den lagrade andelen i
  // transaktionen nedan.
  const andelText = las(formData, "agarandel");
  const agarandel = andelText === "" ? undefined : agarandelFranText(andelText);
  if (andelText !== "" && agarandel === undefined) {
    return { fel: agarandelFel(andelText) ?? ANDEL_SAKNAS, falt: "agarandel" };
  }

  // Tomt betyder obesvarat – da skrivs ingenting. Ett svar tolkas och lagras
  // efter samma villkor som i genomgangen (src/doman/bostadsfragor.ts).
  // Upplatelseformen avgor om ombildningsfragan stalls, och lases fran
  // bostaden – den andras i ett annat kort och skickas inte med har.
  const { upplatelseform } = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
    select: { upplatelseform: true },
  });
  const bostadsfragor = tolkaBostadsfragesvar(
    las(formData, "forsta_agare"),
    las(formData, "ombildning"),
    upplatelseform,
  );
  if ("fel" in bostadsfragor) return bostadsfragor;

  // Den som kopt in sig andrar inte bostadens tilltrade och kopeskilling –
  // de ar den forstas (docs/design.md, beslutat av Kristoffer 2026-12-05).
  // Hennes kort skickar inte falten; kommer de anda avvisas hela kortet.
  const kopet = await lasarensKop(bostadId, anvandareId);
  if (kopet && (!tilltradetTomt || kopeskilling !== null)) {
    return { fel: BARA_FORSTA_AGARNA_ANDRAR };
  }
  if (inreFondKop !== null) {
    if (upplatelseform !== "bostadsratt") {
      return { fel: "Den inre reparationsfonden finns bara i en bostadsrätt.", falt: "inre_fond_kop" };
    }
    const tak = kopet
      ? (await prisma.agarperiod.findUniqueOrThrow({ where: { id: kopet.id }, select: { inkopspris: true } })).inkopspris
      : (kopeskilling ??
        (await prisma.bostad.findUniqueOrThrow({ where: { id: bostadId }, select: { kopeskilling: true } })).kopeskilling);
    if (tak !== null && tak !== undefined && inreFondKop >= BigInt(tak)) {
      return { fel: FOND_KOP_FOR_STOR, falt: "inre_fond_kop" };
    }
  }

  // Tilltradet och forsta agaren andrar vilka kvitton och delar som raknas.
  // Flyttar andringen ett tal hon kan se sags det innan nagot sparas
  // (docs/design.md, "Beskedet när ett värde ändrar vilka kvitton som
  // räknas"). Ett oforandrat varde ger samma tal och inget besked – kortet
  // skickar alltid med datumet. Andelen ar inte med: den andrar hur, inte
  // vilka, och raknas med den sparade andelen pa bada sidor.
  const besked = await underlagsbeskedVidAndring(bostadId, anvandareId, egenAndel, {
    ...(tilltradetTomt ? {} : { tilltradesdatum: new Date(`${tilltradesdatum}T00:00:00.000Z`) }),
    ...lagringAvBostadsfragor(bostadsfragor.svar),
  });
  if (besked && !arBekraftat(formData, besked)) return { underlag: besked };

  // Provning och skrivning i samma transaktion, sa att tva samtidiga
  // andringar inte tillsammans kan ta summan over 100 %.
  const andelsfel = await prisma.$transaction(
    async (tx) => {
      // Andelen forst: provningen mot de andras ar samma som vid
      // bekraftelsen (src/lib/egen-andel.ts). Ett fel avbryter fore bostaden
      // skrivs.
      // Ett tomt andelsfalt andrar ingenting och stoppar inte resten av kortet
      // (CLAUDE.md, testlistan, andrat 2026-11-23): en sparad andel star kvar,
      // en obesvarad forblir obesvarad. Till dess avvisades kortet nar en
      // andel fanns. En raderad andel hade gett underlaget hela bostadens tal.
      if (agarandel !== undefined) {
        const fel = await skrivEgenAndel(tx, { bostadId, anvandareId, agarandel, bekrafta: false });
        if (fel) return fel;
      }

      await tx.bostad.update({
        where: { id: bostadId },
        data: {
          ...(tilltradetTomt ? {} : { tilltradesdatum: new Date(`${tilltradesdatum}T00:00:00.000Z`) }),
          // Ett tomt falt andrar ingenting, pa varje rad i kortet (docs/design.md,
          // beslutat 2026-11-23): tomt betyder "jag andrade inget har", aldrig
          // "radera det jag sagt". Till dess skrevs null for bada beloppen, och
          // en kopeskilling som ar obligatorisk i registreringen gick att
          // radera har.
          ...(kopeskilling === null ? {} : { kopeskilling }),
          // Den som kopt in sig har sina egna, pa sitt kop – bostadens ar
          // den andras (docs/design.md, 2026-12-05).
          ...(kopkostnader === null || kopet ? {} : { kopkostnader }),
          ...(inreFondKop === null || kopet ? {} : { inre_fond_kop: inreFondKop }),
          ...lagringAvBostadsfragor(bostadsfragor.svar),
        },
      });
      if (kopet && (kopkostnader !== null || inreFondKop !== null)) {
        await tx.agarperiod.update({
          where: { id: kopet.id },
          data: {
            ...(kopkostnader === null ? {} : { kopkostnader }),
            ...(inreFondKop === null ? {} : { inre_fond_kop: inreFondKop }),
          },
        });
      }

      return null;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  if (andelsfel) return { fel: andelsfel, falt: "agarandel" };

  revalideraBostadssidor();
  return {};
}
