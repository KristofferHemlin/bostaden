"use client";

// "Ladda ner underlaget" (docs/design.md, "Fliken Underlag"): en zip med
// Sammanställning.pdf och kvittona, sorterade per ar. Webblasaren hamtar
// filerna direkt fran Storage och bygger bade pdf och zip, som bilagorna i
// installningarna. Saknas en enda fil laddas ingenting ner.

import { downloadZip } from "client-zip";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FALTFEL_KLASS } from "@/components/skarm";
import { hamtaAllaFiler, laddaNerBlob } from "@/lib/arkivexport/hamta-filer";
import { FORBEREDER, FORSOK_IGEN, NADDE_INTE_SERVERN, PACKAR, SAMMANSTALLNING, filerSaknas, hamtarFil } from "@/lib/underlag-text";
import { hamtaUnderlagsfilen } from "./actions";

type Steg = { fas: "vilar" } | { fas: "pagar"; text: string } | { fas: "fel"; fel: string; saknade: string[] };

export function LaddaNerUnderlaget({
  bostadId,
  forsaljning,
  klart,
  text,
  className,
}: {
  /** Bostaden sidan visar. */
  bostadId: string;
  forsaljning: string;
  /** Sidan efter nedladdningen, eller null for att stanna. */
  klart: string | null;
  text: string;
  className: string;
}) {
  const router = useRouter();
  const [steg, setSteg] = useState<Steg>({ fas: "vilar" });
  const pagar = steg.fas === "pagar";
  // Knappen ligger langst ned pa en telefon: felet star ovanfor den och rullas
  // fram, annars hamnar det bakom flikraden.
  const felruta = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (steg.fas === "fel") felruta.current?.scrollIntoView?.({ block: "center" });
  }, [steg]);

  async function laddaNer() {
    if (pagar) return;
    setSteg({ fas: "pagar", text: FORBEREDER });
    try {
      const svar = await hamtaUnderlagsfilen(forsaljning, bostadId);
      if (!svar.ok) {
        setSteg({ fas: "fel", fel: svar.fel, saknade: svar.saknade ?? [] });
        return;
      }
      const totalt = svar.filer.length;
      if (totalt > 0) setSteg({ fas: "pagar", text: hamtarFil(0, totalt) });
      const { ok, saknade } = await hamtaAllaFiler(svar.filer, (klara) =>
        setSteg({ fas: "pagar", text: hamtarFil(klara, totalt) }),
      );
      if (saknade.length > 0) {
        setSteg({ fas: "fel", fel: filerSaknas(saknade.length, totalt), saknade });
        return;
      }
      setSteg({ fas: "pagar", text: PACKAR });
      // pdf-lib ar stort och behovs bara har.
      const { byggUnderlagspdf } = await import("@/lib/underlagspdf");
      const pdf = await byggUnderlagspdf(svar.pdf);
      const blob = await downloadZip([
        { name: `${SAMMANSTALLNING}.pdf`, input: new Blob([pdf as BlobPart], { type: "application/pdf" }) },
        ...ok.map((f) => ({ name: f.sokvag, input: f.svar })),
      ]).blob();
      laddaNerBlob(blob, svar.filnamn);
      setSteg({ fas: "vilar" });
      if (klart) router.push(klart);
    } catch {
      setSteg({ fas: "fel", fel: NADDE_INTE_SERVERN, saknade: [] });
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {steg.fas === "fel" ? (
        <div ref={felruta} className="flex flex-col gap-2">
          <p role="alert" className={FALTFEL_KLASS}>{steg.fel}</p>
          {steg.saknade.length > 0 ? (
            <ul className="max-h-40 overflow-y-auto rounded-lg bg-yta-nedsankt p-3 font-granssnitt text-sm text-text-sekundar">
              {steg.saknade.map((s) => (
                <li key={s} className="break-words">
                  {s}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      <button type="button" onClick={laddaNer} disabled={pagar} className={className} data-ladda-ner="">
        <span aria-live="polite">{steg.fas === "pagar" ? steg.text : steg.fas === "fel" ? FORSOK_IGEN : text}</span>
      </button>
    </div>
  );
}
