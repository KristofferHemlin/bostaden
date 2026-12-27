// De sex mejlens innehall (beslutat av Kristoffer 2026-12-27, texterna
// ordagrant ur designforslaget). Som ren text och som HTML i appens farger,
// samma form som inbjudningsmejlet (src/lib/inbjudningsmejl.ts).
//
// Inget mejl bar nagot ur hennes konto: varken adressen till bostaden, belopp
// eller kvitton. Lankarna leder in i appen, som kraver inloggning; bara
// avstangningen fungerar utan.

import { formateraKronor } from "@/lib/format";
import { KONTAKTADRESS, LOGOTYP_SOKVAG, TJANSTENS_NAMN } from "@/lib/kontakt";
import type { Mejlsort } from "./regler";

export const STANG_AV_LANK = "Stäng av påminnelser och råd";
export const FOTENS_SKAL = "Du får mejlet för att du har ett konto i Kvittobo.";
export const VALJ_NAR_RUBRIK = "Vill du ha påminnelser framöver?";
export const VALJ_NAR_RAD = "Vi kan höra av oss då och då, så att du inte missar avdrag.";
export const VALJ_NAR_LANK = "Välj när";

/** Dit knappen i varje mejl leder. Lanken i mejlet gar via /till, som raknar
 *  klicket och slar upp malet har. */
export const MEJLETS_MAL: Record<Mejlsort, string> = {
  kom_igang: "/kostnad/nytt",
  april: "/kostnad/nytt",
  juli: "/kostnad/nytt",
  oktober: "/kostnad/nytt",
  januari: "/kostnad/nytt",
  deklarera: "/deklarera",
};
export const VALJ_NAR_MAL = "/paminnelser";

interface Mejltext {
  /** Amnet, och rubriken i mejlet. */
  rubrik: string;
  stycken: string[];
  /** Rutan efter det forsta stycket. */
  rad?: { rubrik: string; text: string };
  knapp: string;
  bild: string;
  bildtext: string;
}

function mejltext(sort: Mejlsort, troskelbeloppOren: number): Mejltext {
  switch (sort) {
    case "kom_igang":
      return {
        rubrik: "Börja med ett enda kvitto",
        stycken: [
          "Ditt konto är klart, men det finns inga kvitton i det än. Du behöver inte leta fram allt på en gång. Ta det senaste du gjorde i bostaden, till exempel en målning, en ny spis eller ett besök av elektrikern.",
          "Fota kvittot eller ladda upp fakturan. Appen läser av belopp, datum och leverantör, och du kontrollerar att det stämmer.",
        ],
        knapp: "Lägg in ett kvitto",
        bild: "kom-igang",
        bildtext: "Hus med ett kvitto bredvid",
      };
    case "april":
      return {
        rubrik: "Ska du göra något med bostaden i vår?",
        stycken: [
          "På våren är det många som målar fasaden, bygger altan eller lägger om taket. Bor du i lägenhet kanske det är golvet eller köket som står på tur.",
          "Lägg in kvittona efter hand. Det du förbättrar kan sänka skatten den dag du säljer.",
        ],
        rad: {
          rubrik: "Ett råd innan du börjar",
          text: "Ta en bild på hur det ser ut nu, och en till när det är klart. Då blir det lättare att visa vad som blev bättre, även om det dröjer många år innan du säljer.",
        },
        knapp: "Lägg in ett kvitto",
        bild: "var",
        bildtext: "Hus som målas om, med stege och färgburk",
      };
    case "juli":
      return {
        rubrik: "Fota kvittot innan det bleknar",
        stycken: [
          "Blir det något projekt hemma i sommar? Många butikskvitton trycks på papper som bleknar med tiden. Fota kvittot när du kommer hem från byggvaruhuset, så finns det kvar även när texten på papperet har försvunnit.",
        ],
        rad: { rubrik: "Skriv gärna en rad", text: "Vad gällde det? Till exempel ”virke till altanen”." },
        knapp: "Fota ett kvitto",
        bild: "sommar",
        bildtext: "Hus med altan i sommarsol",
      };
    case "oktober":
      return {
        rubrik: "Har du gjort något hemma i år?",
        stycken: [
          "Målat om, bytt golv eller anlitat en hantverkare? Lägg in kvittot nu, medan du minns vad det gällde.",
        ],
        rad: {
          rubrik: "Bra att veta",
          // Troskeln ur regelparametern for dagen mejlet skickas, aldrig en
          // siffra i texten (src/doman/regeltext.ts).
          text: `Utgifterna för bostaden behöver bli minst ${formateraKronor(troskelbeloppOren)} under ett kalenderår för att räknas när du säljer. Flera små kvitton kan alltså göra skillnad tillsammans.`,
        },
        knapp: "Lägg in årets kvitton",
        bild: "host",
        bildtext: "Hus med höstträd och fallande löv",
      };
    case "januari":
      return {
        rubrik: "Ligger förra årets fakturor kvar i mejlen?",
        stycken: [
          "Fakturor från hantverkare och byggvaruhus kommer ofta som mejl och är svåra att hitta några år senare.",
          "Ladda upp dem som de är. Då finns de samlade den dag du behöver dem.",
        ],
        rad: {
          rubrik: "Hitta dem snabbt",
          text: "Sök på ”faktura” och ”kvitto” i din inkorg och se om något gäller bostaden.",
        },
        knapp: "Ladda upp en faktura",
        bild: "vinter",
        bildtext: "Snöigt hus med tänt fönster och ett kuvert",
      };
    case "deklarera":
      return {
        rubrik: "Dags att deklarera bostaden du sålde",
        stycken: [
          "Du sålde din bostad förra året, och försäljningen ska med i årets deklaration. I Kvittobo svarar du på några frågor och får sedan fram talen du för in hos Skatteverket.",
          "Har du kvitton som inte är inlagda än hinner du göra det först. Sista dagen att deklarera står hos Skatteverket.",
          "Har du redan deklarerat kan du bortse från det här mejlet.",
        ],
        knapp: "Öppna deklarationen",
        bild: "deklarera",
        bildtext: "Hus bredvid en färdig deklaration",
      };
  }
}

