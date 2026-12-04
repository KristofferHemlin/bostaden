// Beskedet fore ett sparande, raknat pa servern (docs/design.md, "Beskedet när
// ett värde ändrar vilka kvitton som räknas"). Det nya vardet laggs pa en
// kopia av bostadens rad i minnet och gors om till domanens bostad pa samma
// satt som den sparade raden (tillDomanBostad) – sa att talet efter ar det
// underlaget skulle visa om andringen sparades, utan att nagot sparas.

import type { Prisma } from "@prisma/client";
import { jamforUnderlag } from "@/doman/underlagsandring";
import { tillDomanBostad } from "@/lib/doman-fran-db";
import { BEKRAFTAD_ANDRING, type AndratVarde, type Underlagsbesked } from "@/lib/underlagsbesked";
import { hamtaUnderlagetsIndata } from "@/lib/underlagets-indata";

type PrismaBostad = Prisma.bostadGetPayload<Record<string, never>>;

export type Bostadsandring = Partial<
  Pick<
    PrismaBostad,
    "tilltradesdatum" | "forsaljningsdatum" | "upplatelseform" | "nybyggd_vid_forvarv" | "ombildning_fran_hyresratt"
  >
>;

/** De nya vardena som en jamforbar strang: nycklarna i ordning, datum som dag. */
function bekraftelseFor(andring: Bostadsandring): string {
  return JSON.stringify(
    Object.keys(andring)
      .sort()
      .map((k) => {
        const v = andring[k as keyof Bostadsandring];
        return [k, v instanceof Date ? v.toISOString().slice(0, 10) : v];
      }),
  );
}

/** Ett varde som ett jamforbart tal eller en strang: datum som dag. */
function somVarde(v: unknown): unknown {
  return v instanceof Date ? v.toISOString().slice(0, 10) : v;
}

/** De varden i `andring` som skiljer sig fran det sparade och har en egen
 *  mening pa orsaksraden (docs/design.md, tabellen under beskedet). */
function andradeVarden(bostad: PrismaBostad, andring: Bostadsandring): AndratVarde[] {
  const andrat = (k: keyof Bostadsandring) => k in andring && somVarde(andring[k]) !== somVarde(bostad[k]);
  const ut: AndratVarde[] = [];
  if (andrat("forsaljningsdatum")) ut.push("forsaljningsdatum");
  if (andrat("upplatelseform")) ut.push("upplatelseform");
  if (andrat("nybyggd_vid_forvarv") || andrat("ombildning_fran_hyresratt")) ut.push("forsta_agaren");
  return ut;
}

/**
 * Beskedet for `andring`, eller null nar inget behover sagas: ingenting
 * slutar eller borjar raknas med, och inga svar nollstalls.
 *
 * `forTalen` ar det som laggs pa kopian nar talen raknas, om det skiljer sig
 * fran det som sparas. Ett byte av upplatelseform nollstaller bostadsfragorna;
 * raknades talen med de nollstallda svaren skulle beskedet visa vantelagets
 * streck i stallet for vad sjalva bytet kostar. Bytets pris raknas darfor med
 * svaren kvar, och nollstallningen sags for sig.
 *
 * `anvandareId` ger lasarens agarperioder, sa att talen i beskedet ar de tal
 * underlaget visar henne – raknade med andelen pa varje kvittos datum
 * (CLAUDE.md, "Delägare som fick sina andelar vid olika tillfällen").
 */
export async function underlagsbeskedVidAndring(
  bostadId: string,
  anvandareId: string,
  egenAndel: number | null,
  andring: Bostadsandring,
  { forTalen = andring, bostadsfragorNollstalls = false }: { forTalen?: Bostadsandring; bostadsfragorNollstalls?: boolean } = {},
): Promise<Underlagsbesked | null> {
  const { bostad, kostnadRader, indata } = await hamtaUnderlagetsIndata(
    bostadId,
    egenAndel,
    anvandareId,
  );
  // Utan ett enda kvitto visar underlaget inga tal (exportvyns tomma lage).
  const jamforelse =
    kostnadRader.length === 0
      ? null
      : jamforUnderlag(indata, { ...indata, bostad: tillDomanBostad({ ...bostad, ...forTalen }) });
  if (!jamforelse && !bostadsfragorNollstalls) return null;
  return {
    slutarRaknas: jamforelse?.slutarRaknas ?? null,
    borjarRaknas: jamforelse?.borjarRaknas ?? null,
    kvittonUtanforInnehavet: jamforelse?.kvittonUtanforInnehavet ?? 0,
    kvittonInnanforInnehavet: jamforelse?.kvittonInnanforInnehavet ?? 0,
    arUnderTroskeln: jamforelse?.arUnderTroskeln ?? null,
    arOverTroskeln: jamforelse?.arOverTroskeln ?? null,
    bostadsfragorNollstalls,
    // Fran det som raknades, inte det som sparas: en nollstallning av
    // bostadsfragorna ar ingen orsak till talet, och sags for sig.
    andradeVarden: jamforelse ? andradeVarden(bostad, forTalen) : [],
    bekraftelse: bekraftelseFor(andring),
  };
}

/** Sant nar formularet bar en bekraftelse av just det har beskedet. */
export function arBekraftat(formData: FormData, besked: Underlagsbesked): boolean {
  return String(formData.get(BEKRAFTAD_ANDRING) ?? "") === besked.bekraftelse;
}
