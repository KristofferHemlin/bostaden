"use server";

// Underlagets fil (docs/design.md, "Fliken Underlag"): pdf:ens uppgifter och
// signerade lankar till kvittonas filer. Webblasaren bygger filen.
// `forsaljning` ar "slut" eller delforsaljningens agarperiod-id, och slas upp
// bland lasarens egna forsaljningar – ett frammande id hittar ingenting.

import { hamtaArkivlista, type Arkivfil } from "@/lib/arkivexport/hamta";
import { bostadHeader } from "@/lib/bostad-header";
import { arDatabasSovande } from "@/lib/databas-fel";
import { MEDDELANDE_DATABAS_SOVER } from "@/lib/databas-fel-digest";
import { idagISverige } from "@/lib/datum";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";
import { rapporteraFel } from "@/lib/feltrapportering";
import { BYTT_BOSTAD, KUNDE_INTE_LADDAS_NER, filerSaknas } from "@/lib/underlag-text";
import { byggUnderlaget, underlagetsKvitton } from "@/lib/underlaget";
import type { Pdfdata } from "@/lib/underlagspdf";

export type Underlagsfil =
  | { ok: true; filnamn: string; pdf: Pdfdata; filer: Arkivfil[] }
  | { ok: false; fel: string; saknade?: string[] };

export async function hamtaUnderlagsfilen(forsaljning: string, sidansBostad: string): Promise<Underlagsfil> {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  // Den aktiva bostaden kan ha bytts i en annan flik sedan sidan visades: da
  // hade filen gallt en annan bostad an den hon ser.
  if (sidansBostad !== bostadId) return { ok: false, fel: BYTT_BOSTAD };
  const sammanhang = { sida: "export/underlag", anrop: "hamtaUnderlagsfilen", anvandareId };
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
    // Texten ar skriven for loggen, inte for henne.
    if (!lista.ok) {
      rapporteraFel(new Error("underlagets länkar gick inte att skapa"), sammanhang);
      return lista.saknade && lista.totalt
        ? { ok: false, fel: filerSaknas(lista.saknade.length, lista.totalt), saknade: lista.saknade }
        : { ok: false, fel: KUNDE_INTE_LADDAS_NER };
    }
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
    // Samma sovande databas som overallt annars; i ovrigt sager serverns
    // vanliga text "kunde inte sparas", och har sparas ingenting.
    if (arDatabasSovande(fel)) return { ok: false, fel: MEDDELANDE_DATABAS_SOVER };
    rapporteraFel(fel, sammanhang);
    return { ok: false, fel: KUNDE_INTE_LADDAS_NER };
  }
}
