// Mejlprogrammets egen knapp for att avsluta (List-Unsubscribe-Post, RFC 8058):
// programmet skickar en POST hit. Lanken i mejlet gar till sidan i stallet.

import { NextResponse } from "next/server";
import { stangAvPaminnelserna } from "../actions";

export async function POST(_begaran: Request, { params }: { params: Promise<{ nyckel: string }> }): Promise<NextResponse> {
  const { ok } = await stangAvPaminnelserna((await params).nyckel);
  return new NextResponse(null, { status: ok ? 200 : 404 });
}

/** Den som oppnar adressen i en webblasare far sidan. */
export async function GET(_begaran: Request, { params }: { params: Promise<{ nyckel: string }> }): Promise<NextResponse> {
  return new NextResponse(null, {
    status: 307,
    headers: { Location: `/avstangning/${encodeURIComponent((await params).nyckel)}` },
  });
}
