import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it, vi } from "vitest";

// Fliken Underlag är markerad på varje sida om försäljningen: underlaget,
// deklarationsförslaget, försäljningsuppgifterna och sorteringen. Den finns
// bara när något är sålt i den öppna bostaden (Kristoffer 2026-12-31); till
// dess hette den Deklaration och fanns alltid. Sidorna räknas upp ur src/app,
// inte ur en lista som hålls för hand (CLAUDE.md, "En lista som ska vara
// komplett får inte hållas för hand"). Provet renderar menyn med sidans adress
// och läser aria-current, som är det som bär markeringen tillsammans med ytan.

const h = vi.hoisted(() => ({ sokvag: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => h.sokvag }));

import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { BostadsvalProvider } from "@/components/bostadsvaxlare";
import { Toppnavigering } from "@/components/toppnavigering";

const APP = join(process.cwd(), "src", "app");

/** Adresserna till varje page.tsx under katalogen, med [param] ifyllt. */
function sidor(katalog: string): string[] {
  const ut: string[] = [];
  const ga = (k: string) => {
    for (const namn of readdirSync(k)) {
      const v = join(k, namn);
      if (statSync(v).isDirectory()) ga(v);
      else if (namn === "page.tsx") {
        const rel = relative(APP, k).split(sep).join("/");
        ut.push(`/${rel}`.replace(/\[[^\]]+\]/g, "x0000000-0000-4000-8000-000000000001"));
      }
    }
  };
  ga(join(APP, katalog));
  if (ut.length === 0) throw new Error(`inga sidor under src/app/${katalog}`);
  return ut.sort();
}

const SALD = { id: "s", namn: "Storgatan 1", upplatelseform: "bostadsratt" as const, saldDatum: "2026-05-02", harForsaljning: true };
const OSALD = { id: "o", namn: "Lillgatan 2", upplatelseform: "bostadsratt" as const, saldDatum: null, harForsaljning: false };

/** Flikarna i menyn när `aktiv` är den öppna bostaden av de två. */
function flikar(sokvag: string, aktiv: "s" | "o"): { text: string; vald: boolean }[] {
  h.sokvag = sokvag;
  const html = renderToStaticMarkup(
    createElement(BostadsvalProvider, {
      varde: { aktivId: aktiv, bostader: [SALD, OSALD] },
      children: createElement(Toppnavigering),
    }),
  );
  const ut = [...html.matchAll(/<a([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({
    text: m[2].replace(/<[^>]+>/g, "").trim(),
    vald: /aria-current="page"/.test(m[1]),
  }));
  if (ut.length === 0) throw new Error("menyn har inga flikar");
  return ut;
}
const aktivaFlikar = (sokvag: string) => flikar(sokvag, "s").filter((f) => f.vald).map((f) => f.text);

describe("fliken Underlag på försäljningens sidor", () => {
  const underlagssidor = [...sidor("export"), ...sidor("forsaljning"), ...sidor("hogar")];

  it("uppräkningen hittar sidorna vi vet om", () => {
    for (const s of ["/export", "/export/forsaljning", "/export/forsaljning/kvitton", "/forsaljning", "/hogar", "/hogar/valj", "/hogar/svara"]) {
      expect(underlagssidor).toContain(s);
    }
    for (const rot of ["/export/svara/", "/export/underlag/", "/export/forslag/"]) {
      expect(underlagssidor.some((s) => s.startsWith(rot)), rot).toBe(true);
    }
  });

  it.each(underlagssidor)("%s markerar Underlag och ingen annan flik", (sokvag) => {
    expect(aktivaFlikar(sokvag)).toEqual(["Underlag"]);
  });

  it.each([
    ["/", "Översikt"],
    ["/kostnad", "Kvitton"],
    ["/kostnad/x0000000-0000-4000-8000-000000000001", "Kvitton"],
    ["/projekt/c0000000-0000-4000-8000-000000000001", "Kvitton"],
  ])("%s markerar %s, inte Underlag", (sokvag, flik) => {
    expect(aktivaFlikar(sokvag)).toEqual([flik]);
  });

  it("en adress som bara börjar likadant hör inte till fliken", () => {
    expect(aktivaFlikar("/exportera")).toEqual([]);
    expect(aktivaFlikar("/forsaljningar")).toEqual([]);
    expect(aktivaFlikar("/hogarna")).toEqual([]);
  });
});

// Kristoffer 2026-12-31: den som äger två lägenheter och har sålt den ena ser
// tre flikar i den och två i den andra.
describe("flikarna följer den öppna bostaden", () => {
  it.each(["/", "/kostnad", "/installningar"])("%s: tre flikar i den sålda, två i den osålda", (sokvag) => {
    expect(flikar(sokvag, "s").map((f) => f.text)).toEqual(["Översikt", "Kvitton", "Underlag"]);
    expect(flikar(sokvag, "o").map((f) => f.text)).toEqual(["Översikt", "Kvitton"]);
  });
});
