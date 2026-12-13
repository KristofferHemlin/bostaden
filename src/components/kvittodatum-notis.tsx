// Den dampade upplysningen for "Kvittodatum utanfor innehavet"
// (docs/design.md). Samma dampade textbehandling som ovriga fakta i appen –
// ingen ikon, ingen ruta, ingen farg (@/components/skarm, `Friskrivning`).
//
// Ingen reserverad yta sedan 2026-12-13 (docs/design.md, "Kvittosidorna, ny
// form"): notisen skjuter ned falten under bara nar den visas, i stallet for
// ett hal pa omkring 74 px i varje formular.

import { HJALPTEXT_KLASS } from "@/components/skarm";
export function KvittodatumNotis({ notis }: { notis: string | null }) {
  if (!notis) return null;
  return <p className={`mt-1.5 ${HJALPTEXT_KLASS}`}>{notis}</p>;
}
