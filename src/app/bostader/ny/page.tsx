// En bostad till (docs/design.md, "Att lägga till en bostad", beslutat
// 2026-12-14). Registreringens steg for bostaden, med "Avbryt" i ramen och
// en egen rubrik – sjalva formularet ar RegistreraFlode i lage nyBostad.
//
// Nas fran vaxlaren, fran installningarnas kort "Dina bostäder" och fran
// raden efter en forsaljning pa oversikten. Den som saknar bostad hor hemma i
// registreringen (kravBostad skickar dit), och registreringens spärr for den
// som redan har en star kvar.

import { RegistreraFlode } from "@/app/registrera/flode";
import { bostadHeader } from "@/lib/bostad-header";
import { avbrytFranNyBostad, NY_BOSTAD_SIDTITEL, nyBostadUnderrad } from "@/lib/bostader";
import { kastaVanligtDatabasfel } from "@/lib/databas-fel";
import { prisma } from "@/lib/prisma";
import { kravBostad } from "@/lib/session";

export const metadata = { title: NY_BOSTAD_SIDTITEL };

export const dynamic = "force-dynamic";

export default async function NyBostadSida({
  searchParams,
}: {
  searchParams: Promise<{ fran?: string }>;
}) {
  const { fran } = await searchParams;
  const { anvandareId, bostadId } = await kravBostad();

  // Hennes egna bostader – bara dem – for rutan om en adress som redan ar hennes.
  let medlemskap;
  try {
    medlemskap = await prisma.medlemskap.findMany({
      where: { anvandare_id: anvandareId },
      orderBy: [{ skapad_at: "asc" }, { id: "asc" }],
      select: { bostad: { select: { id: true, adress: true, place_id: true, upplatelseform: true } } },
    });
  } catch (fel) {
    kastaVanligtDatabasfel(fel, { sida: "bostader/ny", anrop: "egnaBostader", anvandareId });
  }
  const egna = medlemskap.map(({ bostad: b }) => ({
    id: b.id,
    namn: bostadHeader(b).bostadsnamn,
    adress: b.adress ?? "",
    platsId: b.place_id ?? "",
  }));
  const aktiv = egna.find((b) => b.id === bostadId);

  return (
    <RegistreraFlode
      nyBostad={{ egna, avbryt: avbrytFranNyBostad(fran) }}
      underrad={nyBostadUnderrad(aktiv?.namn ?? "")}
    />
  );
}
