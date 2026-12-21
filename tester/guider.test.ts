// @vitest-environment jsdom
// De publika guiderna (src/innehall/guider.ts, src/components/guide-sida.tsx).
//
// Guiderna ar skrivna for sokresultat och AI-tjansters svar. Det som provas
// har: att varje guide ar sokbar och nas utan inloggning, att titel och
// beskrivning ryms i ett sokresultat (docs/design.md, "Ikoner, delning och
// metadata": titeln under 60 tecken, beskrivningen under 155), att det raka
// svaret star forst pa den renderade sidan, och att talen i texten ar
// regelparametrarnas och inte avskrifter.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import {
  BAKRE_GRANS_BOSTADSRATT,
  BAKRE_GRANS_FASTIGHET,
  FONSTER_AR,
  GUIDER,
  GUIDERNAS_SIDA,
  TROSKEL,
  FORBATTRINGSUTGIFT,
  FEMARSREGELN,
  KVITTON_SAKNAS,
  DEKLARATIONEN,
  KONTROLLERAD,
  SALT_AR,
  DEKLARERAS_AR,
  SISTA_DAGEN,
  ankare,
  lasminuter,
} from "@/innehall/guider";
import { SEED_REGELPARAMETRAR } from "@/doman/seeddata";
import { SKICK_ORD } from "@/doman/fragetradet";
import { SOKBARA_SIDOR } from "@/lib/publika-sidor";
import { arOskyddadSokvag } from "@/lib/oskyddade-sokvagar";
import { TJANSTENS_NAMN } from "@/lib/kontakt";
import { formateraKronor } from "@/lib/format";
import { GuideSida, guidensSchema } from "@/components/guide-sida";

const sidor = [...GUIDER.map((g) => ({ sokvag: g.sokvag, titel: g.titel, beskrivning: g.beskrivning })), GUIDERNAS_SIDA];

function text(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[\s\u00a0]+/g, " ")
    .trim();
}

describe("guiderna går att hitta", () => {
  it("varje guide och guidesidan är sökbar och nås utan inloggning", () => {
    for (const s of sidor) {
      expect(SOKBARA_SIDOR as readonly string[], s.sokvag).toContain(s.sokvag);
      expect(arOskyddadSokvag(s.sokvag), s.sokvag).toBe(true);
    }
  });

  it("men en påhittad adress under /guider är inte sökbar", () => {
    expect(SOKBARA_SIDOR as readonly string[]).not.toContain("/guider/finns-inte");
  });

  it("titeln med tjänstens namn ryms under 60 tecken och beskrivningen under 155", () => {
    for (const s of sidor) {
      expect(`${s.titel} – ${TJANSTENS_NAMN}`.length, s.titel).toBeLessThan(60);
      expect(s.beskrivning.length, s.beskrivning).toBeLessThan(155);
    }
  });

  it("varje guide har en egen titel och adress", () => {
    expect(new Set(GUIDER.map((g) => g.titel)).size).toBe(GUIDER.length);
    expect(new Set(GUIDER.map((g) => g.sokvag)).size).toBe(GUIDER.length);
  });
});

describe("sidan", () => {
  it("börjar med rubriken och det raka svaret, före första mellanrubriken", () => {
    for (const g of GUIDER) {
      const html = renderToStaticMarkup(createElement(GuideSida, { guide: g }));
      const h1 = html.indexOf("<h1");
      const svar = html.indexOf(g.svar.slice(0, 40));
      const h2 = html.indexOf("<h2");
      expect(h1, g.titel).toBeGreaterThan(-1);
      expect(svar, g.titel).toBeGreaterThan(h1);
      expect(h2, g.titel).toBeGreaterThan(svar);
    }
  });

  it("visar varje avsnitt och varje källa", () => {
    for (const g of GUIDER) {
      const t = text(renderToStaticMarkup(createElement(GuideSida, { guide: g })));
      const ren = (x: string) => x.replace(/\u00a0/g, " ");
      for (const a of g.avsnitt) expect(t, a.rubrik).toContain(ren(a.rubrik));
      for (const k of g.kallor) expect(t, k.text).toContain(ren(k.text));
    }
  });

  it("visar de tre faktarutorna och lästiden räknad ur texten", () => {
    for (const g of GUIDER) {
      const t = text(renderToStaticMarkup(createElement(GuideSida, { guide: g })));
      for (const f of g.fakta) expect(t, f.galler).toContain(f.varde.replace(/\u00a0/g, " "));
      expect(t).toContain(`${lasminuter(g)} min`);
    }
  });

  it("lästiden följer texten: dubbelt så mycket text ger längre lästid", () => {
    const g = FORBATTRINGSUTGIFT;
    const dubbel = { ...g, avsnitt: [...g.avsnitt, ...g.avsnitt] };
    expect(lasminuter(dubbel)).toBeGreaterThan(lasminuter(g));
    expect(lasminuter(g)).toBeGreaterThanOrEqual(1);
  });

  it("innehållslistan pekar på avsnitt som finns", () => {
    for (const g of GUIDER) {
      const html = renderToStaticMarkup(createElement(GuideSida, { guide: g }));
      for (const a of g.avsnitt) {
        expect(html, a.rubrik).toContain(`href="#${ankare(a.rubrik)}"`);
        expect(html, a.rubrik).toContain(`id="${ankare(a.rubrik)}"`);
      }
    }
  });

  it("bär en Article med guidens rubrik och adress", () => {
    const schema = guidensSchema(FORBATTRINGSUTGIFT, new URL("https://kvittobo.test"));
    expect(schema["@type"]).toBe("Article");
    expect(schema.headline).toBe(FORBATTRINGSUTGIFT.titel);
    expect(schema.url).toBe("https://kvittobo.test/guider/forbattringsutgift");
  });
});

