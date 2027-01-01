"use server";

// Projektets server-actions: skapandet (produktspec 2b, "Projektet, och
// frågorna" – projektet skapas direkt, och kvittona hamtas till det) och
// rattning i efterhand (produktspec 6.4). Klassificeringsgenomgangens fas 2
// skapar inga projekt; den klassificerar hogar som fas 1 lagt ihop.
//
// Fragetradet (produktspec 4.1) fraga 1-6 och fraga 8 tolkas av den delade
// hjalparen tolkaFragetradetFormData – samma tolkning som genomgangens fas 2
// anvander, sa en omklassificering aldrig kan glida isar fran hur hogen
// klassificerades forsta gangen.

import { medTillbaka, tolkaTillbaka, tolkaTillbakaFranProjekt } from "@/lib/tillbaka";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { tolkaSkickForvarv } from "@/doman/fragetradet";
import { beloppOmKopplade, betaltOmKoppladeOavrundat, harRotOmKopplade, kvittoGarAttKoppla } from "@/doman/kvittokoppling";
import { tolkaForsakringFormData } from "@/lib/forsakring-formdata";
import { hamtaProjektetsBelopp, tillDomanKostnad } from "@/lib/doman-fran-db";
import { kvittoDag } from "@/lib/projektar";
import { tolkaBostadsdelar } from "@/doman/bostadsdel";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { taBortTommaArbeten } from "@/lib/tomma-arbeten";
import { HOGARNAS_ADRESS } from "@/lib/hogar";
import { arGiltigtId } from "@/lib/giltigt-id";
import { tolkaKvittoval } from "@/lib/kvittoval";
import { kopplaKvittonTillProjekt } from "@/lib/kvittokoppling";
import { sparaBostadsdelar } from "@/lib/bostadsdel-lagring";
import {
  NAMN_SAKNAS,
  tolkaFragetradetFormData,
  tolkaFragetradetSvaren,
  tolkaNamn,
  type FragetradetFaltnamn,
} from "@/lib/fragetradet-formdata";
import { prisma } from "@/lib/prisma";
import { lasarensKop } from "@/lib/agarperioder";
import { sparaSkickVidKop } from "@/lib/skick-vid-kop";
import { oppnaSammaDelIgen, sparaSammaDelISorteringen, tolkaSammaDelISorteringen } from "@/lib/samma-del-sortering";
import { kravBostad } from "@/lib/session";
import { aretISverige } from "@/lib/datum";
import { bostadsfragornaBesvarade, lasBostadsfragor } from "@/doman/bostadsfragor";
import { fragorOmBostadenEfterProjekt } from "@/lib/fragor-efter-projekt";

export interface ProjektResultat {
  fel?: string;
  /** Fragan felet galler, nar det galler en – visas dar i stallet for
   *  ovanfor knappen (docs/design.md, "Nar ett formular vagrar"). */
  falt?: FragetradetFaltnamn;
}

function revalideraProjektvyer(projektId: string): void {
  revalidatePath("/");
  revalidatePath("/hogar");
  revalidatePath(`/projekt/${projektId}`);
  revalidatePath("/kostnad");
  revalidatePath("/kostnad/[id]", "page");
  revalidatePath("/export");
}

export interface SkapaProjektResultat extends ProjektResultat {
  /** Projektets id nar det sparats. Formularet tar da bort sitt utkast och
   *  gar till projektet – en redirect harifran hade inte latit det stada. */
  skapat?: string;
  /** Vart formularet gar efter sparandet: Frågor om bostaden nar projektet
   *  ar ett byte och bostadens fragor ar obesvarade (CLAUDE.md, Skickskalan,
   *  beslutat 2026-12-03), annars projektlistan. */
  nasta?: string;
}

/**
 * Bostadens fragor stalls efter det forsta projektet med ett byte – forsta
 * gangen svaret kan andra ett tal (CLAUDE.md, Skickskalan, 2026-12-03). Null
 * nar de inte ska stallas: projektet ar inget byte, eller fragorna ar redan
 * besvarade. Villkoret ar bostadsfragornaBesvarade, sa att ombildningen
 * raknas med for en bostadsratt.
 */
