// Landningssidans text och metadata (docs/design.md, "Landningssidan" till och
// med "Sidans metadata"). Ordagrant som den star dar – texten ar beslutad och
// skrivs inte om har. Sidan byggdes om 2026-12-12 efter designforslaget
// "Startsidan som saljer".
//
// En kalla for tva lasare: sidan (src/app/landningssida.tsx) och den
// strukturerade datan (src/lib/landningssida-schema.ts). Tva kopior av samma
// svar glider isar, och da sager sidan en sak och sokmotorn en annan.
// tester/landningssida.test.ts provar sidan mot design.md.

export const LANDNINGSSIDANS_TITEL = "Dra av renovering vid försäljning";

export const LANDNINGSSIDANS_BESKRIVNING =
  "Förbättringar sänker vinstskatten när du säljer bostaden – om kvittot finns kvar. Kvittobo sparar dem tills dagen kommer.";

// Hjalten. Rubriken ar sidans enda h1 och star ordagrant som den stod fore
// 2026-12-12; dess andra mening far randen i --sand.
export const HJALTEN = {
  forVem: "För dig som äger villa, radhus eller bostadsrätt",
  rubrikForsta: "Det du gjort med bostaden sänker skatten när du säljer.",
  rubrikAndra: "Om kvittot finns kvar.",
  ingress:
    "Nytt kök, omdragen el, ett nytt tak. Sådant får dras av från vinsten, men försäljningen kan ligga tjugo år bort. Kvittobo sparar kvittona åt dig och har underlaget klart den dagen.",
  knapp: "Spara ditt första kvitto",
  bevis: [
    "Fota kvittot, appen läser av belopp, datum och leverantör",
    "Du behöver inte kunna en enda skatteregel",
    "Kvitton och bilder lagras inom EU",
  ],
};

/** Prisraden: den feta inledningen och resten. */
export const PRISRAD = { fet: "Gratis.", text: "Inget kort, ingen bindning. Kontot tar under fem minuter." };
export const PRISRAD_KORT = { fet: "Gratis.", text: "Inget kort, ingen bindning." };

/** Ett avsnitt: rubriken ar sokfrasen och blir h2. */
export interface Avsnitt {
  id: string;
  rubrik: string;
}

// Skattesatsen pa vinsten fran en privatbostad, som rakaren multiplicerar med:
// 30 procent pa 22/30 av vinsten (CLAUDE.md, "Förlustens och vinstens del").
// Talet star ocksa i lydelserna nedan, och testet laser det ur design.md.
export const VINSTSKATT_PROCENT = 22;

export const RAKNAREN = {
  id: "vad-ar-det-vart",
  rubrik: "Vad är avdraget för renoveringar värt?",
  stor: `Varje hundralapp i förbättringar kan sänka vinstskatten med upp till ${VINSTSKATT_PROCENT} kronor`,
  ingress: `Vinsten när du säljer en bostad beskattas med ${VINSTSKATT_PROCENT} procent. Det du lagt på att göra bostaden bättre dras av från vinsten. Dra i reglaget och se vad som står på spel.`,
  fraga: "Ungefär vad har du lagt på bostaden sedan du köpte den?",
  min: 0,
  max: 1_500_000,
  steg: 10_000,
  forval: 300_000,
  snabbval: [
    { text: "Målat om", kronor: 60_000 },
    { text: "Nytt badrum", kronor: 150_000 },
    { text: "Kök och badrum", kronor: 300_000 },
    { text: "Totalrenovering", kronor: 700_000 },
  ],
  utfallEtikett: "Kan sänka vinstskatten med upp till",
  villkor: "Om kvittona finns kvar, och om det som gjorts räknas som förbättring.",
  knapp: "Börja spara kvitton",
  fotnot:
    "Räkneexemplet förutsätter att bostaden säljs med vinst och att hela beloppet räknas som förbättringsutgift. Ett ROT-avdrag du fått räknas av, och reparationer räknas bara under försäljningsåret och de fem kalenderåren närmast före. Det är ett räkneexempel, inte skatterådgivning.",
};

/** Det rakaren visar for ett belopp i kronor: skatten, avrundad till hundratal.
 *  Avrundningen slar aldrig till med reglagets steg om 10 000 kr – varje steg
 *  ar 2 200 kr – och ingen prov fäller den om den tas bort (provat
 *  2026-12-12). Den star kvar for den dag steget eller satsen andras. */
export function sankning(kronor: number): number {
  return Math.round((kronor * VINSTSKATT_PROCENT) / 100 / 100) * 100;
}

