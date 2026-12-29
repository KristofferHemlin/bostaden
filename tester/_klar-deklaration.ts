// Gor en bostad i den falska databasen klar att deklarera: sald, och varje
// obligatorisk fraga besvarad (CLAUDE.md, "Deklarationerna"). For prov av
// underlaget bakom en klar deklaration – raderna, Återstår, Förs till – som
// fore 2026-12-03 kordes mot en osald bostad.
//
// Svaren valjs sa att inga tal andras av dem: skicket vid forsaljningen satts
// lika med skicket fore arbetet, sa att skickfaktorn ar noll som nar fragan
// var obesvarad, och forsaljningsutgifterna och kopkostnaderna ar 0 kr. Bara de falt som ar null
// fylls i; det ett prov redan satt star kvar – utom bekraftelsen av andelen,
// som foljer andelen.

import type { skapaFalskDatabas } from "./_falsk-databas";

type Db = ReturnType<typeof skapaFalskDatabas>;

const dag = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

/**
 * Utan bostadId: den enda bostaden i databasen – stannar om de ar fler.
 * Med `andelar: false` lamnas varje obesvarad andel obesvarad, for prov av
 * just det laget; en angiven andel bekraftas anda. Med `sammaDel: false`
 * lamnas fragan om samma del av bostaden som den ar. Med `kvitton: false`
 * lamnas kvittona utan projekt, belopp eller betaldatum obesvarade.
 */
export async function gorDeklarationenKlar(
  db: Db,
  bostadId?: string,
  {
    forsaljningsdatum = "2026-12-01",
    andelar = true,
    sammaDel = true,
    kvitton = true,
    skickKop = true,
  }: { forsaljningsdatum?: string; andelar?: boolean; sammaDel?: boolean; kvitton?: boolean; skickKop?: boolean } = {},
): Promise<void> {
  const alla = db.tabell("bostad");
  if (bostadId === undefined && alla.length !== 1) {
    throw new Error(`gorDeklarationenKlar: ${alla.length} bostäder i databasen, ange vilken`);
  }
  const bostad = bostadId === undefined ? alla[0] : alla.find((b) => b.id === bostadId);
  if (!bostad) throw new Error(`gorDeklarationenKlar: bostaden ${bostadId} finns inte`);
  const id = bostad.id;
  bostad.forsaljningsdatum ??= dag(forsaljningsdatum);
  bostad.forsaljningspris ??= 300_000_000n;
  bostad.forsaljningsutgifter ??= 0n;
  bostad.kopeskilling ??= 200_000_000n;
  bostad.kopkostnader ??= 0n;
  bostad.nybyggd_vid_forvarv ??= false;
  bostad.ombildning_fran_hyresratt ??= false;

  // Kopkostnaderna for den som kopt in sig (CLAUDE.md, "Köpkostnaderna").
  for (const p of db.tabell("agarperiod").filter((p) => p.bostad_id === id && p.forvarvssatt === "kop")) {
    p.kopkostnader ??= 0n;
  }

  const medlemmar = db.tabell("medlemskap").filter((m) => m.bostad_id === id);
  for (const m of medlemmar) {
    if (andelar) m.agarandel ??= 100 / medlemmar.length;
    // Bekraftelsen foljer den aktuella andelen, sa att ett prov som andrar
    // andelen mellan tva renderingar inte far fragan tillbaka. Ett prov av
    // en obekraftad andel satter den efter anropet.
    if (medlemmar.length > 1 && m.agarandel != null) m.bekraftad_andel = m.agarandel;
  }

  for (const p of db.tabell("projekt").filter((p) => p.bostad_id === id && p.atgardstyp === "utbytt")) {
    p.skick_forsaljning ??= p.skick_forvarv ?? 0;
  }
  // Den som kopt in sig svarar om skicket nar hon kopte (CLAUDE.md, "Skicket
  // när var och en köpte", 2026-12-29). Saknas svaret far hon samma svar som
  // projektet har, sa att talen blir desamma som innan regeln fanns.
  const koparna = new Set(
    db.tabell("agarperiod").filter((p) => p.bostad_id === id && p.forvarvssatt === "kop").map((p) => p.anvandare_id as string),
  );
  for (const p of db.tabell("projekt").filter((p) => skickKop && p.bostad_id === id && p.atgardstyp === "utbytt")) {
    for (const anvandare of koparna) {
      const finns = db.tabell("skick_vid_kop").some((s) => s.projekt_id === p.id && s.anvandare_id === anvandare);
      if (!finns) db.lagg("skick_vid_kop", { projekt_id: p.id, anvandare_id: anvandare, skick: (p.skick_forvarv as number | null) ?? 0 });
    }
  }

  // Kvitton daterade efter forsaljningen (CLAUDE.md, "Försäljningsgränsen"):
  // ja, sa att de raknas som innan fragan fanns.
  const salt = bostad.forsaljningsdatum as Date;
  for (const k of db.tabell("kostnad").filter((k) => k.bostad_id === id)) {
    if (k.dokumentdatum && (k.dokumentdatum as Date) > salt) k.arbete_fore_forsaljning ??= true;
  }

  // Kvittona efter forsaljningen (CLAUDE.md, "Kvittona efter
  // försäljningen"): "Räkna inte med det", som ger samma tal som ett kvitto
  // utan projekt gav innan fragan fanns. Svaret satts pa varje kvitto som
  // inte har ett; for ett kvitto i ett projekt laser ingenting det.
  if (kvitton) {
    for (const k of db.tabell("kostnad").filter((k) => k.bostad_id === id && !k.arkiverad)) {
      k.raknas_inte_med ??= true;
    }
  }

  if (!sammaDel) return;
  const { hamtaSammaDelVy } = await import("@/lib/samma-del-vy");
  // Varje delagare svarar for de atgarder hon ser (CLAUDE.md, "Markeringen
  // är gemensam, svaret är var och ens").
  for (const m of medlemmar) {
    const vy = await hamtaSammaDelVy(id as string, m.anvandare_id as string);
    if (vy && vy.status !== "visas_inte" && vy.status !== "aktuell") {
      m.samma_del_besvarad_for = vy.kandidater.map((k) => k.id);
    }
  }
}