async function fragorOmBostadenOmBytet(
  bostadId: string,
  atgardstyp: string | null,
  projektId?: string,
): Promise<string | null> {
  if (atgardstyp !== "utbytt") return null;
  const bostad = await prisma.bostad.findUniqueOrThrow({
    where: { id: bostadId },
    select: { upplatelseform: true, nybyggd_vid_forvarv: true, ombildning_fran_hyresratt: true },
  });
  if (bostadsfragornaBesvarade(lasBostadsfragor(bostad))) return null;
  return fragorOmBostadenEfterProjekt(projektId);
}

/** Ett valt kvitto hann kopplas nagon annanstans medan fragorna besvarades. */
/** Svaret om samma del gick inte att spara; arbetet sparas da inte heller. */
class SammaDelGickInte extends Error {}

class KvittonaHannAndras extends Error {}

/**
 * Skapar ett projekt med namn, bostadsdel, fragetradets svar och de kvitton
 * som horde hit – allt i en transaktion (docs/design.md, "Att skapa ett
 * projekt"). Det ar hela skalet till att ingenting sparas forran har: ett
 * projekt utan namn eller utan svar kan inte uppsta, och dar ett sadant en
 * gang uppstod (genomgangens hog mellan fas 1 och fas 2) visades det fel pa
 * fyra stallen (CLAUDE.md, "Tillståndet mellan två steg").
 *
 * Bostadsfragorna krävs inte och stalls aldrig i flodet. Men ar projektet ett
 * byte och fragorna obesvarade leder sparandet till dem (CLAUDE.md,
 * Skickskalan, beslutat 2026-12-03) – projektet ar sparat redan.
 *
 * Kvittovalet ar frivilligt. Merkostnaden provas mot det de valda kvittona
 * bidrar med (beloppOmKopplade). Ett projekt utan kvitton har beloppet 0, och
 * da skjuts merkostnadsfragan upp: projektet sparas som battre kvalitet med
 * merkostnaden obesvarad, och en upplysning bar det tills ett kvitto kopplats
 * (docs/design.md, "Att skapa ett projekt"; tolkaFragetradetFormData).
 */
/**
 * Forsakringssvaret som det sparas: `undefined` ror ingenting (fragan
 * stalldes inte), null ar obesvarat, 0 nej, och ett belopp sparas med det hon
 * betalade for projektet nar hon svarade – andras det stalls fragan igen
 * (CLAUDE.md, 2026-12-09). Att spara ar att bekrafta.
 */
function forsakringData(ersattning: number | null | undefined, betalt: number) {
  if (ersattning === undefined) return {};
  return {
    forsakringsersattning: ersattning,
    forsakringsersattning_bas: ersattning !== null && ersattning > 0 ? betalt : null,
  };
}

