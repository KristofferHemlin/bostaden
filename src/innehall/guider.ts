// De publika guiderna under /guider: en fraga per sida, skrivna for att svara
// pa det folk soker pa och for att kunna citeras av en sokmotor eller en
// AI-tjanst. Varje guide borjar med ett rakt svar i ett stycke.
//
// Talen hamtas ur samma kallor som berakningen – regelparametrarna i
// src/doman/seeddata.ts (de varden som seedas in i tabellen regelparameter),
// skickskalans ord i src/doman/fragetradet.ts och vinstskatten i
// src/innehall/landningssida.ts – och skrivs aldrig av har. CLAUDE.md:
// "Står ett tal på två ställen kommer de förr eller senare att säga olika."
// Varje regel ar dessutom last mot Skatteverkets egna sidor det datum som
// star i KONTROLLERAD, och kallorna star sist i varje guide.
//
// Guiderna ger ingen skatteradgivning (CLAUDE.md, "Uttryckligen utanför
// scope"): varje sida slutar med att hanvisa till Skatteverkets
// upplysningstjanst.

import { SEED_REGELPARAMETRAR } from "@/doman/seeddata";
import { slaUppRegelparameter } from "@/doman/regelparameter";
import { SKICK_ORD } from "@/doman/fragetradet";
import { formateraKronor } from "@/lib/format";
import { VINSTSKATT_PROCENT, sankning } from "@/innehall/landningssida";

/** Dagen guiderna senast lastes mot Skatteverket. Talen slas upp for den dagen. */
export const KONTROLLERAD = "2026-12-21";

function parameter(nyckel: string): number {
  return slaUppRegelparameter(SEED_REGELPARAMETRAR, nyckel, KONTROLLERAD);
}

/** "5 000 kr" – tröskeln per kalenderår, ur regelparametern. */
export const TROSKEL = formateraKronor(parameter("troskelbelopp"));
/** 5 – antalet kalenderår före försäljningsåret som en reparation räknas. */
export const FONSTER_AR = parameter("reparationsfonster_ar");
export const BAKRE_GRANS_FASTIGHET = parameter("bakre_grans_fastighet");
export const BAKRE_GRANS_BOSTADSRATT = parameter("bakre_grans_bostadsratt");

/** Fem som ord, sa att meningarna laser som text. Faller tillbaka pa siffran. */
const FONSTER_ORD = ["noll", "ett", "två", "tre", "fyra", "fem", "sex", "sju", "åtta", "nio", "tio"][FONSTER_AR] ?? String(FONSTER_AR);

// Skickexemplet ar uppmatt i Skatteverkets e-tjanst 2026-10-18 (CLAUDE.md,
// "Skickskalan"): 10 000 kr, skick 1 vid kopet och 4 vid forsaljningen, gav
// 6 000 kr. Faktorn raknas har ur skalan, sa att exemplet foljer regeln.
const SKICK_EXEMPEL = { belopp: 1_000_000, fore: 1, efter: 4 };
const SKICK_EXEMPEL_RESULTAT =
  (SKICK_EXEMPEL.belopp * (SKICK_EXEMPEL.efter - SKICK_EXEMPEL.fore)) / (SKICK_ORD.length - 1);

// Badrumsexemplet: Skatteverkets eget exempel pa en ombyggnad ar ett badrum
// dar det tidigare fanns ett forrad.
const BADRUM_KRONOR = 150_000;

// Exemplet i femarsguiden, i texten och i tidslinjen: en forsaljning aret
// efter att guiden kontrollerades, fonstret ur regelparametern och tre ar fore
// det, som faller bort. Samma ar pa bada stallena, aldrig avskrivet.
export const EXEMPEL_FORSALJNINGSAR = Number(KONTROLLERAD.slice(0, 4)) + 1;
const FORSTA_RAKNADE_AR = EXEMPEL_FORSALJNINGSAR - FONSTER_AR;

export type Block =
  | { typ: "stycke"; text: string }
  | { typ: "lista"; punkter: string[] }
  | { typ: "exempel"; rubrik: string; text: string; resultat?: string };

/** En av de tre faktarutorna under det korta svaret: ett tal eller ord, och vad det galler. */
export interface Fakta {
  varde: string;
  galler: string;
}

export interface Avsnitt {
  rubrik: string;
  block: Block[];
}

export interface Kalla {
  text: string;
  url: string;
}

/** Guidens ikon pa guidekortet (docs/design.md, "Guiderna"). */
export type Ikon = "forbattring" | "reparation" | "kvitto" | "blankett";

/** Ett av bevisen i regelbilden for kvitton som saknas. */
export interface Bevis {
  text: string;
  ikon: "kvitto" | "foto" | "bygglov" | "bank";
}