export const SA_FUNGERAR = {
  id: "sa-fungerar",
  rubrik: "Så fungerar Kvittobo",
  stor: "Tio sekunder nu. Ett färdigt underlag när du säljer.",
  steg: [
    {
      rubrik: "Fota kvittot när du har det i handen",
      text: "Appen läser av belopp, datum och leverantör. Fakturor i mejlen laddar du upp som de är.",
    },
    {
      rubrik: "Skriv vad det gällde medan du minns",
      text: "En mening räcker. Den är enkel i dag och omöjlig om åtta år.",
    },
    {
      rubrik: "Underlaget är klart den dag du säljer",
      text: "Köpet, försäljningen och alla kvitton i en fil. Vill du ha ett deklarationsförslag kan du få det också.",
    },
  ],
};

export const KVITTON_FORSVINNER = {
  id: "kvitton-forsvinner",
  rubrik: "Varför kvitton på renovering försvinner",
  stor: "Kvittot ska finnas den dag du säljer. Det är ofta långt dit.",
  tidslinje: [
    { nar: "I dag", text: "Badrummet blir klart. Kvittot ligger på diskbänken." },
    { nar: "Om 4 år", text: "Fakturan låg i en mejlkorg du inte längre använder." },
    { nar: "Om 9 år", text: "Termopappret i lådan har bleknat." },
    { nar: "Om 15 år", text: "Ni säljer. Ingen minns vilket år badrummet gjordes, eller vad det kostade." },
  ],
  slutsats: "Det enklaste beviset är det du sparar i dag.",
};

// Kortet sager regeln kort, fragesvaret sager den helt (docs/design.md,
// "Vad som står under vikningen"): samma mening star inte ordagrant bade pa
// ett kort och i ett svar. tester/landningssida-kort-och-svar.test.ts vaktar
// regeln.
export const FORBATTRINGSUTGIFT = {
  id: "forbattringsutgift",
  overrad: "Reglerna, kort",
  rubrik: "Vad räknas som förbättringsutgift?",
  kort: [
    {
      rubrik: "Grundförbättringar räknas alltid",
      text: "Att bygga nytt, bygga till, bygga om eller sätta in något som inte fanns.",
      exempel: ["Ny altan", "Tillbyggnad", "Ändrad planlösning", "Diskmaskin där ingen fanns"],
    },
    {
      rubrik: "Reparationer räknas i fem år",
      text: "Försäljningsåret och de fem kalenderåren närmast före, och bara det som gjort bostaden bättre än när du köpte den.",
      exempel: ["Ommålning", "Nya tapeter", "Byte av golv"],
    },
    {
      rubrik: "Minst 5 000 kr per kalenderår",
      text: "Gränsen gäller bostaden som helhet, inte varje enskild åtgärd.",
      exempel: [],
    },
    {
      rubrik: "Materialet räknas, inte ditt arbete",
      text: "Material och hyrda maskiner, men aldrig dina egna timmar.",
      exempel: [],
    },
  ],
};

export const VEM_STAR_BAKOM = {
  id: "vem-star-bakom",
  rubrik: "Vem står bakom Kvittobo",
  stor: "Byggt av några som själva tappat bort kvitton",
  text: "Kvittobo byggs av några få personer som själva tappat bort kvitton på sådant de gjort hemma. Appen ger ingen skatterådgivning och ersätter inte Skatteverkets information – den hjälper dig att ha underlaget i ordning.",
  trygghet: [
    { rubrik: "Gratis", text: "Inget kort, ingen bindning." },
    { rubrik: "Lagras inom EU", text: "Kvitton, bilder och konto lagras inom EU." },
    { rubrik: "Dina uppgifter", text: "Säljs aldrig vidare. Du kan be om att kontot raderas." },
    { rubrik: "Inga annonser", text: "Ingen reklam i appen, och inget som säljs på dina kvitton." },
  ],
};

export interface Fraga {
  fraga: string;
  svar: string;
}

