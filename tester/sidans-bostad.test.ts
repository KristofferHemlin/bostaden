import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Två flikar med varsin bostad: den aktiva bostaden ligger på användaren, så
// en flik som laddats för den ena får aldrig spara på den andra
// (docs/design.md, "Att äga flera bostäder", 2027-01-01). Åtgärderna räknas
// upp ur koden, inte ur en lista som hålls för hand.

const h = vi.hoisted(() => ({ update: vi.fn(), updateMany: vi.fn(async () => ({ count: 1 })) }));
vi.mock("@/lib/prisma", () => ({ prisma: { bostad: { update: h.update, updateMany: h.updateMany } } }));
vi.mock("@/lib/session", () => ({
  kravBostad: async () => ({ bostadId: "aktiv", anvandareId: "a", agarandel: 100 }),
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: () => {},
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
  usePathname: () => "/",
}));

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { sparaForsaljningspriset } from "@/app/export/deklaration-actions";
import { BostadsvalProvider } from "@/components/bostadsval-kontext";
import { BorjaForslaget } from "@/app/export/forslag/borja";
import { lasDesign, lydelseITabellrad } from "./_designtabell";

/** Varje åtgärd som skriver på den aktiva bostaden men inte frågar vilken
 *  bostad sidan visade, med skälet. */
const UNDANTAG: Record<string, string> = {
  skapaProjekt: "nås bara från laggIHog, som kräver kvitton i den aktiva bostaden",
  laggIHog: "kvittonas id måste höra till den aktiva bostaden",
  raknaInteMedKvittona: "kvittonas id måste höra till den aktiva bostaden",
  redigeraProjekt: "projektets id måste höra till den aktiva bostaden",
  sparaVadOchVar: "projektets id måste höra till den aktiva bostaden",
  lyftUtKvitto: "projektets id måste höra till den aktiva bostaden",
  andraSammaDel: "projektets id måste höra till den aktiva bostaden",
  laggTillKvitton: "projektets id måste höra till den aktiva bostaden",
  redigeraKostnad: "kvittots id måste höra till den aktiva bostaden",
  delaUppKostnad: "kvittots id måste höra till den aktiva bostaden",
  taBortKostnad: "kvittots id måste höra till den aktiva bostaden",
  taBortUtkastRad: "kvittots id måste höra till den aktiva bostaden",
  taBortBilagaAction: "bilagan följer sitt eget medlemskap",
  bytBostad: "byter den aktiva bostaden",
  sparaSkickVidDelforsaljning: "delförsäljningens och projektets id måste höra till den aktiva bostaden",
  sparaDelforsaljningensDatumOchPris: "delförsäljningens id måste höra till den aktiva bostaden",
  skapaBilagepaket: "nås inte, flaggan är av",
  sparaSkickForsaljning: "projektets id måste höra till den aktiva bostaden",
  taBortBostad: "formuläret skickar bostadens id",
};

function atgarder(): { namn: string; kropp: string; fil: string }[] {
  const app = join(process.cwd(), "src", "app");
  const filer = readdirSync(app, { recursive: true, encoding: "utf8" }).filter((f) => /actions\.ts$/.test(f));
  const ut = filer.flatMap((f) =>
    readFileSync(join(app, f), "utf8")
      .split(/^(?=export async function )/m)
      .slice(1)
      .map((kropp) => ({
        namn: /^export async function (\w+)/.exec(kropp)![1],
        kropp,
        fil: relative(app, join(app, f)).split(sep).join("/"),
      })),
  );
  return ut.filter((a) => /kravBostad\(\)/.test(a.kropp) && /formData: FormData/.test(a.kropp));
}

describe("en gammal flik sparar aldrig på en annan bostad", () => {
  beforeEach(() => vi.clearAllMocks());

  it("varje åtgärd jämför sidans bostad, eller har ett skäl", () => {
    const alla = atgarder();
    expect(alla.length).toBeGreaterThan(20);
    expect(alla.filter((a) => !/bytBostadFel\(formData, bostadId\)/.test(a.kropp) && !(a.namn in UNDANTAG)).map((a) => `${a.fil}: ${a.namn}`)).toEqual([]);
    expect(Object.keys(UNDANTAG).filter((n) => !alla.some((a) => a.namn === n))).toEqual([]);
  });

  it("priset avvisas när sidan visade en annan bostad, och sparas när den visade den aktiva", async () => {
    const fd = (bostad: string) => {
      const f = new FormData();
      f.set("sidans_bostad", bostad);
      f.set("forsaljningspris", "3 000 000");
      return f;
    };
    const vantat = lydelseITabellrad(lasDesign(), "Fel, bostaden är bytt i en annan flik").replace(/^\*"|"\*$/g, "");
    expect(await sparaForsaljningspriset({}, fd("annan"))).toEqual({ fel: vantat });
    expect(h.updateMany).not.toHaveBeenCalled();
    expect(await sparaForsaljningspriset({}, fd("aktiv"))).toEqual({ sparat: true });
    expect(h.updateMany).toHaveBeenCalledTimes(1);
  });

  it("formuläret bär bostaden sidan laddades för", () => {
    const html = renderToStaticMarkup(
      createElement(BostadsvalProvider, {
        varde: { aktivId: "b1", bostader: [] },
        children: createElement(BorjaForslaget, { forsaljning: "slut" } as never),
      }),
    );
    expect(html).toContain('<input type="hidden" name="sidans_bostad" value="b1"/>');
  });

  it("varje fil som anropar en sådan åtgärd har fältet i sina formulär", () => {
    const med = new Set(atgarder().filter((a) => /bytBostadFel\(/.test(a.kropp)).map((a) => a.namn));
    const src = join(process.cwd(), "src");
    const saknar = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".tsx"))
      .filter((f) => {
        const t = readFileSync(join(src, f), "utf8");
        const anropar = [...t.matchAll(/import \{([^}]*)\} from "[^"]*actions"/g)].some((m) => m[1].split(",").some((n) => med.has(n.trim())));
        const formular = (t.match(/<\/form>/g) ?? []).length;
        // En fil som bygger sin FormData sjalv provas i nasta prov.
        return anropar && formular > 0 && !/new FormData\(\)/.test(t) && (t.match(/<SidansBostad \/>/g) ?? []).length < formular;
      });
    expect(saknar).toEqual([]);
  });

  // Bidragssvaret byggde sin FormData själv, så fältet i formuläret nådde
  // aldrig servern, och svaret hamnade på den andra bostaden (funnet på
  // kvittobo.com 2027-01-01).
  it("varje fil som själv bygger det den skickar sätter bostaden där, eller har ett skäl", () => {
    const UTAN: Record<string, string> = {
      "app/inbjudan/inbjudningsark.tsx": "inbjudans id måste höra till den aktiva bostaden",
      "app/registrera/flode.tsx": "registrerar en ny bostad",
      "app/hogar/actions.ts": "körs på servern, för kvitton i den aktiva bostaden",
    };
    const src = join(process.cwd(), "src");
    const egna = readdirSync(src, { recursive: true, encoding: "utf8" })
      .map((f) => f.split(sep).join("/"))
      .filter((f) => /\.tsx?$/.test(f) && /new FormData\(\)/.test(readFileSync(join(src, f), "utf8")));
    expect(egna).toContain("app/export/bidrag-svar.tsx");
    expect(egna.filter((f) => !(f in UTAN) && !/\.set\(SIDANS_BOSTAD, /.test(readFileSync(join(src, f), "utf8")))).toEqual([]);
    expect(Object.keys(UTAN).filter((f) => !egna.includes(f))).toEqual([]);
  });
});
