import { describe, expect, it } from "vitest";
import * as T from "@/lib/deklaration-text";
import { SVARA_PA_FRAGAN } from "@/lib/sald-bostad-text";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Lydelserna i deklarationsresan (docs/design.md, "Deklarationsresan"). Den
// väntade texten läses ur designfilen, inne i provet, aldrig ur koden. Texter
// med tal står där med räkneexemplets tal – Sara som sålt hälften 2024 till
// Ali, bostaden en fastighet såld 2026 – och provet bygger dem med samma tal.

const AVSNITT = "### Deklarationsresan";

function lydelse(var_: string): string {
  const design = lasDesign();
  const start = design.indexOf(AVSNITT);
  if (start < 0) throw new Error(`design.md saknar avsnittet ${AVSNITT}`);
  const slut = design.indexOf("\n### ", start + AVSNITT.length);
  const avsnitt = design.slice(start, slut < 0 ? undefined : slut);
  const cell = lydelseITabellrad(avsnitt, var_);
  const m = cell.match(/^\*"(.+)"\*$/);
  if (!m) throw new Error(`raden "${var_}" i ${AVSNITT} har ingen citerad text`);
  return m[1];
}

/** Hårda mellanslag som vanliga – designfilen skriver vanliga. */
const normal = (s: string) => s.replace(/[\u00a0\u202f]/g, " ");

const ALI = "ali@exempel.se";

