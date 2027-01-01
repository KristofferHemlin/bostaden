import { describe, expect, it } from "vitest";
import * as T from "@/lib/deklaration-text";
import type { Kvittofraga } from "@/doman/deklarationer";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Lydelserna for kvittona efter forsaljningen (docs/design.md, "Kvittona
// efter försäljningen", 2026-12-16). Den vantade texten lases ur
// designfilen, inne i provet, aldrig ur koden.

const AVSNITT = "#### Kvittona efter försäljningen";

function avsnitt(): string {
  const design = lasDesign();
  const start = design.indexOf(AVSNITT);
  if (start < 0) throw new Error(`design.md saknar avsnittet ${AVSNITT}`);
  const slut = design.indexOf("\n#### ", start + AVSNITT.length);
  return design.slice(start, slut < 0 ? undefined : slut);
}

/** Forsta citerade texten i cellen. */
function citat(rad: string): string {
  const m = lydelseITabellrad(avsnitt(), rad).match(/^\*"(.+?)"\*/);
  if (!m) throw new Error(`raden "${rad}" i ${AVSNITT} har ingen citerad text`);
  return m[1];
}

const normal = (s: string) => s.replace(/[  ]/g, " ");

const fraga = (over: Partial<Kvittofraga>): Kvittofraga => ({
  id: "k",
  skal: "utan_hog",
  namn: "SNICKERI NORD AB",
  belopp: 5_028_750,
  datum: "2026-03-02",
  raknasInte: false,
  ...over,
});

describe("kvittofrågornas lydelser står i design.md och koden säger samma sak", () => {
  it.each([
    ["Hjälptext, utan projekt", T.KVITTOFRAGANS_HJALP.utan_hog],
    ["Hjälptext, utan belopp", T.KVITTOFRAGANS_HJALP.utan_belopp],
    ["Hjälptext, utan datum", T.KVITTOFRAGANS_HJALP.utan_datum],
    ["Hjälptext, projektet väntar", T.KVITTOFRAGANS_HJALP.vantar_pa_fragor],
    ["Hjälptext, svaret ska kontrolleras", T.KVITTOFRAGANS_HJALP.svara_igen],
    ["Valet", T.RAKNA_INTE_MED],
    ["Valets hjälptext", T.RAKNA_INTE_MED_HJALP],
    ["Svaret under frågan i checklistan", T.RAKNAS_INTE_MED],
    ["Kvittots rad i listorna, svarat Räkna inte med det", T.RAKNAS_INTE_MED],
    ["Projektet väntar på merkostnaden", T.PROJEKTET_VANTAR_PA_MERKOSTNADEN],
    ["Rubrik", T.VAD_GALLDE_KVITTOT],
    ["Primärknapp", T.LAGG_I_ETT_PROJEKT],
  ])("%s", (rad, kod) => {
    expect(normal(kod)).toBe(citat(rad));
  });

  it("frågans rad, med kvittots tal insatta", () => {
    const sätt = (mall: string, v: Record<string, string>) =>
      mall.replace(/\{(\w+|kvittot)\}/g, (_, n: string) => {
        if (!(n in v)) throw new Error(`okänd platshållare {${n}}`);
        return v[n];
      });
    const v = { kvittot: "SNICKERI NORD AB", belopp: "50 287,50 kr", datum: "2026-03-02", projekt: "Nytt golv" };
    expect(normal(T.kvittofragansText(fraga({})))).toBe(sätt(citat("Utan projekt"), v));
    expect(normal(T.kvittofragansText(fraga({ skal: "utan_belopp", belopp: null })))).toBe(
      sätt(citat("Utan belopp, eller ett utkast"), v),
    );
    expect(normal(T.kvittofragansText(fraga({ skal: "utan_datum" })))).toBe(sätt(citat("Utan datum"), v));
    expect(normal(T.kvittofragansText(fraga({ skal: "vantar_pa_fragor", namn: "Nytt golv" })))).toBe(
      sätt(citat("Projektet väntar på sina frågor"), v),
    );
    expect(normal(T.kvittofragansText(fraga({ skal: "svara_igen", namn: "Nytt golv" })))).toBe(
      sätt(citat("Svaret ska kontrolleras"), v),
    );
  });

  it("kvittots sida: märket och texterna efter svaret", () => {
    const text = avsnitt();
    expect(text).toContain(`*"${T.HOR_INTE_TILL_NAGOT_PROJEKT}"*`);
    expect(text).toContain(`*"${T.RAKNA_MED_DET_IGEN}"*`);
    expect(text).toContain(`*"+ ${T.ETT_NYTT_PROJEKT}"*`);
    expect(text).toContain(`*${T.FYLL_I_KVITTOT}*`);
    expect(text).toContain(`*${T.SVARA_PA_PROJEKTETS_FRAGOR}*`);
    expect(text).toContain(`*${T.KONTROLLERA_SVARET}*`);
  });
});
