import { describe, expect, it, vi } from "vitest";

// Anvandarvillkoren (produktspec 14, "Användarvillkoren") och undertexten i
// registreringens steg 1 som godkanner dem (docs/design.md, "Användarvillkoren
// godkänns med en mening, inte med en ruta"). Undertextens lydelse lases ur
// designfilen, inne i provet – aldrig ur koden.

vi.mock("react", async (original) => {
  const react = await original<typeof import("react")>();
  return { ...react, useActionState: () => [{}, () => {}, false] };
});
vi.mock("@/lib/supabase/server", () => ({
  skapaServerklient: async () => ({ auth: { signUp: vi.fn() } }),
}));
vi.mock("@/lib/session", () => ({ hamtaAnvandare: async () => null }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  useRouter: () => ({ push: () => {}, refresh: () => {} }),
}));

import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RegistreraFlode } from "@/app/registrera/flode";
import { KONTAKTADRESS, TJANSTENS_NAMN } from "@/lib/kontakt";

const VILLKOR = path.join(__dirname, "../src/innehall/anvandarvillkor.md");

/** Undertextens lydelse ur docs/design.md. Kastar med namn om den inte hittas. */
function lydelsen(): string {
  const design = readFileSync(path.join(process.cwd(), "docs", "design.md"), "utf-8");
  const m = design.match(/\*\*Undertexten under knappen i steg 1, ordagrant:\*\*\s*\n\s*\n> (.+)\n/);
  if (!m) throw new Error("design.md saknar undertexten om användarvillkoren");
  return m[1].trim();
}

/** Stycket i steg 1 som bär undertexten, som renderad HTML. */
function undertexten(): string {
  const html = renderToStaticMarkup(createElement(RegistreraFlode, {}));
  const stycken = html.match(/<p\b[^>]*>(?:(?!<\/p>)[\s\S])*Genom att skapa ett konto(?:(?!<\/p>)[\s\S])*<\/p>/g) ?? [];
  if (stycken.length !== 1) throw new Error(`väntade ett stycke med undertexten, hittade ${stycken.length}`);
  return stycken[0];
}

const text = (html: string) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

describe("undertexten i registreringens steg 1", () => {
  it("är designfilens lydelse, som hela styckets text", () => {
    expect(text(undertexten())).toBe(lydelsen());
  });

  it("länkar användarvillkoren och integritetspolicyn, i ny flik", () => {
    const stycke = undertexten();
    const lankar = [...stycke.matchAll(/<a\b([^>]*)>([^<]*)<\/a>/g)].map((m) => ({
      href: m[1].match(/href="([^"]+)"/)?.[1],
      target: m[1].match(/target="([^"]+)"/)?.[1],
      ord: m[2].trim(),
    }));
    expect(lankar).toEqual([
      { href: "/villkor", target: "_blank", ord: "användarvillkoren" },
      { href: "/integritetspolicy", target: "_blank", ord: "integritetspolicyn" },
    ]);
  });

  it("har ingen kryssruta", () => {
    const html = renderToStaticMarkup(createElement(RegistreraFlode, {}));
    expect(html, "förutsättningen: steg 1 renderades").toContain("Genom att skapa ett konto");
    expect(html).not.toMatch(/type="checkbox"/);
  });
});

describe("användarvillkoren", () => {
  it("anger KONTAKTADRESS och ingen annan mejladress", async () => {
    const villkor = await readFile(VILLKOR, "utf8");
    const adresser = new Set(
      (villkor.match(/[^\s<>()*]+@[^\s<>()*]+\.[a-z]{2,}/gi) ?? []).map((a) => a.toLowerCase()),
    );
    expect([...adresser]).toEqual([KONTAKTADRESS.toLowerCase()]);
  });

  it("namnger tjänsten med TJANSTENS_NAMN", async () => {
    expect(await readFile(VILLKOR, "utf8")).toContain(TJANSTENS_NAMN);
  });

  it("bär ett datum för vilken version som gäller", async () => {
    expect(await readFile(VILLKOR, "utf8")).toMatch(/\nSenast uppdaterade: \d{1,2} [a-zåäö]+ \d{4}\n?$/);
  });
});

describe("villkoren lankar integritetspolicyn", () => {
  it("meningen om personuppgifter lankar till sidan, som finns", async () => {
    const { EnkelMarkdown } = await import("@/lib/enkel-markdown");
    const html = renderToStaticMarkup(EnkelMarkdown({ text: await readFile(VILLKOR, "utf-8") }));
    const lankar = [...html.matchAll(/<a\b([^>]*)>([^<]*)<\/a>/g)].filter((m) =>
      m[1].includes('href="/integritetspolicy"'),
    );
    expect(lankar.map((m) => m[2])).toEqual(["integritetspolicyn"]);
    expect(readFileSync(path.join(process.cwd(), "src/app/integritetspolicy/page.tsx"), "utf-8")).toContain("integritetspolicy.md");
  });
});
