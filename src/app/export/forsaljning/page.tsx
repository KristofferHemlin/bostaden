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
import type { Deklaration } from "@/doman/deklarationer";
import { bostadHeader } from "@/lib/bostad-header";
import {
  ANDRA_SVAREN,
  MARKET_KLAR,
  VISA_KVITTONA,
  deklarerasNar,
  fragornaGaller,
  slutforsaljningRubrik,
} from "@/lib/deklaration-text";
import { hamtaDeklarationerna, samlatForLasaren, type Deklarationsvy } from "@/lib/deklarationer";
import { kravBostad } from "@/lib/session";
import { Checklista } from "../checklista";
import { slutforsaljningensTal } from "@/lib/slutforsaljningens-tal";
import { Redovisningssatt, RedovisningssattVal, VisaKvittonaLank } from "../redovisningssatt";
import { forstaFragansAdress, svarsvagFor } from "../svarsvag";
import { fragelistansAdress, forslagetsForstaSida, underlagetsAdress } from "@/lib/tillbaka";
import { DEKLARATIONSFORSLAG, KONTROLLERA_BELOPPEN, UNDERLAG } from "@/lib/underlag-text";
import { BetaMarke } from "@/components/beta-marke";
import { AvslutaForslaget } from "../forslag/avsluta";
import { kortSvar, ombildningsSvar } from "../kortsvar";

export const metadata = { title: DEKLARATIONSFORSLAG };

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
  // Utan ett valt forslag finns inga fragor och inga belopp (CLAUDE.md,
  // "Deklarationsförslaget är ett val").
  if (vy.forslag.get(slut.id) !== "pagar") redirect(forslagetsForstaSida(slut));
  const { bostadsnamn } = bostadHeader(vy.underlag.bostad);
  const visaFragor = slut.lage !== "klar" || sok?.fragor === "1";

  return (
    <Skarm
      bostadsnamn={bostadsnamn}
      rubrik={slutforsaljningRubrik(slut.ar, vy.satt !== "ensam")}
      rubrikExtra={<BetaMarke />}
      bakLank={{ href: underlagetsAdress(slut), text: UNDERLAG }}
      egnaKort
    >
      {visaFragor ? (
        <Checklista
          deklaration={slut}
          galler={fragornaGaller(slut, vy.deklarationer.length)}
          delad={vy.fakta.delad}
          antalKvitton={samlatForLasaren(vy.underlag, { fran: vy.lasarenFran }).antalKvitton}
          antalProjekt={samlatForLasaren(vy.underlag, { fran: vy.lasarenFran }).antalProjekt}
          // Visas fragorna i en klar deklaration leder ett andrat svar
          // tillbaka hit, till fragorna (docs/design.md, 2026-12-23).
          svarsvag={svarsvagFor(slut, vy, sok?.fragor === "1" ? fragelistansAdress(slut) : undefined)}
          svar={(f) => kortSvar(f, slut, vy)}
          ombildning={ombildningsSvar(vy)}
          beloppen="/export/forsaljning"
          forstaFragan={forstaFragansAdress(slut, vy)}
          sammaDag={vy.satt === "samma_dag"}
        />
      ) : (
        <KlarDeklaration slut={slut} vy={vy} />
      )}
      <AvslutaForslaget forsaljning={slut.id} />
    </Skarm>
  );
}

function KlarDeklaration({ slut, vy }: { slut: Deklaration; vy: Deklarationsvy }) {
  // Talen raknas pa ett stalle (src/lib/slutforsaljningens-tal.ts), sa att
  // oversiktens deklarationskort visar samma tal som det har kortet.
  let t;
  try {
    t = slutforsaljningensTal(vy);
  } catch (fel) {
    return (
      <Kort>
        <div className="p-5">
          <Meddelanderuta>Underlaget kunde inte beräknas: {(fel as Error).message}</Meddelanderuta>
        </div>
      </Kort>
    );
  }
  return (
    <RedovisningssattVal>
      <div>
        <span
          data-klar=""
          className="inline-block rounded-md bg-bg-klart px-2 py-0.5 font-granssnitt text-sm font-medium text-text-klart"
        >
          {MARKET_KLAR}
        </span>
        <p className="mt-3 font-granssnitt text-sm text-text-primar" data-kontrollera="">{KONTROLLERA_BELOPPEN}</p>
      </div>
      <Redovisningssatt
        blankett={t.blankett}
        andel={t.andel}
        ruta4={t.ruta4}
        ruta5={t.ruta5}
        preliminart={t.preliminart}
        olikaTillfallen={t.olika ? { inkopspris: t.inkopsprisOlika } : undefined}
        forsaljning={t.forsaljning}
        bostadsratt={t.bostadsratt}
        utanKvitton={vy.fakta.antalKvitton === 0}
      />
      <Kort>
        <div className="space-y-4 p-4">
          <p className="font-granssnitt text-sm text-text-primar">{deklarerasNar(slut.ar)}</p>
          {/* Utan kvitton leder knappen bara till tva sidor med 0 kr
              (docs/design.md, 2026-12-15). */}
          {vy.fakta.antalKvitton > 0 ? (
            <VisaKvittonaLank className={SEKUNDARKNAPP_KLASS}>{VISA_KVITTONA}</VisaKvittonaLank>
          ) : null}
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
