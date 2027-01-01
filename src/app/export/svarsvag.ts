// Vart varje fraga i checklistan leder (docs/design.md, "Deklarationsresan").
// En fraga med en egen sida leder dit; de som bara checklistan staller
// besvaras pa raden.

import { gallerProjektet, type Deklaration, type Deklarationsfraga } from "@/doman/deklarationer";
import { bidragsHjalp } from "@/lib/bidrag-text";
import { UPPGIFTENS_SOKVAG } from "@/lib/bostadsuppgifter";
import { kopkostnadernasHjalp, UTGIFTER_HJALP, UTGIFTER_HJALP_DELAD } from "@/lib/deklaration-text";
import type { Deklarationsvy } from "@/lib/deklarationer";
import { antalAttSortera, forslagetsVag } from "@/lib/forslagets-vag";
import { deklarationensAdress, medTillbaka, svaraAdress } from "@/lib/tillbaka";
import { ordnadeFragor, type Svarsvag } from "./checklista";
import { FRAN_ATERSTAR } from "@/app/projekt/[id]/redigera/fran";
import { sorteringAvKvittot } from "@/lib/hogar";

export const INSTALLNINGARNA = "/installningar?fran=deklaration";

/** Fragorna vars egen sida oppnas direkt i stallet for via knappen Svara. */
const OPPNAS_DIREKT: ReadonlySet<string> = new Set(["andelar", "samma_del", "skick"]);

/** Den egna sida som fragan `f` oppnar direkt, eller null nar den besvaras i
 *  en fraga i taget. Ett kvitto utan hog leder till sorteringen av just det
 *  kvittot nar bostaden inte har nagot arbete att lagga det i (docs/design.md,
 *  Kristoffer 2026-12-23; fynd 2, testrundan 2026-12-27). */
export function direktAdress(d: Deklaration, vy: Deklarationsvy, f: Deklarationsfraga, hit: string): string | null {
  const vag = svarsvagFor(d, vy, hit)(f);
  if (vag.slag !== "sida" || vag.href === INSTALLNINGARNA) return null;
  return OPPNAS_DIREKT.has(f.nyckel) || f.kvittofraga?.skal === "utan_hog" ? vag.href : null;
}

/** Dit checklistans knapp leder: samma sida som en fraga i taget hade skickat
 *  henne till. En omdirigering efter trycket gav en tom skarm medan nasta sida
 *  hamtades (docs/design.md, "Ingen tom skärm mellan två frågor"). */
export function forstaFragansAdress(d: Deklaration, vy: Deklarationsvy): string {
  const f = d.fragor.length > 0 ? ordnadeFragor(d).find((x) => !x.besvarad) : undefined;
  if (d.kvar === 0 || !f || antalAttSortera(d) > 0) return forslagetsVag(d);
  const av = Math.min(99, d.kvar);
  return direktAdress(d, vy, f, svaraAdress(d, av, av)) ?? forslagetsVag(d);
}

/** Som `forstaFragansAdress`, for knappen Nasta pa en fraga vars svar inte
 *  andrar vilka fragor som foljer. */
const ANDRAR_INGA_FRAGOR: ReadonlySet<string> = new Set(["datum_pris", "utgifter", "kopkostnader"]);
export function nastaFragansAdress(d: Deklaration, vy: Deklarationsvy, f: Deklarationsfraga, av: number): string {
  const efter = ordnadeFragor(d).filter((x) => !x.besvarad && x !== f)[0];
  const hit = svaraAdress(d, av, Math.min(99, d.kvar));
  if (!efter || !ANDRAR_INGA_FRAGOR.has(f.nyckel)) return hit;
  return direktAdress(d, vy, efter, svaraAdress(d, av, Math.min(99, d.kvar - 1))) ?? hit;
}

