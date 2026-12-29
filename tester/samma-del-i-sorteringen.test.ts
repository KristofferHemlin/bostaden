import { beforeEach, describe, expect, it, vi } from "vitest";
import { REGELPARAMETRAR } from "./_hjalp";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

// Frågan om samma del i sorteringen (CLAUDE.md, "Samma byggnadsdel reparerad
// två gånger", och docs/design.md, "Frågan om samma del i sorteringen",
// beslutat av Kristoffer 2026-12-29). Texterna läses ur design.md inne i
// varje prov. Sparandet provas mot den falska databasen med samma funktioner
// som skapaProjekt anropar.

const h = await vi.hoisted(async () => {
  const { skapaFalskDatabas } = await import("./_falsk-databas");
  return { db: skapaFalskDatabas() };
});

vi.mock("@/lib/prisma", () => ({ prisma: h.db.klient }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/session", () => ({
  kravBostad: vi.fn(async () => ({ anvandareId: "a0000000-0000-4000-8000-000000000001", bostadId: "b0000000-0000-4000-8000-00000000000a" })),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (u: string) => { throw new Error(`NEXT_REDIRECT ${u}`); },
  notFound: () => { throw new Error("NEXT_NOT_FOUND"); },
}));
vi.mock("@/lib/feltrapportering", () => ({ rapporteraFel: vi.fn() }));

import {
  GJORT_FORUT,
  NYTT_ARBETE,
  SORTERING_DET_HAR,
  SORTERING_FRAGA,
  SORTERING_HJALP,
  SORTERING_LIKA,
  SORTERING_VALJ_HJALP,
  SORTERING_VALJ_RUBRIK,
  gjortForutVarde,
  sorteringensRad,
  type SorteringensArbete,
} from "@/doman/samma-del";
import {
  gjortForutFor,
  oppnaSammaDelIgen,
  sorteringensKandidater,
  sparaSammaDelISorteringen,
} from "@/lib/samma-del-sortering";
import type { Prisma } from "@prisma/client";
import { redigeraKostnad } from "@/app/kostnad/[id]/actions";

function lydelse(rad: string): string {
  const cell = lydelseITabellrad(lasDesign(), rad);
  const m = cell.match(/^\*"(.+)"\*/);
  if (!m) throw new Error(`tabellraden "${rad}" är inget citat: ${cell}`);
  return m[1];
}

const arbete = (id: string, namn: string, senast: string | null, merkostnad = false): SorteringensArbete => ({
  id, namn, senast, merkostnad,
});
const NYTT = arbete(NYTT_ARBETE, "Kökshuset 2025", "2025-06-01");
const KOKSFIRMAN = arbete("kf", "Köksfirman 2022", "2022-06-01");
const SNICKARN = arbete("sn", "Snickarn 2023", "2023-06-01");

describe("texterna i sorteringen är design.md:s", () => {
  it.each([
    ["Frågan", SORTERING_FRAGA],
    ["Hjälptexten", SORTERING_HJALP],
    ["Efter Ja, rubriken", SORTERING_VALJ_RUBRIK],
    ["Efter Ja, under rubriken", SORTERING_VALJ_HJALP],
    ["Raden, samma datum", SORTERING_LIKA],
    ["Sammanfattningen och arbetets sida, etiketten", GJORT_FORUT],
  ])("%s", (rad, text) => {
    // Hjälptexten står under en annan rubrik med samma namn längre upp, så
    // raden letas upp i avsnittet om sorteringen.
    const avsnitt = lasDesign().split("#### Frågan om samma del i sorteringen")[1];
    if (avsnitt === undefined) throw new Error("avsnittet om samma del i sorteringen finns inte i design.md");
    const cell = lydelseITabellrad(avsnitt, rad);
    expect(cell.match(/^\*"(.+?)"\*/)?.[1]).toBe(text);
  });

  it("det nya arbetet heter Det här arbetet i raden", () => {
    expect(lydelse("Raden, det nya arbetet är äldst, exempel").startsWith(`${SORTERING_DET_HAR} `)).toBe(true);
  });
});

