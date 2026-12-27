// Inbjudan till en bostad (docs/design.md, "Att bjuda in en delagare").
//
// Inbjudan ger tillgang till ett arkiv, ingenting annat: ingen andel, inget
// inkopsdatum, inget om vem som deklarerar vad. Det fragas nar bostaden
// markeras som sald.
//
// Inbjudan ar en POST, inte en lank. Adressen binder den: den kan bara losas in
// av nagon som ar inloggad med exakt den adressen. Id:t i lanken och QR-koden
// pekar bara ut vilken post det galler – den som hittar lanken kan inte gora
// nagot med den. Det ar hela sakerhetsmodellen.
//
// Anroparen (serveratgarderna i src/app/inbjudan/actions.ts) star for vem som
// ar inloggad och i vilken bostad; funktionerna har tar det som argument.

import "server-only";
import { Prisma } from "@prisma/client";
import { agarandelFel, agarandelFranText } from "@/lib/agarandel";
import { epostfel } from "@/lib/epostfalt";
import { allaAndelar, hamtaAndelar } from "@/lib/andelar";
import { prisma } from "@/lib/prisma";
import { andelssummaVidInbjudan, summeraAndelar } from "@/lib/samagande";
import { skrivPerioderForInbjudan, tolkaKopAvAndel } from "@/lib/agarperioder";
import { sparadDag } from "@/lib/format";
import { skrivEgenAndel } from "@/lib/egen-andel";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Adresser jamfors alltid trimmade och i gemener, aldrig som de skrevs. */
export function normaliseraEpost(epost: string): string {
  return epost.trim().toLowerCase();
}

/** Finns ett konto med adressen? Bara for att informera – det forgrenar ingenting. */
async function harKonto(epost: string): Promise<boolean> {
  const rad = await prisma.anvandare.findFirst({
    where: { epost: { equals: epost, mode: "insensitive" } },
    select: { id: true },
  });
  return rad !== null;
}

export type SkapaInbjudanResultat =
  | { ok: true; inbjudanId: string; epost: string; harKonto: boolean }
  | { ok: false; fel: string };

/**
 * Skapar en inbjudan och satter bada andelarna (docs/design.md, "Att bjuda in
 * en delagare"). Den som bjuder in kan redan ha angett 100 %, sa ett steg
 * som bara fragade efter den inbjudnas andel kunde inte ge henne nagot utan
 * att summan sprangde 100 %. Den egna andelen sparas nu; den inbjudnas skrivs
 * pa inbjudan och blir medlemskapets nar den loses in.
 *
 * Summan provas har, pa servern, i samma transaktion som skrivningarna: alla
 * medlemmar, alla andra utestaende inbjudningar och den nya. Den far inte
 * overstiga 100 %. Den far garna vara under.
 */