describe("lydelserna i deklarationsresan står i design.md och koden säger samma sak", () => {
  it.each([
    ["Listans rubrik", T.DEKLARATION_RUBRIK],
    ["Slutförsäljningens rubrik", T.slutforsaljningRubrik(2026, true)],
    ["Slutförsäljningens rubrik, ensam ägare", T.slutforsaljningRubrik(2026, false)],
    ["Frågan om försäljningsutgifter, en såld andel", T.utgifternasFraga({ slag: "del", ar: 2024 })],
    ["Frågan om försäljningsutgifter, bostaden när hon också sålt en andel", T.utgifternasFraga({ slag: "slut", ar: 2026 })],
    ["Frågan om redan deklarerad, med försäljningen", T.redanDeklareradFraga(2024)],
    ["Läget med en fråga kvar", T.fragorKvar(1)],
    ["Läget med flera frågor kvar", T.fragorKvar(3)],
    ["Läget klar", T.lageText({ lage: "klar", kvar: 0 })],
    ["Läget redan deklarerad", T.lageText({ lage: "redan_deklarerad", kvar: 0 })],
    ["Undertexten, ensam ägare", T.slutforsaljningUndertext({ satt: "ensam", andel: 100, blankett: "K5", ar: 2026 })],
    [
      "Undertexten, köpte samma dag",
      T.slutforsaljningUndertext({ satt: "samma_dag", andel: 50, blankett: "K5", ar: 2026 }),
    ],
    [
      "Undertexten, olika tillfällen",
      T.slutforsaljningUndertext({ satt: "olika", andel: 50, blankett: "K5", ar: 2026 }),
    ],
    [
      "Delförsäljningens undertext, Sara",
      T.delforsaljningUndertext({ sald_andel: 50, kopare: ALI, pris: 50_000_000, blankett: "K5", ar: 2024, redan: false }),
    ],
    [
      "Delförsäljningens undertext redan deklarerad, Sara",
      T.delforsaljningUndertext({ sald_andel: 50, kopare: ALI, pris: 50_000_000, blankett: "K5", ar: 2024, redan: true }),
    ],
    ["Köparen när e-posten saknas", T.KOPAREN_UTAN_EPOST],
    ["Rutan, köpte samma dag", T.RUTA_SAMMA_DAG],
    ["Rutan, den som sålt en andel, Sara", T.rutaSaljaren(2024, 2026, ALI)],
    ["Det samlade kortets rubrik", T.SAMLAT_RUBRIK],
    ["Antalet, exempel", T.samlatAntal(2, 5)],
    ["Kolumnen per år", T.SAMLAT_BETALT],
    ["Raden utan datum", T.SAMLAT_UTAN_DATUM],
    ["Raden om försäljningen", T.SAMLAT_VID_FORSALJNINGEN],
    ["Checklistans räknare, exempel", T.checklistansRaknare(3, 7)],
    ["Rutan med det som återstår", T.ATT_SVARA_PA],
    ["Antalet i rutan, en", T.antalFragor(1)],
    ["Antalet i rutan, flera, exempel", T.antalFragor(3)],
    ["En fråga i taget, räknaren, exempel", T.fragaNavAv(1, 3)],
    ["En fråga i taget, beloppsfrågans knapp", T.NASTA],
    ["Checklistans ingress", T.checklistansIngress("K5")],
    ["Knappen med en fråga kvar", SVARA_PA_FRAGAN],
    ["Raden om ombildningen, under första ägaren", T.OMBILDNING_RAD],
    ["Skickfrågans rad, exempel", T.skickfragansText("Fasaden")],
    ["Gruppen om bostaden", T.gruppRubrik("bostaden", "slut")],
    ["Gruppen om försäljningen", T.gruppRubrik("forsaljningen", "slut")],
    ["Gruppen om skicket vid slutförsäljningen", T.gruppRubrik("skicket", "slut")],
    ["Gruppen om skicket vid en delförsäljning", T.gruppRubrik("skicket", "del")],
    ["Frågan om tillträdet", T.fragansText("tilltrade", true)],
    ["Frågan om första ägaren", T.fragansText("forsta_agaren", true)],
    ["Frågan om andelarna, delad bostad", T.fragansText("andelar", true)],
    ["Frågan om andelen, ensam ägare", T.fragansText("andelar", false)],
    ["Frågan om datum och pris", T.fragansText("datum_pris", true)],
    ["Frågan om försäljningsutgifter", T.fragansText("utgifter", true)],
    ["Frågan om samma del", T.fragansText("samma_del", true)],
    ["Frågan om redan deklarerad", T.fragansText("redan_deklarerad", true)],
    ["Fältet för försäljningsutgifterna", T.UTGIFTER_FALT],
    ["Hjälptexten till försäljningsutgifterna", T.UTGIFTER_HJALP],
    ["Hjälptexten till försäljningsutgifterna, slutförsäljningen när bostaden delas: fler än en medlem, eller en egen andel under 100 %", T.UTGIFTER_HJALP_DELAD],
    ["När försäljningsutgifterna saknas", T.UTGIFTER_SAKNAS],
    ["Frågan om köpkostnaderna", T.fragansText("kopkostnader", true)],
    ["Köpkostnaderna, vad, småhus", T.KOPKOSTNADER_VAD.fastighet],
    ["Köpkostnaderna, vad, bostadsrätt", T.KOPKOSTNADER_VAD.bostadsratt],
    ["Köpkostnaderna, vems, ensam ägare", T.KOPKOSTNADER_VEMS.ensam],
    ["Köpkostnaderna, vems, köpte samma dag eller en egen andel under 100 % utan att ha köpt in sig", T.KOPKOSTNADER_VEMS.samma_dag],
    ["Köpkostnaderna, vems, köpte in sig", T.KOPKOSTNADER_VEMS.kopet],
    ["När köpkostnaderna saknas", T.KOPKOSTNADER_SAKNAS],
    ["Rubriken över kvittona", T.UNDERLAGET_BYGGER_PA],
    ["Raden om kvitton", T.KVITTON_OCH_PROJEKT],
    ["Under raden, exempel", T.samlatAntal(3, 6)],
    ["Under raden, ett kvitto, exempel", T.samlatAntal(1, 1)],
    ["Länken på kvittoraden", T.VISA],
    ["Länken på en obesvarad rad", T.SVARA],
    ["Länken på en besvarad rad", T.ANDRA],
    ["Raden när en fråga återstår", T.beloppenRaknasFram(1)],
    ["Raden när flera återstår, exempel", T.beloppenRaknasFram(3)],
    ["Märket på en klar deklaration", T.MARKET_KLAR],
    ["Raden om försäljningspriset", T.RAD_FORSALJNINGSPRIS],
    ["Raden om försäljningsutgifterna", T.RAD_FORSALJNINGSUTGIFTER],
    ["Raden om inköpspriset", T.RAD_INKOPSPRIS],
    ["När den deklareras, exempel", T.deklarerasNar(2026)],
    ["Knappen till kvittona", T.VISA_KVITTONA],
    ["Länken till checklistan", T.ANDRA_SVAREN],
  ])("%s", (var_, kod) => {
    expect(normal(kod)).toBe(lydelse(var_));
  });

  it("utan köparens e-post heter hon delägaren, också först i en mening", () => {
    expect(T.rutaSaljaren(2024, 2026, null)).toBe(lydelse("Rutan, den som sålt en andel, Sara").replace(ALI, "Delägaren"));
    expect(normal(T.delforsaljningUndertext({ sald_andel: 50, kopare: null, pris: 50_000_000, blankett: "K5", ar: 2024, redan: true }))).toBe(
      lydelse("Delförsäljningens undertext redan deklarerad, Sara").replace(ALI, lydelse("Köparen när e-posten saknas")),
    );
  });

  it("ett kvitto heter kvitto", () => {
    expect(T.samlatAntal(1, 1)).toBe("1 arbete · 1 kvitto");
  });
});