/** Regelbilden under det korta svaret: regeln ritad, med riktig text. */
export type Regelbild =
  | {
      typ: "tva-spalter";
      alltid: { rubrik: string; stor: string; punkter: string[] };
      entid: { rubrik: string; stor: string; punkter: string[]; villkor: string };
      text: string;
    }
  | {
      typ: "tidslinje";
      rubrik: string;
      forsaljningsar: number;
      forstaAret: number;
      visasFran: number;
      skickRubrik: string;
      skick: { fore: number; efter: number; antal: number; lagst: string; hogst: string };
      utrakning: string;
      resultat: string;
    }
  | { typ: "bevis"; rubrik: string; bevis: Bevis[]; enklast: string; latt: string; svar: string; text: string }
  | {
      typ: "blankett";
      rubrik: string;
      /** Raderna som de star pa blanketten: punktens nummer, texten och tecknet. */
      rader: { punkt: number; text: string; tecken: "+" | "−"; markerad: boolean }[];
      text: string;
    };

/** Bilden overst i guiden: en ritad bild i appens farger, som visar
 *  problemet och inte regeln. Saknas den visas inget, aldrig en tom ruta. */
export interface Foto {
  /** Filen under public/, t.ex. "/guider/kvitton-saknas.svg". */
  fil: string;
  alt: string;
  bredd: number;
  hojd: number;
}

export interface Guide {
  /** Sokvagen, t.ex. "/guider/forbattringsutgift". */
  sokvag: string;
  /** Sidans h1 och titel. Under 60 tecken med " – Kvittobo". */
  titel: string;
  /** Beskrivningen i sokresultatet. Under 155 tecken. */
  beskrivning: string;
  /** Det korta svaret overst, tva meningar. Det en sokmotor eller AI-tjanst citerar. */
  svar: string;
  /** Tre rutor under svaret med de tal eller ord som avgor mest. */
  fakta: [Fakta, Fakta, Fakta];
  /** En mening om guiden, pa guidekorten. */
  kort: string;
  ikon: Ikon;
  regelbild: Regelbild;
  /** Bilden overst, under public/guider/. */
  foto?: Foto;
  avsnitt: Avsnitt[];
  kallor: Kalla[];
}

const SKV_FORBATTRINGSUTGIFTER: Kalla = {
  text: "Skatteverket: Avdrag för renoveringar och nybyggnad",
  url: "https://skatteverket.se/f%C3%B6rb%C3%A4ttringsutgifter",
};
const SKV_GRUNDFORBATTRINGAR: Kalla = {
  text: "Skatteverket: Grundförbättringar",
  url: "https://www.skatteverket.se/privat/fastigheterochbostad/forsaljningavbostad/avdragforrenoveringarochnybyggnad/grundforbattringar",
};
const SKV_REPARATIONER: Kalla = {
  text: "Skatteverket: Reparationer och underhåll",
  url: "https://skatteverket.se/privat/fastigheterochbostad/forsaljningavbostad/forbattringsutgifter/reparationerochunderhall.4.12815e4f14a62bc048f627.html",
};
const SKV_RAKNA_AVDRAG: Kalla = {
  text: "Skatteverket: Räkna ut avdrag för renoveringar och nybyggnation (e-tjänst)",
  url: "https://www.skatteverket.se/privat/etjansterochblanketter/allaetjanster/tjanster/raknautavdragforrenoveringarochnybyggnation.4.4a4d586616058d860bcce18.html",
};

