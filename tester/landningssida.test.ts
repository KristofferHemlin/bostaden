// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Landningssida } from "@/app/landningssida";
import { jsonForSkript } from "@/lib/landningssida-schema";
import { GUIDER } from "@/innehall/guider";
import { arBaraForUtloggade, arOskyddadSokvag } from "@/lib/oskyddade-sokvagar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("oskyddade sokvagar", () => {
  it("slapper igenom / utan session", () => {
    expect(arOskyddadSokvag("/")).toBe(true);
  });

  it("slapper inte igenom appens sidor bara for att / ar oskyddad", () => {
    for (const s of ["/kostnad", "/kostnad/nytt", "/projekt", "/export", "/installningar"]) {
      expect(arOskyddadSokvag(s)).toBe(false);
    }
  });

  it("inloggning och registrering ar fortsatt oskyddade", () => {
    expect(arOskyddadSokvag("/login")).toBe(true);
    expect(arOskyddadSokvag("/registrera")).toBe(true);
    expect(arOskyddadSokvag("/auth/callback")).toBe(true);
  });

  it("losenordsaterstallningen ar oskyddad – den som glomt losenordet har ingen session", () => {
    expect(arOskyddadSokvag("/losenord/glomt")).toBe(true);
    expect(arOskyddadSokvag("/losenord/nytt")).toBe(true);
  });
});

// Landningssidan (docs/design.md, "Landningssidan" till och med "Landningssidans
// luft"), ombyggd 2026-12-12. Det vantade lases ur design.md, inte ur
// komponenten eller ur src/innehall/landningssida.ts: texten ar beslutad dar,
// och ett test som jamfor koden med sig sjalv kan inte falla.
//
// Allt provas i den renderade sidan, med elementens hela text. Elementen som
// bar en lydelse ar markta data-lydelse; ett data-lydelse="lista" ar en rad
// sma etiketter, som i design.md skrivs atskilda av " · ".

// Lases inne i testet, aldrig nar filen laddas: ett uppslag som kastar pa
// modulniva tar hela filen med sig (CLAUDE.md, Tester).
const designRader = () => readFileSync(join(process.cwd(), "docs", "design.md"), "utf-8").split("\n");

const normalisera = (t: string) => t.replace(/\s+/g, " ").trim();
const utanFet = (t: string) => t.replace(/\*\*/g, "");

/** Index for forsta raden som matchar – faller med namn om den saknas. */
function radIndex(rader: string[], efter: string | RegExp, fran = 0): number {
  const i = rader.findIndex((r, j) => j >= fran && (typeof efter === "string" ? r.startsWith(efter) : efter.test(r)));
  expect(i, `hittar inte "${efter}" i design.md`).toBeGreaterThanOrEqual(0);
  return i;
}

/** Raderna i det citatblock som borjar forst efter raden `efter`. */
function citat(efter: string | RegExp): string[] {
  const rader = designRader();
  let i = radIndex(rader, efter);
  while (i < rader.length && !rader[i].startsWith(">")) i++;
  const ut: string[] = [];
  for (; i < rader.length && rader[i].startsWith(">"); i++) ut.push(rader[i].replace(/^>\s?/, ""));
  expect(ut.length, `inget citat efter "${efter}" i design.md`).toBeGreaterThan(0);
  return ut;
}
/** Citatblockets stycken, ett per tom rad. */
const stycken = (rader: string[]) =>
  rader.join("\n").split(/\n\s*\n/).map((s) => normalisera(utanFet(s))).filter(Boolean);

const hjalten = () => stycken(citat("Texten ovanför vikningen är:"));
const knappOchPris = () => stycken(citat("Knappen och raden under den:"));
const bevisen = () => stycken(citat("Under prisraden tre rader"));
const klistret = () => stycken(citat("**Den klistrade knappen på telefon:**"));
const svaren = () =>
  citat("### De sju svaren")
    .join("\n")
    .split(/\n\s*\n/)
    .map((block) => {
      const [fraga, ...svar] = block.split("\n");
      return { fraga: normalisera(utanFet(fraga)), svar: normalisera(svar.join(" ")) };
    });

