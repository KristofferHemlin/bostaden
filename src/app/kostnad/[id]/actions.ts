"use server";

// Bilagor pa en befintlig kostnad: tas bort har, laggs till direkt fran
// webblasaren mot Storage (se src/app/kostnad/bilaga-actions.ts – filen passerar
// aldrig en serverless-funktion). Radering sker bara pa uttrycklig begaran,
// aldrig automatiskt.
//
// Har ligger ocksa redigering och borttagning av sjalva kostnaden (produktspec
// 6.4). Leverantor, datum och ROT gar alltid att andra. Belopp, projektkoppling
// och privatbeloppet gar att andra i SAMMA formular, i ETT enda anrop till
// redigeraKostnad, nar enkelPrivatUppdelning kanner igen radernas form (en
// enda rad, eller den kanoniska tva-radiga privat+ovrigt-uppdelningen) – ett
// genuint flerprojektfall andras per rad via delaUppKostnad (steg 10) istallet.
//
// Privatfaltet ar ETT FALT BLAND DE ANDRA (docs/design.md, "Ett kvitto ar en
// skarm, inte tva"), inte en egen sparning: bade det och de ovriga faltens
// omskrivning av kostnadsraderna sker i SAMMA transaktion i redigeraKostnad.
// Formular far inte nastlas, sa det maste vara sa – tva formular med varsin
// Spara hade lamnat anvandaren med tva knappar for en och samma sak.
//
// Att ta bort kostnaden helt tar med bilagorna, eftersom det ar en uttrycklig
// begaran.
//
// redigeraKostnad REDIRECTAR ALDRIG (docs/design.md, "Ett kvitto ar en skarm,
// inte tva"): redigeringen sker pa plats i andringslaget, sa en lyckad
// sparning bara revalidatePath:ar och returnerar – klienten (kvitto-kort.tsx)
// vaxlar sjalv tillbaka till lasläget via useActionState:s pagar-flagga
// (samma monster som installningar/kort.tsx).

import { arbetenSomAndrades } from "@/doman/samma-del";
import { oppnaSammaDelIgen } from "@/lib/samma-del-sortering";
import { revalidatePath } from "next/cache";
import { efterDelningen } from "@/lib/dela-upp";
import { tolkaHogflodetsRetur } from "@/lib/hogar";
import { redirect } from "next/navigation";
import { bostadensAndel, bostadensBelopp } from "@/doman/berakningar";
import { tillDomanKostnad } from "@/lib/doman-fran-db";
import { avdragensFel, totalbeloppetsFel } from "@/lib/kostnadsformular";
import {
  taBortAllaBilagorForKostnad,
  taBortBilaga,
} from "@/lib/lagring/bilagor";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { arbetenForKvittot, taBortTommaArbeten } from "@/lib/tomma-arbeten";
import { fortidigtDatumFel, TIDIGASTE_DATUM } from "@/lib/datum";
import { OTYDLIGT_BELOPP } from "@/lib/belopp-text";
import { oreFranKronor, otydligtBelopp } from "@/lib/format";
import {
  byggRedigeradeRader,
  enkelPrivatUppdelning,
  tolkaUppdelning,
} from "@/lib/kostnadsuppdelning";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";

export interface BilagaResultat {
  ok?: boolean;
  fel?: string;
}

export interface KostnadRedigeraResultat {
  fel?: string;
  /** Faltet felet galler, nar det galler ett falt i andringslaget – meningen
   *  star da vid faltet och inte ovanfor knappen (docs/design.md, "När ett
   *  formulär vägrar"). */
  falt?:
    | "rot_utnyttjat"
    | "totalbelopp"
    | "privatbelopp"
    | "leverantor"
    | "dokumentdatum"
    | "projekt_id";
}

const DATUM = /^\d{4}-\d{2}-\d{2}$/;
// Undre grans: regelparametrarna seedas med giltig_fran 1970-01-01. En kostnad
// med betaldatum fore dess avvisas har i stallet for att berakningen kastar fel.
// Undre gransen ar TIDIGASTE_DATUM i @/lib/datum.

/** Ett belopp som anvandaren kan ha lamnat tomt eller pa noll blir null. */
function positivtEllerNull(varde: number | null): number | null {
  return varde !== null && varde > 0 ? varde : null;
}

