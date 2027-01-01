// Den dampade upplysningen for "Kvittodatum utanfor innehavet"
// (docs/design.md). Samma dampade textbehandling som ovriga fakta i appen –
// ingen ikon, ingen ruta, ingen farg (@/components/skarm, `Friskrivning`).
//
// Ingen reserverad yta sedan 2026-12-13 (docs/design.md, "Kvittosidorna, ny
// form"): notisen skjuter ned falten under bara nar den visas, i stallet for
// ett hal pa omkring 74 px i varje formular.

import { HJALPTEXT_KLASS, Varningsruta } from "@/components/skarm";
import { FRAMTID_RAD, FRAMTID_RUBRIK, iFramtiden } from "@/lib/kvittodatum-notis";

export function KvittodatumNotis({ notis, datum }: { notis: string | null; datum: string }) {
  // Ett datum i framtiden ar nastan alltid ett feltypat ar. Upplysningen
  // stoppar ingenting, och gar fore de andra.
  if (iFramtiden(datum)) {
    return (
      <div className="mt-1.5">
        <Varningsruta rubrik={FRAMTID_RUBRIK} rad={FRAMTID_RAD} stilla />
      </div>
    );
  }
  if (!notis) return null;
  return <p className={`mt-1.5 ${HJALPTEXT_KLASS}`}>{notis}</p>;
}
