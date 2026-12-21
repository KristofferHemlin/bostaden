import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it, vi } from "vitest";

// Fliken Deklaration är markerad på varje deklarationssida (Kristoffer
// 2026-12-17): forsaljningen, delforsaljningen, en-i-taget-frågorna och
// underlaget. Sidorna räknas upp ur src/app, inte ur en lista som hålls för
// hand (CLAUDE.md, "En lista som ska vara komplett får inte hållas för hand").
// Provet renderar menyn med sidans adress och läser aria-current, som är det
// som bär markeringen tillsammans med ytan.

const h = vi.hoisted(() => ({ sokvag: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => h.sokvag }));

import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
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

/** Texten på varje flik som är markerad som aktuell sida. */
function aktivaFlikar(sokvag: string): string[] {
  h.sokvag = sokvag;
  const html = renderToStaticMarkup(createElement(Toppnavigering));
  const flikar = [...html.matchAll(/<a([^>]*)>([\s\S]*?)<\/a>/g)];
  if (flikar.length !== 3) throw new Error(`menyn har ${flikar.length} flikar, inte 3`);
  return flikar.filter((m) => /aria-current="page"/.test(m[1])).map((m) => m[2].replace(/<[^>]+>/g, "").trim());
}

describe("fliken Deklaration på deklarationssidorna", () => {
  const deklarationssidor = [...sidor("export"), ...sidor("forsaljning")];

  it("uppräkningen hittar sidorna vi vet om", () => {
    for (const s of ["/export", "/export/forsaljning", "/export/forsaljning/kvitton", "/forsaljning"]) {
      expect(deklarationssidor).toContain(s);
    }
    expect(deklarationssidor.some((s) => s.startsWith("/export/svara/"))).toBe(true);
  });

  it.each(deklarationssidor)("%s markerar Deklaration och ingen annan flik", (sokvag) => {
    expect(aktivaFlikar(sokvag)).toEqual(["Deklaration"]);
  });

  it.each([
    ["/", "Översikt"],
    ["/kostnad", "Kvitton"],
    ["/kostnad/x0000000-0000-4000-8000-000000000001", "Kvitton"],
    // Fliken Högar togs bort 2026-12-21 (beslutat av Kristoffer):
    // sorteringen och en högs egen sida hör till fliken Kvitton.
    ["/hogar", "Kvitton"],
    ["/hogar/valj", "Kvitton"],
    ["/hogar/svara", "Kvitton"],
    ["/projekt/c0000000-0000-4000-8000-000000000001", "Kvitton"],
  ])("%s markerar %s, inte Deklaration", (sokvag, flik) => {
    expect(aktivaFlikar(sokvag)).toEqual([flik]);
  });

  it("en adress som bara börjar likadant är inte en deklarationssida", () => {
    expect(aktivaFlikar("/exportera")).toEqual([]);
    expect(aktivaFlikar("/forsaljningar")).toEqual([]);
  });
});