export const FORBATTRINGSUTGIFT: Guide = {
  sokvag: "/guider/forbattringsutgift",
  titel: "Vad räknas som förbättringsutgift?",
  beskrivning:
    "Grundförbättringar räknas alltid, reparationer bara under en begränsad tid. Så vet du vad du får dra av när du säljer bostaden.",
  svar: "Det du har lagt på att göra bostaden bättre dras av från vinsten när du säljer. Grundförbättringar räknas alltid, reparationer bara en begränsad tid och bara till den del bostaden blivit bättre.",
  fakta: [
    { varde: "Alltid", galler: "Grundförbättringar" },
    { varde: `${FONSTER_AR} år`, galler: `Reparationer: säljåret och ${FONSTER_ORD} år före` },
    { varde: TROSKEL, galler: "Minst per kalenderår" },
  ],
  kort: "Grundförbättringar räknas alltid, reparationer bara en tid.",
  ikon: "forbattring",
  foto: { fil: "/guider/forbattringsutgift.svg", alt: "Ett nybyggt badrum med kakel, dusch och tvättställ", bredd: 1200, hojd: 600 },
  regelbild: {
    typ: "tva-spalter",
    alltid: {
      rubrik: "Grundförbättring",
      stor: "Räknas alltid",
      punkter: [
        "Bygga nytt eller bygga till",
        "Ändra planlösningen",
        "Sätta in något som inte fanns",
        "Byta till bättre: merkostnaden",
      ],
    },
    entid: {
      rubrik: "Reparation och underhåll",
      stor: "Räknas bara en tid",
      punkter: ["Måla om, slipa, laga", "Byta mot likvärdigt", "En ny kyl som är bättre bara för att kylar blivit bättre"],
      villkor: `Försäljningsåret och de ${FONSTER_ORD} åren före, och bara det som blev bättre än när du köpte.`,
    },
    text: "Samma utgift kan vara båda: ett dyrare golv är reparation upp till vad ett likvärdigt golv hade kostat, och grundförbättring för resten.",
  },
  avsnitt: [
    {
      rubrik: "Grundförbättringar räknas alltid",
      block: [
        {
          typ: "stycke",
          text: "En grundförbättring gör bostaden till något den inte var förut. Den räknas med hela beloppet, oavsett om den gjordes för två år sedan eller för tjugo.",
        },
        {
          typ: "lista",
          punkter: [
            "Du bygger något nytt, till exempel ett garage, en carport, en friggebod eller en tillbyggnad.",
            "Du bygger om, till exempel ett badrum där det tidigare fanns ett förråd, eller ändrar planlösningen.",
            "Du sätter in något som inte fanns, till exempel en braskamin eller en luftvärmepump som extra värmekälla.",
          ],
        },
        {
          typ: "stycke",
          text: `Det finns en bakre gräns: för ett småhus räknas grundförbättringar från ${BAKRE_GRANS_FASTIGHET} och framåt, och för en bostadsrätt från ${BAKRE_GRANS_BOSTADSRATT} och framåt.`,
        },
      ],
    },
    {
      rubrik: "Byter du till något bättre räknas merkostnaden",
      block: [
        {
          typ: "stycke",
          text: "Byter du ut något mot något av bättre kvalitet är det bara prisskillnaden mot ett likvärdigt byte som är grundförbättring. Resten räknas som reparation.",
        },
        {
          typ: "exempel",
          rubrik: "Skatteverkets eget exempel",
          text: `Du byter ett plastgolv mot parkett för ${formateraKronor(800_000)}. Ett nytt plastgolv hade kostat ${formateraKronor(300_000)}.`,
          resultat: `${formateraKronor(500_000)} är grundförbättring`,
        },
        {
          typ: "stycke",
          text: "Att något är bättre bara för att tekniken har gått framåt räknas inte. En ny kyl eller värmepump som drar mindre ström än den gamla är ett vanligt byte, alltså underhåll.",
        },
      ],
    },
    {
      rubrik: "Reparationer och underhåll räknas en begränsad tid",
      block: [
        {
          typ: "stycke",
          text: `Att måla om, byta ett trasigt tak eller renovera ett slitet badrum till samma standard som förut är reparation och underhåll. Det räknas bara om utgiften hör till försäljningsåret eller de ${FONSTER_ORD} kalenderåren närmast före, och bara till den del bostaden blivit bättre än när du köpte den.`,
        },
      ],
    },
    {
      rubrik: `Minst ${TROSKEL} per kalenderår`,
      block: [
        {
          typ: "stycke",
          text: `Allt du lagt på bostaden under ett kalenderår räknas ihop, grundförbättringar och reparationer tillsammans. Blir summan mindre än ${TROSKEL} räknas inget alls från det året, inte bara det som saknas upp till gränsen. Gränsen gäller för hela bostaden, inte för varje delägare.`,
        },
        {
          typ: "stycke",
          text: "Vilket år en utgift hör till avgörs av datumet på fakturan eller kvittot, inte av när du betalade.",
        },
      ],
    },
    {
      rubrik: "Det här räknas inte",
      block: [
        {
          typ: "lista",
          punkter: [
            "Ditt eget arbete. Materialet räknas, och hyr du en maskin för jobbet räknas hyran.",
            "Verktyg du köper, arbetskläder, mat och dryck.",
            "Lös inredning som du tar med dig när du flyttar.",
            "Den del av kostnaden som du fått tillbaka som ROT-avdrag eller avdrag för grön teknik.",
            "Det som en försäkring har betalat.",
            "Bidrag från stat eller kommun.",
            "I en bostadsrätt: det som föreningen står för.",
          ],
        },
      ],
    },
    {
      rubrik: "Vad är det värt?",
      block: [
        {
          typ: "stycke",
          text: `Vinsten när du säljer en privatbostad beskattas i praktiken med ${VINSTSKATT_PROCENT} procent, eftersom 30 procent skatt tas ut på 22/30 av vinsten. Varje krona i förbättringsutgifter minskar vinsten med en krona.`,
        },
        {
          typ: "exempel",
          rubrik: "Räkneexempel",
          text: `Du bygger ett badrum där det förut var ett förråd, för ${formateraKronor(BADRUM_KRONOR * 100)}. Det är en grundförbättring. Säljer du med vinst, och kvittona finns kvar, blir skatten upp till`,
          resultat: `${formateraKronor(sankning(BADRUM_KRONOR) * 100)} lägre`,
        },
      ],
    },
  ],
  kallor: [SKV_GRUNDFORBATTRINGAR, SKV_FORBATTRINGSUTGIFTER, SKV_REPARATIONER],
};

