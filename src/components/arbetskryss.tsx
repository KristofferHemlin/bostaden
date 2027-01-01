// Ett arbete att bocka i, i de tva fragorna om samma del av bostaden (docs/
// design.md, "Frågan om samma del vid försäljningen"): namnet, manaden under,
// och foljden av bocken pa samma rad nar den ar satt.

export function Arbetskryss({
  namn,
  under,
  vald,
  onClick,
}: {
  namn: string;
  under: string | null;
  vald: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={vald}
      onClick={onClick}
      className={[
        "flex items-start gap-3 rounded-lg border-2 px-4 py-3 text-left font-granssnitt transition-colors",
        vald ? "border-text-primar bg-yta-nedsankt" : "border-linje hover:border-text-dampad",
      ].join(" ")}
    >
      <span
        aria-hidden
        className={[
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2",
          vald ? "border-text-primar bg-text-primar text-yta-upphojd" : "border-text-dampad",
        ].join(" ")}
      >
        {vald ? "✓" : null}
      </span>
      <span className="min-w-0">
        <span className="block break-words text-base text-text-primar">{namn}</span>
        {under ? <span className="block text-sm text-text-sekundar">{under}</span> : null}
      </span>
    </button>
  );
}