export async function skapaProjekt(
  _foreg: SkapaProjektResultat,
  formData: FormData,
): Promise<SkapaProjektResultat> {
  const { bostadId, anvandareId } = await kravBostad();

  const { kostnadIder, delar } = tolkaKvittoval(formData.getAll("kostnad_ider"));
  const hittade = await prisma.kostnad.findMany({
    where: { id: { in: kostnadIder }, bostad_id: bostadId },
    include: { rader: { include: { fordelningar: true } } },
  });
  // Ett kvitto som inte ar bostadens avvisar hela anropet, i stallet for att
  // ge ett projekt utan det – eller ett tomt (fyndet 2026-12-21).
  if (hittade.length !== kostnadIder.length) {
    return { fel: "Ett av kvittona hittades inte. Ladda om sidan och välj igen." };
  }
  const valda = hittade.filter((k) => kvittoGarAttKoppla(tillDomanKostnad(k), undefined, delar(k.id)));

  const belopp = beloppOmKopplade(valda.map(tillDomanKostnad), delar);
  const harRot = harRotOmKopplade(valda.map(tillDomanKostnad), delar);
  const tolkat = tolkaFragetradetFormData(formData, { belopp, harRot });
  if ("fel" in tolkat) return tolkat;
  // Forsakringsfragan (CLAUDE.md, 2026-12-09): bara nar de valda kvittona
  // har nagot hon betalat – annars stalls den inte, och ett svar som anda
  // skickats lases inte.
  const betalt = Math.round(betaltOmKoppladeOavrundat(valda.map(tillDomanKostnad), delar));
  const forsakring =
    betalt > 0 ? tolkaForsakringFormData(formData, betalt) : { forsakringsersattning: undefined };
  if ("fel" in forsakring) return forsakring;
  const bostadsdelar = tolkaBostadsdelar(formData);

  // Ar-etiketten ar tidigaste kvittodatum bland kvittona, som nar en hog
  // klassificeras; utan datum aret i dag. Allt som raknas utgar anda
  // fran kvittonas datum, inte fran den har.
  const arKandidater = valda.flatMap((k) => {
    const d = kvittoDag(k);
    return d ? [d.getUTCFullYear()] : [];
  });
  const ar =
    arKandidater.length > 0 ? Math.min(...arKandidater) : aretISverige();

  // Skicket vid hennes eget forvarv (CLAUDE.md, "Skicket när var och en
  // köpte"): har hon kopt in sig ar svaret hennes eget och sparas for henne.
  // projekt.skick_forvarv ar da bostadens svar, som hon inte ger.
  const koptIn = (await lasarensKop(bostadId, anvandareId)) !== null;

  let projektId: string;
  try {
    projektId = await prisma.$transaction(async (tx) => {
      const projekt = await tx.projekt.create({
        data: {
          bostad_id: bostadId,
          namn: tolkat.namn,
          ar,
          atgardstyp: tolkat.atgardstyp,
          battre_kvalitet: tolkat.battre_kvalitet,
          merkostnad: tolkat.merkostnad,
          merkostnad_bas: tolkat.merkostnad !== null ? belopp : null,
          ...forsakringData(forsakring.forsakringsersattning, betalt),
          skick_forvarv: koptIn ? null : tolkat.skick_forvarv,
          // Fraga 8 stalls inte i flodet langre, men ett utkast fran fore
          // flytten kan bara ett svar – det sparas, sa att ingen tappar det
          // hon skrivit (docs/design.md, "Hur vet du det?" hör inte till
          // flödet). Annars besvaras den i redigeringen.
          motivering: String(formData.get("motivering") ?? "").trim() || null,
          klassificerad_av: anvandareId,
        },
        select: { id: true },
      });
      await sparaBostadsdelar(tx, projekt.id, bostadsdelar);
      if (koptIn && tolkat.skick_forvarv !== null) {
        await sparaSkickVidKop(tx, { projektId: projekt.id, anvandareId, skick: tolkat.skick_forvarv });
      }
      const kopplade = await kopplaKvittonTillProjekt(
        tx,
        bostadId,
        projekt.id,
        valda.map((k) => k.id),
        delar,
      );
      // Beloppet ovan – och darmed merkostnadens grans och bas – raknades pa
      // just de har kvittona. Hann nagot av dem kopplas nagon annanstans
      // stammer det inte langre, och da sparas ingenting.
      if (kopplade.length !== valda.length) throw new KvittonaHannAndras();
      // Fragan om samma del, nar den besvarades i sorteringen (CLAUDE.md,
      // "Beslutet: en fråga när arbetet sorteras", 2026-12-29). Frivillig.
      const sammaDel = tolkat.atgardstyp === "utbytt" ? tolkaSammaDelISorteringen(formData) : null;
      if (sammaDel) {
        const fel = await sparaSammaDelISorteringen(tx, {
          bostadId,
          anvandareId,
          projektId: projekt.id,
          nyttNamn: tolkat.namn,
          svar: sammaDel,
        });
        if (fel) throw new SammaDelGickInte(fel.fel);
      }
      return projekt.id;
    });
  } catch (fel) {
    if (fel instanceof SammaDelGickInte) return { fel: fel.message };
    if (fel instanceof KvittonaHannAndras) {
      return {
        fel: "Ett av kvittona hann kopplas till ett annat projekt medan du svarade. Ladda om sidan och välj kvittona igen.",
      };
    }
    return {
      fel: serverfelMeddelande(fel, { sida: "projekt/nytt", anrop: "skapaProjekt", anvandareId }),
    };
  }

  revalideraProjektvyer(projektId);
  const tillbaka = tolkaTillbaka(formData.get("tillbaka"));
  const efterBytet = await fragorOmBostadenOmBytet(bostadId, tolkat.atgardstyp);
  // I deklarationsforslaget leder fragorna tillbaka till sorteringen eller
  // fragan hon kom fran.
  const fragor = efterBytet && tillbaka ? medTillbaka("/bostaden/fragor?fran=export", tillbaka) : efterBytet;
  // Fran deklarationens kvittofraga eller kvittots sida leder sparandet
  // tillbaka dit (CLAUDE.md, "Kvittona efter försäljningen");
  // bostadsfragorna gar fore.
  return { skapat: projektId, nasta: fragor ?? tolkaTillbakaFranProjekt(formData.get("tillbaka")) ?? "/hogar" };
}

