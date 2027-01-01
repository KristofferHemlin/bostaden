// Fliken Underlag (docs/design.md, "Fliken Underlag", beslutat av Kristoffer
// 2026-12-31). Med en forsaljning ar det dess underlag direkt; har lasaren
// flera – en sald andel och hela bostaden – en lista med ett per forsaljning.
// Utan forsaljning finns fliken inte, och adressen leder till oversikten.

import Link from "next/link";
import { redirect } from "next/navigation";
import { Kort, Skarm } from "@/components/skarm";
import { HogerpilIkon } from "@/components/oversiktsikoner";
import type { Deklaration } from "@/doman/deklarationer";
import { bostadHeader } from "@/lib/bostad-header";
import {
  deklarationensRubrik,
  delforsaljningUndertext,
  rutaSaljaren,
  slutforsaljningUndertext,
} from "@/lib/deklaration-text";
import { hamtaDeklarationerna, type Deklarationsvy } from "@/lib/deklarationer";
import { kravBostad } from "@/lib/session";
import { underlagetsAdress } from "@/lib/tillbaka";
import { UNDERLAG } from "@/lib/underlag-text";
import { UnderlagSkarm } from "./underlag/underlagsvy";

export const metadata = { title: UNDERLAG };

export const dynamic = "force-dynamic";

export default async function UnderlagenSida({ searchParams }: { searchParams: Promise<{ sald?: string }> }) {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const vy = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
  const ds = vy.deklarationer;
  if (ds.length === 0) redirect("/");
  const nySald = (await searchParams).sald === "1";
  const slut = ds.find((d) => d.slag === "slut");
  if (nySald && slut) return <UnderlagSkarm vy={vy} d={slut} nySald />;
  if (ds.length === 1) return <UnderlagSkarm vy={vy} d={ds[0]} />;
  const { bostadsnamn } = bostadHeader(vy.underlag.bostad);
  const ruta = rutaFor(vy);
  return (
    <Skarm bostadsnamn={bostadsnamn} rubrik={UNDERLAG} egnaKort>
      {ruta ? (
        <p
          data-deklarationsruta=""
          className="rounded-lg border border-dashed border-linje px-3 py-3 font-granssnitt text-sm text-text-primar"
        >
          {ruta}
        </p>
      ) : null}
      <Kort>
        <ul className="divide-y divide-linje" data-deklarationer="">
          {ds.map((d) => (
            <Forsaljningsrad key={d.id} d={d} vy={vy} />
          ))}
        </ul>
      </Kort>
    </Skarm>
  );
}

/** Rutan med streckad kant: bara for den som salt en andel och sedan resten. */
function rutaFor(vy: Deklarationsvy): string | null {
  const slut = vy.deklarationer.find((d) => d.slag === "slut");
  const del = vy.deklarationer.filter((d) => d.slag === "del");
  if (vy.satt === "olika" && slut && del.length > 0) {
    const senaste = del[0];
    return rutaSaljaren(senaste.ar, slut.ar, vy.kopare.get(senaste.id) ?? null);
  }
  return null;
}

function Forsaljningsrad({ d, vy }: { d: Deklaration; vy: Deklarationsvy }) {
  const belopp = d.slag === "del" ? vy.delforsaljningar.get(d.id) : undefined;
  const undertext =
    d.slag === "slut"
      ? slutforsaljningUndertext({ satt: vy.satt, andel: vy.andel, blankett: d.blankett, ar: d.ar })
      : delforsaljningUndertext({
          sald_andel: belopp?.sald_andel ?? 0,
          kopare: vy.kopare.get(d.id) ?? null,
          pris: belopp?.forsaljningspris ?? null,
          blankett: d.blankett,
          ar: d.ar,
          redan: d.lage === "redan_deklarerad",
        });
  return (
    <li data-deklaration={d.slag}>
      <Link href={underlagetsAdress(d)} className="flex min-h-[44px] items-center justify-between gap-3 p-4 hover:bg-yta-hover">
        <span className="min-w-0">
          <span className="block font-granssnitt text-base font-medium text-text-primar">{deklarationensRubrik(d, true)}</span>
          <span className="mt-0.5 block font-granssnitt text-sm text-text-sekundar">{undertext}</span>
        </span>
        <HogerpilIkon className="h-5 w-5 shrink-0 text-text-sekundar" />
      </Link>
    </li>
  );
}
