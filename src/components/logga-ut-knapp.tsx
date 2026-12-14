"use client";

// Den enda vagen ut ur kontot (installningarna och inbjudningssidan). Glommer
// flikens adress innan servern loggar ut – beslutat av Kristoffer 2026-12-08,
// se src/lib/epost-for-fliken.ts. Ett prov (tester/logga-ut-glommer-adressen.test.ts)
// kraver att ingen annan fil skickar ett formular direkt till loggaUt.

import { loggaUt } from "@/app/login/actions";
import { SEKUNDARKNAPP_KLASS } from "@/components/skarm";
import { glomEpostForFliken } from "@/lib/epost-for-fliken";
import { KONTORAD_KLASS, KontoradInnehall } from "@/components/kontorad";
import { UtgangIkon } from "@/components/oversiktsikoner";

/** `som="rad"` i installningarnas kort Ditt konto (docs/design.md,
 *  "Inställningssidan, ny form"); annars en sekundarknapp. */
export function LoggaUtKnapp({ som = "knapp" }: { som?: "knapp" | "rad" }) {
  return (
    <form action={loggaUt} onSubmit={() => glomEpostForFliken()}>
      {som === "rad" ? (
        <button type="submit" className={KONTORAD_KLASS}>
          <KontoradInnehall ikon={<UtgangIkon />} titel="Logga ut" />
        </button>
      ) : (
        <button type="submit" className={SEKUNDARKNAPP_KLASS}>
          Logga ut
        </button>
      )}
    </form>
  );
}
