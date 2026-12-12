// Landningssidans orange knapp (docs/design.md, Landningssidan): storre an
// appens primarknapp, med en pil som ar dold for upplasare och flyttar sig
// en bit vid hovring. Varje orange knapp pa sidan gar till /registrera.

const BAS =
  "group inline-flex items-center justify-center gap-2.5 rounded-full bg-accent font-granssnitt font-semibold text-yta-upphojd transition-colors hover:bg-accent-mork focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-text-primar";

export const LANDNINGSKNAPP_KLASS = `${BAS} min-h-[52px] px-7 text-[17px]`;

/** Den klistrade knappens, mindre. */
export const LANDNINGSKNAPP_LITEN_KLASS = `${BAS} min-h-[46px] px-[18px] text-[15px]`;

export function Pil() {
  return (
    <span aria-hidden className="transition-transform group-hover:translate-x-[3px]">
      →
    </span>
  );
}
