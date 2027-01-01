"use server";

// Glomt losenord (docs/design.md, Inloggningssidan). Supabase inbyggda
// aterstallning – ingen egen e-posttjanst. Tva steg:
//
// 1. begarAterstallning: skickar mejlet. Svaret ar ALLTID detsamma, oavsett om
//    adressen finns. Supabase svarar sjalvt likadant for okanda adresser, men
//    sparren mellan tva mejl till samma anvandare och utskicksgransen kan bara
//    sla till for en adress som har ett konto – ett eget felbesked for dem
//    skulle avsloja just det. De rapporteras darfor till Sentry (utan adress)
//    och besvaras som allt annat. Enda undantaget ar nar inloggningstjansten
//    inte gar att na alls: det beror inte pa adressen, och att da pasta att
//    ett mejl ar pa vag vore fel.
//
// 2. sattNyttLosenord: lanken i mejlet har via /auth/callback redan gett en
//    session, och den maste vara en farsk aterstallning – inte vilken
//    inloggning som helst. Har satts bara losenordet, med samma krav som vid registreringen,
//    och personen skickas till sin startskarm – inloggad.

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { rapporteraFel } from "@/lib/feltrapportering";
import { INGEN_KONTAKT_MED_INLOGGNINGEN } from "@/lib/inloggning";
import { glomtLosenordFel, nyttLosenordFel } from "@/lib/inloggningsfalt";
import { LOSENORD_MINSTA_LANGD, LOSENORDET_SPARAT_ADRESS } from "@/lib/losenord";
import { aterstallningsanvandare } from "@/lib/aterstallningssession";
import { skapaServerklient } from "@/lib/supabase/server";

export interface GlomtResultat {
  fel?: string;
  /** Faltet felet galler – meningen star da vid det (docs/design.md). */
  falt?: "epost";
  /** Satt nar begaran ar besvarad – beskedet ar detsamma vad adressen an ar. */
  skickatTill?: string;
  /** Adressen som skickades, tillbaka vid en avvisning – samma skal som
   *  AuthResultat.epost i src/app/login/actions.ts. */
  epost?: string;
}

export interface NyttLosenordResultat {
  fel?: string;
  /** Faltet felet galler – meningen star da vid det (docs/design.md). */
  falt?: "losenord";
  /** Ingen session att satta losenordet pa – lanken ar anvand eller for gammal. */
  lankOgiltig?: boolean;
}

interface AuthFel {
  name?: string;
  status?: number;
  code?: string;
  message?: string;
}

const INGEN_KONTAKT = INGEN_KONTAKT_MED_INLOGGNINGEN;

// AuthRetryableFetchError (status 0) ar natverksfel – begaran nadde aldrig fram.
function arNatverksfel(fel: AuthFel): boolean {
  return fel.name === "AuthRetryableFetchError" || fel.status === 0;
}

export async function begarAterstallning(
  _foreg: GlomtResultat,
  formData: FormData,
): Promise<GlomtResultat> {
  const epost = String(formData.get("epost") ?? "").trim();
  // Samma regel och samma mening som formularet (src/lib/inloggningsfalt.ts).
  const faltfel = glomtLosenordFel(formData);
  if (faltfel) return { ...faltfel, epost };

  const origin = (await headers()).get("origin") ?? "";
  const supabase = await skapaServerklient();
  const { error } = await supabase.auth.resetPasswordForEmail(epost, {
    redirectTo: `${origin}/auth/callback?next=/losenord/nytt`,
  });

  if (error) {
    const fel = error as AuthFel;
    if (arNatverksfel(fel)) return { fel: INGEN_KONTAKT, epost };
    // Bara felkoden – aldrig adressen (produktspec, felrapportering).
    rapporteraFel(new Error(`resetPasswordForEmail: ${fel.code ?? fel.status ?? "okant"}`), {
      sida: "losenord/glomt",
      anrop: "begarAterstallning",
    });
  }

  return { skickatTill: epost };
}

export async function sattNyttLosenord(
  _foreg: NyttLosenordResultat,
  formData: FormData,
): Promise<NyttLosenordResultat> {
  const losenord = String(formData.get("losenord") ?? "");
  // Samma regel och samma mening som formularet (src/lib/inloggningsfalt.ts).
  const faltfel = nyttLosenordFel(formData);
  if (faltfel) return faltfel;

  const supabase = await skapaServerklient();
  // Bara en farsk aterstallningssession, inte vilken inloggning som helst
  // (src/lib/aterstallningssession.ts). Actionen gar att anropa utan sidan.
  const anvandareId = await aterstallningsanvandare(supabase);
  if (!anvandareId) return { lankOgiltig: true };

  const { error } = await supabase.auth.updateUser({ password: losenord });
  if (error) {
    const fel = error as AuthFel;
    if (arNatverksfel(fel)) return { fel: INGEN_KONTAKT };
    if (fel.code === "same_password") {
      return {
        fel: "Det nya lösenordet måste vara ett annat än det gamla.",
        falt: "losenord",
      };
    }
    if (fel.code === "weak_password") {
      return {
        fel: `Lösenordet godtogs inte. Välj ett annat, minst ${LOSENORD_MINSTA_LANGD} tecken.`,
        falt: "losenord",
      };
    }
    if (fel.code === "session_not_found" || fel.code === "session_expired" || fel.status === 401) {
      return { lankOgiltig: true };
    }
    rapporteraFel(new Error(`updateUser: ${fel.code ?? fel.status ?? "okant"}`), {
      sida: "losenord/nytt",
      anrop: "sattNyttLosenord",
      anvandareId,
    });
    return { fel: "Lösenordet kunde inte sparas. Försök igen." };
  }

  redirect(LOSENORDET_SPARAT_ADRESS);
}
