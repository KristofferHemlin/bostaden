// En delforsaljnings deklaration (docs/design.md, "Deklarationsresan";
// CLAUDE.md, "Deklarationerna", "Delförsäljningen"). Med obesvarade fragor
// visas checklistan; nar allt ar besvarat kortet med delforsaljningens
// belopp. En redan deklarerad delforsaljning visar inga belopp och inga andra
// fragor – bara fragan om den redan ar deklarerad, sa att svaret gar att andra.
//
// `id` ar lasarens egen agarperiod for forsaljningen. Ett id som inte ar
// hennes – fran en annan bostad eller en annan delagares – ger 404, som
// varje annan sida med ett id, aldrig nagon annans tal.

import Link from "next/link";
import { notFound } from "next/navigation";
import { Friskrivning, Kort, Skarm } from "@/components/skarm";
import { bostadHeader } from "@/lib/bostad-header";
import {
  ANDRA_SVAREN,
  DEKLARATION_RUBRIK,
  MARKET_KLAR,
  delforsaljningUndertext,
  delforsaljningensRubrik,
  fragansText,
} from "@/lib/deklaration-text";
import { hamtaDeklarationerna, samlatForeDelforsaljningen } from "@/lib/deklarationer";
import { kravBostad } from "@/lib/session";
import { Checklista } from "../../checklista";
import { RedanDeklareradSvar } from "../../deklaration-svar";
import { DelforsaljningKort } from "../../delforsaljning";
import { svarsvagFor } from "../../svarsvag";
import { fragelistansAdress } from "@/lib/tillbaka";
import { kortSvar, ombildningsSvar } from "../../kortsvar";

export const metadata = { title: "Deklaration" };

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
  const { bostadsnamn } = bostadHeader(vy.underlag.bostad);

  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={delforsaljningensRubrik(d.ar)}
      bakLank={{ href: "/export", text: DEKLARATION_RUBRIK }}
      egnaKort
    >
      {d.lage === "redan_deklarerad" ? (
        <Kort>
          <section className="p-4" data-redan-deklarerad="">
            <p className="font-granssnitt text-sm text-text-sekundar">
              {delforsaljningUndertext({
                sald_andel: belopp.sald_andel,
                kopare: vy.kopare.get(id) ?? null,
                pris: belopp.forsaljningspris,
                blankett: d.blankett,
                ar: d.ar,
                redan: true,
              })}
            </p>
            <p className="mt-4 font-granssnitt text-base text-text-primar">{fragansText("redan_deklarerad", true)}</p>
            <RedanDeklareradSvar deklaration={id} svar={true} />
          </section>
        </Kort>
      ) : d.lage === "fragor_kvar" || sok?.fragor === "1" ? (
        <Checklista
          deklaration={d}
          delad={vy.fakta.delad}
          antalKvitton={samlatForeDelforsaljningen(vy.underlag, d.datum, vy.lasarenFran).antalKvitton}
          antalProjekt={samlatForeDelforsaljningen(vy.underlag, d.datum, vy.lasarenFran).antalProjekt}
          svarsvag={svarsvagFor(d, vy, sok?.fragor === "1" ? fragelistansAdress(d) : undefined)}
          svar={(f) => kortSvar(f, d, vy)}
          ombildning={ombildningsSvar(vy)}
          beloppen={`/export/delforsaljning/${id}`}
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
    </Skarm>
  );
}
