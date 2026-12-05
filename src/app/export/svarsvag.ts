// Vart varje fraga i checklistan leder (docs/design.md, "Deklarationsresan").
// En fraga med en egen sida leder dit; de som bara checklistan staller
// besvaras pa raden.

import type { Deklaration, Deklarationsfraga } from "@/doman/deklarationer";
import { UPPGIFTENS_SOKVAG } from "@/lib/bostadsuppgifter";
import { kopkostnadernasHjalp } from "@/lib/deklaration-text";
import type { Deklarationsvy } from "@/lib/deklarationer";
import { deklarationensAdress, medTillbaka } from "@/lib/tillbaka";
import type { Svarsvag } from "./checklista";

const INSTALLNINGARNA = "/installningar?fran=deklaration";

export function svarsvagFor(d: Deklaration, vy: Deklarationsvy): (f: Deklarationsfraga) => Svarsvag {
  const { fakta } = vy;
  const del = d.slag === "del" ? fakta.delforsaljningar.find((x) => x.id === d.id) : undefined;
  // Efter svaret tillbaka till den har checklistan, inte vidare i
  // forsaljningsflodet (docs/design.md, Deklarationsresan, 2026-12-05).
  const tb = (href: string) => medTillbaka(href, deklarationensAdress(d));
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
            fakta.kopkostnaderGaller === "kopet" ? "kopet" : fakta.kopteTillsammans ? "samma_dag" : "ensam",
          ),
        };
      case "forsta_agaren":
        return { slag: "sida", href: tb("/bostaden/fragor?fran=export") };
      case "andelar":
        if (!fakta.andelAngiven) return { slag: "sida", href: `${UPPGIFTENS_SOKVAG.agarandel}?fran=export` };
        if (d.slag === "slut" && fakta.delad && fakta.andelarnaGarIhop && !fakta.andelBekraftad) {
          return { slag: "sida", href: tb("/forsaljning/andel?nasta=export") };
        }
        return { slag: "sida", href: INSTALLNINGARNA };
      case "datum_pris":
        // En delforsaljnings datum och pris kommer ur inbjudan.
        return d.slag === "slut" ? { slag: "sida", href: tb("/forsaljning") } : { slag: "inget" };
      case "utgifter":
        return { slag: "utgifter", utgifter: d.slag === "slut" ? fakta.forsaljningsutgifter : (del?.forsaljningsutgifter ?? null) };
      case "redan_deklarerad":
        return { slag: "redan_deklarerad", svar: del?.redan_deklarerad ?? null };
      case "samma_del":
        return { slag: "sida", href: tb("/forsaljning/samma-del") };
      case "skick": {
        const id = f.projekt?.id ?? "";
        if (d.slag === "del") {
          return { slag: "skick_del", skick: del?.skick.find((s) => s.projekt_id === id)?.skick ?? null };
        }
        // Skickflodet visar bara obesvarade projekt; ett svar andras pa
        // projektets sida.
        return { slag: "sida", href: f.besvarad ? `/projekt/${id}` : tb("/forsaljning/skick") };
      }
    }
  };
}