export const FEMARSREGELN: Guide = {
  sokvag: "/guider/reparationer-och-underhall",
  titel: "Reparationer och underhåll vid försäljning",
  beskrivning: `Reparationer dras bara av om de gjorts försäljningsåret eller ${FONSTER_ORD} år före, och bara den del som gjort bostaden bättre. Så räknar du.`,
  svar: `Reparationer och underhåll dras bara av om de hör till försäljningsåret eller de ${FONSTER_ORD} kalenderåren närmast före. Och bara den del som gjort bostaden bättre än när du köpte den räknas.`,
  fakta: [
    { varde: `${FONSTER_AR} år`, galler: `Säljåret och ${FONSTER_ORD} år före` },
    { varde: `0–${SKICK_ORD.length - 1}`, galler: "Skicket när du köpte och när du säljer" },
    { varde: "Senaste", galler: "Gången samma del lagades" },
  ],
  kort: "Femårsregeln, och varför bara förbättringen räknas.",
  ikon: "reparation",
  foto: {
    fil: "/guider/reparationer-och-underhall.svg",
    alt: "En trävägg där ena halvan är nymålad och den andra gammal och flagnande, med en målarroller",
    bredd: 1200,
    hojd: 600,
  },
  regelbild: {
    typ: "tidslinje",
    rubrik: `Säljer du ${EXEMPEL_FORSALJNINGSAR} räknas reparationer från de här åren`,
    forsaljningsar: EXEMPEL_FORSALJNINGSAR,
    forstaAret: FORSTA_RAKNADE_AR,
    visasFran: FORSTA_RAKNADE_AR - 3,
    skickRubrik: `Och bara förbättringen: skick ${SKICK_EXEMPEL.fore} när du köpte, ${SKICK_EXEMPEL.efter} när du säljer`,
    skick: {
      fore: SKICK_EXEMPEL.fore,
      efter: SKICK_EXEMPEL.efter,
      antal: SKICK_ORD.length,
      lagst: SKICK_ORD[0],
      hogst: SKICK_ORD[SKICK_ORD.length - 1],
    },
    utrakning: `${formateraKronor(SKICK_EXEMPEL.belopp)} × ${SKICK_EXEMPEL.efter - SKICK_EXEMPEL.fore}/${SKICK_ORD.length - 1} =`,
    resultat: `${formateraKronor(SKICK_EXEMPEL_RESULTAT)} i avdrag`,
  },
  avsnitt: [
    {
      rubrik: "Vilka år räknas?",
      block: [
        {
          typ: "stycke",
          text: `Säljer du ${EXEMPEL_FORSALJNINGSAR} räknas reparationer från ${FORSTA_RAKNADE_AR} till och med ${EXEMPEL_FORSALJNINGSAR}. Vilket år en utgift hör till avgörs av datumet på fakturan eller kvittot, inte av när du betalade. En faktura daterad i december ${EXEMPEL_FORSALJNINGSAR - 1} som du betalar i januari ${EXEMPEL_FORSALJNINGSAR} hör alltså till ${EXEMPEL_FORSALJNINGSAR - 1}.`,
        },
        {
          typ: "stycke",
          text: "Gränsen gäller bara reparationer och underhåll. Grundförbättringar, som en tillbyggnad eller ett nytt badrum där det förut var ett förråd, räknas oavsett hur länge sedan de gjordes.",
        },
      ],
    },
    {
      rubrik: "Bara förbättringen räknas",
      block: [
        {
          typ: "stycke",
          text: `I Skatteverkets e-tjänst anger du skicket på det du reparerat på en skala från 0 till ${SKICK_ORD.length - 1}, en gång för när du köpte bostaden och en gång för när du säljer. Skalan går från ${SKICK_ORD[0].toLowerCase()} till ${SKICK_ORD[SKICK_ORD.length - 1].toLowerCase()}. Avdraget är skillnaden mellan de två delad med ${SKICK_ORD.length - 1}, gånger det du betalade. Är skicket lika eller sämre när du säljer blir avdraget noll.`,
        },
        {
          typ: "exempel",
          rubrik: "Räkneexempel",
          text: `Du renoverar ett badrum till samma standard som förut för ${formateraKronor(SKICK_EXEMPEL.belopp)}. När du köpte var det i ${SKICK_ORD[SKICK_EXEMPEL.fore].toLowerCase()} (${SKICK_EXEMPEL.fore}), och när du säljer är det i ${SKICK_ORD[SKICK_EXEMPEL.efter].toLowerCase()} (${SKICK_EXEMPEL.efter}). Avdraget blir (${SKICK_EXEMPEL.efter} − ${SKICK_EXEMPEL.fore}) / ${SKICK_ORD.length - 1} av ${formateraKronor(SKICK_EXEMPEL.belopp)}.`,
          resultat: `${formateraKronor(SKICK_EXEMPEL_RESULTAT)} i avdrag`,
        },
      ],
    },
    {
      rubrik: "Samma sak reparerad flera gånger",
      block: [
        {
          typ: "stycke",
          text: "Har du reparerat eller bytt samma del av bostaden flera gånger får du bara dra av den senaste utgiften. Målar du om fasaden 2022 och igen 2025, och säljer 2026, räknas bara målningen 2025.",
        },
      ],
    },
    {
      rubrik: "Köpte du bostaden nybyggd?",
      block: [
        {
          typ: "stycke",
          text: "Var bostaden nybyggd när du köpte den får du inte dra av reparationer och underhåll alls. Undantaget är en bostadsrätt som du köpte när huset ombildades från hyresrätt, eftersom lägenheten då redan var använd. Grundförbättringar räknas som vanligt.",
        },
      ],
    },
    {
      rubrik: `Tidsgränsen före gränsen på ${TROSKEL}`,
      block: [
        {
          typ: "stycke",
          text: `Allt du lagt på bostaden under ett kalenderår måste bli minst ${TROSKEL} för att något från det året ska räknas. En reparation som ligger utanför de ${FONSTER_ORD} åren räknas inte in i den summan. Skicket räknas däremot först efteråt, så en reparation räknas in med hela sitt belopp när gränsen prövas, även om avdraget sedan blir mindre.`,
        },
      ],
    },
  ],
  kallor: [SKV_REPARATIONER, SKV_FORBATTRINGSUTGIFTER, SKV_RAKNA_AVDRAG],
};

