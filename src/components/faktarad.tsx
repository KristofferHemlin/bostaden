// En rad i projektets faktaruta: etikett till vanster, varde till hoger.
// Delas av projektsidan och projektflodets sammanfattning (docs/design.md,
// "Sammanfattningen ligger på kortets egen yta"): samma uppgifter med samma
// etiketter ska se likadana ut, och likheten ar hela poangen med att visa dem
// fore sparandet. Tva kopior hade glidit isar.

import Link from "next/link";

/** Faktarutans typografi och radavstand – utan egen yta: rutan ligger pa
 *  kortets yta, inte pa ett band. */
export const FAKTARUTA_KLASS = "space-y-2 font-granssnitt text-sm";

export function Faktarad({
  etikett,
  varde,
  atgard,
  lank,
  dampad = false,
}: {
  etikett: string;
  varde: string;
  atgard?: boolean;
  /** Vardet dampat – ett svar som inte kan ges an, t.ex. "Frågas när du
   *  sålt" (docs/design.md, "Projektsidorna, ny form"). */
  dampad?: boolean;
  /** En vag att andra svaret, direkt efter vardet. */
  lank?: { href: string; text: string };
}) {
  // Ryms inte etiketten och svaret bredvid varandra flyttar svaret till en
  // egen rad under etiketten, i stallet for att bada bryts mitt i. Andra-lanken
  // ar en egen enhet efter svaret, och hamnar under det om den inte ryms –
  // aldrig inklamd mellan tva brutna rader (live 2026-12-14, 375 px:
  // "Skick vid försäljningen" med "4 – Nästan nytt skick" och Ändra).
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <span className="text-text-sekundar">{etikett}</span>
      <span
        className={`ml-auto flex flex-wrap items-baseline justify-end gap-x-1.5 text-right ${dampad ? "text-text-sekundar" : "text-text-primar"}`}
      >
        {atgard ? (
          <span
            aria-hidden
            className="inline-block h-1.5 w-1.5 self-center rounded-full bg-accent"
          />
        ) : null}
        <span>{varde}</span>
        {lank ? (
          <Link
            href={lank.href}
            className="whitespace-nowrap text-text-sekundar underline underline-offset-2 hover:text-text-primar"
          >
            {lank.text}
          </Link>
        ) : null}
      </span>
    </div>
  );
}
