// Det dagliga utskicket, anropat av Vercels schema (vercel.json). Vercel
// skickar CRON_SECRET i Authorization; utan den hemligheten i miljon, eller med
// fel, gors ingenting. Sjalva utskicket ar dessutom avstangt tills
// PAMINNELSER_UTSKICK ar "pa" (src/lib/paminnelser/utskick.ts).

import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { rapporteraFel } from "@/lib/feltrapportering";
import { korUtskicket } from "@/lib/paminnelser/utskick";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function slapp(rubrik: string | null): boolean {
  const hemlighet = process.env.CRON_SECRET;
  if (!hemlighet || !rubrik) return false;
  const hash = (t: string) => createHash("sha256").update(t).digest();
  return timingSafeEqual(hash(rubrik), hash(`Bearer ${hemlighet}`));
}

export async function GET(begaran: Request): Promise<NextResponse> {
  if (!slapp(begaran.headers.get("authorization"))) return new NextResponse(null, { status: 401 });
  try {
    return NextResponse.json(await korUtskicket());
  } catch (fel) {
    rapporteraFel(fel, { sida: "mejl/utskick", anrop: "korUtskicket" });
    return new NextResponse(null, { status: 500 });
  }
}
