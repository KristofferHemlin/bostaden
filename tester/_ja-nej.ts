// Ja/Nej-fragan i inmatningen (src/components/kvitto/ja-nej.tsx): en
// radiogrupp som namnges av fragans text. Hittas den inte faller provet med
// vad det letade efter – ett uteblivet fynd ar aldrig ett varde att rakna
// vidare pa (CLAUDE.md, "Tester").

import { act } from "react";

/** Radiogruppen vars namn ar fragan, ordagrant. */
export function jaNejFraga(rot: ParentNode, fraga: string): HTMLElement {
  const grupp = [...rot.querySelectorAll<HTMLElement>('[role="radiogroup"]')].find((g) => {
    const id = g.getAttribute("aria-labelledby");
    const namn = id ? g.ownerDocument.getElementById(id) : null;
    return namn?.textContent === fraga;
  });
  if (!grupp) throw new Error(`hittade ingen Ja/Nej-fråga "${fraga}"`);
  return grupp;
}

/** Fragans text, som den star pa skarmen. */
export function jaNejText(grupp: HTMLElement): string {
  const id = grupp.getAttribute("aria-labelledby");
  const namn = id ? grupp.ownerDocument.getElementById(id) : null;
  if (!namn) throw new Error("Ja/Nej-frågan saknar sitt namn");
  return namn.textContent ?? "";
}

function halva(grupp: HTMLElement, text: "Ja" | "Nej"): HTMLInputElement {
  const label = [...grupp.querySelectorAll("label")].find((l) => l.textContent === text);
  const input = label?.querySelector<HTMLInputElement>('input[type="radio"]');
  if (!input) throw new Error(`Ja/Nej-frågan saknar valet "${text}"`);
  return input;
}

/** Vilket svar som ar valt. */
export function jaNejValt(grupp: HTMLElement): "Ja" | "Nej" | null {
  if (halva(grupp, "Ja").checked) return "Ja";
  if (halva(grupp, "Nej").checked) return "Nej";
  return null;
}

/** Svarar, som ett tryck pa halvan. */
export async function svara(grupp: HTMLElement, text: "Ja" | "Nej"): Promise<void> {
  const input = halva(grupp, text);
  await act(async () => input.click());
}