// Omklassificering andrar atgardstyp/battre_kvalitet/merkostnad/skick_forvarv,
// vilket slaar igenom i arets troskelsumma sa fort vyerna revalideras – inget
// lagras harlett.
//
// skick_forsaljning (fraga 7) satts har bara nar bostaden ar sald. Har stod
// forut att faltet aldrig rors har, eftersom fragan stalls forst i
// forsaljningsflodet – fore forsaljningen finns inget att svara om, och det
// skalet galler fortfarande. Men flodet fragar bara om obesvarade atgarder,
// sa ett feltryck dar gick inte att rata nagonstans: varje tillstand appen
// kan hamna i ska ha en vag ut (CLAUDE.md). Redigeringen ar den vagen.
export async function redigeraProjekt(
  _foreg: ProjektResultat,
  formData: FormData,
): Promise<ProjektResultat> {
  // Bostadsfragorna kravs inte. Men andras projektet till ett byte medan de
  // ar obesvarade leder sparandet till dem efterat (CLAUDE.md, Skickskalan,
  // beslutat 2026-12-03). Till 2026-11-13 skickade en spärr har till
  // /genomgang/fragor – det har ar ingen sparr, sparandet ar redan gjort.
  const { bostadId, anvandareId } = await kravBostad();
  const id = String(formData.get("projekt_id") ?? "");

  const projekt = await prisma.projekt.findFirst({
    where: { id, bostad_id: bostadId },
    select: { id: true, atgardstyp: true },
  });
  if (!projekt) return { fel: "Arbetet hittades inte." };

  // Ett projekt utan svar ar skapat fore omlaggningen. Nar svaren ges sats
  // arsetiketten till tidigaste betaldatum bland kvittona, som den gamla
  // genomgangen gjorde (docs/design.md, "Projekt som skapades före
  // omläggningen"). Ett projekt som redan har svar behaller sin etikett.
  let nyttAr: number | undefined;
  if (projekt.atgardstyp === null) {
    const daterade = await prisma.kostnad.findMany({
      where: {
        bostad_id: bostadId,
        OR: [{ dokumentdatum: { not: null } }, { betaldatum: { not: null } }],
        rader: { some: { fordelningar: { some: { projekt_id: id } } } },
      },
      select: { dokumentdatum: true, betaldatum: true },
    });
    const ar = daterade.flatMap((k) => {
      const d = kvittoDag(k);
      return d ? [d.getUTCFullYear()] : [];
    });
    if (ar.length > 0) nyttAr = Math.min(...ar);
  }

  // Fraga 7: bara nar faltet skickats, bostaden ar sald och atgarden har en
  // reparationsdel. Ett tomt falt lamnar vardet orort – en obesvarad fraga
  // besvaras i forsaljningsflodet, och ett svar tas aldrig bort harifran.
  const skickText = formData.get("skick_forsaljning");
  let skickForsaljning: number | undefined;
  if (skickText !== null && String(skickText) !== "") {
    const bostad = await prisma.bostad.findUniqueOrThrow({
      where: { id: bostadId },
      select: { forsaljningsdatum: true },
    });
    if (bostad.forsaljningsdatum !== null) {
      const tolkatSkick = tolkaSkickForvarv(String(skickText));
      if (tolkatSkick === null) return { fel: "Ange skicket vid försäljningen, 0–5." };
      skickForsaljning = tolkatSkick;
    }
  }

  // Projektets belopp: merkostnaden maste vara mindre (CLAUDE.md, steg 2).
  // Att spara svaret – aven oforandrat – ar att bekrafta det: beloppet sparas
  // pa nytt, och en tidigare upplysning om att projektet andrats forsvinner.
  const { belopp, harRot, betalt } = await hamtaProjektetsBelopp(bostadId, id);
  // Namnet hor till delen Vad och var (docs/design.md, "Varje del sparar
  // bara sina egna fält, också på servern"). Bara ett projekt utan svar far
  // det har, dar fraga 1 stalls med resten av tradet. Ett besvarat projekts
  // namn skrivs aldrig harifran – inte ens om faltet skulle skickas med.
  let namn: string | undefined;
  if (projekt.atgardstyp === null && formData.has("namn")) {
    const n = tolkaNamn(formData);
    if (n === null) return NAMN_SAKNAS;
    namn = n;
  }
  const tolkat = tolkaFragetradetSvaren(formData, { belopp, harRot });
  if ("fel" in tolkat) return tolkat;
  // Forsakringsfragan stalls bara nar projektet har nagot hon betalat. Ett
  // formular utan faltet lamnar svaret orort (CLAUDE.md, 2026-12-09).
  const forsakring =
    betalt > 0 ? tolkaForsakringFormData(formData, betalt) : { forsakringsersattning: undefined };
  if ("fel" in forsakring) return forsakring;


  // Utan belopp stalls merkostnadsfragan inte (docs/design.md, "Att skapa ett
  // projekt"), och tolkningen ger den obesvarad. Ett svar som redan finns –
  // givet nar projektet hade kvitton – ska da sta kvar, inte nollas av att
  // hon rattar nagot annat: taket och upplysningen bar det tills fragan
  // stalls igen (CLAUDE.md, "Spärren och taket").
  const merkostnadOrord = belopp === 0 && tolkat.battre_kvalitet === true;
  // Se skapaProjekt: den som kopt in sig svarar for sitt eget kop.
  const koptIn = (await lasarensKop(bostadId, anvandareId)) !== null;

  await prisma.$transaction(async (tx) => {
    await tx.projekt.update({
      where: { id },
      data: {
        ...(namn !== undefined ? { namn } : {}),
        ...(nyttAr !== undefined ? { ar: nyttAr } : {}),
        atgardstyp: tolkat.atgardstyp,
        battre_kvalitet: tolkat.battre_kvalitet,
        ...(merkostnadOrord
          ? {}
          : {
              merkostnad: tolkat.merkostnad,
              merkostnad_bas: tolkat.merkostnad !== null ? belopp : null,
            }),
        ...forsakringData(forsakring.forsakringsersattning, betalt),
        ...(koptIn ? {} : { skick_forvarv: tolkat.skick_forvarv }),
        ...(skickForsaljning !== undefined && tolkat.atgardstyp === "utbytt"
          ? { skick_forsaljning: skickForsaljning }
          : {}),
        // Fraga 8 besvaras har (docs/design.md, "Det hör hemma i Ändra
        // projektet"). Bara nar faltet skickats: ett formular utan det –
        // ett aldre, eller ett anrop som inte ar redigeringen – lamnar ett
        // sparat svar orort, sa att ingen tappar det hon skrivit.
        ...(formData.has("motivering")
          ? { motivering: String(formData.get("motivering") ?? "").trim() || null }
          : {}),
        klassificerad_av: anvandareId,
      },
    });
    if (koptIn) {
      if (tolkat.skick_forvarv !== null) {
        await sparaSkickVidKop(tx, { projektId: id, anvandareId, skick: tolkat.skick_forvarv });
      } else {
        await tx.skick_vid_kop.deleteMany({ where: { projekt_id: id, anvandare_id: anvandareId } });
      }
    }
    // Bostadsdelen sparas inte har: den hor till delen Vad och var
    // (sparaVadOchVar), och varje del sparar bara sina egna falt
    // (docs/design.md, "Projektsidan ändras i delar").
  });

  revalideraProjektvyer(id);
  // Fran deklarationens fraga om ett projekt som vantar leder sparandet
  // tillbaka dit (CLAUDE.md, "Kvittona efter försäljningen"); annars till
  // projektet, dar svaret syns.
  redirect(
    (await fragorOmBostadenOmBytet(bostadId, tolkat.atgardstyp, id)) ??
      tolkaTillbaka(formData.get("tillbaka")) ??
      `/projekt/${id}`,
  );
}

