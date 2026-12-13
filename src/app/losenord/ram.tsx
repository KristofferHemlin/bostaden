// Gemensam ram for sidorna i aterstallningen – samma ram som inloggningen
// (docs/design.md, Inloggningssidan, 2026-12-13): "← Tillbaka till
// inloggningen" uppe till vanster, husmarket, rubriken och raden under den
// centrerat, och kortet under.

import Link from "next/link";
import type { ReactNode } from "react";
import { Bakatpil, CentreradRam, VAGEN_IN_TILLBAKA } from "@/components/vagen-in";

export const TILLBAKA_TILL_INLOGGNINGEN = "Tillbaka till inloggningen";

export function AterstallningsRam({
  rubrik,
  underrad,
  tillbaka,
  children,
}: {
  rubrik: string;
  underrad?: string;
  /** Lanken tillbaka, om den ska bara adressen (Glomt losenordet). Annars en
   *  vanlig lank till inloggningen. */
  tillbaka?: ReactNode;
  children: ReactNode;
}) {
  return (
    <CentreradRam
      tillbaka={
        tillbaka ?? (
          <Link href="/login" className={VAGEN_IN_TILLBAKA}>
            <Bakatpil /> {TILLBAKA_TILL_INLOGGNINGEN}
          </Link>
        )
      }
      rubrik={rubrik}
      underrad={underrad}
    >
      {children}
    </CentreradRam>
  );
}