function revalideraKostnadsvyer(kostnadId: string): void {
  revalidatePath("/");
  revalidatePath("/kostnad");
  revalidatePath(`/kostnad/${kostnadId}`);
  revalidatePath("/hogar");
  revalidatePath("/projekt/[id]", "page");
  revalidatePath("/export");
}

export async function redigeraKostnad(
  _foreg: KostnadRedigeraResultat,
  formData: FormData,
): Promise<KostnadRedigeraResultat> {
  const { bostadId } = await kravBostad();
  const id = String(formData.get("kostnad_id") ?? "");

  const kostnad = await prisma.kostnad.findFirst({
    where: { id, bostad_id: bostadId },
    include: { rader: { include: { fordelningar: true } } },
  });
  if (!kostnad) return { fel: "Kvittot hittades inte." };
  if (kostnad.totalbelopp === null) {
    // Ett utkast kompletteras i inmatningsformularet, inte har.
    return { fel: "Kvittot är fortfarande ett utkast. Komplettera det först." };
  }

  const leverantor = String(formData.get("leverantor") ?? "").trim();
  const dokumentdatum = String(formData.get("dokumentdatum") ?? "").trim();
  const projektId = String(formData.get("projekt_id") ?? "").trim();
  // "Vad gällde det?" – samma falt som i inmatningen (produktspec 4.7). Valfri,
  // tom strang blir null precis som vid inmatningen.
  const anteckning = String(formData.get("anteckning") ?? "").trim();

  // ROT-avdraget (docs/design.md, "ROT-avdrag"). Ett enda falt, far lamnas tomt,
  // anges i kronor.
  const rotText = String(formData.get("rot_utnyttjat") ?? "");
  // Annars sparades kvittot utan avdraget, och bostadens del blev for hog.
  if (otydligtBelopp(rotText)) return { fel: OTYDLIGT_BELOPP, falt: "rot_utnyttjat" };
  const rotUtnyttjat = positivtEllerNull(oreFranKronor(rotText));

  // Varje fel som hor till ett falt sager vilket – formularet visar meningen
  // vid faltet (docs/design.md, "När ett formulär vägrar").
  if (!leverantor) return { fel: "Fyll i leverantör.", falt: "leverantor" };
  // Kvittots datum ar det enda datumet (CLAUDE.md, "Datumen", 2026-12-21).
  // Betaldatumet skrivs inte: ett aldre kvitto behaller det som det ar.
  if (!DATUM.test(dokumentdatum)) {
    return { fel: "Fyll i datumet.", falt: "dokumentdatum" };
  }
  if (dokumentdatum < TIDIGASTE_DATUM) {
    return { fel: fortidigtDatumFel("Datum"), falt: "dokumentdatum" };
  }

  // Ett kvitto med ROT eller forsakringsersattning far vara kopplat till flera
  // projekt: reduktionen fordelas proportionellt over raderna (CLAUDE.md,
  // Berakningen; begransningen till ett projekt struken 2026-10-18). Grinden
  // som galler ar att avdragen ar mindre an kvittots del som hor till bostaden
  // – den provas nedan, i bada grenarna, mot just den delen (avdragensFel).

  const dok = new Date(`${dokumentdatum}T00:00:00.000Z`);

  const rotFalt = { rot_utnyttjat: rotUtnyttjat };

  // Svaret pa "Gjordes arbetet innan du sålde?" gallde kvittot som det var
  // daterat. Andras kvittots eget datum toms svaret, sa att fragan kommer
  // igen om kvittot fortfarande ligger efter forsaljningen (beslutat av
  // Kristoffer 2026-12-08; CLAUDE.md, "Försäljningsgränsen"). Samma datum
  // ror det inte.
  const datumAndrat = kostnad.dokumentdatum?.getTime() !== dok.getTime();
  const arbetssvar = datumAndrat ? { arbete_fore_forsaljning: null } : {};

  // Privatfaltet ar ETT FALT BLAND DE ANDRA i samma formular (docs/design.md,
  // "Ett kvitto ar en skarm, inte tva") – inte en egen sparning. Villkoret ar
  // darfor enkelPrivatUppdelning, INTE arEnkelKostnad: den kanner ocksa igen
  // den kanoniska tva-radiga privat+ovrigt-formen (dar arEnkelKostnad ar
  // false), sa belopp/ROT/projekt/privatbelopp hor ihop som EN grupp som
  // antingen ar hela redigerbar eller hela last – aldrig delad mellan tva
  // formular som inte far nastlas.
  const privatDel = enkelPrivatUppdelning(tillDomanKostnad(kostnad));

  if (!privatDel) {
    // Genuint flerprojektfall: bara leverantor, datum och ROT-faltet andras
    // har. Belopp, projektkoppling och privatbelopp hor till raduppdelningen
    // (delaUppKostnad, steg 10). Totalbeloppet gar darfor INTE att andra i den
    // har grenen (falet visas last i granssnittet) – ROT jamfors darfor mot
    // det SPARADE beloppet, det enda som galler har.
    // Raderna andras inte har, sa basen ar kvittots sparade del som hor
    // till bostaden (avdragensFel, src/lib/kostnadsformular.ts).
    const domanKostnad = tillDomanKostnad(kostnad);
    const bas = bostadensBelopp(domanKostnad);
    const avdragsfel = avdragensFel({
      bas,
      harPrivatDel: bas < kostnad.totalbelopp,
      rot: rotUtnyttjat ?? 0,
      // kostnad.forsakringsersattning finns inte sedan 2026-12-11 (CLAUDE.md):
      // ersattningen ligger pa projektet och fordelas inom dess grans.
      forsakring: 0,
    });
    // Har visas bara ROT-faltet av beloppsgruppen; ett fel som galler
    // forsakringsersattningen ensam har inget falt att sta vid.
    if (avdragsfel) {
      return {
        fel: avdragsfel.fel,
        falt: avdragsfel.falt === "rot_utnyttjat" ? "rot_utnyttjat" : undefined,
      };
    }
    await prisma.kostnad.update({
      where: { id },
      data: {
        leverantor,
        dokumentdatum: dok,
        anteckning: anteckning || null,
        ...rotFalt,
        ...arbetssvar,
      },
    });
    // Ett andrat datum kan vanda ordningen mellan tva ganger av samma del
    // (CLAUDE.md, 2026-12-29).
    if (datumAndrat) await oppnaSammaDelIgen(prisma, bostadId, foreArbeten(kostnad));
    revalideraKostnadsvyer(id);
    // Ingen redirect (docs/design.md, "Ett kvitto ar en skarm, inte tva"):
    // sparningen sker pa plats, och klienten vaxlar sjalv tillbaka till
    // lasläget nar useActionState-anropet gar fran pagar till klart.
    return {};
  }

  // Saknas faltet helt i formularet (inte tomt – saknas) har granssnittet
  // inte visat det, och da galler det sparade beloppet. Ett dolt falt far
  // aldrig tolkas som "andrat till ingenting".
  const totalbelopp = formData.has("totalbelopp")
    ? oreFranKronor(String(formData.get("totalbelopp") ?? ""))
    : kostnad.totalbelopp;
  const beloppsfel = totalbeloppetsFel(totalbelopp);
  if (totalbelopp === null || beloppsfel) return { fel: beloppsfel ?? undefined, falt: "totalbelopp" };
  // Projektkopplingen: "– inget arbete –" skickar en tom strang och kopplar
  // loss med avsikt. Saknas faltet helt har granssnittet inte visat det, och
  // da ligger den befintliga kopplingen kvar – annars kopplas kvittot tyst
  // loss fran sitt projekt av en sparning som bara rattade datumet.
  let kopplatProjekt: string | null = formData.has("projekt_id")
    ? null
    : privatDel.projektId;
  if (formData.has("projekt_id") && projektId !== "") {
    const projekt = await prisma.projekt.findFirst({
      where: { id: projektId, bostad_id: bostadId },
      select: { id: true },
    });
    if (!projekt) {
      return { fel: "Det valda projektet finns inte.", falt: "projekt_id" };
    }
    kopplatProjekt = projekt.id;
  }

  // Privatbeloppet (docs/design.md, "Ett kvitto ar en skarm, inte tva"): ett
  // vanligt falt bland de andra, tomt nar inget av kvittot ar privat.
  const privatText = String(formData.get("privatbelopp") ?? "").trim();
  let privatbelopp = 0;
  if (privatText !== "") {
    const parsat = oreFranKronor(privatText);
    if (parsat === null || parsat <= 0) {
      return {
        fel: "Ange ett privatbelopp större än noll, t.ex. 400.",
        falt: "privatbelopp",
      };
    }
    privatbelopp = parsat;
  }

  // byggRedigeradeRader (src/lib/kostnadsuppdelning.ts) ar den enda platsen
  // som bestammer kostnadens rader efter sparningen – bade totalbeloppet/
  // projektkopplingen och privatbeloppet gar genom den, sa de aldrig kan sla
  // ut varandra genom att komma fran tva olika sparningar. `artikel` foljer
  // den "ovriga" (icke-privata) radens namn oavsett om kostnaden i dag ar en
  // enda rad eller redan den tva-radiga privata uppdelningen –
  // enkelPrivatUppdelning har redan hittat ratt rad.
  const nyaRader = byggRedigeradeRader({
    totalbelopp,
    artikel:
      privatDel.ovrigArtikel === kostnad.leverantor
        ? leverantor
        : privatDel.ovrigArtikel,
    projektId: kopplatProjekt,
    privatbelopp,
  });
  // Raderna kan bara avvisas for privatbeloppets skull (byggRedigeradeRader).
  if ("fel" in nyaRader) return { fel: nyaRader.fel, falt: "privatbelopp" };

  // ROT och forsakringsersattning mot kvittots del som hor till bostaden,
  // med de NYSS INSKRIVNA beloppen: totalbeloppet minus den privata delen
  // (avdragensFel, src/lib/kostnadsformular.ts). Aldrig mot det sedan
  // tidigare SPARADE beloppet – en tidigare version gjorde det, och avvisade
  // giltiga sparningar dar bade belopp och ROT hojdes i samma omgang (t.ex.
  // totalbelopp 344 250 kr, ROT 75 000 kr). Provas efter att raderna byggts,
  // sa att en privat del lika stor som hela kvittot far sitt eget fel forst.
  const avdragsfel = avdragensFel({
    bas: totalbelopp - privatbelopp,
    harPrivatDel: privatbelopp > 0,
    rot: rotUtnyttjat ?? 0,
    // kostnad.forsakringsersattning finns inte sedan 2026-12-11 (CLAUDE.md):
    // ersattningen ligger pa projektet och fordelas inom dess grans.
    forsakring: 0,
  });
  // ROT och summan star vid ROT-faltet. Forsakringsersattningen har inget
  // eget falt – den star vid det tal som krympte basen.
  if (avdragsfel) {
    return {
      fel: avdragsfel.fel,
      falt:
        avdragsfel.falt === "rot_utnyttjat"
          ? "rot_utnyttjat"
          : privatbelopp > 0
            ? "privatbelopp"
            : "totalbelopp",
    };
  }

  await prisma.$transaction([
    prisma.kostnad.update({
      where: { id },
      data: {
        leverantor,
        totalbelopp,
        dokumentdatum: dok,
        anteckning: anteckning || null,
        ...rotFalt,
        ...arbetssvar,
        // I ett projekt galler inte svaret "Räkna inte med det" langre
        // (CLAUDE.md, "Kvittona efter försäljningen").
        ...(nyaRader.rader.some((r) => r.fordelningar.some((f) => f.projekt_id)) ? { raknas_inte_med: null } : {}),
      },
    }),
    // Raderna byggs om fran grunden – enklast och kan inte glida isar, precis
    // som delaUppKostnad gor.
    prisma.kostnadsrad.deleteMany({ where: { kostnad_id: id } }),
    ...nyaRader.rader.map((rad) =>
      prisma.kostnadsrad.create({
        data: {
          kostnad_id: id,
          artikel: rad.artikel,
          belopp: rad.belopp,
          fordelningar: rad.fordelningar.length
            ? {
                create: rad.fordelningar.map((f) => ({
                  projekt_id: f.projekt_id,
                  privat: f.privat,
                  andel: f.andel,
                })),
              }
            : undefined,
        },
      }),
    ),
  ]);
  // Flyttades kvittot fran ett arbete och var det det sista, tas arbetet bort
  // (src/lib/tomma-arbeten.ts).
  await oppnaSammaDelIgen(
    prisma,
    bostadId,
    arbetenSomAndrades({
      fore: foreArbeten(kostnad),
      efter: [...new Set(nyaRader.rader.flatMap((r) => r.fordelningar.flatMap((f) => (f.projekt_id ? [f.projekt_id] : []))))],
      datumAndrat,
    }),
  );
  await taBortTommaArbeten(prisma, bostadId, foreArbeten(kostnad));

  revalideraKostnadsvyer(id);
  // Ingen redirect har heller – se kommentaren i grenen ovan.
  return {};
}

