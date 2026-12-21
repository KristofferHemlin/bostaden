// Vilka sidor sokmotorer far se (docs/design.md, "Ikoner, delning och
// metadata"). Lasas av src/app/robots.ts och src/app/sitemap.ts.
//
// Listan ar en vitlista, inte en svartlista: robots.txt forbjuder allt och
// tillater bara dessa adresser exakt – och ROBOTS_RESURSER nedan. En ny inloggad vy blir alltsa aldrig
// sokbar av misstag – den maste laggas till har, och tester/publika-sidor.test.ts
// kraver att varje sida har gar att na utan inloggning.
//
// Utanfor listan, fast de nas utan inloggning:
//   /inbjudan/<id>   bar bostadens adress och tva e-postadresser i brodtexten
//   /auth/callback   loser in en inloggningslank, ingen sida
//   /losenord/glomt  ett verktyg for den som redan har konto, inget att soka fram
//   /losenord/nytt   nas bara via aterstallningsmejlets lank
import { GUIDER } from "@/innehall/guider";

// Guiderna (src/innehall/guider.ts) tillagda 2026-12-21: de ar skrivna for att
// synas i sokresultat och i AI-tjansters svar.
export const SOKBARA_SIDOR = [
  "/",
  "/registrera",
  "/login",
  "/integritetspolicy",
  "/villkor",
  "/guider",
  "/guider/forbattringsutgift",
  "/guider/reparationer-och-underhall",
  "/guider/kvitton-saknas",
  "/guider/forbattringsutgifter-i-deklarationen",
] as const;

/**
 * Det robots.txt slapper fram utover de sokbara sidorna: sitemappen den sjalv
 * pekar ut, och det som kravs for att rendera de sokbara sidorna. Google
 * renderar en sida innan den bedoms, och CSS och JS bakom "Disallow: /" ger en
 * sida utan formgivning.
 *
 * Listan ar uppmatt, inte gissad: det som de dåvarande fyra sidorna begar pa egen
 * domän, avlast i produktionen 2026-11-04. /villkor (2026-12-03) ritas av samma
 * komponent som /integritetspolicy och bor begara samma resurser – last i
 * koden, inte uppmatt; tester/publika-sidor.test.ts provar bilderna. Allt utom /_next/static/ ar exakt
 * forankrat med `$`. /_next/static/ ar ett prefix – filnamnen ar hashade och
 * byts vid varje driftsattning – men bara static/: sidorna begar inget under
 * /_next/image eller nagot annat i /_next/.
 *
 * Inte med, fast sidorna lankar dem: /apple-icon.png och
 * /manifest.webmanifest. Ingen av dem behovs for att rendera eller bedoma en
 * sida, och spärren ska inte luckras upp mer an det som kravs.
 *
 * tester/publika-sidor.test.ts provar att varje bild sidorna faktiskt
 * anvander – delningsbilderna ur metadatan och logotypen – ar
 * framslappt, sa att en ny bild som inte laggs till har fäller ett test.
 */
export const ROBOTS_RESURSER = [
  "/sitemap.xml$",
  "/_next/static/",
  "/favicon.ico$",
  // og:image – landningssidans egen, och den alla andra sidor arver.
  "/delningsbild-landningssida.jpg$",
  "/delningsbild.jpg$",
  // Logotypen pa integritetspolicyn och villkoren (src/lib/kontakt.ts, LOGOTYP_SOKVAG).
  "/kvittobo-logo-toppraden.png$",
  // Guidernas ritade bilder (docs/design.md, "Guiderna"), harledda ur
  // guiderna sa att en ny bild inte behover laggas till for hand.
  ...GUIDER.flatMap((g) => (g.foto ? [`${g.foto.fil}$`] : [])),
];
