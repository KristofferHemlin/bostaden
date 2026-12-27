/** Kontot, bostaden och fragan om paminnelser. Den tredje har en egen sida
 *  (./paminnelser/page.tsx). */
export const REGISTRERINGENS_STEG = 3;

/**
 * Forloppet (docs/design.md, Registreringsflodet): den aktiva ar ett avlangt
 * streck, 22 × 8 px i --accent, och de andra var sin prick pa 8 px i --sand.
 * "Steg X av 3" star till hoger om dem, pa samma rad.
 */
export function Forlopp({ steg, av }: { steg: number; av: number }) {
  return (
    <div className="flex items-center gap-3">
      <ol className="flex items-center gap-1.5" aria-hidden>
        {Array.from({ length: av }, (_, i) => i + 1).map((nr) => (
          <li
            key={nr}
            data-aktiv={nr === steg ? "" : undefined}
            className={
              nr === steg
                ? "h-[8px] w-[22px] rounded-full bg-accent"
                : "h-[8px] w-[8px] rounded-full bg-sand"
            }
          />
        ))}
      </ol>
      <p className="font-granssnitt text-sm text-text-sekundar">
        Steg {steg} av {av}
      </p>
    </div>
  );
}