// Steg 10: dela upp ett kvitto pa radniva. Varje rad far en artikel, ett belopp
// och ett mal (ett projekt, "privat" eller okopplat). Summan av radernas belopp
// maste vara lika med kostnadens totalbelopp – valideras i tolkaUppdelning
// tillsammans med ovriga invarianter. Raderna byggs om fran grunden i en
// transaktion; det ar enklast och kan inte glida isar.
export async function delaUppKostnad(
  _foreg: KostnadRedigeraResultat,
  formData: FormData,
): Promise<KostnadRedigeraResultat> {
  const { bostadId } = await kravBostad();
  const id = String(formData.get("kostnad_id") ?? "");

  const kostnad = await prisma.kostnad.findFirst({
    where: { id, bostad_id: bostadId },
    select: {
      id: true,
      totalbelopp: true,
      rot_utnyttjat: true,
    },
  });
  if (!kostnad) return { fel: "Kvittot hittades inte." };
  if (kostnad.totalbelopp === null) {
    return { fel: "Kvittot är fortfarande ett utkast. Komplettera det först." };
  }

  const artiklar = formData.getAll("artikel").map(String);
  const belopp = formData.getAll("belopp").map(String);
  const mal = formData.getAll("mal").map(String);
  const andelar = formData.getAll("andel").map(String);

  const indata = artiklar.map((artikel, i) => ({
    artikel,
    belopp: belopp[i] ?? "",
    mal: mal[i] ?? "",
    andel: andelar[i] ?? "",
  }));

  // ROT och forsakringsersattning ligger pa kostnadsniva och fordelas
  // proportionellt over raderna, aven nar de ar kopplade till olika projekt
  // (CLAUDE.md, Berakningen: "ROT fordelas proportionellt mellan atgarder pa
  // samma kvitto"). Det enda som provas ar att avdragen ryms i den nya
  // bostadsdelen, nedan.
  const tolkad = tolkaUppdelning(indata, kostnad.totalbelopp, formData.get("sortera") ? "Del" : "Rad");
  if ("fel" in tolkad) return { fel: tolkad.fel };

  // En ny privat rad krymper kvittots del som hor till bostaden – och ROT och
  // forsakringsersattning far aldrig vara storre an den (avdragensFel,
  // src/lib/kostnadsformular.ts). Utan den har kontrollen klams kostnadens
  // underlag tyst till noll i steg 1.
  const nyBas = tolkad.rader.reduce(
    (s, rad) => s + rad.belopp * bostadensAndel(rad),
    0,
  );
  const avdragsfel = avdragensFel({
    bas: nyBas,
    harPrivatDel: nyBas < kostnad.totalbelopp,
    rot: kostnad.rot_utnyttjat ?? 0,
    // kostnad.forsakringsersattning finns inte sedan 2026-12-11 (CLAUDE.md):
    // ersattningen ligger pa projektet och fordelas inom dess grans.
    forsakring: 0,
  });
  if (avdragsfel) return { fel: avdragsfel.fel };

  if (tolkad.projektIder.length > 0) {
    const funna = await prisma.projekt.findMany({
      where: { id: { in: tolkad.projektIder }, bostad_id: bostadId },
      select: { id: true },
    });
    if (funna.length !== tolkad.projektIder.length) {
      return { fel: "Ett av de valda projekten finns inte." };
    }
  }

  // Arbetena kvittot horde till fore uppdelningen: blir nagot tomt tas det
  // bort efterat (src/lib/tomma-arbeten.ts).
  const arbetenFore = await arbetenForKvittot(prisma, bostadId, id);
  await prisma.$transaction([
    // I ett projekt galler inte svaret "Räkna inte med det" langre
    // (CLAUDE.md, "Kvittona efter försäljningen").
    ...(tolkad.rader.some((r) => r.fordelningar.some((f) => f.projekt_id))
      ? [prisma.kostnad.updateMany({ where: { id, bostad_id: bostadId }, data: { raknas_inte_med: null } })]
      : []),
    prisma.kostnadsrad.deleteMany({ where: { kostnad_id: id } }),
    ...tolkad.rader.map((rad) =>
      prisma.kostnadsrad.create({
        data: {
          kostnad_id: id,
          artikel: rad.artikel,
          belopp: rad.belopp,
          fordelningar: rad.fordelningar.length
            ? {
                create: rad.fordelningar.map((f) => ({
                  projekt_id: f.projekt_id,
                  privat: f.privat,
                  andel: f.andel,
                })),
              }
            : undefined,
        },
      }),
    ),
  ]);
  await oppnaSammaDelIgen(
    prisma,
    bostadId,
    arbetenSomAndrades({
      fore: arbetenFore,
      efter: [...new Set(tolkad.rader.flatMap((r) => r.fordelningar.flatMap((f) => (f.projekt_id ? [f.projekt_id] : []))))],
      datumAndrat: false,
    }),
  );
  await taBortTommaArbeten(prisma, bostadId, arbetenFore);

  revalideraKostnadsvyer(id);
  // Fran sorteringen: tillbaka till den, dar varje del ar en egen rad.
  const sortera = tolkaHogflodetsRetur(formData.get("sortera"));
  if (sortera) {
    revalidatePath(sortera);
    redirect(efterDelningen(sortera));
  }
  redirect(`/kostnad/${id}`);
}

