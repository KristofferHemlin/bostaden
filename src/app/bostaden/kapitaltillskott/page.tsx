// Listan med kapitaltillskott fanns 2026-12-10–11. Appen fragar inte efter
// foreningens tal sedan 2026-12-11 (CLAUDE.md, "Bostadsrättens föreningstal");
// en gammal lank leder till installningarna, dar listan nadde.

import { redirect } from "next/navigation";

export default function Kapitaltillskott(): never {
  redirect("/installningar");
}