export const KVITTON_SAKNAS: Guide = {
  sokvag: "/guider/kvitton-saknas",
  titel: "Kvittona saknas – kan jag ändå få avdrag?",
  beskrivning:
    "Utan kvitto kan du ändå få avdrag med ett skäligt belopp, om du kan visa att arbetet gjorts. Så visar du det, och vad du ska undvika.",
  svar: "Ja, ofta. Skatteverket kan godta ett skäligt belopp utan kvitton, om du med annat underlag kan visa att arbetet gjorts, hur stort det var och när.",
  fakta: [
    { varde: "Skäligt", galler: "Belopp kan godtas utan kvitto" },
    { varde: "Du", galler: "Ska visa att arbetet gjorts" },
    { varde: "Spara", galler: "Underlaget och din uträkning" },
  ],
  kort: "Så visar du vad du gjort, och vad du ska undvika.",
  ikon: "kvitto",
  foto: { fil: "/guider/kvitton-saknas.svg", alt: "En öppen kökslåda med blekta kvitton och en tumstock", bredd: 1200, hojd: 600 },
  regelbild: {
    typ: "bevis",
    rubrik: "Allt som gör utgiften trolig räknas",
    bevis: [
      { text: "Kvitto eller faktura", ikon: "kvitto" },
      { text: "Foton före och efter", ikon: "foto" },
      { text: "Bygglov och ritningar", ikon: "bygglov" },
      { text: "Kontoutdrag och lån", ikon: "bank" },
    ],
    enklast: "Enklast",
    latt: "Lätt att visa",
    svar: "Svårare ju längre tiden går",
    text: "Kvittot är det enklaste beviset, inte det enda.",
  },
  avsnitt: [
    {
      rubrik: "Försök få en kopia först",
      block: [
        {
          typ: "stycke",
          text: "Det är du som ska visa vad du lagt ut, och en uppskattning blir sällan lika hög som det du kan styrka med kvitton. Det enklaste är därför ofta att få fram kvittot igen.",
        },
        {
          typ: "lista",
          punkter: [
            "Be hantverkaren eller firman om en kopia av fakturan.",
            "Titta i bygghandelns kundkonto eller medlemsprogram, där köpen ofta finns sparade.",
            "Sök i din e-post och i internetbanken efter fakturor och betalningar.",
          ],
        },
      ],
    },
    {
      rubrik: "Annat som kan visa vad du gjort",
      block: [
        {
          typ: "stycke",
          text: "Går kvittot inte att få fram behöver du annat underlag som visar att arbetet gjorts, hur stort det var och när. Skatteverket nämner bland annat:",
        },
        {
          typ: "lista",
          punkter: [
            "Foton före, under och efter arbetet.",
            "Ritningar och handlingar från bygglovet.",
            "Kontoutdrag och lånehandlingar, till exempel ett lån som togs för renoveringen.",
            "Din fastighetsdeklaration.",
          ],
        },
        {
          typ: "stycke",
          text: "Kostnaden kan du uppskatta från kontoutdrag, lånehandlingar eller prisstatistik. SCB redovisar vad det i genomsnitt kostar att bygga per kvadratmeter. Gjorde du jobbet själv drar du bort en uppskattad kostnad för ditt eget arbete, eftersom det inte räknas.",
        },
      ],
    },
    {
      rubrik: "Spelar taxeringsvärdet någon roll?",
      block: [
        {
          typ: "stycke",
          text: "Taxeringsvärdet är inget avdrag, och att det har höjts ger dig inget avdrag i sig. Men handlingarna från fastighetstaxeringen kan visa att något har byggts, till exempel att boytan har ökat eller att standarden har höjts. Därför nämner Skatteverket fastighetsdeklarationen som underlag.",
        },
        {
          typ: "stycke",
          text: "I rättsfallet RÅ 2002 ref. 73 hade säljaren tappat sina kvitton på ett nybygge. Domstolen fann att arbetet var visat men inte vad det kostat, och uppskattade kostnaden till ett skäligt belopp. Underlaget var bland annat byggnadsvärdet i fastighetstaxeringen, ett lånebeslut, foton från bygget och SCB:s statistik över byggkostnader.",
        },
      ],
    },
    {
      rubrik: "Var försiktig med uppskattningar",
      block: [
        {
          typ: "stycke",
          text: "Spara underlaget och dina uträkningar. Ett belopp som är svårt att förklara kan granskas, och drar du av kostnader du inte haft kan du få betala skattetillägg. Ett rimligt belopp som du kan visa hur du kom fram till är bättre än ett högt som du inte kan försvara.",
        },
      ],
    },
    {
      rubrik: "Så slipper du nästa gång",
      block: [
        {
          typ: "stycke",
          text: "Spara kvittot när du har det i handen, och sortera det efter år. Det är vad Kvittobo gör: du fotar kvittot, appen läser av belopp, datum och leverantör och håller ordning på vad som räknas tills du säljer. Har du inget kvitto kan du ändå lägga in kostnaden och skriva vad du har för underlag.",
        },
      ],
    },
  ],
  kallor: [
    SKV_FORBATTRINGSUTGIFTER,
    {
      text: "RÅ 2002 ref. 73 (lagen.nu)",
      url: "https://lagen.nu/dom/ra/2002:73",
    },
  ],
};