/**
 * "Räkna inte med det" och "Räkna med det igen" pa kvittots sida (docs/design.md,
 * "Räkna inte med det finns för alla kvitton"). Galler varje kvitto, ocksa ett
 * som ligger i ett arbete och fore forsaljningen. Kopplingen till arbetet
 * lossas: lag den kvar skulle berakningen fortfarande rakna kvittot. Bilagan,
 * beloppet och privata delar ligger kvar, och ett arbete som blir tomt tas
 * bort. Ingen omdirigering: en andring pa sidan byter aldrig sida.
 */
export async function sattRaknasInteMed(kostnadId: string, inte: boolean): Promise<{ fel?: string }> {
  const { bostadId, anvandareId } = await kravBostad();
  try {
    const hittades = await prisma.$transaction(async (tx) => {
      // Vagen tillbaka slacker ocksa `arkiverad`, det aldre svaret "Hör inte
      // till bostaden".
      const { count } = await tx.kostnad.updateMany({
        where: { id: kostnadId, bostad_id: bostadId },
        data: inte ? { raknas_inte_med: true } : { raknas_inte_med: null, arkiverad: false },
      });
      if (count !== 1) return false;
      if (inte) {
        const arbeten = await arbetenForKvittot(tx, bostadId, kostnadId);
        await tx.radfordelning.deleteMany({
          where: { projekt_id: { not: null }, kostnadsrad: { kostnad_id: kostnadId, kostnad: { bostad_id: bostadId } } },
        });
        await oppnaSammaDelIgen(tx, bostadId, arbeten);
        await taBortTommaArbeten(tx, bostadId, arbeten);
      }
      return true;
    });
    if (!hittades) return { fel: "Kvittot hittades inte." };
  } catch (fel) {
    return { fel: serverfelMeddelande(fel, { sida: "kostnad/[id]", anrop: "sattRaknasInteMed", anvandareId }) };
  }

  revalideraKostnadsvyer(kostnadId);
  return {};
}

