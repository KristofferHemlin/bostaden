// Sidan for nytt losenord ar bara till for den som kommer via lanken i
// aterstallningsmejlet (beslutat av Kristoffer 2026-12-08). Att vara inloggad
// racker inte: da kunde den som kommer at en upplast telefon byta losenordet
// utan att kunna det gamla och utan tillgang till mejlen.
//
// Det som kravs ar alltsa ett farskt bevis pa att hon kommer at mejlen.
// Det syns i sessionens amr-anspråk, som ar en del av den signerade JWT:n
// och lases med getClaims() – en kaka gar inte att skriva om for hand.
//
// Uppmatt i produktionen 2026-12-08:
// - en vanlig inloggning ger amr = [{ method: "password", timestamp }];
// - aterstallningslanken med ?token_hash= (verifyOtp) ger method "otp",
//   inte "recovery". Antagandet att den gav "recovery" var last, inte matt,
//   och spärren avvisade darfor den riktiga lanken tills det rattades.
// "recovery" godtas ocksa: det ar metoden Supabase sparar for lanken med
// ?code= (PKCE), som inte har gatt att se losas in.
// Appen har ingen inloggning med engangskod sedan 2026-10-01
// (src/app/login/actions.ts), sa "otp" kommer bara fran en mejllank.

/** Supabases amr-post i den detaljerade formen (auth-js AMREntry). */
interface AMREntry {
  method: string;
  timestamp: number;
}

/** Sa lange efter att lanken losts in gar det att satta ett nytt losenord. */
export const ATERSTALLNING_GILTIG_SEKUNDER = 15 * 60;

/** Metoder som betyder att en lank i ett mejl till kontot just oppnats. */
const MEJLLANK_METODER = new Set(["otp", "recovery"]);

/**
 * Sant om sessionen startades av en aterstallningslank for hogst
 * ATERSTALLNING_GILTIG_SEKUNDER sedan. amr i den korta formen (bara namn,
 * ingen tidpunkt) godtas inte – utan tidpunkt gar aldern inte att prova.
 */
export function arFarskAterstallning(
  amr: AMREntry[] | string[] | undefined,
  nuSekunder: number,
): boolean {
  if (!Array.isArray(amr)) return false;
  return amr.some(
    (post) =>
      typeof post === "object" &&
      post !== null &&
      MEJLLANK_METODER.has(post.method) &&
      typeof post.timestamp === "number" &&
      nuSekunder - post.timestamp >= 0 &&
      nuSekunder - post.timestamp <= ATERSTALLNING_GILTIG_SEKUNDER,
  );
}

interface KlientMedClaims {
  auth: {
    getClaims: () => Promise<{
      data: { claims: { sub?: string; amr?: AMREntry[] | string[] } } | null;
      error: unknown;
    }>;
  };
}

/**
 * Anvandarens id om sessionen ar en farsk aterstallning, annars null.
 * Sidan och actionen fragar bada – actionen gar att anropa utan sidan.
 */
export async function aterstallningsanvandare(
  supabase: KlientMedClaims,
  nu: Date = new Date(),
): Promise<string | null> {
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return arFarskAterstallning(data.claims.amr, Math.floor(nu.getTime() / 1000))
    ? data.claims.sub
    : null;
}
