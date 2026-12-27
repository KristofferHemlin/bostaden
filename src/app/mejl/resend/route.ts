// Resends handelser om paminnelsemejlen (src/lib/paminnelser/handelser.ts).
// Oskyddad av inloggningen men signerad: utan RESEND_WEBHOOK_SECRET i miljon,
// eller med fel signatur, tas ingenting emot.

import { NextResponse } from "next/server";
import { rapporteraFel } from "@/lib/feltrapportering";
import { signaturenStammer, taEmotHandelsen } from "@/lib/paminnelser/handelser";

export const dynamic = "force-dynamic";

export async function POST(begaran: Request): Promise<NextResponse> {
  const hemlighet = process.env.RESEND_WEBHOOK_SECRET;
  const kropp = await begaran.text();
  const h = begaran.headers;
  if (
    !hemlighet ||
    !signaturenStammer({
      hemlighet,
      id: h.get("svix-id"),
      tid: h.get("svix-timestamp"),
      signatur: h.get("svix-signature"),
      kropp,
    })
  ) {
    return new NextResponse(null, { status: 401 });
  }
  try {
    await taEmotHandelsen(JSON.parse(kropp));
    return new NextResponse(null, { status: 200 });
  } catch (fel) {
    // 500 far Resend att forsoka igen.
    rapporteraFel(fel, { sida: "mejl/resend", anrop: "taEmotHandelsen" });
    return new NextResponse(null, { status: 500 });
  }
}
