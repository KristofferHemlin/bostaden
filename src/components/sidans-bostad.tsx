"use client";

// Bostaden formularet visades for. Den aktiva bostaden ligger pa anvandaren,
// sa en annan flik kan ha bytt den sedan sidan laddades: utan det har
// sparades priset, kopeskillingen eller en inbjudan pa den andra bostaden
// (docs/design.md, "Att äga flera bostäder"). Servern jamfor i
// src/lib/sidans-bostad.ts.

import { useContext } from "react";
import { BostadsvalKontext } from "@/components/bostadsval-kontext";
import { SIDANS_BOSTAD } from "@/lib/sidans-bostad";

export function SidansBostad() {
  const id = useContext(BostadsvalKontext)?.aktivId;
  return id ? <input type="hidden" name={SIDANS_BOSTAD} value={id} /> : null;
}
