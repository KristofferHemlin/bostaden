// Det dagliga utskicket (beslutat av Kristoffer 2026-12-27). Kors en gang om
// dagen av Vercels schema (vercel.json, src/app/mejl/utskick/route.ts): klockan
// 18 UTC, alltsa nagon gang 19-20 svensk vintertid och 20-21 sommartid.
//
// AVSTANGT tills PAMINNELSER_UTSKICK ar "pa" i miljon. Med PAMINNELSER_BARA_TILL
// satt (adresser med komma emellan) gar mejlen bara till dem, for ett prov
// fore det forsta riktiga utskicket.
//
// Vem som far vad avgors i ./regler.ts. Raden i paminnelsemejl skrivs FORE
// anropet till Resend: dess unika nyckel (person, sort, period) gor att samma
// mejl aldrig gar tva ganger, inte ens om tva korningar gar samtidigt. Sager
// Resend nej tas raden bort igen; svarar Resend inte alls star den kvar,
// eftersom mejlet kan ha gatt.

import "server-only";
import { Prisma } from "@prisma/client";
import { slaUppRegelparameter } from "@/doman/regelparameter";
import { tillDomanRegelparameter } from "@/lib/doman-fran-db";
import { idagISverige } from "@/lib/datum";
import { rapporteraFel } from "@/lib/feltrapportering";
import { KONTAKTADRESS } from "@/lib/kontakt";
import { prisma } from "@/lib/prisma";
import { webbadress } from "@/lib/webbadress";
import { ettKlicksadress, mejletsInnehall } from "./mejl";
import { arHelg, arProv, provperiod, valjMejl, type Mejlsort, type Mottagare, type ValtMejl } from "./regler";
import { tolkaSvar } from "./val";

export const PAMINNELSE_AVSANDARE = "Kvittobo <hej@kvittobo.com>";
/** Resends gratisniva ger 100 mejl per dygn, delade med inbjudningar och
 *  losenord. Resten vantar till nasta dag (UTSKICKSDAGAR i regler.ts). */
export const MEJL_PER_DAG = 60;
/** Resend tar emot tio anrop i sekunden for hela kontot. */
const PAUS_MS = 250;
const TIDSGRANS_MS = 8_000;
/** Sa manga nej i rad och nagot ar fel hos oss eller Resend: sluta for i dag. */
const FEL_I_RAD = 3;

export type Utskicksutfall =
  | { lage: "avstangt" }
  | { lage: "helg" }
  | { lage: "klart"; skickade: number; fel: number; kvar: number };

const TURORDNING: Record<Mejlsort, number> = { deklarera: 0, april: 1, juli: 1, oktober: 1, januari: 1, kom_igang: 2 };

interface Post {
  anvandareId: string;
  epost: string;
  mejl: ValtMejl;
}

/** Alla som sagt ja till mejlen, med det reglerna i ./regler.ts behover veta.
 *  Ingen annan far nagot av dem. */
export async function lasMottagare(): Promise<{ anvandareId: string; epost: string; mottagare: Mottagare }[]> {
  const rader = await prisma.anvandare.findMany({
    where: { mejlval: { some: { sort: "paminnelser", svar: "ja" } } },
    select: {
      id: true,
      epost: true,
      skapad_at: true,
      mejlval: { select: { sort: true, svar: true } },
      paminnelsemejl: { select: { sort: true, period: true, skickat_at: true, studsat_at: true, klagat_at: true } },
      kostnader_skapade: { select: { skapad_at: true }, orderBy: { skapad_at: "desc" }, take: 1 },
      deklarationskort_klart: { select: { bostad_id: true } },
      medlemskap: {
        select: {
          bostad: { select: { id: true, forsaljningsdatum: true, kostnader: { select: { id: true }, take: 1 } } },
        },
      },
    },
    orderBy: { skapad_at: "asc" },
  });

  return rader.map((r) => {
    const val = r.mejlval.find((v) => v.sort === "paminnelser");
    const bostader = r.medlemskap.map((m) => m.bostad);
    const klara = new Set(r.deklarationskort_klart.map((k) => k.bostad_id));
    const senaste = r.kostnader_skapade[0]?.skapad_at;
    const mottagare: Mottagare = {
      svar: tolkaSvar(val?.svar),
      kontoSkapat: idagISverige(r.skapad_at),
      harKvitto: senaste !== undefined || bostader.some((b) => b.kostnader.length > 0),
      senasteKvitto: senaste ? idagISverige(senaste) : null,
      harOsaldBostad: bostader.some((b) => b.forsaljningsdatum === null),
      forsaljningar: bostader.flatMap((b) =>
        b.forsaljningsdatum && !klara.has(b.id) ? [b.forsaljningsdatum.toISOString().slice(0, 10)] : [],
      ),
      tidigareMejl: r.paminnelsemejl.filter((t) => !arProv(t.period)).map((t) => ({ sort: t.sort, period: t.period, dag: idagISverige(t.skickat_at) })),
      stoppad: r.paminnelsemejl.some((t) => t.studsat_at !== null || t.klagat_at !== null),
    };
    return { anvandareId: r.id, epost: r.epost, mottagare };
  });
}

/** Alla som ska ha ett mejl i dag, i den ordning de ska skickas. */
export async function dagensMejl(nu: Date): Promise<Post[]> {
  const idag = idagISverige(nu);
  const poster: Post[] = [];
  for (const { anvandareId, epost, mottagare } of await lasMottagare()) {
    const mejl = valjMejl(mottagare, idag);
    if (mejl) poster.push({ anvandareId, epost, mejl });
  }
  return poster.sort((a, b) => TURORDNING[a.mejl.sort] - TURORDNING[b.mejl.sort]);
}

