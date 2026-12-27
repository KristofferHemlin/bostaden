// "Välj när" i mejlet Kom igång. Oskyddad (src/lib/oskyddade-sokvagar.ts), sa
// att den som inte ar inloggad inte tappar arendet pa vagen: kakan bar det
// genom inloggningen, och oversikten oppnar fragan (src/lib/paminnelser/kaka.ts).
// Den som redan sagt ja kommer till Inställningar, dar valet star.

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FRAGA_KAKA, FRAGA_KAKA_SEKUNDER } from "@/lib/paminnelser/kaka";
import { lasMejlval } from "@/lib/paminnelser/val";
import { hamtaAnvandare } from "@/lib/session";

export async function GET(): Promise<never> {
  const anvandare = await hamtaAnvandare();
  if (anvandare && (await lasMejlval(anvandare.id)).svar === "ja") redirect("/installningar");
  (await cookies()).set(FRAGA_KAKA, "1", {
    maxAge: FRAGA_KAKA_SEKUNDER,
    path: "/",
    sameSite: "lax",
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
  });
  redirect(anvandare ? "/" : "/login");
}
