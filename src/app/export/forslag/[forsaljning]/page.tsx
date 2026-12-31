// Sidan fore deklarationsforslaget (docs/design.md, "Deklarationsförslaget"):
// vad hon gar in i, och att hon kan avbryta. Inget ar valt forran "Börja".
// Har hon redan borjat leder adressen dit hon var.

import { notFound, redirect } from "next/navigation";
import { BetaMarke } from "@/components/beta-marke";
import { Kort, Meddelanderuta, Skarm } from "@/components/skarm";
import { bostadHeader } from "@/lib/bostad-header";
import { hamtaDeklarationerna } from "@/lib/deklarationer";
import { forslagetsVag } from "@/lib/forslagets-vag";
import { kravBostad } from "@/lib/session";
import { underlagetsAdress } from "@/lib/tillbaka";
import {
  BYGGER_PA_DINA_SVAR,
  DEKLARATIONSFORSLAG,
  KAN_AVBRYTA,
  SA_GAR_DET_TILL,
  UNDERLAG,
  saGarDetTill,
} from "@/lib/underlag-text";
import { BorjaForslaget } from "../borja";

export const metadata = { title: DEKLARATIONSFORSLAG };

export const dynamic = "force-dynamic";

export default async function ForslagetsForstaSida({ params }: { params: Promise<{ forsaljning: string }> }) {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const { forsaljning } = await params;
  const vy = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
  const slut = forsaljning === "forsaljning";
  const d = vy.deklarationer.find((x) => (slut ? x.slag === "slut" : x.slag === "del" && x.id === forsaljning));
  if (!d) {
    if (slut) redirect("/export");
    notFound();
  }
  if (vy.forslag.get(d.id) === "pagar") redirect(forslagetsVag(d));
  const { bostadsnamn } = bostadHeader(vy.underlag.bostad);
  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={DEKLARATIONSFORSLAG}
      rubrikExtra={<BetaMarke />}
      bakLank={{ href: underlagetsAdress(d), text: UNDERLAG }}
      egnaKort
    >
      <Kort>
        <section className="p-4" data-sa-gar-det-till="">
          <h2 className="font-rubrik text-lg text-text-primar">{SA_GAR_DET_TILL}</h2>
          <ol className="mt-1 divide-y divide-linje">
            {saGarDetTill(d.blankett, vy.underlag.kostnadRader.length > 0).map((t, i) => (
              <li key={t} className="flex gap-3 py-3 font-granssnitt text-base text-text-primar">
                <span aria-hidden className="w-4 shrink-0 tabular-nums text-text-sekundar">
                  {i + 1}
                </span>
                {t}
              </li>
            ))}
          </ol>
        </section>
      </Kort>
      <Meddelanderuta>{BYGGER_PA_DINA_SVAR}</Meddelanderuta>
      <div className="flex flex-col gap-3">
        <BorjaForslaget forsaljning={d.id} />
        <p className="text-center font-granssnitt text-sm text-text-sekundar">{KAN_AVBRYTA}</p>
      </div>
    </Skarm>
  );
}
