"use client";

// Bostaden formularet visades for. Den aktiva bostaden ligger pa anvandaren,
// sa en annan flik kan ha bytt den sedan sidan laddades: utan det har
// sparades priset, kopeskillingen eller en inbjudan pa den andra bostaden
// (docs/design.md, "Att äga flera bostäder"). Servern jamfor i
// src/lib/sidans-bostad.ts.

import { useContext } from "react";
import { BostadsvalKontext } from "@/components/bostadsval-kontext";
import { SIDANS_BOSTAD } from "@/lib/sidans-bostad";

/** For ett svar som skickas utan ett formular: satt SIDANS_BOSTAD i
 *  FormData med det har id:t. */
export function useSidansBostad(): string | undefined {
  return useContext(BostadsvalKontext)?.aktivId;
}

export function SidansBostad() {
  const id = useSidansBostad();
  return id ? <input type="hidden" name={SIDANS_BOSTAD} value={id} /> : null;
}