// Deklarationsguiden: aret da forsaljningen deklareras och sista dagen.
// Skatteverket, "Försäljning av bostad", last 2026-12-21: den som salde 2026
// deklarerar senast den 3 maj 2027. Sista dagen ar ingen regelparameter utan
// ett datum Skatteverket satter varje ar, och ett prov kraver att dess ar ar
// aret efter KONTROLLERAD, sa att det inte kan sta kvar nar guiderna lases om.
export const SALT_AR = Number(KONTROLLERAD.slice(0, 4));
export const DEKLARERAS_AR = SALT_AR + 1;
export const SISTA_DAGEN = "3 maj 2027";

const SKV_FORSALJNING_AV_BOSTAD: Kalla = {
  text: "Skatteverket: Försäljning av bostad",
  url: "https://www.skatteverket.se/privat/fastigheterochbostad/forsaljningavbostad.4.76a43be412206334b89800042922.html",
};
const SKV_K5: Kalla = {
  text: "Skatteverket: K5 – Försäljning av småhus (SKV 2105)",
  url: "https://www.skatteverket.se/privat/etjansterochblanketter/blanketterbroschyrer/blanketter/info/2105.4.39f16f103821c58f680006252.html",
};
const SKV_K6: Kalla = {
  text: "Skatteverket: K6 – Försäljning av bostadsrätt (SKV 2106)",
  url: "https://www.skatteverket.se/privat/etjansterochblanketter/blanketterbroschyrer/blanketter/info/2106.4.39f16f103821c58f680006260.html",
};
const SKV_2197: Kalla = {
  text: "Skatteverket: Förbättringsutgifter, hjälpblankett (SKV 2197)",
  url: "https://www.skatteverket.se/privat/etjansterochblanketter/blanketterbroschyrer/blanketter/info/2197.4.19b9f599116a9e8ef3680002032.html",
};
const SKV_HJALPTEXT_K5K6: Kalla = {
  text: "Skatteverket: Hjälptext till K5 och K6, Beräkna vinst eller förlust",
  url: "https://www8.skatteverket.se/hjalptexter/EfInk1k5k6_utred_vinst_forl.html",
};

