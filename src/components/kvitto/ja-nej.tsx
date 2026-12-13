"use client";

// Ja/Nej-fragan (docs/design.md, "Kvittosidorna, ny form"): ROT-fragan och
// privatfragan i inmatningen och kvittots andringslage. En segmenterad
// kontroll med Nej forvalt; Ja visar faltet direkt under. Frågan gar att
// lamna orord: forvalet ar det vanligaste svaret, och inget svar kravs for att
// spara. Faltet renderas bara vid Ja, sa ett Nej skickar inget belopp.
//
// Tva riktiga radioknappar, visuellt dolda, med var sin etikett som ar
// kontrollens halva: tangentbordet och skarmlasaren far en radiogrupp av sig
// sjalva.

import { useId, type ReactNode } from "react";

export function JaNejSektion({
  etikett,
  ja,
  onSvar,
  children,
}: {
  etikett: string;
  ja: boolean;
  onSvar: (ja: boolean) => void;
  children: ReactNode;
}) {
  const id = useId();
  const namn = `janej-${id}`;
  const halva = (varde: boolean, text: string) => (
    <label
      className={`relative flex min-h-[40px] min-w-[4.5rem] flex-1 cursor-pointer items-center justify-center rounded-full px-4 font-granssnitt text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-text-primar ${
        ja === varde ? "bg-yta-upphojd font-medium text-text-primar shadow-sm" : "text-text-sekundar hover:text-text-primar"
      }`}
    >
      <input
        type="radio"
        name={namn}
        checked={ja === varde}
        onChange={() => onSvar(varde)}
        className="sr-only"
      />
      {text}
    </label>
  );
  return (
    <div data-ja-nej="">
      <div role="radiogroup" aria-labelledby={`${namn}-fraga`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <span id={`${namn}-fraga`} className="font-granssnitt text-sm text-text-primar">
          {etikett}
        </span>
        <span className="flex shrink-0 gap-1 rounded-full bg-yta-nedsankt p-1">
          {halva(false, "Nej")}
          {halva(true, "Ja")}
        </span>
      </div>
      {ja ? <div className="mt-3">{children}</div> : null}
    </div>
  );
}