describe("raden under listan", () => {
  it("det nya arbetet är senast", () => {
    expect(sorteringensRad({ nytt: NYTT, valda: [KOKSFIRMAN] })).toBe(lydelse("Raden, det nya arbetet är senast, exempel"));
  });

  it("flera", () => {
    expect(sorteringensRad({ nytt: NYTT, valda: [KOKSFIRMAN, SNICKARN] })).toBe(lydelse("Raden, flera, exempel"));
  });

  it("det äldre har en merkostnad", () => {
    expect(sorteringensRad({ nytt: NYTT, valda: [{ ...KOKSFIRMAN, merkostnad: true }] })).toBe(
      lydelse("Raden, det äldre har en merkostnad, exempel"),
    );
  });

  it("det nya arbetet är äldst", () => {
    const nytt = arbete(NYTT_ARBETE, "Köksfirman 2022", "2022-06-01");
    const senare = arbete("kh", "Kökshuset 2025", "2025-06-01");
    expect(sorteringensRad({ nytt, valda: [senare] })).toBe(lydelse("Raden, det nya arbetet är äldst, exempel"));
  });

  it("samma datum: ingen rad förrän hon valt, sedan det hon valt", () => {
    const lika = arbete("kf", "Köksfirman 2025", "2025-06-01");
    expect(sorteringensRad({ nytt: NYTT, valda: [lika] })).toBeNull();
    expect(sorteringensRad({ nytt: NYTT, valda: [lika], senast: NYTT_ARBETE })).toBe(
      "Köksfirman 2025 räknas då inte. Bara det här arbetet räknas.",
    );
  });

  it("ett arbete utan datum: hon väljer", () => {
    expect(sorteringensRad({ nytt: NYTT, valda: [arbete("kf", "Köksfirman", null)] })).toBeNull();
  });
});