/** Avsnitten under "Vad som står under vikningen": rubriken och citatet som
 *  star direkt under den (tomt om avsnittet inte har nagot). */
function avsnitten(): { rubrik: string; lydelser: string[] }[] {
  const rader = designRader();
  const start = radIndex(rader, "### Vad som står under vikningen");
  const slut = radIndex(rader, /^### /, start + 1);
  const ut: { rubrik: string; lydelser: string[] }[] = [];
  for (let i = start; i < slut; i++) {
    const m = rader[i].match(/^\*\*\d\. (.+)\*\*$/);
    if (!m) continue;
    let j = i + 1;
    while (j < slut && rader[j].trim() === "") j++;
    const citatrader: string[] = [];
    for (; j < slut && rader[j].startsWith(">"); j++) citatrader.push(rader[j].replace(/^>\s?/, ""));
    ut.push({ rubrik: m[1], lydelser: citatrader.length ? stycken(citatrader) : [] });
  }
  return ut;
}

/** Menyns tre etiketter, ur raden i design.md som namnger dem. */
function menyn(): string[] {
  const rad = designRader().find((r) => r.includes("Menyn är tre ankarlänkar:"));
  expect(rad, "design.md saknar raden om menyns tre ankarlänkar").toBeDefined();
  const etiketter = [...rad!.split("Menyn är tre ankarlänkar:")[1].matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1]);
  expect(etiketter).toHaveLength(3);
  return etiketter;
}