export const VANLIGA_FRAGOR: { id: string; rubrik: string; fragor: Fraga[] } = {
  id: "vanliga-fragor",
  rubrik: "Vanliga frågor om avdrag vid bostadsförsäljning",
  fragor: [
    {
      fraga: "Vilka renoveringar får jag dra av?",
      svar: "Grundförbättringar – att bygga nytt, bygga till, bygga om eller sätta in något som inte fanns – räknas alltid. Reparationer och underhåll räknas bara om de gjorts under försäljningsåret eller de fem kalenderåren närmast före, och bara till den del bostaden blivit bättre än när du köpte den.",
    },
    {
      fraga: "Hur långt tillbaka i tiden räknas det?",
      svar: "Grundförbättringar har ingen tidsgräns framåt. En ombyggnad från 2004 räknas lika fullt vid en försäljning i dag. Förbättrande reparationer räknas bara under försäljningsåret och de fem kalenderåren närmast före.",
    },
    {
      fraga: "Måste jag ha kvar kvittot?",
      svar: "Kvittot är det enklaste beviset, inte det enda. Foton före och efter, bygglov, kontoutdrag och lånehandlingar räknas också. Men ju längre tiden går desto svårare blir det att visa något alls, och det är därför det är värt att spara kvittot medan du har det.",
    },
    {
      fraga: "Vad händer om jag gjort om samma sak två gånger?",
      svar: "Har samma del av bostaden reparerats eller bytts flera gånger får bara den senaste utgiften dras av. Det som gjorde bostaden bättre än förut räknas ändå.",
    },
    {
      fraga: "Vi är två som äger bostaden – vem får dra av vad?",
      svar: "Utgifterna fördelas normalt efter ägarandel, även om den ena betalat mer. Äger ni hälften var räknar ni alltså med halva summan var. Det finns undantag. Vill ni fördela på annat sätt, fråga Skatteverket.",
    },
    {
      fraga: "Räknas det jag gjort själv?",
      svar: "Ditt eget arbete får du inte dra av. Materialet får du, och hyrde du en maskin för jobbet räknas hyran också. Gör du jobbet själv finns ingen hantverkarfaktura som minns åt dig – då är kvittona allt du har.",
    },
    {
      fraga: "Vad kostar Kvittobo?",
      svar: "Ingenting. Gratis att använda, inget kort, ingen bindning.",
    },
  ],
};

// Guiderna pa startsidan (docs/design.md, "Vagen till guiderna", 2026-12-21).
// Bandet star efter fragorna: fore dem hade det mott "Vem star bakom" pa samma
// yta. Lanken under ett svar star utanfor svaret, sa FAQPage ar oforandrad.
export const GUIDERNA_BANDET = {
  id: "guider",
  rubrik: "Guider om avdrag vid bostadsförsäljning",
  stor: "Reglerna, en fråga i taget",
  ingress: "Korta guider om vad du får dra av när du säljer. Kontrollerade mot Skatteverket.",
  alla: "Alla guider",
};

/** Fragan i Vanliga fragor, och lanken till guiden under svaret. */
export const GUIDE_UNDER_SVARET: Record<string, { text: string; sokvag: string }> = {
  "Vilka renoveringar får jag dra av?": {
    text: "Läs guiden om förbättringsutgifter",
    sokvag: "/guider/forbattringsutgift",
  },
  "Hur långt tillbaka i tiden räknas det?": {
    text: "Läs guiden om reparationer och underhåll",
    sokvag: "/guider/reparationer-och-underhall",
  },
  "Måste jag ha kvar kvittot?": { text: "Läs guiden om kvitton som saknas", sokvag: "/guider/kvitton-saknas" },
};

/** Menyns lank efter ankarlankarna: en egen sida, inte ett ankare. */
export const MENYNS_GUIDER = { text: "Guider", sokvag: "/guider" };

export const AVSLUTNING = {
  id: "kom-igang",
  rubrik: "Börja med nästa kvitto",
  text: "Inte alla gamla. Bara nästa. Resten kan du lägga in när du har tid.",
};

// Topprandens meny (docs/design.md, Landningssidan): tre ankarlankar som
// sager att sidan har delar. Malen ar avsnittens h2.
export const MENYN: { text: string; mal: string }[] = [
  { text: "Vad är det värt?", mal: RAKNAREN.id },
  { text: "Så fungerar det", mal: SA_FUNGERAR.id },
  { text: "Vanliga frågor", mal: VANLIGA_FRAGOR.id },
];

export const KLISTER = { fet: "Gratis att börja", text: "Inget kort, ingen bindning", knapp: "Spara kvitto" };

// Delningsbildens alt-text (src/app/page.tsx). Delningsbilden ar kvar som den
// var fore 2026-12-12 och visar den gamla oversikten, sa texten beskriver den.
export const HJALTEBILDENS_ALT =
  "Kvittobos översikt: totalt inlagt, inlagt i år och antal kvitton, och de senaste kvittona med ROT-avdraget och vad som räknas med.";
