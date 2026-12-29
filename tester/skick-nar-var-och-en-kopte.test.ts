import { describe, expect, it } from "vitest";
import type { Agarperiod } from "@/doman/agarperioder";
import { delforsaljningar } from "@/doman/delforsaljning";
import { byggK6aExport, type K6aIndata } from "@/doman/export-k6a";
import { medLasarensSkick, type LasarensKop } from "@/doman/skick-vid-kop";
import type { Projekt } from "@/doman/typer";
import { REGELPARAMETRAR, kostnad, projekt } from "./_hjalp";

// Testlistan i CLAUDE.md, "Skicket när var och en köpte och samma del", och
// räkneexemplet under "Delförsäljningen" (beslutat av Kristoffer 2026-12-29).
// Talen är räknade för hand ur regeltexten, därför konstanter:
//
//   Lydia köper 2022-01-01, köket i skick 1. Kök 2022 100 000 kr, liknande.
//   Hon säljer 50 % till Jocke 2024-01-01, köket då i skick 5. Kök 2025
//   100 000 kr, liknande; Jocke svarar 5 när han köpte. Slutförsäljning 2026,
//   köket i skick 5, köket 2022 markerat som en tidigare gång.
//
//   Delförsäljningen 2024: 100 000 × 50 % × (5 − 1)/5 = 40 000 kr
//   Lydia: köket 2022 markerat → 0; köket 2025 100 000 × 50 % × (5 − 1)/5
//     = 40 000 kr
//   Jocke: köket 2025 100 000 × 50 % × (5 − 5)/5 = 0 kr
//
// Var och ens skick sätts in med medLasarensSkick, samma funktion som
// hamtaUnderlagetsIndata använder. Beräkningen i src/doman är orörd.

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

const LYDIA_KOP: LasarensKop = { kopteInSig: false, egnaSvar: new Map() };
const jockesKop = (svar: number | null): LasarensKop => ({
  kopteInSig: true,
  egnaSvar: new Map(svar === null ? [] : [["kok-2025", svar]]),
});

/** Projektets svar är Lydias: skicket när hon köpte bostaden 2022. */
function lydiasProjekt(): Projekt[] {
  return [
    projekt({
      id: "kok-2022", namn: "Köksfirman 2022", atgardstyp: "utbytt", battre_kvalitet: false,
      skick_forvarv: 1, skick_forsaljning: 5, tidigare_gang_samma_del: true,
    }),
    projekt({
      id: "kok-2025", namn: "Kökshuset 2025", atgardstyp: "utbytt", battre_kvalitet: false,
      skick_forvarv: 1, skick_forsaljning: 5,
    }),
  ];
}

function indata(agarperioder: Agarperiod[], kop: LasarensKop): K6aIndata {
  return {
    bostad: {
      upplatelseform: "fastighet",
      inkopsdatum: "2022-01-01",
      forsaljningsdatum: "2026-06-01",
      nybyggd_vid_forvarv: false,
    },
    medlemskap: { agarandel: 50 },
    projekt: medLasarensSkick(lydiasProjekt(), kop),
    kostnader: [
      kostnad({ id: "k-2022", totalbelopp: 100_000 * KR, dokumentdatum: "2022-06-01", projekt_id: "kok-2022" }),
      kostnad({ id: "k-2025", totalbelopp: 100_000 * KR, dokumentdatum: "2025-06-01", projekt_id: "kok-2025" }),
    ],
    utkast_som_inte_ar_tomma: [],
    regelparametrar: REGELPARAMETRAR,
    agarperioder,
    skick_vid_delforsaljning: { "2024-01-01": { "kok-2022": 5 } },
  };
}

describe("skicket när var och en köpte: Lydia och Jocke", () => {
  it("delförsäljningen 2024: 40 000 kr", () => {
    expect(delforsaljningar(indata(LYDIA, LYDIA_KOP), 3_000_000 * KR, 0)[0].reparationer).toBe(40_000 * KR);
  });

  it("Lydia vid slutförsäljningen: 40 000 kr", () => {
    expect(byggK6aExport(indata(LYDIA, LYDIA_KOP)).ruta5_individuellt).toBe(40_000 * KR);
  });

  it("Jocke vid slutförsäljningen: 0 kr", () => {
    expect(byggK6aExport(indata(JOCKE, jockesKop(5))).ruta5_individuellt).toBe(0);
  });

  it("utan Jockes svar: 0 kr för honom, aldrig Lydias 1 (som hade gett 40 000 kr)", () => {
    // Förutsättningen: Lydias svar hade gett honom ett tal.
    expect(byggK6aExport(indata(JOCKE, jockesKop(1))).ruta5_individuellt).toBe(40_000 * KR);
    const utan = indata(JOCKE, jockesKop(null));
    expect(utan.projekt.find((p) => p.id === "kok-2025")?.skick_forvarv).toBeNull();
    expect(byggK6aExport(utan).ruta5_individuellt).toBe(0);
  });

});

// Ensam ägare som köpte 2020 i skick 1 och sålde 2026 i skick 5. Kök 2021
// för 80 000 kr, kök 2025 för 100 000 kr, 2021 markerat.
//   Reparation: 2025 100 000 × (5 − 1)/5 = 80 000 kr; 2021 markerat → 0
//   Med 20 000 kr i merkostnad på 2021: grundförbättring 20 000 kr, som
//   ensam passerar tröskeln 2021
describe("samma del för en ensam ägare: kök 2021 och kök 2025", () => {
  function ensam(merkostnad: number | null): K6aIndata {
    return {
      bostad: {
        upplatelseform: "fastighet",
        inkopsdatum: "2020-01-01",
        forsaljningsdatum: "2026-06-01",
        nybyggd_vid_forvarv: false,
      },
      medlemskap: { agarandel: 100 },
      projekt: [
        projekt({
          id: "kok-2021", atgardstyp: "utbytt", battre_kvalitet: merkostnad !== null,
          merkostnad, skick_forvarv: 1, skick_forsaljning: 5, tidigare_gang_samma_del: true,
        }),
        projekt({ id: "kok-2025", atgardstyp: "utbytt", battre_kvalitet: false, skick_forvarv: 1, skick_forsaljning: 5 }),
      ],
      kostnader: [
        kostnad({ id: "k-2021", totalbelopp: 80_000 * KR, dokumentdatum: "2021-06-01", projekt_id: "kok-2021" }),
        kostnad({ id: "k-2025", totalbelopp: 100_000 * KR, dokumentdatum: "2025-06-01", projekt_id: "kok-2025" }),
      ],
      utkast_som_inte_ar_tomma: [],
      regelparametrar: REGELPARAMETRAR,
      agarperioder: [],
    };
  }

  it("reparation 80 000 kr", () => {
    const ex = byggK6aExport(ensam(null));
    expect(ex.ruta5_individuellt).toBe(80_000 * KR);
    expect(ex.ruta4_individuellt).toBe(0);
  });

  it("merkostnaden 20 000 kr står kvar som grundförbättring, och 2021 passerar tröskeln på den", () => {
    const ex = byggK6aExport(ensam(20_000 * KR));
    expect(ex.ruta4_individuellt).toBe(20_000 * KR);
    expect(ex.ruta5_individuellt).toBe(80_000 * KR);
  });
});
