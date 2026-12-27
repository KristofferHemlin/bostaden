// Lankarna i paminnelsemejlen (beslutat av Kristoffer 2026-12-27: klicken
// raknas hos oss, inte av Resend). Sparar att mejlet klickats, forsta gangen,
// och leder vidare in i appen. Bara tidpunkten sparas – aldrig ip-adressen
// eller webblasaren.
//
// Malet kommer ur mejlets sort, aldrig ur adressen: annars hade lanken kunnat
// skicka nagon till en frammande sida.

import { NextResponse } from "next/server";
import { rapporteraFel } from "@/lib/feltrapportering";
import { malFor, sparaKlicket } from "@/lib/paminnelser/klick";

export const dynamic = "force-dynamic";

interface Vag { params: Promise<{ nyckel: string }> }

function vidare(mal: string): NextResponse {
  return new NextResponse(null, { status: 307, headers: { Location: mal, "Cache-Control": "no-store" } });
}

export async function GET(begaran: Request, { params }: Vag): Promise<NextResponse> {
  const { nyckel } = await params;
  const valj = new URL(begaran.url).searchParams.has("valj");
  try {
    return vidare(malFor(await sparaKlicket(nyckel), valj));
  } catch (fel) {
    // Hon ska komma fram aven nar klicket inte gick att spara.
    rapporteraFel(fel, { sida: "till", anrop: "sparaKlicket" });
    return vidare(malFor(null, valj));
  }
}

/** Mejlprogram och skrapfilter provar lankar med HEAD. Det ar inget klick. */
export function HEAD(): NextResponse {
  return vidare("/");
}
