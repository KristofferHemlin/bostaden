/**
 * Vantar pa `lofte`, men hogst `ms` millisekunder – sedan kastas ett fel.
 *
 * Bryts natet mitt i ett anrop kan webblasaren lata det sta obesvarat lange.
 * Utan en egen grans star "Sparar kvittot" kvar och hon far aldrig veta att
 * bilden inte kom fram (fynd 2 i genomtestningen 2027-01-01). Anropet avbryts
 * inte; det ar bara vantan pa det som tar slut.
 */
export async function inomTid<T>(lofte: PromiseLike<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      lofte,
      new Promise<never>((_, nej) => {
        timer = setTimeout(() => nej(new Error("Servern svarade inte i tid.")), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

/** Ett vanligt anrop till servern. */
export const TIDSGRANS_ANROP = 30_000;
/** Sjalva filen: 10 MB over en langsam mobiluppkoppling tar drygt en minut. */
export const TIDSGRANS_FIL = 120_000;
/** Avlasningen vantar pa en sprakmodell. */
export const TIDSGRANS_AVLASNING = 90_000;