describe("talen kommer ur regelparametrarna", () => {
  const varde = (nyckel: string) => SEED_REGELPARAMETRAR.find((p) => p.nyckel === nyckel)?.varde;

  it("är just regelparametrarnas värden", () => {
    expect(TROSKEL).toBe(formateraKronor(varde("troskelbelopp") ?? NaN));
    expect(TROSKEL.replace(/\u00a0/g, " ")).toBe("5 000 kr");
    expect(FONSTER_AR).toBe(varde("reparationsfonster_ar"));
    expect(BAKRE_GRANS_FASTIGHET).toBe(varde("bakre_grans_fastighet"));
    expect(BAKRE_GRANS_BOSTADSRATT).toBe(varde("bakre_grans_bostadsratt"));
  });

  it("tröskeln och de bakre gränserna står i texten om förbättringsutgifter", () => {
    expect(FORBATTRINGSUTGIFT.fakta.map((f) => f.varde)).toContain(TROSKEL);
    const allt = JSON.stringify(FORBATTRINGSUTGIFT);
    expect(allt).toContain(`från ${BAKRE_GRANS_FASTIGHET} och framåt`);
    expect(allt).toContain(`från ${BAKRE_GRANS_BOSTADSRATT} och framåt`);
  });

  it("skickexemplet är det som mättes i Skatteverkets e-tjänst: 10 000 kr, 1 till 4, ger 6 000 kr", () => {
    const exempel = FEMARSREGELN.avsnitt
      .flatMap((a) => a.block)
      .find((b) => b.typ === "exempel");
    expect(exempel && exempel.typ === "exempel").toBe(true);
    const t = exempel && exempel.typ === "exempel" ? exempel.text.replace(/\u00a0/g, " ") : "";
    expect(t).toMatch(/för 10 000 kr\./);
    expect(t).toContain(SKICK_ORD[1].toLowerCase());
    expect(t).toContain(SKICK_ORD[4].toLowerCase());
    const resultat = exempel && exempel.typ === "exempel" ? (exempel.resultat ?? "").replace(/\u00a0/g, " ") : "";
    expect(resultat).toBe("6 000 kr i avdrag");
  });
});