/** Stycket "Vagen till guiderna" i design.md, till nasta rubrik. */
function vagenTillGuiderna(): string {
  const rader = designRader();
  const start = radIndex(rader, "### Vägen till guiderna");
  const slut = radIndex(rader, /^### /, start + 1);
  return rader.slice(start, slut).join("\n");
}

/** Lankarna under svaren, ur listan "Fragan → Lanken" i design.md. */
function guidelankarna(): { fraga: string; lank: string }[] {
  const ut = [...vagenTillGuiderna().matchAll(/^- \*([^*]+)\* → \*([^*]+)\*$/gm)].map((m) => ({ fraga: m[1], lank: m[2] }));
  expect(ut.length, "design.md: listan med länkar under svaren").toBeGreaterThan(0);
  return ut;
}

/** Bandens ytor i ordning, ur meningen "Ordningen är:" i design.md. */
function bandensYtor(): string[] {
  const rad = designRader().find((r) => r.startsWith("**Ordningen är:**"));
  expect(rad, "design.md saknar raden om bandens ordning").toBeDefined();
  const sats = rad!.replace("**Ordningen är:**", "").split(". Hjältedelen")[0];
  return sats.split(/, | och /).map((del) => {
    if (/upphöjd/.test(del)) return "upphojd";
    if (/bakgrunden/.test(del)) return "bas";
    if (/mörk/.test(del)) return "mork";
    throw new Error(`okänd yta i "${del}"`);
  });
}

function sida() {
  const html = renderToStaticMarkup(Landningssida());
  return { html, dok: new DOMParser().parseFromString(html, "text/html") };
}
const text = (el: Element | null | undefined) => normalisera(el?.textContent ?? "");

/** Det en lasare far av elementet: text utom det som ar dolt for upplasare. */
function lasbar(el: Element): string {
  if (el.getAttribute("data-lydelse") === "lista") return [...el.querySelectorAll("li")].map(lasbar).join(" · ");
  const delar: string[] = [];
  const ga = (n: Node) => {
    if (n.nodeType === 3) delar.push(n.textContent ?? "");
    else if (n.nodeType === 1 && (n as Element).getAttribute("aria-hidden") !== "true") n.childNodes.forEach(ga);
  };
  el.childNodes.forEach(ga);
  return normalisera(delar.join(""));
}

/** Lydelserna inom ett element, i dokumentordning. */
const lydelser = (el: Element) => [...el.querySelectorAll("[data-lydelse]")].map(lasbar);

/** Elementet med exakt den lasbara texten, forst i dokumentordning. */
function forsta(dok: Document, valjare: string, exakt: string): Element {
  const el = [...dok.querySelectorAll(valjare)].find((e) => lasbar(e) === exakt);
  expect(el, `${valjare} med texten "${exakt}"`).toBeTruthy();
  return el!;
}

const hjaltensKnapp = (dok: Document) => {
  const k = dok.querySelector("[data-hjaltens-knapp]");
  expect(k, "hjältens knapp").not.toBeNull();
  return k!;
};

/** Allt som star fore elementet: texten, och taggarna utanfor toppraden. */
function fore(dok: Document, mal: Element): { text: string; taggar: string[] } {
  const delar: string[] = [];
  const taggar: string[] = [];
  const vandrare = dok.createTreeWalker(dok.body, 0x1 | 0x4); // element och text
  for (let n = vandrare.nextNode(); n && n !== mal; n = vandrare.nextNode()) {
    if (n.nodeType === 1) {
      if (!(n as Element).closest("header")) taggar.push((n as Element).tagName.toLowerCase());
    } else if (!(n.parentElement?.tagName === "SCRIPT")) delar.push(n.textContent ?? "");
  }
  return { text: normalisera(delar.join(" ")), taggar };
}

const avsnittet = (dok: Document, rubrik: string) => forsta(dok, "h2", rubrik).closest("section")!;

describe("landningssidan – det som ligger ovanför knappen", () => {
  it("design.md gick att läsa: raden om vem sidan är för, rubriken och ingressen", () => {
    expect(hjalten()).toHaveLength(3);
    expect(hjalten()[1]).toBe("Det du gjort med bostaden sänker skatten när du säljer. Om kvittot finns kvar.");
  });

  it("mellan toppen och knappen står toppraden och hjälten, ordagrant – och ingenting annat", () => {
    const { dok } = sida();
    expect(fore(dok, hjaltensKnapp(dok)).text).toBe(
      normalisera(["Kvittobo", ...menyn(), "Guider", "Logga in", ...hjalten()].join(" ")),
    );
  });

  it("rubriken är sidans enda h1, ordagrant", () => {
    const { dok } = sida();
    const h1 = dok.querySelectorAll("h1");
    expect(h1).toHaveLength(1);
    expect(lasbar(h1[0])).toBe(hjalten()[1]);
  });

  it("ingen bild, ingen h2 och inget blankettnamn mellan toppraden och knappen", () => {
    const { dok } = sida();
    const { text: t, taggar } = fore(dok, hjaltensKnapp(dok));
    expect(taggar.filter((x) => ["img", "svg", "picture", "figure", "h2", "h3", "video"].includes(x))).toEqual([]);
    expect(t).not.toMatch(/K5|K6|SKV\s*2197/);
  });

  it("knappen heter som i design.md och går till registreringen", () => {
    const { dok } = sida();
    const knapp = hjaltensKnapp(dok);
    expect(lasbar(knapp)).toBe(knappOchPris()[0]);
    expect(knapp.getAttribute("href")).toBe("/registrera");
  });

  it("prisraden står direkt under knappen, med hela sin text", () => {
    const { dok } = sida();
    expect(lasbar(hjaltensKnapp(dok).nextElementSibling!)).toBe(knappOchPris()[1]);
  });

  it("de tre raderna med bockar under prisraden, ordagrant", () => {
    const { dok } = sida();
    const rader = [...dok.querySelectorAll("li[data-lydelse]")].filter((li) => !li.closest("section"));
    expect(rader.map(lasbar)).toEqual(bevisen());
  });

  it("Logga in är en knapp med kant i toppraden, aldrig orange", () => {
    const { dok } = sida();
    const lank = forsta(dok, "header a", "Logga in");
    expect(lank.getAttribute("href")).toBe("/login");
    expect(lank.className).not.toMatch(/bg-accent/);
    expect(lank.className).toMatch(/\bborder\b/);
    expect(lank.className).toMatch(/\brounded-full\b/);
  });
});

describe("landningssidan – under vikningen", () => {
  it("avsnitten i design.md:s ordning, ett h2 vardera", () => {
    const { dok } = sida();
    const h2 = [...dok.querySelectorAll("h2")].map(text);
    expect(avsnitten()).toHaveLength(8);
    expect(h2).toEqual(avsnitten().map((a) => a.rubrik));
  });

  it("varje avsnitts text ordagrant och i sin ordning, som i citatet under rubriken i design.md", () => {
    const { dok } = sida();
    const ivantan = avsnitten();
    expect(ivantan.filter((a) => a.lydelser.length > 0).length, "minst sex avsnitt har ett citat").toBeGreaterThanOrEqual(6);
    for (const a of ivantan) {
      expect({ avsnitt: a.rubrik, lydelser: lydelser(avsnittet(dok, a.rubrik)) }).toEqual({
        avsnitt: a.rubrik,
        lydelser: a.lydelser,
      });
    }
  });

  it("de sju frågorna fälls ut, är stängda och står ordagrant som i design.md", () => {
    const { dok } = sida();
    const fragor = [...dok.querySelectorAll("[data-fraga]")];
    expect(fragor.map((f) => f.tagName)).toEqual(Array(7).fill("DETAILS"));
    expect(fragor.filter((f) => f.hasAttribute("open"))).toEqual([]);
    const pasidan = fragor.map((f) => ({
      fraga: text(f.querySelector("summary h3")),
      svar: text(f.querySelector("[data-svar]")),
    }));
    expect(svaren()).toHaveLength(7);
    expect(pasidan).toEqual(svaren());
  });

  it("under tre svar står en länk till guiden, med texten i design.md, utanför svaret", () => {
    const { dok } = sida();
    const pasidan = [...dok.querySelectorAll("[data-fraga]")]
      .map((f) => ({ fraga: text(f.querySelector("summary h3")), lank: f.querySelector("[data-guidelank]") }))
      .filter((f) => f.lank)
      .map((f) => ({ fraga: f.fraga, lank: text(f.lank) }));
    expect(pasidan).toEqual(guidelankarna());
    for (const a of dok.querySelectorAll("[data-guidelank]")) {
      expect(a.getAttribute("href")).toMatch(/^\/guider\/[a-z-]+$/);
      expect(a.closest("[data-svar]"), "länken står utanför svaret").toBeNull();
    }
  });

  it("guidebandet: ett guidekort per guide, varje kort till sin guide, och Alla guider till listan", () => {
    const { dok } = sida();
    const band = avsnittet(dok, "Guider om avdrag vid bostadsförsäljning");
    const kort = [...band.querySelectorAll("[data-guidekort]")].map((k) => k.getAttribute("href"));
    expect(kort).toEqual(GUIDER.map((g) => g.sokvag));
    expect(forsta(dok, "a", "Alla guider").getAttribute("href")).toBe("/guider");
  });

  it("vem som står bakom: stycket i design.md står ordagrant i sitt avsnitt", () => {
    const { dok } = sida();
    const [stycket] = stycken(citat("### Vem står bakom"));
    expect(lydelser(avsnittet(dok, "Vem står bakom Kvittobo"))).toContain(stycket);
  });

  it("menyn: tre ankarlänkar med etiketterna i design.md, var och en till ett h2 som finns, och sist Guider", () => {
    const { dok } = sida();
    const alla = [...dok.querySelectorAll("nav a")];
    const lankar = alla.slice(0, -1);
    const sista = alla.at(-1)!;
    const toppraden = designRader().find((r) => r.startsWith("**Efter ankarlänkarna står länken *Guider***"));
    expect(toppraden, "design.md: raden om länken Guider efter ankarlänkarna").toBeDefined();
    expect(toppraden).toContain("till `/guider`");
    expect([text(sista), sista.getAttribute("href")]).toEqual(["Guider", "/guider"]);
    expect(lankar.map(text)).toEqual(menyn());
    for (const a of lankar) {
      const mal = a.getAttribute("href") ?? "";
      expect(mal, `${text(a)} ska vara en ankarlänk`).toMatch(/^#/);
      const avsnitt = dok.getElementById(mal.slice(1));
      expect(avsnitt, `${text(a)} pekar på ${mal}, som inte finns`).not.toBeNull();
      expect(avsnitt!.tagName).toBe("H2");
    }
  });

  it("varje orange knapp som syns för en läsare går till registreringen – fyra stycken", () => {
    const { dok } = sida();
    const orange = [...dok.querySelectorAll("*")].filter(
      (e) => /(^|\s)bg-accent(\s|$)/.test(e.getAttribute("class") ?? "") && !e.closest('[aria-hidden="true"]:not([data-klister])'),
    );
    expect(orange.map((e) => `${e.tagName} ${e.getAttribute("href")}`)).toEqual(Array(4).fill("A /registrera"));
  });

  it("lovar inte att avdraget kräver kvitto", () => {
    const { dok } = sida();
    expect(text(dok.body)).not.toMatch(/kräver att du kan visa|bara om du kan visa/);
  });

  it("sidfoten: guiderna, integritetspolicyn, villkoren och inloggningen, i design.md:s ordning", () => {
    const { dok } = sida();
    const fot = dok.querySelector("footer")!;
    const rad = designRader().find((r) => r.startsWith("**Sidfoten** står på sidans bakgrund:"));
    expect(rad, "design.md: raden om sidfoten").toBeDefined();
    const iDesign = [...rad!.split("till vänster, och")[1].split(" som understrukna")[0].matchAll(/\*([^*]+)\*/g)].map((m) => m[1]);
    expect([...fot.querySelectorAll("a")].map(text)).toEqual(iDesign);
    expect([...fot.querySelectorAll("a")].map((a) => [text(a), a.getAttribute("href")])).toEqual([
      ["Guider", "/guider"],
      ["Integritetspolicy", "/integritetspolicy"],
      ["Användarvillkor", "/villkor"],
      ["Logga in", "/login"],
    ]);
  });

  // Beslutat av Kristoffer 2026-12-12: att tjänsten drivs av en privatperson
  // står i integritetspolicyn och villkoren, inte någonstans på landningssidan.
  it("ingenstans på sidan står att en privatperson driver tjänsten", () => {
    const { dok } = sida();
    expect(dok.body.textContent).not.toMatch(/privatperson/i);
  });
});

// docs/design.md, "Telefonen i hjälten".
describe("telefonen i hjälten", () => {
  const telefon = (dok: Document) => {
    const t = dok.querySelector("[data-telefon]");
    expect(t, "telefonen").not.toBeNull();
    return t!;
  };

  it("är dold för uppläsare och ligger efter knappen", () => {
    const { dok } = sida();
    const t = telefon(dok);
    expect(t.getAttribute("aria-hidden")).toBe("true");
    expect(hjaltensKnapp(dok).compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("har appens egna etiketter – och de finns kvar i appens översikt", () => {
    const { dok } = sida();
    // Översiktens texter bor sedan 2026-12-13 också i dess komponenter
    // (src/components/oversikt/, bostadskortet bland dem).
    const mapp = join(process.cwd(), "src/components/oversikt");
    const oversikten = [
      readFileSync(join(process.cwd(), "src/app/page.tsx"), "utf-8"),
      ...readdirSync(mapp).filter((f) => f.endsWith(".tsx")).map((f) => readFileSync(join(mapp, f), "utf-8")),
    ].join("\n");
    const t = text(telefon(dok));
    for (const etikett of ["Utgifter totalt", "Antal kvitton", "Lägg till kvitto", "Senaste kvitton"]) {
      expect(t, `telefonen visar ${etikett}`).toContain(etikett);
      expect(oversikten, `översikten heter fortfarande ${etikett}`).toContain(etikett);
    }
    expect(t.match(/[\d  ]+ kr räknas med/g), "en per rad").toHaveLength(4);
    expect(t).not.toMatch(/avgår|\d{4}-\d{2}-\d{2} ·/);
    expect(t).not.toMatch(/inlagt/i);
  });

  it("adressen är demobostadens", () => {
    const { dok } = sida();
    expect(text(telefon(dok))).toContain("Kvarnvägen 12 B");
  });

  it("varje rörelse står bakom motion-safe:", () => {
    const { dok } = sida();
    const animerade = [...telefon(dok).querySelectorAll("*")].flatMap((e) =>
      (e.getAttribute("class") ?? "").split(/\s+/).filter((k) => /animate-/.test(k)),
    );
    expect(animerade.length).toBeGreaterThanOrEqual(4);
    expect(animerade.filter((k) => !k.startsWith("motion-safe:"))).toEqual([]);
  });
});

// docs/design.md, "Vad som står under vikningen", avsnitt 1.
describe("räknaren", () => {
  /** Skattesatsen och det forvalda beloppet, ur design.md. */
  function regeln() {
    const design = designRader().join("\n");
    const procent = design.match(/beskattas med (\d+) procent/);
    const forval = design.match(/förvalt på (\d[\d ]*\d)/);
    expect(procent, "design.md: \"beskattas med … procent\"").not.toBeNull();
    expect(forval, "design.md: \"förvalt på …\"").not.toBeNull();
    const snabbval = [...(design.match(/fyra snabbval: (.+?)\. Utfallet/)?.[1] ?? "").matchAll(/\*([^*]+)\* (\d[\d ]*\d)/g)].map(
      (m) => ({ text: m[1], kronor: Number(m[2].replace(/\s/g, "")) }),
    );
    expect(snabbval).toHaveLength(4);
    return { procent: Number(procent![1]), forval: Number(forval![1].replace(/\s/g, "")), snabbval };
  }
  const kr = (n: number) => `${n.toLocaleString("sv-SE").replace(/\s/g, " ")} kr`;
  const utfall = (kronor: number, procent: number) => kr(Math.round((kronor * procent) / 100 / 100) * 100);
  const lasTal = (el: Element | null) => normalisera((el?.textContent ?? "").replace(/\s/g, " "));

  it("utan JavaScript står det förvalda beloppet och dess utfall i HTML", () => {
    const { procent, forval } = regeln();
    expect(utfall(300_000, 22), "förutsättningen: räkningen ger förslagets tal").toBe("66 000 kr");
    const { dok } = sida();
    expect(lasTal(dok.querySelector("[data-raknarens-belopp]"))).toBe(kr(forval));
    expect(lasTal(dok.querySelector("[data-raknarens-utfall]"))).toBe(utfall(forval, procent));
  });

  it("snabbvalen och reglaget ändrar utfallet, med skattesatsen i design.md", async () => {
    const { procent, forval, snabbval } = regeln();
    const behallare = document.createElement("div");
    document.body.appendChild(behallare);
    const rot = createRoot(behallare);
    await act(async () => rot.render(Landningssida()));
    try {
      const utfallet = () => lasTal(behallare.querySelector("[data-raknarens-utfall]"));
      const knappar = [...behallare.querySelectorAll("section button[aria-pressed]")];
      expect(knappar.map(text)).toEqual(snabbval.map((s) => s.text));
      expect(knappar.map((k) => k.getAttribute("aria-pressed"))).toEqual(
        snabbval.map((s) => String(s.kronor === forval)),
      );
      for (const [i, s] of snabbval.entries()) {
        await act(async () => (knappar[i] as HTMLButtonElement).click());
        expect(utfallet()).toBe(utfall(s.kronor, procent));
        expect(knappar[i].getAttribute("aria-pressed")).toBe("true");
      }
      const reglage = behallare.querySelector('input[type="range"]') as HTMLInputElement;
      const satt = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      await act(async () => {
        satt.call(reglage, "1000000");
        reglage.dispatchEvent(new Event("input", { bubbles: true }));
      });
      expect(utfallet()).toBe(utfall(1_000_000, procent));
      expect(knappar.filter((k) => k.getAttribute("aria-pressed") === "true")).toEqual([]);
    } finally {
      await act(async () => rot.unmount());
      behallare.remove();
    }
  });

  it("villkoren är kopplade till reglaget och står direkt under räknaren", () => {
    const { dok } = sida();
    const reglage = dok.querySelector('input[type="range"]')!;
    const fotnot = dok.getElementById(reglage.getAttribute("aria-describedby") ?? "");
    expect(fotnot, "reglagets aria-describedby pekar på villkoren").not.toBeNull();
    expect(lasbar(fotnot!)).toBe(avsnitten()[0].lydelser.at(-1));
  });
});

describe("den klistrade knappen", () => {
  it("har texten i design.md, går till registreringen och är dold för läsare och tangentbord när sidan laddas", () => {
    const { dok } = sida();
    const k = dok.querySelector("[data-klister]")!;
    expect(k, "den klistrade knappen").not.toBeNull();
    const [rad, knapp] = klistret();
    expect(lasbar(k.querySelector("p")!)).toBe(rad);
    const lank = k.querySelector("a")!;
    expect(lasbar(lank)).toBe(knapp);
    expect(lank.getAttribute("href")).toBe("/registrera");
    expect(k.getAttribute("aria-hidden")).toBe("true");
    expect(lank.getAttribute("tabindex")).toBe("-1");
  });
});

describe("avsnitten är band", () => {
  it("åtta band, vart och ett med sin spalt, i ytornas ordning i design.md", () => {
    const { dok } = sida();
    const band = [...dok.querySelectorAll("section")];
    expect(band.map((s) => s.getAttribute("data-band"))).toEqual(bandensYtor());
    for (const s of band) expect(s.querySelector("[data-spalt]"), "bandet saknar sin spalt").not.toBeNull();
  });

  it("två band som möts har aldrig samma yta, och det första skiljer sig från hjälten", () => {
    const ytor = ["bas", ...bandensYtor()];
    expect(ytor.slice(1).map((y, i) => (y === ytor[i] ? `band ${i + 1} har samma yta som det före` : null)).filter(Boolean)).toEqual([]);
    expect(new Set(ytor).size, "tre ytor: upphöjd, bakgrunden och mörk").toBe(3);
  });
});

describe("landningssidans strukturerade data", () => {
  function schema(dok: Document) {
    const skript = dok.querySelectorAll('script[type="application/ld+json"]');
    expect(skript).toHaveLength(1);
    return JSON.parse(skript[0].textContent!) as Array<Record<string, unknown>>;
  }

  it("varje svar i FAQPage är exakt samma text som samma svar på sidan", () => {
    const { dok } = sida();
    const faq = schema(dok).find((s) => s["@type"] === "FAQPage")!;
    const iSchemat = (faq.mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>).map((q) => ({
      fraga: q.name,
      svar: q.acceptedAnswer.text,
    }));
    const pasidan = [...dok.querySelectorAll("[data-fraga]")].map((f) => ({
      fraga: text(f.querySelector("summary h3")),
      svar: text(f.querySelector("[data-svar]")),
    }));
    expect(iSchemat).toHaveLength(7);
    expect(iSchemat).toEqual(pasidan);
  });

  it("WebSite med sajtens namn och språk", () => {
    const { dok } = sida();
    expect(schema(dok).find((s) => s["@type"] === "WebSite")).toMatchObject({ name: "Kvittobo", inLanguage: "sv" });
  });

  it("ett svar som innehåller </script> kan inte avsluta taggen", () => {
    expect(jsonForSkript({ t: "</script><b>" })).not.toContain("</script>");
    expect(JSON.parse(jsonForSkript({ t: "</script>" }))).toEqual({ t: "</script>" });
  });
});

describe("sidor bara for utloggade", () => {
  // docs/design.md, "Sidan finns inte": en inloggad anvandare som nar
  // inloggningssidan skickas till oversikten i stallet for en tom sida.
  it("inloggningssidan, med eller utan parametrar i sokvagen", () => {
    expect(arBaraForUtloggade("/login")).toBe(true);
    expect(arBaraForUtloggade("/login/")).toBe(true);
  });

  it("inte registreringen, inbjudan eller appens sidor", () => {
    for (const s of ["/", "/registrera", "/inbjudan/abc", "/losenord/nytt", "/loginx", "/kostnad"]) {
      expect(arBaraForUtloggade(s)).toBe(false);
    }
  });
});
