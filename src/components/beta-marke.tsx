// Market "Beta" (docs/design.md, "Deklarationsförslaget"): deklarations-
// forslaget och bara det. Kant utan fyllning – en upplysning, inget tryckbart.

import { BETA } from "@/lib/underlag-text";

export function BetaMarke() {
  return (
    <span
      data-beta=""
      className="inline-block whitespace-nowrap rounded-full border border-sand-mork px-2.5 py-0.5 font-granssnitt text-sm font-medium text-text-sekundar"
    >
      {BETA}
    </span>
  );
}
