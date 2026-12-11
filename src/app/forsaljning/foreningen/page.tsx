// Steget Foreningen fanns 2026-12-10–11. Appen fragar inte efter foreningens
// tal sedan 2026-12-11 (CLAUDE.md, "Bostadsrättens föreningstal"); en gammal
// lank leder till deklarationen, dit steget ledde.

import { redirect } from "next/navigation";

export default function Foreningen(): never {
  redirect("/export");
}