export async function skapaInbjudan(params: {
  bostadId: string;
  anvandareId: string;
  anvandarEpost: string;
  epost: string;
  /** Den som bjuder ins egen andel, som text ur faltet. Maste anges – tomt ar
   *  ett fel, aldrig hela bostaden (CLAUDE.md, "Andelen ar null tills den
   *  besvarats"). */
  egenAndel: string;
  /** Den inbjudnas andel, som text ur faltet. Maste anges. */
  inbjudenAndel: string;
  /** "Fick delägaren sin andel samma dag som du köpte?" – "samma" eller "senare".
   *  Utelamnat ar ett fel: fragan har inget forval sedan 2026-12-18. */
  nycklar?: string;
  /** "kop" eller "annat". Bara nar nycklar ar "senare". */
  hurAndelen?: string;
  /** "YYYY-MM-DD", nar delagaren kopte sin andel. */
  kopdatum?: string;
  /** Vad delagaren betalade, som text ur beloppsfaltet. */
  kopPris?: string;
}): Promise<SkapaInbjudanResultat> {
  const epost = normaliseraEpost(params.epost);
  const ogiltig = epostfel(epost);
  if (ogiltig) return { ok: false, fel: ogiltig };
  if (epost === normaliseraEpost(params.anvandarEpost)) {
    return { ok: false, fel: "Det är din egen adress." };
  }

  const egen = agarandelFranText(params.egenAndel);
  if (egen === undefined) return { ok: false, fel: `Din andel: ${agarandelFel(params.egenAndel)}` };
  if (params.inbjudenAndel.trim() === "") {
    return { ok: false, fel: "Ange andelen för den du bjuder in." };
  }
  const inbjuden = agarandelFranText(params.inbjudenAndel);
  if (inbjuden === undefined) {
    return { ok: false, fel: `Den inbjudnas andel: ${agarandelFel(params.inbjudenAndel)}` };
  }

  const resultat = await prisma.$transaction(
    async (tx): Promise<{ ok: true; inbjudanId: string } | { ok: false; fel: string }> => {
      const bostad = await tx.bostad.findUnique({
        where: { id: params.bostadId },
        select: { inkopsdatum: true },
      });
      if (!bostad) return { ok: false, fel: "Bostaden finns inte." };
      const inkopsdatum = sparadDag(bostad.inkopsdatum);
      const kopet = tolkaKopAvAndel(
        {
          nycklar: params.nycklar ?? "",
          hur: params.hurAndelen ?? "",
          datum: params.kopdatum ?? "",
          pris: params.kopPris ?? "",
        },
        inkopsdatum,
      );
      if (!kopet.ok) return kopet;

      const redanMedlem = await tx.medlemskap.findFirst({
        where: {
          bostad_id: params.bostadId,
          anvandare: { epost: { equals: epost, mode: "insensitive" } },
        },
        select: { id: true },
      });
      if (redanMedlem) return { ok: false, fel: "Den adressen har redan tillgång till bostaden." };

      // Summan efter inbjudan: den egna andelen byts mot den nya, och en
      // utestaende inbjudan till samma adress ersatts av den har.
      const andelar = await hamtaAndelar(params.bostadId, tx);
      const ovriga = allaAndelar({
        medlemmar: andelar.medlemmar.filter((m) => m.anvandareId !== params.anvandareId),
        inbjudningar: andelar.inbjudningar.filter((i) => i.epost !== epost),
      });
      const fel = andelssummaVidInbjudan(summeraAndelar([...ovriga, egen, inbjuden]));
      if (fel) return { ok: false, fel };

      await tx.medlemskap.updateMany({
        where: { anvandare_id: params.anvandareId, bostad_id: params.bostadId },
        data: { agarandel: egen },
      });

      // En utestaende inbjudan till samma adress ateranvands i stallet for att
      // en till skapas – ett dubbelklick eller ett nytt forsok ger samma kod,
      // med den senast angivna andelen.
      const befintlig = await tx.inbjudan.findFirst({
        where: { bostad_id: params.bostadId, epost, status: "utestaende" },
        select: { id: true },
      });
      let inbjudanId: string;
      if (befintlig) {
        await tx.inbjudan.update({
          where: { id: befintlig.id },
          data: { agarandel: inbjuden },
          select: { id: true },
        });
        inbjudanId = befintlig.id;
      } else {
        const ny = await tx.inbjudan.create({
          data: { bostad_id: params.bostadId, epost, inbjuden_av: params.anvandareId, agarandel: inbjuden },
          select: { id: true },
        });
        inbjudanId = ny.id;
      }
      // Agarperioderna (src/lib/agarperioder.ts). Samma dag – och "På annat
      // sätt", som inte stods an – skriver inga, och raderar dem en tidigare
      // inbjudan till samma adress hade.
      await skrivPerioderForInbjudan(tx, {
        bostadId: params.bostadId,
        inbjudanId,
        inbjudareId: params.anvandareId,
        inkopsdatum,
        egen,
        inbjuden,
        kop: kopet.kop,
      });
      return { ok: true, inbjudanId };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  if (!resultat.ok) return resultat;

  return { ok: true, inbjudanId: resultat.inbjudanId, epost, harKonto: await harKonto(epost) };
}

/** Aterkallar en utestaende inbjudan i bostaden. Ror aldrig en annan bostads. */
/** Den egna andelen gick inte att spara – hela aterkallelsen rullas tillbaka. */
class AndelenGickInteAttSpara extends Error {
  constructor(public fel: string) {
    super(fel);
  }
}

export async function aterkallaInbjudan(params: {
  bostadId: string;
  inbjudanId: string;
  /** Den som aterkallar. Kravs bara nar en andel skickas med. */
  anvandareId?: string;
  /** "Din ägarandel" i fragan fore aterkallelsen, som text ur faltet
   *  (docs/design.md, "Och frågan tar med din andel"). Tomt eller utelamnat
   *  lamnar andelen orord. */
  egenAndel?: string;
}): Promise<{ ok: boolean; fel?: string }> {
  const text = params.egenAndel?.trim() ?? "";
  const andel = text === "" ? undefined : agarandelFranText(text);
  if (text !== "" && andel === undefined) return { ok: false, fel: `Din andel: ${agarandelFel(text)}` };
  if (andel !== undefined && !params.anvandareId) throw new Error("aterkallaInbjudan: en andel kraver anvandareId");

  try {
    return await prisma.$transaction(async (tx) => {
      const { count } = await tx.inbjudan.updateMany({
        where: { id: params.inbjudanId, bostad_id: params.bostadId, status: "utestaende" },
        data: { status: "aterkallad", besvarad_at: new Date() },
      });
      if (count !== 1) return { ok: false };
      // En aterkallad inbjudan har ingen delagare, och den som bjod in salde
      // ingen andel till henne: periodernas rader for inbjudan forsvinner med
      // den.
      await tx.agarperiod.deleteMany({ where: { inbjudan_id: params.inbjudanId, bostad_id: params.bostadId } });
      // Andelen skrivs efter aterkallelsen, sa att summan provas utan den
      // inbjudnas reserverade andel. Samma granser som pa andra stallen
      // (skrivEgenAndel); ett fel rullar tillbaka allt, och inbjudan ligger
      // kvar tills svaret gar att spara.
      if (andel !== undefined) {
        const fel = await skrivEgenAndel(tx, {
          bostadId: params.bostadId,
          anvandareId: params.anvandareId!,
          agarandel: andel,
          bekrafta: false,
        });
        if (fel) throw new AndelenGickInteAttSpara(fel);
      }
      return { ok: true };
    });
  } catch (fel) {
    if (fel instanceof AndelenGickInteAttSpara) return { ok: false, fel: fel.fel };
    throw fel;
  }
}

/**
 * En utestaende inbjudan i bostaden, for att visa dess lank och kod igen.
 * Null om den inte finns, hor till en annan bostad, eller redan ar besvarad.
 */
export async function hamtaUtestaendeInbjudan(params: {
  bostadId: string;
  inbjudanId: string;
}): Promise<{ id: string; epost: string; harKonto: boolean } | null> {
  if (!UUID.test(params.inbjudanId)) return null;
  const rad = await prisma.inbjudan.findFirst({
    where: { id: params.inbjudanId, bostad_id: params.bostadId, status: "utestaende" },
    select: { id: true, epost: true },
  });
  if (!rad) return null;
  return { id: rad.id, epost: rad.epost, harKonto: await harKonto(rad.epost) };
}

export interface Inbjudningsvy {
  id: string;
  epost: string;
  status: "utestaende" | "accepterad" | "aterkallad";
  inbjudarEpost: string | null;
  bostadsnamn: string;
  /** For serverns egen kontroll av om den inloggade redan ar medlem. Visas aldrig. */
  bostadId: string;
}

// Bostaden namnges med sin adress, som i toppraden – `bostad.namn` lases inte
// (se src/lib/bostad-header.ts).
function bostadsnamn(b: { adress: string | null }): string {
  return b.adress?.trim() || "en bostad";
}

/**
 * Det sidan bakom koden visar innan det finns ett falt att fylla i: vem som
 * bjudit in, vilken bostad, och till vilken adress. Null om id:t inte finns.
 */
export async function hamtaInbjudningsvy(inbjudanId: string): Promise<Inbjudningsvy | null> {
  if (!UUID.test(inbjudanId)) return null;
  const rad = await prisma.inbjudan.findUnique({
    where: { id: inbjudanId },
    select: {
      id: true,
      epost: true,
      status: true,
      bostad_id: true,
      inbjudare: { select: { epost: true } },
      bostad: { select: { adress: true } },
    },
  });
  if (!rad) return null;
  return {
    id: rad.id,
    epost: rad.epost,
    status: rad.status,
    inbjudarEpost: rad.inbjudare?.epost ?? null,
    bostadsnamn: bostadsnamn(rad.bostad),
    bostadId: rad.bostad_id,
  };
}

/** Har adressen ett konto? Avgors nar sidan oppnas, aldrig nar koden skapas. */
export async function inbjudenHarKonto(epost: string): Promise<boolean> {
  return harKonto(normaliseraEpost(epost));
}

/**
 * Utestaende inbjudningar till en adress – for startskarmen och registreringen.
 *
 * Med `anvandareId` uteblir inbjudningar till en bostad hon redan ar medlem i.
 * Ett skyddsnat, inte regeln: skapaInbjudan ersatter redan en utestaende
 * inbjudan till samma adress och bostad, och vagrar en adress som redan har
 * tillgang. Men inbjudningar som fanns i databasen innan dess, eller en adress
 * som bytts efterat, ska inte ge ett kort med en knapp som bara kan svara
 * "du har redan tillgang".
 */
export async function utestaendeInbjudningar(epost: string, anvandareId?: string): Promise<Inbjudningsvy[]> {
  const rader = await prisma.inbjudan.findMany({
    where: {
      epost: normaliseraEpost(epost),
      status: "utestaende",
      ...(anvandareId ? { bostad: { medlemskap: { none: { anvandare_id: anvandareId } } } } : {}),
    },
    orderBy: { skapad_at: "asc" },
    select: {
      id: true,
      epost: true,
      status: true,
      bostad_id: true,
      inbjudare: { select: { epost: true } },
      bostad: { select: { adress: true } },
    },
  });
  return rader.map((r) => ({
    id: r.id,
    epost: r.epost,
    status: r.status,
    inbjudarEpost: r.inbjudare?.epost ?? null,
    bostadsnamn: bostadsnamn(r.bostad),
    bostadId: r.bostad_id,
  }));
}

export type InlosenFel = "finns_inte" | "aterkallad" | "redan_inlost" | "fel_adress" | "redan_medlem";

export type InlosenResultat = { ok: true; bostadId: string } | { ok: false; fel: InlosenFel };

class Avbruten extends Error {
  constructor(public fel: InlosenFel) {
    super(fel);
  }
}

/**
 * Loser in en inbjudan: ger den inloggade medlemskap i bostaden och gor den
 * till hennes aktiva (docs/design.md, "Att äga flera bostäder": "En accepterad
 * inbjudan gör den nya bostaden aktiv"). Bara den som ar inloggad med exakt
 * adressen inbjudan stallts till kan gora det. Den som redan har andra
 * bostader behaller dem – ingenting tas bort, och de nas i vaxlaren. Den som
 * redan ar medlem i JUST den har bostaden far ett besked i stallet for ett
 * andra medlemskap. Status, medlemskap och valet andras i samma transaktion,
 * och statusbytet provar att inbjudan fortfarande ar utestaende: samma
 * inbjudan kan inte losas in tva ganger.
 */
export async function losInInbjudan(params: {
  inbjudanId: string;
  anvandareId: string;
  anvandarEpost: string;
}): Promise<InlosenResultat> {
  if (!UUID.test(params.inbjudanId)) return { ok: false, fel: "finns_inte" };
  try {
    const bostadId = await prisma.$transaction(
      async (tx) => {
        const inbjudan = await tx.inbjudan.findUnique({
          where: { id: params.inbjudanId },
          select: { bostad_id: true, epost: true, status: true, agarandel: true },
        });
        if (!inbjudan) throw new Avbruten("finns_inte");
        if (inbjudan.status === "aterkallad") throw new Avbruten("aterkallad");
        if (inbjudan.status === "accepterad") throw new Avbruten("redan_inlost");
        if (normaliseraEpost(inbjudan.epost) !== normaliseraEpost(params.anvandarEpost)) {
          throw new Avbruten("fel_adress");
        }

        // Bara medlemskap i just den har bostaden – ett i en annan ar ingen
        // spärr langre. Utan kontrollen blir en dubbel inlosen ett P2002 ur
        // databasen (den unika nyckeln anvandare–bostad) i stallet for ett besked.
        const befintligt = await tx.medlemskap.findUnique({
          where: {
            anvandare_id_bostad_id: { anvandare_id: params.anvandareId, bostad_id: inbjudan.bostad_id },
          },
          select: { id: true },
        });
        if (befintligt) throw new Avbruten("redan_medlem");

        const { count } = await tx.inbjudan.updateMany({
          where: { id: params.inbjudanId, status: "utestaende" },
          data: { status: "accepterad", besvarad_at: new Date() },
        });
        if (count !== 1) throw new Avbruten("redan_inlost");

        // Andelen den som bjod in angav blir medlemskapets. Ett utgangsvarde,
        // bekraftat nar bostaden markeras som sald. En inbjudan fran innan
        // andelen fragades har ingen, och medlemskapet far ingen heller – inte
        // angiven, inget forval.
        await tx.medlemskap.create({
          data: {
            anvandare_id: params.anvandareId,
            bostad_id: inbjudan.bostad_id,
            ...(inbjudan.agarandel !== null ? { agarandel: inbjudan.agarandel } : {}),
          },
        });
        // Den inbjudnas agarperiod (en delagare som kopte sin andel senare)
        // blir hennes nar inbjudan loses in.
        await tx.agarperiod.updateMany({
          where: { inbjudan_id: params.inbjudanId, bostad_id: inbjudan.bostad_id, anvandare_id: null },
          data: { anvandare_id: params.anvandareId },
        });
        // Den nya bostaden blir aktiv – annars accepterar man en inbjudan och
        // ingenting syns handa. Raden ar den inloggades egen och finns alltid
        // (hamtaAnvandare speglar den vid varje begaran).
        await tx.anvandare.update({
          where: { id: params.anvandareId },
          data: { aktiv_bostad_id: inbjudan.bostad_id },
        });
        return inbjudan.bostad_id;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return { ok: true, bostadId };
  } catch (fel) {
    if (fel instanceof Avbruten) return { ok: false, fel: fel.fel };
    throw fel;
  }
}

/** Beskedet for varje skal att en inbjudan inte gick att losa in. */
export function inlosenFeltext(fel: InlosenFel, inbjudenEpost?: string): string {
  switch (fel) {
    case "finns_inte":
      return "Inbjudan finns inte. Kontrollera länken, eller be om en ny.";
    case "aterkallad":
      return "Inbjudan är återkallad. Be den som bjöd in dig om en ny.";
    case "redan_inlost":
      return "Inbjudan är redan använd.";
    case "fel_adress":
      return inbjudenEpost
        ? // Adressen maste vara exakt den inbjudan skickades till, ocksa
          // punkter och plustecken (beslutat av Kristoffer 2026-12-27);
          // jamforelsen ar fortfarande strikt.
          `Inbjudan gäller ${inbjudenEpost}, men du är inloggad med en annan adress. Logga ut och logga in med ${inbjudenEpost}. Adressen måste vara exakt den som inbjudan skickades till, också punkter och plustecken.`
        : "Inbjudan gäller en annan e-postadress än den du är inloggad med. Adressen måste vara exakt den som inbjudan skickades till, också punkter och plustecken.";
    case "redan_medlem":
      return "Du har redan tillgång till den här bostaden.";
  }
}