/**
 * Delen *Vad och var* pa projektsidan (docs/design.md, "Projektsidan ändras i
 * delar"): namnet och delen av bostaden, inget annat. Fragetradets svar,
 * merkostnaden och skicket rors inte – formularet skickar dem inte, och den
 * har vagen laser dem inte heller.
 */
export async function sparaVadOchVar(
  _foreg: ProjektResultat,
  formData: FormData,
): Promise<ProjektResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const id = String(formData.get("projekt_id") ?? "");
  if (!arGiltigtId(id)) return { fel: "Arbetet hittades inte." };

  const projekt = await prisma.projekt.findFirst({
    where: { id, bostad_id: bostadId },
    select: { id: true },
  });
  if (!projekt) return { fel: "Arbetet hittades inte." };

  const namn = tolkaNamn(formData);
  if (namn === null) return NAMN_SAKNAS;
  const bostadsdelar = tolkaBostadsdelar(formData);

  try {
    await prisma.$transaction(async (tx) => {
      await tx.projekt.update({ where: { id }, data: { namn } });
      await sparaBostadsdelar(tx, id, bostadsdelar);
    });
  } catch (fel) {
    return {
      fel: serverfelMeddelande(fel, { sida: "projekt/vad-och-var", anrop: "sparaVadOchVar", anvandareId }),
    };
  }

  revalideraProjektvyer(id);
  redirect(`/projekt/${id}`);
}

