import { describe, expect, it } from "vitest";
import type { Agarperiod } from "@/doman/agarperioder";
import { delforsaljningar } from "@/doman/delforsaljning";
import { byggK6aExport, type K6aIndata } from "@/doman/export-k6a";
import { REGELPARAMETRAR, kostnad, projekt } from "./_hjalp";

// Samma del av bostaden och delförsäljningen (CLAUDE.md, "Samma byggnadsdel
// reparerad två gånger" och "Delförsäljningen"). Bara den SENASTE utgiften får
// dras av. Lydia köper 2022-01-01 och gör köket 2022 (100 000 kr, liknande,
// skick 1 → 5). Hon säljer hälften till Jocke 2024-01-01. Köket görs om 2025
// (100 000 kr, liknande, skick 3 → 5). Slutförsäljning 2026. Vid
// slutförsäljningen markerar Lydia köket 2022 som en tidigare gång.
//
// Vid delförsäljningen 2024 fanns köket 2025 inte. Köket 2022 var då den
// senaste gången och ska räknas där, med eller utan markeringen.
//
// Facit räknat för hand, därför konstanter:
//   Delförsäljningen 2024: 100 000 × 50 % × (5 − 1)/5 = 40 000 kr
//   Lydia, slutförsäljningen: 2022 50 % × 4/5 = 40 000, 2025 50 % × 2/5 =
//     20 000. Utan markering 60 000, med markering 20 000
//   Jocke: 2025 50 % × 2/5 = 20 000, med eller utan markering

const KR = 100;

const LYDIA: Agarperiod[] = [
  { fran: "2022-01-01", andel: 100, forvarvssatt: "samma_dag", inkopspris: null },
  {
    fran: "2024-01-01",
    andel: 50,
    forvarvssatt: "salde_del",
    inkopspris: null,
    forsaljningspris: 1_500_000 * KR,
    forsaljningsutgifter: 0,
  },
];
const JOCKE: Agarperiod[] = [{ fran: "2024-01-01", andel: 50, forvarvssatt: "kop", inkopspris: 1_500_000 * KR }];

function kok2022(markerad: boolean) {
  return projekt({
    id: "kok-2022",
    namn: "Köket 2022",
    atgardstyp: "utbytt",
    battre_kvalitet: false,
    skick_forvarv: 1,
    skick_forsaljning: 5,
    tidigare_gang_samma_del: markerad,
  });
}
const KOK_2025 = projekt({
  id: "kok-2025",
  namn: "Köket 2025",
  atgardstyp: "utbytt",
  battre_kvalitet: false,
  skick_forvarv: 3,
  skick_forsaljning: 5,
});

function indata(markerad: boolean, agarperioder: Agarperiod[], sald: boolean): K6aIndata {
  return {
    bostad: {
      upplatelseform: "fastighet",
      inkopsdatum: "2022-01-01",
      forsaljningsdatum: sald ? "2026-06-01" : null,
      nybyggd_vid_forvarv: false,
    },
    medlemskap: { agarandel: 50 },
    projekt: [kok2022(markerad), KOK_2025],
    kostnader: [
      kostnad({ id: "k-2022", totalbelopp: 100_000 * KR, dokumentdatum: "2022-06-01", projekt_id: "kok-2022" }),
      kostnad({ id: "k-2025", totalbelopp: 100_000 * KR, dokumentdatum: "2025-06-01", projekt_id: "kok-2025" }),
    ],
    utkast_som_inte_ar_tomma: [],
    regelparametrar: REGELPARAMETRAR,
    agarperioder,
    // Köket 2022 var i skick 5 den dag hon sålde andelen.
    skick_vid_delforsaljning: { "2024-01-01": { "kok-2022": 5 } },
  };
}

const delforsaljningen = (markerad: boolean) =>
  delforsaljningar(indata(markerad, LYDIA, true), 3_000_000 * KR, 0)[0];

describe("samma del av bostaden: markeringen och delförsäljningen", () => {
  it("delförsäljningen 2024 utan markering: 40 000 kr", () => {
    expect(delforsaljningen(false).reparationer).toBe(40_000 * KR);
  });

  it("delförsäljningen 2024 MED markering: fortfarande 40 000 kr – köket 2022 var den senaste gången då", () => {
    expect(delforsaljningen(true).reparationer).toBe(40_000 * KR);
  });

  it("Lydias slutförsäljning: 60 000 kr utan markering, 20 000 kr med", () => {
    expect(byggK6aExport(indata(false, LYDIA, true)).ruta5_individuellt).toBe(60_000 * KR);
    expect(byggK6aExport(indata(true, LYDIA, true)).ruta5_individuellt).toBe(20_000 * KR);
  });

  it("Jocke: 20 000 kr med eller utan markering", () => {
    expect(byggK6aExport(indata(false, JOCKE, true)).ruta5_individuellt).toBe(20_000 * KR);
    expect(byggK6aExport(indata(true, JOCKE, true)).ruta5_individuellt).toBe(20_000 * KR);
  });
});
