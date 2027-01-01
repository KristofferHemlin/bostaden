// En delforsaljnings deklaration (docs/design.md, "Deklarationsresan";
// CLAUDE.md, "Deklarationerna", "Delförsäljningen"). Med obesvarade fragor
// visas checklistan; nar allt ar besvarat kortet med delforsaljningens
// belopp. En redan deklarerad delforsaljning visar inga belopp och inga andra
// fragor: den leder till sidan fore forslaget, dar hon kan borja om.
//
// `id` ar lasarens egen agarperiod for forsaljningen. Ett id som inte ar
// hennes – fran en annan bostad eller en annan delagares – ger 404, som
// varje annan sida med ett id, aldrig nagon annans tal.

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Friskrivning, Kort, Skarm } from "@/components/skarm";
import { bostadHeader } from "@/lib/bostad-header";
import {
  ANDRA_SVAREN,
  MARKET_KLAR,
  delforsaljningensRubrik,
} from "@/lib/deklaration-text";
import { hamtaDeklarationerna, samlatForeDelforsaljningen } from "@/lib/deklarationer";
import { kravBostad } from "@/lib/session";
import { Checklista } from "../../checklista";
import { DelforsaljningKort } from "../../delforsaljning";
import { forstaFragansAdress, svarsvagFor } from "../../svarsvag";
import { fragelistansAdress, underlagetsAdress, utanForslag } from "@/lib/tillbaka";
import { DEKLARATIONSFORSLAG, KONTROLLERA_BELOPPEN, UNDERLAG } from "@/lib/underlag-text";
import { BetaMarke } from "@/components/beta-marke";
import { AvslutaForslaget } from "../../forslag/avsluta";
import { kortSvar, ombildningsSvar } from "../../kortsvar";

export const metadata = { title: DEKLARATIONSFORSLAG };

export const dynamic = "force-dynamic";

export default async function DelforsaljningSida({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fragor?: string }>;
}) {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const { id } = await params;
  const sok = await searchParams;
  const vy = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
  const d = vy.deklarationer.find((x) => x.slag === "del" && x.id === id);
  const belopp = vy.delforsaljningar.get(id);
  if (!d || !belopp) notFound();
  // Utan ett valt forslag, eller med svaret att den redan ar deklarerad, finns
  // inga fragor och inga belopp. Sidan fore forslaget ar vagen in igen.
  if (vy.forslag.get(d.id) !== "pagar") redirect(utanForslag(d));
  const { bostadsnamn } = bostadHeader(vy.underlag.bostad);

  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={delforsaljningensRubrik(d.ar)}
      rubrikExtra={<BetaMarke />}
      bakLank={{ href: underlagetsAdress(d), text: UNDERLAG }}
      egnaKort
    >
      {d.lage === "fragor_kvar" || sok?.fragor === "1" ? (
        <Checklista
          deklaration={d}
          galler={d}
          delad={vy.fakta.delad}
          antalKvitton={samlatForeDelforsaljningen(vy.underlag, d.datum, vy.lasarenFran).antalKvitton}
          antalProjekt={samlatForeDelforsaljningen(vy.underlag, d.datum, vy.lasarenFran).antalProjekt}
          svarsvag={svarsvagFor(d, vy, sok?.fragor === "1" ? fragelistansAdress(d) : undefined)}
          svar={(f) => kortSvar(f, d, vy)}
          ombildning={ombildningsSvar(vy)}
          beloppen={`/export/delforsaljning/${id}`}
          forstaFragan={forstaFragansAdress(d, vy)}
        />
      ) : (
        <>
          <div>
            <span
              data-klar=""
              className="inline-block rounded-md bg-bg-klart px-2 py-0.5 font-granssnitt text-sm font-medium text-text-klart"
            >
              {MARKET_KLAR}
            </span>
            <p className="mt-3 font-granssnitt text-sm text-text-primar" data-kontrollera="">{KONTROLLERA_BELOPPEN}</p>
          </div>
          <DelforsaljningKort delforsaljning={belopp} bostadsratt={vy.underlag.bostad.upplatelseform === "bostadsratt"} />
          <Kort>
            <div className="space-y-4 p-4">
              <Link
                href={`/export/delforsaljning/${id}?fragor=1`}
                className="flex min-h-[44px] items-center font-granssnitt text-sm font-medium text-text-primar underline underline-offset-2 hover:text-accent-mork"
              >
                {ANDRA_SVAREN}
              </Link>
              <Friskrivning />
            </div>
          </Kort>
        </>
      )}
      <AvslutaForslaget forsaljning={d.id} />
    </Skarm>
  );
}
