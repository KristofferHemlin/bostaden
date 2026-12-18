// Inbjudningsmejlet (docs/design.md, "Inbjudningsmejlet"; beslutat av
// Kristoffer 2026-12-18). Skapa inbjudan skickar ett mejl med lanken till den
// inbjudna, via Resends API. Inbjudan ar redan sparad nar det har kors, och
// ett mejl som inte gar fram stoppar ingenting: utfallet ar ett besked till
// skarmen, aldrig ett fel som rullar tillbaka inbjudan.
//
// Nyckeln lases bara ur miljon (RESEND_API_KEY) och skrivs aldrig ut. Saknas
// den ar utfallet "fel", samma lage som ett mejl som inte gick fram.
//
// Mejlet bar bara vem som bjuder in, bostadens namn och lanken – aldrig
// andelen, belopp eller kvitton. Amnet namner inte bostaden.

import { idagISverige } from "@/lib/datum";
import { rapporteraFel } from "@/lib/feltrapportering";
import { prisma } from "@/lib/prisma";

/** Hogst sa manga inbjudningsmejl per bostad och dygn, i svensk tid. */
export const INBJUDNINGSMEJL_PER_DYGN = 5;

export const MEJL_AVSANDARE = "Kvittobo <inbjudan@kvittobo.com>";
export const MEJL_AMNE = "Du är inbjuden till en bostad i Kvittobo";
export const MEJL_KNAPP = "Öppna inbjudan";
export const MEJL_UNDER_KNAPPEN = "Fungerar inte knappen? Kopiera länken:";
export const MEJL_ANDRA_STYCKET = "Ni ser samma kvitton och underlag, och båda kan lägga in nya.";

export function mejlRubrik(bostadsnamn: string): string {
  return `Du är inbjuden till ${bostadsnamn}`;
}

export function mejlForstaStycket(inbjudare: string): string {
  return `${inbjudare} vill dela arkivet för bostaden med dig i Kvittobo, appen som samlar kvitton på det som gjorts i bostaden inför en framtida försäljning.`;
}

export function mejlFot(inbjudare: string): string {
  return `Du får mejlet för att ${inbjudare} skrev in din adress i Kvittobo. Känner du inte igen avsändaren kan du strunta i det – ingenting händer förrän du själv öppnar inbjudan. Vi sparar adressen tills inbjudan har besvarats eller återkallats.`;
}

/** Utfallet som skarmen visar. */
export type Mejlutfall = "skickat" | "fel" | "sparr";

