"use client";

// Anvandarens bostader och vilken som var aktiv nar sidan laddades. Satts i
// rot-layouten, las av vaxlaren och av <SidansBostad>.

import { createContext, type ReactNode } from "react";
import type { Bostadsval } from "@/lib/bostader";

export interface Bostadslista {
  aktivId: string;
  bostader: Bostadsval[];
}

export const BostadsvalKontext = createContext<Bostadslista | null>(null);

/** Satts i rot-layouten. `varde` ar null for den som inte har nagon bostad. */
export function BostadsvalProvider({
  varde,
  children,
}: {
  varde: Bostadslista | null;
  children: ReactNode;
}) {
  return <BostadsvalKontext.Provider value={varde}>{children}</BostadsvalKontext.Provider>;
}