describe("värdet i raden Gjort förut", () => {
  const ingen = { markerad: false, merkostnad: false, ersattAr: null, ersatter: [], nej: false };
  it.each([
    ["Värdet på det senare arbetet, exempel", { ...ingen, ersatter: ["Köksfirman 2022"] }],
    ["Värdet på det äldre arbetet, exempel", { ...ingen, markerad: true, ersattAr: 2025 }],
    ["Värdet på det äldre, med merkostnad, exempel", { ...ingen, markerad: true, merkostnad: true, ersattAr: 2025 }],
    ["Värdet när det senare arbetet är borttaget", { ...ingen, markerad: true }],
    ["Värdet vid Nej", { ...ingen, nej: true }],
  ])("%s", (rad, p) => {
    expect(gjortForutVarde(p)).toBe(lydelse(rad));
  });

  it("obesvarad: ingen rad", () => {
    expect(gjortForutVarde(ingen)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Sparandet, mot den falska databasen.

const LYDIA = "a0000000-0000-4000-8000-000000000001";
const JOCKE = "a0000000-0000-4000-8000-000000000002";
const X = "b0000000-0000-4000-8000-00000000000a";
const KF = "c0000000-0000-4000-8000-000000000001"; // Köksfirman 2022
const KH = "c0000000-0000-4000-8000-000000000002"; // Kökshuset 2025, det nya
const datum = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const tx = () => h.db.klient as unknown as Prisma.TransactionClient;

function arbetet(id: string, namn: string, dag: string, over: Record<string, unknown> = {}) {
  h.db.lagg("projekt", {
    id, bostad_id: X, namn, ar: Number(dag.slice(0, 4)), atgardstyp: "utbytt", battre_kvalitet: false,
    skick_forvarv: 1, ...over,
  });
  const k = h.db.lagg("kostnad", {
    bostad_id: X, leverantor: namn, totalbelopp: 10_000_000, dokumentdatum: datum(dag), betaldatum: datum(dag),
  });
  const rad = h.db.lagg("kostnadsrad", { kostnad_id: k.id, artikel: "Kök", belopp: 10_000_000 });
  h.db.lagg("radfordelning", { kostnadsrad_id: rad.id, projekt_id: id, andel: 1 });
  return k.id as string;
}

let kvittoKF = "";
beforeEach(() => {
  h.db.nollstall();
  for (const r of REGELPARAMETRAR) h.db.lagg("regelparameter", { ...r, giltig_fran: datum(r.giltig_fran), giltig_till: null });
  h.db.lagg("anvandare", { id: LYDIA, epost: "lydia@exempel.se" });
  h.db.lagg("bostad", {
    id: X, adress: "Storgatan 1", upplatelseform: "fastighet", inkopsdatum: datum("2022-01-01"),
    nybyggd_vid_forvarv: false, forsta_agare: false,
  });
  h.db.lagg("medlemskap", { anvandare_id: LYDIA, bostad_id: X, agarandel: 100, bekraftad_andel: 100 });
  kvittoKF = arbetet(KF, "Köksfirman", "2022-06-01");
  arbetet(KH, "Kökshuset", "2025-06-01");
});

const projekt = (id: string) => h.db.tabell("projekt").find((p) => p.id === id)!;
const svaretFor = (vem: string) =>
  h.db.tabell("medlemskap").find((m) => m.anvandare_id === vem)!.samma_del_besvarad_for as string[];
const spara = (svar: "ja" | "nej", valda: string[] = [], senast: string | null = null, anvandareId = LYDIA) =>
  sparaSammaDelISorteringen(tx(), {
    bostadId: X, anvandareId, projektId: KH, nyttNamn: "Kökshuset 2025", svar: { svar, valda, senast },
  });

function jockeKopteIn() {
  h.db.tabell("medlemskap")[0].agarandel = 50;
  h.db.lagg("anvandare", { id: JOCKE, epost: "jocke@exempel.se" });
  h.db.lagg("medlemskap", { anvandare_id: JOCKE, bostad_id: X, agarandel: 50, bekraftad_andel: 50 });
  h.db.lagg("agarperiod", { bostad_id: X, anvandare_id: LYDIA, fran: datum("2022-01-01"), andel: 100, forvarvssatt: "samma_dag" });
  h.db.lagg("agarperiod", { bostad_id: X, anvandare_id: LYDIA, fran: datum("2024-01-01"), andel: 50, forvarvssatt: "salde_del" });
  h.db.lagg("agarperiod", {
    bostad_id: X, anvandare_id: JOCKE, fran: datum("2024-01-01"), andel: 50, forvarvssatt: "kop", inkopspris: 150_000_000n,
  });
}

describe("sparandet i sorteringen", () => {
  it("kandidaterna är hennes andra arbeten med kvittonas år", async () => {
    const k = await sorteringensKandidater(X, LYDIA, { utom: KH });
    expect(k.map((x) => [x.id, x.namn, x.senast])).toEqual([[KF, "Köksfirman 2022", "2022-06-01"]]);
  });

  it("ja med Köksfirman: Köksfirman markeras, länkad till Kökshuset, och svaret är hennes", async () => {
    expect(await spara("ja", [KF])).toBeNull();
    expect(projekt(KF).tidigare_gang_samma_del).toBe(true);
    expect(projekt(KF).gjordes_om_i).toBe(KH);
    expect(projekt(KH).tidigare_gang_samma_del ?? null).toBeNull();
    expect([...svaretFor(LYDIA)].sort()).toEqual([KF, KH].sort());
  });

  it("nej: ingen markering, och svaret är hennes", async () => {
    expect(await spara("nej")).toBeNull();
    expect(projekt(KF).tidigare_gang_samma_del ?? null).toBeNull();
    expect([...svaretFor(LYDIA)].sort()).toEqual([KF, KH].sort());
  });

  it("ja utan val avvisas, och inget sparas", async () => {
    expect(await spara("ja", [])).toEqual({ fel: "Välj det arbete som gällde samma sak, eller svara nej." });
    expect(svaretFor(LYDIA)).toEqual([]);
  });

  it("samma datum: avvisas utan val, och det hon väljer avgör", async () => {
    const kvitto = h.db.tabell("kostnad").find((k) => k.id === kvittoKF)!;
    kvitto.dokumentdatum = datum("2025-06-01");
    kvitto.betaldatum = datum("2025-06-01");
    expect(await spara("ja", [KF])).toEqual({ fel: "Välj vilket arbete som gjordes senast." });
    expect(await spara("ja", [KF], KF)).toBeNull();
    expect(projekt(KH).tidigare_gang_samma_del).toBe(true);
    expect(projekt(KH).gjordes_om_i).toBe(KF);
    expect(projekt(KF).tidigare_gang_samma_del ?? null).toBeNull();
  });

  it("raden Gjort förut på båda arbetena", async () => {
    await spara("ja", [KF]);
    expect(await gjortForutFor(X, LYDIA, projekt(KF) as never)).toBe("Gjordes om 2025 – räknas inte");
    expect(await gjortForutFor(X, LYDIA, projekt(KH) as never)).toBe("Ersätter Köksfirman 2022");
  });

  it("raden vid nej, och ingen rad innan hon svarat", async () => {
    expect(await gjortForutFor(X, LYDIA, projekt(KF) as never)).toBeNull();
    await spara("nej");
    expect(await gjortForutFor(X, LYDIA, projekt(KF) as never)).toBe("Nej");
  });

  it("Jocke sorterar Kökshuset och får ingen fråga: Köksfirman 2022 är från före hans köp", async () => {
    jockeKopteIn();
    expect(await sorteringensKandidater(X, JOCKE, { utom: KH })).toEqual([]);
    expect(await sorteringensKandidater(X, LYDIA, { utom: KH })).toHaveLength(1);
  });
});

describe("svaret öppnas igen när ordningen kan ha vänt", () => {
  it("ett kvittos datum ändras i ett arbete hon svarat för, med en markering: svaret öppnas", async () => {
    await spara("ja", [KF]);
    await oppnaSammaDelIgen(h.db.klient as never, X, [KF]);
    expect(svaretFor(LYDIA)).toEqual([KH]);
    // Markeringen står kvar ifylld.
    expect(projekt(KF).tidigare_gang_samma_del).toBe(true);
  });

  it("utan markering öppnas inget", async () => {
    await spara("nej");
    await oppnaSammaDelIgen(h.db.klient as never, X, [KF]);
    expect([...svaretFor(LYDIA)].sort()).toEqual([KF, KH].sort());
  });

  it("ett arbete hon inte svarat för öppnar inget", async () => {
    await spara("ja", [KF]);
    await oppnaSammaDelIgen(h.db.klient as never, X, ["c0000000-0000-4000-8000-0000000000ff"]);
    expect([...svaretFor(LYDIA)].sort()).toEqual([KF, KH].sort());
  });
});

// Vägen in: kvittots sida, där datumet ändras (src/app/kostnad/[id]/actions.ts).
describe("ändringen på kvittots sida öppnar svaret", () => {
  async function andraKvittot(dokumentdatum: string) {
    const f = new FormData();
    f.set("kostnad_id", kvittoKF);
    f.set("leverantor", "Köksfirman");
    f.set("totalbelopp", "100 000,00");
    f.set("dokumentdatum", dokumentdatum);
    f.set("projekt_id", KF);
    try {
      const svar = await redigeraKostnad({}, f);
      expect(svar, "förutsättningen: ändringen sparades").not.toHaveProperty("fel");
    } catch (e) {
      if (!String(e).includes("NEXT_REDIRECT")) throw e;
    }
  }

  it("ett nytt datum på Köksfirmans kvitto: svaret öppnas för Köksfirman", async () => {
    await spara("ja", [KF]);
    await andraKvittot("2026-02-01");
    expect(svaretFor(LYDIA)).toEqual([KH]);
  });

  it("samma datum: svaret står kvar", async () => {
    await spara("ja", [KF]);
    await andraKvittot("2022-06-01");
    expect([...svaretFor(LYDIA)].sort()).toEqual([KF, KH].sort());
  });
});