// Blankettens rader ar avskrivna ordagrant ur K5 for inkomstar 2026 (SKV 2105,
// K5M-1-35-2026P4), last 2026-12-21. K6 (SKV 2106) har samma punkt 1-5 utom
// att punkt 3 heter "Inköpspris m.m.". Blanketten sager "p.4" och "punkt 4",
// men guiden sager "ruta 4", som appen – beslutat av Kristoffer 2026-12-21.
export const DEKLARATIONEN: Guide = {
  sokvag: "/guider/forbattringsutgifter-i-deklarationen",
  titel: "Så deklarerar du förbättringsutgifterna",
  beskrivning:
    "Grundförbättringar och reparationer förs till två olika rutor på K5 eller K6, året efter att du sålde. Så fyller du i dem.",
  svar: "Förbättringsutgifterna förs in på bilagan K5 för ett småhus eller K6 för en bostadsrätt, i deklarationen året efter att du skrev på köpekontraktet. Grundförbättringar förs till ruta 4 och förbättrande reparationer och underhåll till ruta 5.",
  fakta: [
    { varde: "K5 / K6", galler: "Småhus / bostadsrätt" },
    { varde: "Ruta 4", galler: "Grundförbättringar" },
    { varde: "Ruta 5", galler: "Förbättrande reparationer och underhåll" },
  ],
  kort: "Vilken blankett, vilken ruta och när du deklarerar.",
  ikon: "blankett",
  foto: {
    fil: "/guider/forbattringsutgifter-i-deklarationen.svg",
    alt: "En blankett på ett bord med två markerade rader, en penna och en hög kvitton",
    bredd: 1200,
    hojd: 600,
  },
  regelbild: {
    typ: "blankett",
    rubrik: "K5, avsnitt B: Beräkna vinst eller förlust",
    rader: [
      { punkt: 1, text: "Försäljningspris enligt köpekontrakt", tecken: "+", markerad: false },
      { punkt: 2, text: "Försäljningsutgifter t.ex. mäklararvode", tecken: "−", markerad: false },
      { punkt: 3, text: "Inköpspris, lagfartskostnad m.m.", tecken: "−", markerad: false },
      { punkt: 4, text: "Förbättringsutgifter: grundförbättringar t.ex. ny-, till- eller ombyggnad", tecken: "−", markerad: true },
      { punkt: 5, text: "Förbättringsutgifter: förbättrande reparationer och underhåll", tecken: "−", markerad: true },
    ],
    text: "K6 har samma ruta 1–5. Där följer kapitaltillskott och inre reparationsfond i ruta 6–8.",
  },
  avsnitt: [
    {
      rubrik: "K5 eller K6?",
      block: [
        {
          typ: "lista",
          punkter: [
            "K5 använder du när du har sålt ett småhus eller en ägarlägenhet som är din privatbostad.",
            "K6 använder du när du har sålt en bostadsrätt som är din privatbostad.",
          ],
        },
        {
          typ: "stycke",
          text: "Deklarerar du i e-tjänsten Min inkomstdeklaration har Skatteverket normalt skapat bilagan åt dig, under namnet Försäljning av privatbostad. Du fyller i den där och lämnar den med deklarationen. Väljer du papper lämnar du blanketten tillsammans med Inkomstdeklaration 1.",
        },
      ],
    },
    {
      rubrik: "När deklarerar du?",
      block: [
        {
          typ: "stycke",
          text: `Du deklarerar försäljningen året efter att du och köparen skrev på köpekontraktet. Det är kontraktets datum som räknas, inte tillträdet. Skrev ni på i december ${SALT_AR} och köparen flyttar in i februari ${DEKLARERAS_AR}, hör försäljningen alltså till ${SALT_AR}.`,
        },
        {
          typ: "exempel",
          rubrik: `Sålde du ${SALT_AR}`,
          text: `Då redovisar du försäljningen i deklarationen ${DEKLARERAS_AR}, som ska vara inlämnad`,
          resultat: `senast den ${SISTA_DAGEN}`,
        },
        {
          typ: "stycke",
          text: "Vill du inte vänta kan du fylla i uppgifterna direkt efter försäljningen i Skatteverkets e-tjänst Förbered uppgifter om din sålda bostad inför deklarationen. Du hämtar sedan in dem när du deklarerar året efter.",
        },
      ],
    },
    {
      rubrik: "Räkna ihop utgifterna först",
      block: [
        {
          typ: "stycke",
          text: "På blanketten står bara två summor, en för grundförbättringar och en för förbättrande reparationer. Dem räknar du fram först, ur dina kvitton och fakturor. Skatteverket har två hjälpmedel för det: e-tjänsten Räkna ut avdrag för renoveringar och nybyggnation, och hjälpblanketten Förbättringsutgifter, SKV 2197. Sammanställningen skickar du inte in, men du ska spara den.",
        },
        {
          typ: "lista",
          punkter: [
            `Gå igenom utgifterna år för år. Ett kalenderår räknas bara om utgifterna det året blir minst ${TROSKEL} sammanlagt, grundförbättringar och reparationer tillsammans.`,
            "Vilket år en utgift hör till avgörs av datumet på fakturan eller kvittot.",
            "Har du fått ROT-avdrag räknar du med det du faktiskt betalade. Blir din slutliga skattereduktion lägre än den som drogs på fakturan, lägger du till skillnaden.",
            "Det som en försäkring har betalat räknas inte.",
            "Ditt eget arbete räknas inte, bara material och hyrda maskiner.",
          ],
        },
      ],
    },
    {
      rubrik: "Ruta 4: grundförbättringar",
      block: [
        {
          typ: "stycke",
          text: "Här för du in det du har byggt nytt, byggt till eller byggt om, och det du har tillfört som inte fanns förut. Har du bytt något mot något väsentligt bättre och dyrare, räknas prisskillnaden mot ett likvärdigt byte hit. Grundförbättringar räknas oavsett hur länge sedan de gjordes.",
        },
        {
          typ: "stycke",
          text: "I e-tjänsten Min inkomstdeklaration är det fältet för utgifter för grundförbättringar, till exempel ny-, till- eller ombyggnad.",
        },
      ],
    },
    {
      rubrik: "Ruta 5: förbättrande reparationer och underhåll",
      block: [
        {
          typ: "stycke",
          text: `Här för du in reparationer och underhåll, men bara de som hör till försäljningsåret eller de ${FONSTER_ORD} kalenderåren närmast före. Och bara den del som gjort bostaden bättre än när du köpte den. Var bostaden nybyggd när du köpte den får du inte föra in något här, utom om du köpte en bostadsrätt när huset ombildades från hyresrätt.`,
        },
        {
          typ: "stycke",
          text: "I e-tjänsten Min inkomstdeklaration är det fältet för utgifter för förbättrande reparationer och underhåll.",
        },
      ],
    },
    {
      rubrik: "Hela kronor",
      block: [
        {
          typ: "stycke",
          text: "Blanketten tar bara hela kronor. Har din summa ören måste du skriva den som ett helt tal.",
        },
      ],
    },
    {
      rubrik: "Äger ni bostaden tillsammans?",
      block: [
        {
          typ: "stycke",
          text: "Överst i avsnittet väljer du om beloppen är gemensamma för flera delägare eller individuella. Gemensamma belopp väljer ni om alla delägare har köpt och sålt hela bostaden tillsammans, ingen har köpt in sig eller sålt sin del under tiden, och ni gör avdrag för samma förbättringsutgifter. Då skriver ni hela bostadens belopp, och vinsten eller förlusten delas sedan efter var och ens andel.",
        },
        {
          typ: "stycke",
          text: "I alla andra fall väljer du individuella belopp och fyller i det som gäller för din egen andel. Förbättringsutgifterna fördelas normalt efter ägarandel.",
        },
      ],
    },
    {
      rubrik: "Bostadsrätt: tre tal till",
      block: [
        {
          typ: "stycke",
          text: "På K6 kommer tre rutor efter förbättringsutgifterna: kapitaltillskott, bostadsrättens andel av den inre reparationsfonden när du sålde, och andelen när du köpte. Beloppen finns på kontrolluppgiften från föreningen, och i e-tjänsten kan de redan vara ifyllda.",
        },
      ],
    },
    {
      rubrik: "Vad händer sedan?",
      block: [
        {
          typ: "stycke",
          text: "Förbättringsutgifterna dras av från försäljningspriset tillsammans med försäljningsutgifterna och inköpspriset. Blir det en vinst förs den till punkt 7.6 på Inkomstdeklaration 1, och du betalar skatt på 22/30 av den. Blir det en förlust förs den till punkt 8.5, och hälften av den får du dra av. I e-tjänsten sker det automatiskt.",
        },
        {
          typ: "stycke",
          text: "Har du köpt en ny bostad kan du i vissa fall skjuta upp skatten på vinsten. Det begär du i samma bilaga. Läs Skatteverkets villkor för uppskov innan du gör det.",
        },
      ],
    },
    {
      rubrik: "Spara underlaget",
      block: [
        {
          typ: "stycke",
          text: "Spara kvittona, fakturorna och din sammanställning i fem år efter året du deklarerade. Skatteverket kan be dig visa hur du kom fram till beloppen. Kvittobo håller ordning på kvittona medan du bor kvar, delar dem i grundförbättringar och reparationer och visar vad som ska föras till ruta 4 och 5 när du säljer.",
        },
      ],
    },
  ],
  kallor: [SKV_FORSALJNING_AV_BOSTAD, SKV_K5, SKV_K6, SKV_HJALPTEXT_K5K6, SKV_2197, SKV_RAKNA_AVDRAG],
};