export function svarsvagFor(
  d: Deklaration,
  vy: Deklarationsvy,
  /** Dit sidan leder efter svaret: checklistan, eller en fraga i taget
   *  (src/lib/tillbaka.ts). */
  tillbaka: string = deklarationensAdress(d),
): (f: Deklarationsfraga) => Svarsvag {
  const { fakta } = vy;
  const del = d.slag === "del" ? fakta.delforsaljningar.find((x) => x.id === d.id) : undefined;
  // Efter svaret tillbaka till den har checklistan, inte vidare i
  // forsaljningsflodet (docs/design.md, Deklarationsresan, 2026-12-05).
  const tb = (href: string) => medTillbaka(href, tillbaka);
  // Bostaden delas ocksa nar de andra inte (an) ar medlemmar: en egen andel
  // under 100 % betyder att kopkostnaderna och slutforsaljningens utgifter
  // ar hela bostadens (CLAUDE.md, "Köpkostnaderna" och "Deklarationerna").
  // Fynd 13, testrundan 2026-12-27: Maja fick "Det du betalade" innan Omar
  // gatt med. Bara hjalptexten – inget tal andras. Den som salt en andel
  // kopte ensam, och hennes kopkostnader ar "Det du betalade".
  const delas = fakta.delad || (vy.andel !== null && vy.andel < 100);
  return (f) => {
    switch (f.nyckel) {
      case "tilltrade":
        return { slag: "sida", href: INSTALLNINGARNA };
      case "kopkostnader":
        return {
          slag: "kopkostnader",
          kopkostnader: fakta.kopkostnader,
          hjalp: kopkostnadernasHjalp(
            vy.underlag.bostad.upplatelseform,
            fakta.kopkostnaderGaller === "kopet" ? "kopet" : fakta.kopteTillsammans || (delas && vy.satt !== "olika") ? "samma_dag" : "ensam",
          ),
        };
      case "forsta_agaren":
        return { slag: "sida", href: tb("/bostaden/fragor?fran=export") };
      case "andelar":
        if (!fakta.andelAngiven) return { slag: "sida", href: tb(`${UPPGIFTENS_SOKVAG.agarandel}?fran=export`) };
        if (d.slag === "slut" && fakta.delad && fakta.andelarnaGarIhop && !fakta.andelBekraftad) {
          return { slag: "sida", href: tb("/forsaljning/andel?nasta=export") };
        }
        return { slag: "sida", href: INSTALLNINGARNA };
      case "datum_pris":
        // En delforsaljnings datum och pris andras av den som salde, pa en
        // egen sida (docs/design.md, "Delförsäljningens datum och pris").
        // Ett saknat pris fragas pa raden; ett svar andras med datumet.
        return d.slag === "slut"
          ? f.besvarad
            ? { slag: "sida", href: tb("/forsaljning") }
            : { slag: "pris", delad: delas }
          : { slag: "sida", href: tb(`/export/delforsaljning/${d.id}/datum-pris`) };
      case "utgifter":
        return {
          slag: "utgifter",
          utgifter: d.slag === "slut" ? fakta.forsaljningsutgifter : (del?.forsaljningsutgifter ?? null),
          hjalp: d.slag === "slut" && delas ? UTGIFTER_HJALP_DELAD : UTGIFTER_HJALP,
        };
      case "redan_deklarerad":
        return { slag: "redan_deklarerad", svar: del?.redan_deklarerad ?? null };
      case "arbete_fore_forsaljning":
        return { slag: "arbete_fore_forsaljning", kvitto: f.kvitto ?? null };
      case "kvitto": {
        const k = f.kvittofraga;
        if (!k) return { slag: "inget" };
        // Ett kvitto utan hog leder direkt till sorteringen av just det
        // kvittot, dar bada vagarna finns: fragorna och "Räkna inte med det"
        // (docs/design.md, Kristoffer 2026-12-23; till dess till listan).
        // Efter svaret tillbaka hit (Kristoffer 2026-12-27). Har bostaden
        // arbeten visas svarsrutan med dem i stallet, eftersom sorteringen
        // bara kan skapa ett nytt (fynd 2, testrundan 2026-12-27, forslag A).
        if (k.skal === "utan_hog" && vy.projektval.length === 0) {
          return { slag: "sida", href: sorteringAvKvittot(k.id, d, tillbaka) };
        }
        // Ett nytt projekt med kvittot valt, i sorteringen med samma vag
        // tillbaka som nar fragan leder dit direkt; ett kvitto utan belopp eller
        // datum kompletteras pa sin egen skarm, som fran Återstår; ett
        // projekt som vantar pa fragor besvarar dem i sin redigering.
        const href =
          gallerProjektet(k.skal)
            ? `/projekt/${k.id}/redigera?fran=${FRAN_ATERSTAR}&tillbaka=${encodeURIComponent(tillbaka)}`
            : k.skal === "utan_belopp"
              ? `/kostnad/nytt?utkast=${k.id}&fran=${encodeURIComponent(deklarationensAdress(d))}`
              : k.skal === "utan_datum"
                ? `/kostnad/${k.id}?fran=${encodeURIComponent(deklarationensAdress(d))}`
                : sorteringAvKvittot(k.id, d, tillbaka);
        return { slag: "kvitto", kvitto: k, projekt: vy.projektval, href };
      }
      case "bidrag":
        return {
          slag: "bidrag",
          projekt: f.bidragsprojekt ?? [],
          // Samma villkor som fragans rubrik (fragansText).
          ni: fakta.delad,
          hjalp: bidragsHjalp(vy.underlag.bostad.upplatelseform),
        };
      case "samma_del":
        return { slag: "sida", href: tb("/forsaljning/samma-del") };
      case "skick": {
        const id = f.projekt?.id ?? "";
        if (d.slag === "del") {
          return { slag: "skick_del", skick: del?.skick.find((s) => s.projekt_id === id)?.skick ?? null };
        }
        // Ett svar andras i samma fraga, for just det projektet, och
        // sparandet leder tillbaka till deklarationen (docs/design.md,
        // Kristoffer 2026-12-23; till dess pa projektets sida).
        return { slag: "sida", href: f.besvarad ? tb(`/forsaljning/skick?projekt=${id}`) : tb("/forsaljning/skick") };
      }
    }
  };
}