// Ikonerna, regelbilderna och fotot (docs/design.md, "Guiderna", beslutat
// 2026-12-21). Provas i den renderade sidan, med DOMParser.
describe("bilderna i guiderna", () => {
  const dok = (html: string) => new DOMParser().parseFromString(html, "text/html");
  const sida = (guide = GUIDER[0]) => dok(renderToStaticMarkup(createElement(GuideSida, { guide })));
  const normal = (t: string | null | undefined) => (t ?? "").replace(/[\s\u00a0]+/g, " ").trim();

  it("varje guide har en egen ikon, och guidekorten visar den", () => {
    expect(new Set(GUIDER.map((g) => g.ikon)).size).toBe(GUIDER.length);
    for (const g of GUIDER) {
      // "Fler guider" visar de andra guiderna, alltså deras ikoner.
      const andra = GUIDER.filter((x) => x !== g);
      const kort = [...sida(g).querySelectorAll("[data-guidekort]")].map((k) => [
        k.getAttribute("href"),
        k.querySelector("[data-guideikon]")?.getAttribute("data-guideikon"),
      ]);
      expect(kort).toEqual(andra.map((x) => [x.sokvag, x.ikon]));
    }
  });

  it("ordningen överst: rubriken, det korta svaret, avsändaren, bilden, regelbilden och faktan", () => {
    for (const g of GUIDER) {
      const d = sida(g);
      const ordning = [...d.querySelectorAll("h1, [data-kort-svar], [data-guidefoto], [data-regelbild], [data-fakta], article h2")]
        .slice(0, 6)
        .map((e) => (e.tagName === "H1" ? "h1" : e.tagName === "H2" ? "h2" : [...e.attributes].find((a) => a.name.startsWith("data-"))!.name));
      expect(ordning, g.sokvag).toEqual(["h1", "data-kort-svar", "data-guidefoto", "data-regelbild", "data-fakta", "h2"]);
      expect(d.querySelector("[data-regelbild]")!.getAttribute("data-regelbild")).toBe(g.regelbild.typ);
      // Avsändaren och datumet står direkt efter det korta svaret.
      expect(normal(d.querySelector("[data-kort-svar]")!.nextElementSibling?.textContent)).toMatch(/^Kvittobo · \d+ min läsning · Kontrollerad mot Skatteverket/);
    }
  });

  it("tidslinjen räknar försäljningsåret och fönstret ur regelparametern, och äldre år inte", () => {
    const d = sida(FEMARSREGELN);
    const ar = [...d.querySelectorAll("[data-ar]")].map((e) => Number(e.getAttribute("data-ar")));
    const raknas = [...d.querySelectorAll("[data-ar][data-raknas]")].map((e) => Number(e.getAttribute("data-ar")));
    // Samma år som exemplet i texten: "Säljer du … räknas reparationer från … till och med …".
    const m = text(renderToStaticMarkup(createElement(GuideSida, { guide: FEMARSREGELN }))).match(/Säljer du (\d{4}) räknas reparationer från (\d{4}) till och med (\d{4})/);
    expect(m, "exemplet i texten").not.toBeNull();
    const forsaljningsar = Number(m![1]);
    expect([Number(m![2]), Number(m![3])]).toEqual([raknas[0], raknas.at(-1)]);
    const fonster = SEED_REGELPARAMETRAR.find((p) => p.nyckel === "reparationsfonster_ar")!.varde;
    expect(raknas).toEqual(Array.from({ length: fonster + 1 }, (_, i) => forsaljningsar - fonster + i));
    expect(ar.length, "förutsättningen: det finns år som inte räknas").toBeGreaterThan(raknas.length);
  });

  it("skickexemplet i regelbilden ger samma 6 000 kr som Skatteverkets e-tjänst", () => {
    const bild = sida(FEMARSREGELN).querySelector("[data-regelbild]")!;
    expect(normal(bild.textContent)).toContain("10 000 kr × 3/5 = 6 000 kr i avdrag");
  });

  it("varje guide har en egen ritad bild överst, med alt-text, och ingen annan bild i artikeln", () => {
    expect(new Set(GUIDER.map((g) => g.foto?.fil)).size).toBe(GUIDER.length);
    for (const g of GUIDER) {
      const imgs = [...sida(g).querySelectorAll("article img")];
      expect(imgs.map((i) => [i.getAttribute("src"), i.getAttribute("alt")]), g.sokvag).toEqual([[g.foto!.fil, g.foto!.alt]]);
      expect(g.foto!.alt.length, g.sokvag).toBeGreaterThan(10);
    }
  });

  it("en guide utan bild visar ingen bild och ingen tom ruta överst", () => {
    const d = sida({ ...KVITTON_SAKNAS, foto: undefined });
    expect(d.querySelector("article"), "förutsättningen: artikeln finns").not.toBeNull();
    expect(d.querySelectorAll("article img")).toHaveLength(0);
  });

  it("har startsidans topprad och sidfot: Guider och Logga in högst upp, och sidfotens länkar", () => {
    const d = sida();
    const lankar = (el: Element | null) => [...(el?.querySelectorAll("a") ?? [])].map((a) => [normal(a.textContent), a.getAttribute("href")]);
    expect(lankar(d.querySelector("header"))).toEqual([["Kvittobo", "/"], ["Guider", "/guider"], ["Logga in", "/login"]]);
    expect(lankar(d.querySelector("footer"))).toEqual([
      ["Guider", "/guider"],
      ["Integritetspolicy", "/integritetspolicy"],
      ["Användarvillkor", "/villkor"],
      ["Logga in", "/login"],
    ]);
  });

  it("bilden står med sin alt-text och sina mått, så att sidan inte hoppar", () => {
    const foto = { fil: "/guider/prov.svg", alt: "En kökslåda med blekta kvitton", bredd: 1200, hojd: 640 };
    const img = sida({ ...KVITTON_SAKNAS, foto }).querySelector("[data-guidefoto]");
    expect(img).not.toBeNull();
    expect([img!.getAttribute("src"), img!.getAttribute("alt"), img!.getAttribute("width"), img!.getAttribute("height")]).toEqual([
      foto.fil,
      foto.alt,
      "1200",
      "640",
    ]);
  });

  it("varje bild som en guide pekar på finns i public/, i de mått guiden anger", () => {
    for (const g of GUIDER.filter((x) => x.foto)) {
      const fil = join(process.cwd(), "public", g.foto!.fil);
      expect(existsSync(fil), g.foto!.fil).toBe(true);
      const ruta = readFileSync(fil, "utf-8").match(/viewBox="0 0 (\d+) (\d+)"/);
      expect(ruta?.slice(1).map(Number), g.foto!.fil).toEqual([g.foto!.bredd, g.foto!.hojd]);
    }
  });
});