/** Alla guider, i den ordning de visas pa /guider. */
export const GUIDER: Guide[] = [FORBATTRINGSUTGIFT, FEMARSREGELN, KVITTON_SAKNAS, DEKLARATIONEN];

export const GUIDERNAS_SIDA = {
  sokvag: "/guider",
  titel: "Guider om avdrag när du säljer bostaden",
  beskrivning:
    "Korta guider om vad du får dra av när du säljer villa, radhus eller bostadsrätt: förbättringsutgifter, reparationer, kvitton som saknas och deklarationen.",
  ingress:
    "Det du lagt på bostaden kan sänka skatten när du säljer. Här är reglerna, en fråga i taget.",
  vem: "Skrivna av oss som bygger Kvittobo och kontrollerade mot Skatteverkets egna sidor.",
};

export const FRISKRIVNING =
  "Det här är allmän information, inte skatterådgivning. Är du osäker på vad som gäller för dig, fråga Skatteverkets upplysningstjänst.";

/** Ord per minut for lastiden – en vanlig siffra for lasning pa skarm. */
const ORD_PER_MINUT = 200;

/** Guidens lastid i hela minuter, raknad ur dess ord och aldrig skriven for hand. */
export function lasminuter(guide: Guide): number {
  const texter = [
    guide.svar,
    ...guide.avsnitt.flatMap((a) => [
      a.rubrik,
      ...a.block.flatMap((b) =>
        b.typ === "lista" ? b.punkter : b.typ === "exempel" ? [b.rubrik, b.text, b.resultat ?? ""] : [b.text],
      ),
    ]),
  ];
  const ord = texter.join(" ").split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(ord / ORD_PER_MINUT));
}

/** Ankaret for ett avsnitt i innehallslistan: "Minst 5 000 kr per kalenderår" -> "minst-5-000-kr-per-kalenderar". */
export function ankare(rubrik: string): string {
  return rubrik
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