async function skickadeIDag(nu: Date): Promise<number> {
  const rader = await prisma.paminnelsemejl.findMany({
    where: { skickat_at: { gte: new Date(nu.getTime() - 26 * 3600_000) } },
    select: { skickat_at: true },
  });
  const idag = idagISverige(nu);
  return rader.filter((r) => idagISverige(r.skickat_at) === idag).length;
}

type Leverans = "skickat" | "fanns" | "fel";

async function skickaEtt(post: Post, nyckel: string, troskelbeloppOren: number, nu: Date): Promise<Leverans> {
  let rad: { id: string; nyckel: string };
  try {
    rad = await prisma.paminnelsemejl.create({
      data: { anvandare_id: post.anvandareId, sort: post.mejl.sort, period: post.mejl.period, skickat_at: nu },
      select: { id: true, nyckel: true },
    });
  } catch (fel) {
    if (fel instanceof Prisma.PrismaClientKnownRequestError && fel.code === "P2002") return "fanns";
    throw fel;
  }

  const bas = webbadress();
  const innehall = mejletsInnehall({
    sort: post.mejl.sort,
    nyckel: rad.nyckel,
    bas,
    troskelbeloppOren,
  });
  let svar: Response;
  try {
    svar = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${nyckel}`, "Content-Type": "application/json", "Idempotency-Key": rad.id },
      body: JSON.stringify({
        from: PAMINNELSE_AVSANDARE,
        to: [post.epost],
        reply_to: KONTAKTADRESS,
        subject: innehall.amne,
        text: innehall.text,
        html: innehall.html,
        headers: {
          // Mejlprogrammets egen knapp for att avsluta, ett tryck (RFC 8058).
          "List-Unsubscribe": `<${ettKlicksadress(bas, rad.nyckel)}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
        // Kopplar Resends handelser till raden (./handelser.ts).
        tags: [{ name: "mejl", value: rad.id }],
      }),
      signal: AbortSignal.timeout(TIDSGRANS_MS),
    });
  } catch (fel) {
    // Inget svar: mejlet kan ha gatt, sa raden star kvar. Bara felets typ
    // rapporteras – ett natverksfel kan bara adressen i sitt meddelande.
    rapporteraFel(new Error(`Paminnelsemejlet: ${fel instanceof Error ? fel.name : "okant fel"}`), {
      sida: "mejl/utskick",
      anrop: "skickaEtt",
      anvandareId: post.anvandareId,
    });
    return "fel";
  }
  if (!svar.ok) {
    await prisma.paminnelsemejl.delete({ where: { id: rad.id } });
    rapporteraFel(new Error(`Resend svarade ${svar.status}`), {
      sida: "mejl/utskick",
      anrop: "skickaEtt",
      anvandareId: post.anvandareId,
    });
    return "fel";
  }
  const resendId = await svar
    .json()
    .then((k: { id?: unknown }) => (typeof k?.id === "string" ? k.id : null))
    .catch(() => null);
  if (resendId) await prisma.paminnelsemejl.update({ where: { id: rad.id }, data: { resend_id: resendId } });
  return "skickat";
}

async function lasTroskelbeloppet(nu: Date): Promise<number> {
  const regler = (await prisma.regelparameter.findMany()).map(tillDomanRegelparameter);
  return slaUppRegelparameter(regler, "troskelbelopp", idagISverige(nu));
}

/** Skickar ett av mejlen till personen sjalv, fran /statistik. Gar aven nar
 *  utskicken ar avstangda, och oavsett dag och svar: hon ber om det har. */
export async function skickaProv(anvandareId: string, sort: Mejlsort, nu: Date = new Date()): Promise<boolean> {
  const nyckel = process.env.RESEND_API_KEY;
  if (!nyckel) return false;
  const { epost } = await prisma.anvandare.findUniqueOrThrow({ where: { id: anvandareId }, select: { epost: true } });
  const post = { anvandareId, epost, mejl: { sort, period: provperiod(nu) } };
  return (await skickaEtt(post, nyckel, await lasTroskelbeloppet(nu), nu)) === "skickat";
}

export async function korUtskicket(nu: Date = new Date()): Promise<Utskicksutfall> {
  const nyckel = process.env.RESEND_API_KEY;
  if (process.env.PAMINNELSER_UTSKICK !== "pa" || !nyckel) return { lage: "avstangt" };
  if (arHelg(idagISverige(nu))) return { lage: "helg" };

  const bara = (process.env.PAMINNELSER_BARA_TILL ?? "")
    .split(",")
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean);
  const alla = await dagensMejl(nu);
  const poster = bara.length > 0 ? alla.filter((p) => bara.includes(p.epost.toLowerCase())) : alla;
  if (poster.length === 0) return { lage: "klart", skickade: 0, fel: 0, kvar: 0 };

  const troskelbelopp = await lasTroskelbeloppet(nu);

  let utrymme = MEJL_PER_DAG - (await skickadeIDag(nu));
  let skickade = 0;
  let fel = 0;
  let felIRad = 0;
  let provade = 0;
  for (const post of poster) {
    if (utrymme <= 0 || felIRad >= FEL_I_RAD) break;
    provade += 1;
    const utfall = await skickaEtt(post, nyckel, troskelbelopp, nu);
    if (utfall === "fanns") continue;
    utrymme -= 1;
    if (utfall === "skickat") {
      skickade += 1;
      felIRad = 0;
    } else {
      fel += 1;
      felIRad += 1;
    }
    await new Promise((r) => setTimeout(r, PAUS_MS));
  }
  return { lage: "klart", skickade, fel, kvar: poster.length - provade };
}
