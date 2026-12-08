"use client";

// Den enda vagen ut ur kontot (installningarna och inbjudningssidan). Glommer
// flikens adress innan servern loggar ut – beslutat av Kristoffer 2026-12-08,
// se src/lib/epost-for-fliken.ts. Ett prov (tester/logga-ut-glommer-adressen.test.ts)
// kraver att ingen annan fil skickar ett formular direkt till loggaUt.

import { loggaUt } from "@/app/login/actions";
import { SEKUNDARKNAPP_KLASS } from "@/components/skarm";
import { glomEpostForFliken } from "@/lib/epost-for-fliken";

export function LoggaUtKnapp() {
  return (
    <form action={loggaUt} onSubmit={() => glomEpostForFliken()}>
      <button type="submit" className={SEKUNDARKNAPP_KLASS}>
        Logga ut
      </button>
    </form>
  );
}