// Delad raderingslogik för taBortKostnad och taBortUtkastRad nedan – bara
// navigeringen skiljer dem åt (docs/design.md, "Listrader": "En åtgärd på en
// rad byter aldrig sida").
async function taBortKostnadIntern(
  id: string,
  bostadId: string,
  anvandareId: string,
): Promise<KostnadRedigeraResultat> {
  const kostnad = await prisma.kostnad.findFirst({
    where: { id, bostad_id: bostadId },
    select: { id: true },
  });
  if (!kostnad) return { fel: "Kvittot hittades inte." };

  // Bilagorna tas bort med kostnaden – uttrycklig begaran fran anvandaren.
  // Storage rensas forst; kostnadsraderna, fordelningarna och kvarvarande
  // bilaga-rader far cascaden ta.
  const bilagor = await taBortAllaBilagorForKostnad(id, anvandareId);
  if (!bilagor.ok) {
    return { fel: bilagor.fel ?? "Kunde inte ta bort bilagorna." };
  }

  // Var kvittot ett arbetes sista tas arbetet bort med det
  // (src/lib/tomma-arbeten.ts): ett tomt arbete har ingen vag ut sedan
  // knappen Ta bort projektet togs bort.
  const arbeten = await arbetenForKvittot(prisma, bostadId, id);
  await prisma.kostnad.delete({ where: { id } });
  await oppnaSammaDelIgen(prisma, bostadId, arbeten);
  await taBortTommaArbeten(prisma, bostadId, arbeten);

  revalidatePath("/");
  revalidatePath("/kostnad");
  revalidatePath("/hogar");
  revalidatePath("/projekt/[id]", "page");
  revalidatePath("/export");
  return {};
}