export interface LyftUtResultat {
  fel?: string;
}

/**
 * Lyfter ut ett kvitto ur ett projekt (docs/design.md, "Att lyfta ut ett
 * kvitto hör till Kvittona"). Kvittot lossas, det raderas inte: bara
 * fordelningarna till just det har projektet tas bort, sa att ett kvitto som
 * ocksa ar uppdelat pa ett annat projekt ligger kvar dar, och ett som bara
 * horde hit hamnar bland kvitton utan projekt. Samma sak som att valja
 * "inget projekt" pa kvittots egen sida, sedd fran projektet.
 *
 * Merkostnaden rors inte. Projektets belopp andras, och omfragningen
 * (CLAUDE.md, steg 2) tar det darifran: merkostnad_bas skiljer sig nu fran
 * beloppet, och projektet fragar om svaret fortfarande stammer.
 */
export async function lyftUtKvitto(
  _foreg: LyftUtResultat,
  formData: FormData,
): Promise<LyftUtResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const projektId = String(formData.get("projekt_id") ?? "");
  const kostnadId = String(formData.get("kostnad_id") ?? "");
  if (!arGiltigtId(projektId) || !arGiltigtId(kostnadId)) {
    return { fel: "Kvittot hittades inte i projektet." };
  }

  const [projekt, kostnad] = await Promise.all([
    prisma.projekt.findFirst({ where: { id: projektId, bostad_id: bostadId }, select: { id: true } }),
    prisma.kostnad.findFirst({ where: { id: kostnadId, bostad_id: bostadId }, select: { id: true } }),
  ]);
  if (!projekt || !kostnad) return { fel: "Kvittot hittades inte i projektet." };

  let borttaget = false;
  try {
    borttaget = await prisma.$transaction(async (tx) => {
      await tx.radfordelning.deleteMany({
        where: {
          projekt_id: projekt.id,
          kostnadsrad: { kostnad_id: kostnad.id, kostnad: { bostad_id: bostadId } },
        },
      });
      // Ett kvitto flyttat ut ur ett arbete oppnar fragan om samma del igen
      // (CLAUDE.md, 2026-12-29).
      await oppnaSammaDelIgen(tx, bostadId, [projekt.id]);
      // Var det arbetets sista kvitto tas arbetet bort (src/lib/tomma-arbeten.ts).
      return (await taBortTommaArbeten(tx, bostadId, [projekt.id])).length > 0;
    });
  } catch (fel) {
    return {
      fel: serverfelMeddelande(fel, { sida: "projekt/kvitton/andra", anrop: "lyftUtKvitto", anvandareId }),
    };
  }

  revalideraProjektvyer(projekt.id);
  revalidatePath(`/projekt/${projekt.id}/kvitton/andra`);
  // Arbetet finns inte langre: sidan hon star pa leder ingenstans.
  if (borttaget) redirect(HOGARNAS_ADRESS);
  return {};
}