// Deklarationsguiden (2026-12-21). Blankettens rader ar avskrivna ur K5 for
// inkomstar 2026; provet haller ihop raderna, rubrikerna och det korta svaret,
// sa att en punkt aldrig kan heta en sak i bilden och en annan i texten.
describe("guiden om deklarationen", () => {
  const html = () => renderToStaticMarkup(createElement(GuideSida, { guide: DEKLARATIONEN }));
  const dok = () => new DOMParser().parseFromString(html(), "text/html");
  const normal = (t: string | null | undefined) => (t ?? "").replace(/[\s\u00a0]+/g, " ").trim();

  it("regelbilden visar punkt 1–5 i ordning, och bara 4 och 5 är markerade", () => {
    const d = dok();
    const punkter = [...d.querySelectorAll("[data-regelbild='blankett'] [data-punkt]")].map((e) => Number(e.getAttribute("data-punkt")));
    const markerade = [...d.querySelectorAll("[data-regelbild='blankett'] [data-punkt][data-markerad]")].map((e) => Number(e.getAttribute("data-punkt")));
    expect(punkter).toEqual([1, 2, 3, 4, 5]);
    expect(markerade).toEqual([4, 5]);
  });

  it("varje rubrik 'Punkt N: …' och det korta svaret pekar på den rad i bilden som säger samma sak", () => {
    const d = dok();
    const rad = (n: number) => normal(d.querySelector(`[data-punkt='${n}']`)?.textContent).toLowerCase();
    const rubriker = [...d.querySelectorAll("article h2")].map((h) => normal(h.textContent)).filter((t) => /^Punkt \d/.test(t));
    expect(rubriker.length, "förutsättningen: rubrikerna finns").toBe(2);
    for (const r of rubriker) {
      const [, n, vad] = r.match(/^Punkt (\d): (.+)$/)!;
      expect(rad(Number(n)), r).toContain(vad.toLowerCase());
    }
    const svar = normal(d.querySelector("[data-kort-svar]")?.textContent);
    const [, n4] = svar.match(/Grundförbättringar förs till punkt (\d)/)!;
    const [, n5] = svar.match(/förbättrande reparationer och underhåll till punkt (\d)/)!;
    expect(rad(Number(n4))).toContain("grundförbättringar");
    expect(rad(Number(n5))).toContain("förbättrande reparationer och underhåll");
  });

  it("året och sista dagen hör ihop med dagen guiden kontrollerades", () => {
    expect(SALT_AR).toBe(Number(KONTROLLERAD.slice(0, 4)));
    expect(DEKLARERAS_AR).toBe(SALT_AR + 1);
    // Sista dagen är läst på Skatteverket och skrivs för hand. Byts KONTROLLERAD
    // till ett nytt år faller provet tills datumet lästs om.
    expect(SISTA_DAGEN).toMatch(new RegExp(`^\\d{1,2} maj ${DEKLARERAS_AR}$`));
    const t = text(html());
    expect(t).toContain(`Sålde du ${SALT_AR} Då redovisar du försäljningen i deklarationen ${DEKLARERAS_AR}, som ska vara inlämnad senast den ${SISTA_DAGEN}`);
  });

  it("rubriken kan avstavas i förbättrings-utgift, men sidans titel bär inget mjukt bindestreck", () => {
    // Uppmätt 2026-12-21 i Chrome vid 320 px: utan bindestrecket rann ordet
    // 19 px ut ur skärmen. Provet här ser bara att bindestrecket renderas.
    const h1 = dok().querySelector("h1")!.textContent!;
    expect(h1).toBe("Så deklarerar du förbättrings\u00ADutgifterna");
    expect(h1.replace(/\u00AD/g, "")).toBe(DEKLARATIONEN.titel);
    expect(DEKLARATIONEN.titel).not.toContain("\u00AD");
  });

  it("tröskeln står i texten ur regelparametern", () => {
    expect(text(html())).toContain(`minst ${TROSKEL.replace(/[\s\u00a0]+/g, " ")} sammanlagt`);
  });
});
