// De publika guiderna (src/innehall/guider.ts, src/components/guide-sida.tsx).
//
// Guiderna ar skrivna for sokresultat och AI-tjansters svar. Det som provas
// har: att varje guide ar sokbar och nas utan inloggning, att titel och
// beskrivning ryms i ett sokresultat (docs/design.md, "Ikoner, delning och
// metadata": titeln under 60 tecken, beskrivningen under 155), att det raka
// svaret star forst pa den renderade sidan, och att talen i texten ar
// regelparametrarnas och inte avskrifter.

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
