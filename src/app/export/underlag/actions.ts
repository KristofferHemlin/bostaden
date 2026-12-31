"use server";

// Underlagets fil (docs/design.md, "Fliken Underlag"): pdf:ens uppgifter och
// signerade lankar till kvittonas filer. Webblasaren bygger filen.
// `forsaljning` ar "slut" eller delforsaljningens agarperiod-id, och slas upp
// bland lasarens egna forsaljningar – ett frammande id hittar ingenting.

import { hamtaArkivlista, type Arkivfil } from "@/lib/arkivexport/hamta";
import { bostadHeader } from "@/lib/bostad-header";
import { serverfelMeddelande } from "@/lib/databas-fel";
import { idagISverige } from "@/lib/datum";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { byggUnderlaget, underlagetsKvitton } from "@/lib/underlaget";
import type { Pdfdata } from "@/lib/underlagspdf";

export type Underlagsfil =
  | { ok: true; filnamn: string; pdf: Pdfdata; filer: Arkivfil[] }
  | { ok: false; fel: string };

export async function hamtaUnderlagsfilen(forsaljning: string): Promise<Underlagsfil> {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  try {
    const vy = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
    const d = vy.deklarationer.find((x) => x.id === forsaljning);
    if (!d) return { ok: false, fel: "Försäljningen hittades inte." };
    const u = byggUnderlaget(vy, d);
    const ider = underlagetsKvitton(u);
    const [lista, bilagor] = await Promise.all([
      hamtaArkivlista(bostadId, ider),
      prisma.bilaga.findMany({
        where: { uppladdning_bekraftad: true, kostnad: { bostad_id: bostadId, id: { in: ider } } },
        select: { kostnad_id: true },
      }),
    ]);
    if (!lista.ok) return lista;
    const medFil = new Set(bilagor.map((b) => b.kostnad_id));
    const { bostad } = vy.underlag;
    const bostadsratt = bostad.upplatelseform === "bostadsratt";
    const namn = bostadHeader(bostad).bostadsnamn;
    return {
      ok: true,
      filnamn: `Underlag ${namn.replace(/[<>:"/\\|?*\x00-\x1f]/g, "-")} ${d.ar}.zip`,
      filer: lista.filer,
      pdf: {
        underlag: u,
        bostad: {
          namn,
          ort: bostad.ort?.trim() || null,
          form: bostadsratt ? "Bostadsrätt" : "Villa eller radhus",
          identifiering: bostad.identifiering?.trim()
            ? [bostadsratt ? "Förening" : "Fastighetsbeteckning", bostad.identifiering.trim()]
            : null,
        },
        utan_fil: ider.filter((id) => !medFil.has(id)),
        skapad: idagISverige(),
      },
    };
  } catch (fel) {
    return { ok: false, fel: serverfelMeddelande(fel, { sida: "export/underlag", anrop: "hamtaUnderlagsfilen", anvandareId }) };
  }
}
