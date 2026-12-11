import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// docs/design.md, Typografi: "Ett beloppsfält formaterar löpande". Det gör
// BeloppFalt. Ett fält med inputMode="decimal" som inte är BeloppFalt är
// därför antingen inget belopp eller ett belopp som inte formateras – och det
// senare hittade Kristoffer 2026-12-11 på fem ställen, i fält som byggts efter
// regeln. Uppräkningen görs ur koden (CLAUDE.md, "En lista som ska vara
// komplett får inte hållas för hand"), och varje undantag bär sitt skäl.
//
// Brytningen: ett nytt <input inputMode="decimal"> i en komponent fäller provet
// med fil och rad.

const ROT = join(__dirname, "..", "src");

const UNDANTAG: Record<string, string> = {
  "src/components/belopp-falt.tsx": "själva beloppsfältet",
  "src/components/agarandel-falt.tsx": "en procentsats, inget belopp",
  "src/app/installningar/kort.tsx#storlek": "boarea i kvadratmeter, inget belopp",
  "src/app/kostnad/[id]/dela/form.tsx#andel": "andel i procent, inget belopp",
  "src/app/export/paket/flode.tsx#agarandel": "en procentsats, inget belopp",
};

function filer(katalog: string): string[] {
  return readdirSync(katalog).flatMap((namn) => {
    const sokvag = join(katalog, namn);
    if (statSync(sokvag).isDirectory()) return filer(sokvag);
    return sokvag.endsWith(".tsx") ? [sokvag] : [];
  });
}

/** Varje inputMode="decimal" med filen, raden och namnet på fältet om det finns. */
function decimalfalt(): { nyckel: string; fil: string; rad: number }[] {
  const traffar: { nyckel: string; fil: string; rad: number }[] = [];
  for (const sokvag of filer(ROT)) {
    const fil = relative(join(ROT, ".."), sokvag);
    const rader = readFileSync(sokvag, "utf8").split("\n");
    rader.forEach((text, i) => {
      if (!text.includes('inputMode="decimal"')) return;
      // Namnet står i samma element: sök några rader bakåt och framåt.
      const omgivning = rader.slice(Math.max(0, i - 6), i + 6).join("\n");
      const namn = /name="([^"]+)"/.exec(omgivning)?.[1];
      const andel = /value=\{r\.andel\}/.test(omgivning) ? "andel" : undefined;
      const falt = namn ?? andel;
      traffar.push({ nyckel: falt ? `${fil}#${falt}` : fil, fil, rad: i + 1 });
    });
  }
  return traffar;
}

describe("varje decimalfält är ett BeloppFalt eller ett skrivet undantag", () => {
  it("uppräkningen hittar fält, annars prövar den ingenting", () => {
    expect(decimalfalt().length).toBeGreaterThanOrEqual(Object.keys(UNDANTAG).length);
  });

  it("inget decimalfält står utanför undantagen", () => {
    const utanfor = decimalfalt()
      .filter((t) => !(t.nyckel in UNDANTAG) && !(t.fil in UNDANTAG))
      .map((t) => `${t.fil}:${t.rad} (${t.nyckel})`);
    expect(utanfor, "använd BeloppFalt för ett belopp, eller skriv undantaget med skäl").toEqual([]);
  });

  it("varje undantag finns kvar i koden", () => {
    const funna = new Set(decimalfalt().flatMap((t) => [t.nyckel, t.fil]));
    expect(Object.keys(UNDANTAG).filter((u) => !funna.has(u))).toEqual([]);
  });
});
