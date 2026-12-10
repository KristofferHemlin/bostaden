// Slutforsaljningens deklaration (docs/design.md, "Deklarationsresan";
// CLAUDE.md, "Deklarationerna"). Med obesvarade fragor visas checklistan och
// inga belopp. Nar allt ar besvarat visas den klara deklarationen: kortet
// "Det här förs till" med forsaljningens tre tal fore ruta 4 och ruta 5, och
// vagen till kvittona bakom beloppen.
//
// Beloppen raknas som forut (src/doman/export-k6a.ts, src/doman/blankett.ts).

import Link from "next/link";
import { redirect } from "next/navigation";
import { Friskrivning, Kort, Meddelanderuta, SEKUNDARKNAPP_KLASS, Skarm } from "@/components/skarm";
import { bostadensAnskaffning } from "@/doman/agarperioder";
import { andelForTvaSatt, rutaPaTvaSatt, rutorForLasaren } from "@/doman/blankett";
import type { Deklaration } from "@/doman/deklarationer";
import { byggK6aExport } from "@/doman/export-k6a";
import { arPreliminart } from "@/lib/aterstar";
import { bostadHeader } from "@/lib/bostad-header";
import {
  ANDRA_SVAREN,
  DEKLARATION_RUBRIK,
  MARKET_KLAR,
  VISA_KVITTONA,
  deklarerasNar,
  slutforsaljningRubrik,
} from "@/lib/deklaration-text";
import { hamtaDeklarationerna, type Deklarationsvy } from "@/lib/deklarationer";
import { kravBostad } from "@/lib/session";
import { Checklista } from "../checklista";
import { Redovisningssatt, RedovisningssattVal, VisaKvittonaLank, type TvaTal } from "../redovisningssatt";
import { svarsvagFor } from "../svarsvag";

export const metadata = { title: "Deklaration" };

export const dynamic = "force-dynamic";

export default async function SlutforsaljningSida({
  searchParams,
}: {
  searchParams: Promise<{ fragor?: string }>;
}) {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const sok = await searchParams;
  const vy = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
  const slut = vy.deklarationer.find((d) => d.slag === "slut");
  if (!slut) redirect("/export");
  const { bostadsnamn } = bostadHeader(vy.underlag.bostad);
  const visaFragor = slut.lage !== "klar" || sok?.fragor === "1";

  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={slutforsaljningRubrik(slut.ar)}
      bakLank={{ href: "/export", text: DEKLARATION_RUBRIK }}
      egnaKort
    >
      {visaFragor ? (
        <Checklista
          deklaration={slut}
          delad={vy.fakta.delad}
          antalKvitton={vy.fakta.antalKvitton}
          svarsvag={svarsvagFor(slut, vy)}
          beloppen="/export/forsaljning"
        />
      ) : (
        <KlarDeklaration slut={slut} vy={vy} />
      )}
    </Skarm>
  );
}

/** En del av ett tal i oren, eller null. */
const delAv = (oren: number | null, andel: number) => (oren === null ? null : Math.round((oren * andel) / 100));

function KlarDeklaration({ slut, vy }: { slut: Deklaration; vy: Deklarationsvy }) {
  const { underlag, fakta, satt } = vy;
  let ex;
  try {
    ex = byggK6aExport(underlag.indata);
  } catch (fel) {
    return (
      <Kort>
        <div className="p-5">
          <Meddelanderuta>Underlaget kunde inte beräknas: {(fel as Error).message}</Meddelanderuta>
        </div>
      </Kort>
    );
  }
  const rutor = rutorForLasaren(ex, underlag.bostad.upplatelseform, underlag.andelarnaGarIhop);
  const andel = ex.agarandel_procent ?? 100;
  const olika = satt === "olika";
  const anskaffning = bostadensAnskaffning(fakta.kopeskilling, fakta.kopkostnaderGaller === "bostaden" ? fakta.kopkostnader : null);
  const tal = (hela: number | null, egen: number | null = delAv(hela, andel)): TvaTal => ({
    gemensamt: hela,
    minAndel: egen,
  });
  return (
    <RedovisningssattVal>
      <div>
        <span
          data-klar=""
          className="inline-block rounded-md bg-bg-klart px-2 py-0.5 font-granssnitt text-sm font-medium text-text-klart"
        >
          {MARKET_KLAR}
        </span>
      </div>
      <Redovisningssatt
        blankett={fakta.blankett}
        andel={olika ? null : andelForTvaSatt(ex.agarandel_procent, underlag.andelarnaGarIhop)}
        ruta4={rutaPaTvaSatt(rutor.ruta4, ex.ruta4_brutto)}
        ruta5={rutaPaTvaSatt(rutor.ruta5, ex.ruta5_brutto)}
        // Samma regel som underlaget bakom (kvittona): ett kvitto som kan
        // andra talen gor dem preliminara ocksa har, sa att de tva skarmarna
        // aldrig sager olika om samma tal.
        preliminart={arPreliminart(ex)}
        olikaTillfallen={olika ? { inkopspris: underlag.inkopspris } : undefined}
        forsaljning={{
          pris: tal(fakta.forsaljningspris),
          utgifter: tal(fakta.forsaljningsutgifter),
          // Kopkostnaderna inraknade (CLAUDE.md, "Köpkostnaderna"). Hela
          // bostadens visas bara nar alla kopte samma dag, och da ar
          // kopkostnaderna bostadens.
          inkopspris: tal(anskaffning, olika ? underlag.inkopspris : delAv(anskaffning, andel)),
        }}
        // Bostadsrattens foreningstal (CLAUDE.md, "Bostadsrättens
        // föreningstal"). Fonden vid kopet ar hennes egen om hon kopt in sig
        // – da finns ingen vaxel – och annars bostadens, som inkopspriset.
        forening={
          vy.forening
            ? {
                tillskott: tal(vy.forening.tillskottSlut.hela, vy.forening.tillskottSlut.egen),
                fondForsaljning: tal(vy.forening.inreFondForsaljning),
                fondKop:
                  vy.forening.fondKopPa.slag === "kop"
                    ? tal(null, vy.forening.inreFondKop)
                    : tal(vy.forening.inreFondKop),
              }
            : undefined
        }
      />
      <Kort>
        <div className="space-y-4 p-4">
          <p className="font-granssnitt text-sm text-text-primar">{deklarerasNar(slut.ar)}</p>
          <VisaKvittonaLank className={SEKUNDARKNAPP_KLASS}>{VISA_KVITTONA}</VisaKvittonaLank>
          <Link
            href="/export/forsaljning?fragor=1"
            className="flex min-h-[44px] items-center font-granssnitt text-sm font-medium text-text-primar underline underline-offset-2 hover:text-accent-mork"
          >
            {ANDRA_SVAREN}
          </Link>
          <Friskrivning />
        </div>
      </Kort>
    </RedovisningssattVal>
  );
}