// Anvands nar borttagningen ar den ENDA sak sidan visade – "Ta bort kvittot" i
// redigeringsvyn, och UtkastRaderaKnapp i "knapp"-lage langst ned i
// kompletteringsformularet (produktspec 6.4). Dar finns inget kvar att visa
// nar posten ar borta, sa ett redirect till listan ar ratt.
export async function taBortKostnad(
  _foreg: KostnadRedigeraResultat,
  formData: FormData,
): Promise<KostnadRedigeraResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const id = String(formData.get("kostnad_id") ?? "");

  const resultat = await taBortKostnadIntern(id, bostadId, anvandareId);
  if (resultat.fel) return resultat;
  redirect("/kostnad");
}

// Radering av ett utkast SOM EN RAD I EN LISTA – kvittolistan och oversikten
// (docs/design.md, "Listrader": "En åtgärd på en rad byter aldrig sida").
// UtkastRaderaKnapp i "ikon"-lage anvander den har i stallet for taBortKostnad
// ovan: den navigerar ALDRIG, bara uppdaterar (revalidatePath racker – sidan
// man redan star pa laddar om sig sjalv), sa att man blir kvar dar man var,
// med sin plats i listan behallen, oavsett vilken lista knappen ligger i.
export async function taBortUtkastRad(
  _foreg: KostnadRedigeraResultat,
  formData: FormData,
): Promise<KostnadRedigeraResultat> {
  const { bostadId, anvandareId } = await kravBostad();
  const id = String(formData.get("kostnad_id") ?? "");
  return taBortKostnadIntern(id, bostadId, anvandareId);
}

