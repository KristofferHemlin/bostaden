"use client";

// De fyra arstiderna i fragan om paminnelser och i Inställningar. Bilden ar
// dekor: namnet, manaden och bocken bar beskedet, och aria-pressed for den som
// lyssnar. Ovald bild ar gra och dampad, men valet hanger aldrig pa fargen
// (CLAUDE.md, "Ett besked som bara bärs av en färg finns inte").

import { ARSTIDER, type Arstid } from "@/lib/paminnelser/regler";

/** Arstidens bild, samma hus som i mejlen. */
export function Arstidsbild({ arstid, className }: { arstid: Arstid; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/arstider/${arstid}.svg`} alt="" width={480} height={220} className={`block w-full object-cover ${className ?? ""}`} />
  );
}

export function vaxla(valda: readonly Arstid[], arstid: Arstid): Arstid[] {
  return ARSTIDER.map((a) => a.arstid).filter((a) => (a === arstid ? !valda.includes(a) : valda.includes(a)));
}

export function Arstidsval({ valda, onVaxla }: { valda: readonly Arstid[]; onVaxla: (arstid: Arstid) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5" data-arstider="" role="group" aria-label="Årstider">
      {ARSTIDER.map((a) => {
        const vald = valda.includes(a.arstid);
        return (
          <button
            key={a.arstid}
            type="button"
            aria-pressed={vald}
            onClick={() => onVaxla(a.arstid)}
            className={[
              "relative overflow-hidden rounded-[14px] border-2 text-left font-granssnitt transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text-primar",
              vald ? "border-accent bg-yta-upphojd" : "border-linje bg-yta-bas",
            ].join(" ")}
          >
            <Arstidsbild
              arstid={a.arstid}
              className={`h-[88px] transition-[filter,opacity] duration-300 motion-reduce:transition-none ${vald ? "" : "opacity-45 grayscale"}`}
            />
            <span
              aria-hidden
              className={[
                "absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full border-2 text-[13px] font-bold leading-none",
                vald ? "border-yta-upphojd bg-accent text-yta-upphojd" : "border-sand-mork bg-yta-upphojd",
              ].join(" ")}
            >
              {vald ? "✓" : null}
            </span>
            <span className="block px-3 pb-2 pt-1.5 leading-snug">
              <span className="block text-base font-semibold text-text-primar">{a.namn}</span>
              <span className="block text-sm text-text-sekundar">{a.manad}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