function html(t: string): string {
  return t
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function avstangningsadress(bas: URL, nyckel: string): string {
  return new URL(`/avstangning/${nyckel}`, bas).href;
}

export function ettKlicksadress(bas: URL, nyckel: string): string {
  return new URL(`/avstangning/${nyckel}/ett-klick`, bas).href;
}

export function mejletsInnehall(p: {
  sort: Mejlsort;
  nyckel: string;
  bas: URL;
  troskelbeloppOren: number;
  /** Rutan "Välj när" i Kom igång. Aldrig for den som redan sagt ja. */
  erbjudPaminnelser: boolean;
}): { amne: string; text: string; html: string } {
  const m = mejltext(p.sort, p.troskelbeloppOren);
  const till = new URL(`/till/${p.nyckel}`, p.bas).href;
  const valj = new URL(`/till/${p.nyckel}?valj`, p.bas).href;
  const stang = avstangningsadress(p.bas, p.nyckel);
  const visaValj = p.sort === "kom_igang" && p.erbjudPaminnelser;
  const [forsta, ...resten] = m.stycken;

  const text = [
    m.rubrik,
    "",
    forsta,
    "",
    ...(m.rad ? [`${m.rad.rubrik}: ${m.rad.text}`, ""] : []),
    ...resten.flatMap((s) => [s, ""]),
    `${m.knapp}: ${till}`,
    "",
    ...(visaValj ? [`${VALJ_NAR_RUBRIK} ${VALJ_NAR_RAD}`, `${VALJ_NAR_LANK}: ${valj}`, ""] : []),
    "—",
    FOTENS_SKAL,
    `${STANG_AV_LANK}: ${stang}`,
    `${TJANSTENS_NAMN}, ${KONTAKTADRESS}`,
  ].join("\n");

  const stycke = (s: string) => `<p style="margin:0 0 14px">${html(s)}</p>`;
  const logotyp = new URL(LOGOTYP_SOKVAG, p.bas).href;
  const bild = new URL(`/arstider/${m.bild}.png`, p.bas).href;
  const kropp = `<!DOCTYPE html>
<html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${html(m.rubrik)}</title></head>
<body style="margin:0;padding:0;background:#F0E9DF;color:#0C2430;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F0E9DF"><tr><td align="center" style="padding:24px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td style="padding:0 4px 14px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:9px"><img src="${logotyp}" alt="" width="26" height="28" style="display:block;border:0"></td><td style="font-family:Georgia,serif;font-size:18px;font-weight:600;color:#0C2430">${TJANSTENS_NAMN}</td></tr></table></td></tr>
<tr><td style="background:#FAF6F0;border:1px solid #D1C5B6;border-radius:12px;overflow:hidden">
<img src="${bild}" alt="${html(m.bildtext)}" width="480" style="display:block;width:100%;height:auto;border:0;border-radius:11px 11px 0 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:24px 20px">
<h1 style="margin:0 0 14px;font-family:Georgia,serif;font-size:24px;line-height:1.2;font-weight:600;color:#0C2430">${html(m.rubrik)}</h1>
${stycke(forsta)}
${m.rad ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 14px"><tr><td style="background:#F6E6D8;border-radius:8px;padding:13px 14px"><b>${html(m.rad.rubrik)}</b><br>${html(m.rad.text)}</td></tr></table>\n` : ""}${resten.map(stycke).join("\n")}
<p style="margin:20px 0 0"><a href="${html(till)}" style="display:inline-block;background:#A94E22;color:#ffffff;text-decoration:none;font-weight:600;border-radius:999px;padding:14px 28px">${html(m.knapp)}</a></p>
</td></tr></table>
</td></tr>
${visaValj ? `<tr><td style="height:12px;line-height:12px;font-size:0">&nbsp;</td></tr>\n<tr><td style="background:#E4D8CC;border-radius:12px;padding:14px 20px;font-size:15px"><b>${html(VALJ_NAR_RUBRIK)}</b><br>${html(VALJ_NAR_RAD)} <a href="${html(valj)}" style="color:#0C2430">${html(VALJ_NAR_LANK)}</a></td></tr>\n` : ""}<tr><td style="padding:16px 4px 0;font-size:13px;color:#4A5C66">${html(FOTENS_SKAL)} <a href="${html(stang)}" style="color:#4A5C66">${html(STANG_AV_LANK)}</a><br>${TJANSTENS_NAMN}, ${KONTAKTADRESS}</td></tr>
</table></td></tr></table>
</body></html>`;
  return { amne: m.rubrik, text, html: kropp };
}