// Uppladdning av bilagor till en befintlig kostnad gors nu direkt fran
// webblasaren mot Storage via de signerade URL:erna i
// src/app/kostnad/bilaga-actions.ts. Efter bekraftad uppladdning kallar
// klienten revalideraKostnadssida for att ladda om bilageraden.
export async function revalideraKostnadssida(kostnadId: string): Promise<void> {
  await kravBostad();
  revalidatePath(`/kostnad/${kostnadId}`);
}

export async function taBortBilagaAction(
  _foreg: BilagaResultat,
  formData: FormData,
): Promise<BilagaResultat> {
  const { anvandareId } = await kravBostad();
  const bilagaId = String(formData.get("bilaga_id") ?? "");
  const kostnadId = String(formData.get("kostnad_id") ?? "");

  const resultat = await taBortBilaga(bilagaId, anvandareId);
  if (!resultat.ok) {
    return { fel: resultat.fel ?? "Kunde inte ta bort bilagan." };
  }

  revalidatePath(`/kostnad/${kostnadId}`);
  return { ok: true };
}

/** Arbetena ett inlast kvitto var fordelat pa fore en andring. */
function foreArbeten(kostnad: { rader: { fordelningar: { projekt_id: string | null }[] }[] }): string[] {
  return [...new Set(kostnad.rader.flatMap((r) => r.fordelningar.flatMap((f) => (f.projekt_id ? [f.projekt_id] : []))))];
}