function html(t: string): string {
  return t
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Mejlets innehall, som ren text och som HTML i appens farger. Allt som
 *  kommer fran en anvandare – adressen, bostadens namn – ar kodat i HTML:en. */
export function inbjudningsmejletsInnehall(p: {
  inbjudare: string;
  bostadsnamn: string;
  lank: string;
}): { amne: string; text: string; html: string } {
  const rubrik = mejlRubrik(p.bostadsnamn);
  const forsta = mejlForstaStycket(p.inbjudare);
  const fot = mejlFot(p.inbjudare);
  const text = [
    rubrik,
    "",
    forsta,
    "",
    MEJL_ANDRA_STYCKET,
    "",
    `${MEJL_KNAPP}: ${p.lank}`,
    "",
    "—",
    fot,
  ].join("\n");
  const lank = html(p.lank);
  const kropp = `<!DOCTYPE html>
<html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${html(MEJL_AMNE)}</title></head>
<body style="margin:0;padding:0;background:#F0E9DF;color:#0C2430;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F0E9DF"><tr><td align="center" style="padding:24px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td style="background:#FAF6F0;border:1px solid #D1C5B6;border-radius:12px;padding:24px 20px">
<h1 style="margin:0 0 14px;font-family:Georgia,serif;font-size:24px;line-height:1.2;font-weight:600;color:#0C2430">${html(rubrik)}</h1>
<p style="margin:0 0 14px">${html(forsta)}</p>
<p style="margin:0 0 20px">${html(MEJL_ANDRA_STYCKET)}</p>
<p style="margin:0 0 20px"><a href="${lank}" style="display:inline-block;background:#A94E22;color:#ffffff;text-decoration:none;font-weight:600;border-radius:999px;padding:14px 28px">${html(MEJL_KNAPP)}</a></p>
<p style="margin:0;font-size:14px;color:#4A5C66">${html(MEJL_UNDER_KNAPPEN)}<br><a href="${lank}" style="color:#0C2430;word-break:break-all">${lank}</a></p>
</td></tr>
<tr><td style="padding:16px 4px 0;font-size:13px;color:#4A5C66">${html(fot)}</td></tr>
</table></td></tr></table>
</body></html>`;
  return { amne: MEJL_AMNE, text, html: kropp };
}

/** Hur manga inbjudningsmejl bostaden har skickat i dag, i svensk kalender. */
export async function mejlIDag(bostadId: string, nu: Date = new Date()): Promise<number> {
  // Ett dygn i svensk tid ar som mest 25 timmar langt; 26 timmar bakat
  // tacker det med marginal, och dagen avgors sedan per rad.
  const rader = await prisma.inbjudningsmejl.findMany({
    where: { bostad_id: bostadId, skickat_at: { gte: new Date(nu.getTime() - 26 * 3600_000) } },
    select: { skickat_at: true },
  });
  const idag = idagISverige(nu);
  return rader.filter((r) => idagISverige(r.skickat_at) === idag).length;
}

/** Har lanken till inbjudan mejlats? For "Visa länken igen" och oversikten. */
export async function arMejlad(inbjudanId: string): Promise<boolean> {
  return (await prisma.inbjudningsmejl.count({ where: { inbjudan_id: inbjudanId } })) > 0;
}

/** Resend fick en grans: ett anrop som hanger far inte halla skarmen. */
const TIDSGRANS_MS = 8_000;

/**
 * Skickar inbjudningsmejlet, om sparren tillater det. Skrivs som skickat
 * forst nar Resend svarat ja. Kastar aldrig: varje fel blir "fel" och
 * rapporteras till Sentry utan adressen och utan Resends svar, som kan
 * innehalla den.
 */
export async function skickaInbjudningsmejl(p: {
  bostadId: string;
  inbjudanId: string;
  anvandareId: string;
  till: string;
  inbjudare: string;
  bostadsnamn: string;
  lank: string;
  nu?: Date;
}): Promise<Mejlutfall> {
  try {
    if ((await mejlIDag(p.bostadId, p.nu)) >= INBJUDNINGSMEJL_PER_DYGN) return "sparr";

    const nyckel = process.env.RESEND_API_KEY;
    if (!nyckel) return "fel";

    const innehall = inbjudningsmejletsInnehall({
      inbjudare: p.inbjudare,
      bostadsnamn: p.bostadsnamn,
      lank: p.lank,
    });
    const svar = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${nyckel}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: MEJL_AVSANDARE,
        to: [p.till],
        reply_to: p.inbjudare,
        subject: innehall.amne,
        text: innehall.text,
        html: innehall.html,
      }),
      signal: AbortSignal.timeout(TIDSGRANS_MS),
    });
    if (!svar.ok) {
      rapporteraFel(new Error(`Resend svarade ${svar.status}`), {
        sida: "inbjudan",
        anrop: "skickaInbjudningsmejl",
        anvandareId: p.anvandareId,
      });
      return "fel";
    }
    // Mejlet ar skickat aven om raden inte gar att skriva – skarmen ska inte
    // saga att det inte gick fram. Felet rapporteras.
    try {
      await prisma.inbjudningsmejl.create({
        data: { bostad_id: p.bostadId, inbjudan_id: p.inbjudanId, ...(p.nu ? { skickat_at: p.nu } : {}) },
        select: { id: true },
      });
    } catch (fel) {
      rapporteraFel(fel, { sida: "inbjudan", anrop: "sparaInbjudningsmejl", anvandareId: p.anvandareId });
    }
    return "skickat";
  } catch (fel) {
    // Bara felets typ – ett natverksfel kan bara adressen i sitt meddelande.
    rapporteraFel(new Error(`Inbjudningsmejlet: ${fel instanceof Error ? fel.name : "okant fel"}`), {
      sida: "inbjudan",
      anrop: "skickaInbjudningsmejl",
      anvandareId: p.anvandareId,
    });
    return "fel";
  }
}
