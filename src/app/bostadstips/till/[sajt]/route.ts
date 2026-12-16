// Klicket pa en sajtknapp (docs/design.md, "Bostadstips efter försäljningen",
// beslutat 2026-12-16): sparar vem som klickade, sajten och sokningen, och
// skickar vidare till sajtens lank. Lanken raknas fram har ur sokningen, aldrig
// ur en adress i parametrarna – vagen kan inte skicka nagon nagon annanstans.
//
// Inget om henne foljer med till sajten: vidarebefordran har ingen hanvisning.

import { NextResponse, type NextRequest } from "next/server";
import { redirect } from "next/navigation";
import { booliLank, boneoLank, hemnetLank, type Sokning } from "@/lib/bostadstips/lankar";
import { sparaKlicket } from "@/lib/bostadstips/lagring";
import { arSajt, tolkaParametrar, type Sajt } from "@/lib/bostadstips/sokning";
import { kravBostad } from "@/lib/session";

const LANK: Record<Sajt, (s: Sokning) => string> = {
  hemnet: hemnetLank,
  booli: booliLank,
  boneo: boneoLank,
};

export async function GET(request: NextRequest, { params }: { params: Promise<{ sajt: string }> }) {
  const { sajt } = await params;
  const { anvandareId, bostadId } = await kravBostad();
  if (!arSajt(sajt)) return new NextResponse(null, { status: 404 });

  const q = request.nextUrl.searchParams;
  const sokning = tolkaParametrar({
    k: q.getAll("k"),
    typ: q.get("typ") ?? undefined,
    rum: q.get("rum") ?? undefined,
    fran: q.get("fran") ?? undefined,
    till: q.get("till") ?? undefined,
  });
  if (!sokning) redirect("/bostadstips");

  await sparaKlicket(anvandareId, bostadId, sajt, sokning);
  return new NextResponse(null, {
    status: 302,
    headers: { location: LANK[sajt](sokning), "referrer-policy": "no-referrer", "cache-control": "no-store" },
  });
}
