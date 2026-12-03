"use client";

// Tva eller fler svar pa en fraga som knappar sida vid sida, med aria-pressed
// pa det valda – samma form som vaxeln for satt att redovisa i exportvyn
// (src/app/export/redovisningssatt.tsx). Det valda svaret skickas med
// formularet i ett dolt falt.

export function ValKnappar<T extends string>({
  fraga,
  name,
  varde,
  val,
  onVal,
}: {
  fraga: string;
  name: string;
  varde: T;
  val: { varde: T; text: string }[];
  onVal: (v: T) => void;
}) {
  return (
    <div>
      <p className="mb-1.5 font-granssnitt text-sm text-text-sekundar">{fraga}</p>
      <div role="group" aria-label={fraga} className="grid grid-cols-2 gap-2">
        {val.map((v) => (
          <button
            key={v.varde}
            type="button"
            aria-pressed={varde === v.varde}
            onClick={() => onVal(v.varde)}
            className={`min-h-[44px] rounded-lg border-2 px-2 py-2 text-center font-granssnitt text-sm text-text-primar outline-none transition-colors focus-visible:ring-2 focus-visible:ring-text-primar focus-visible:ring-offset-2 focus-visible:ring-offset-yta-upphojd ${
              varde === v.varde ? "border-text-primar bg-yta-nedsankt" : "border-linje hover:border-text-dampad"
            }`}
          >
            {v.text}
          </button>
        ))}
      </div>
      <input type="hidden" name={name} value={varde} />
    </div>
  );
}
