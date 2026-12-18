// Rutan for andelar som inte gar ihop (docs/design.md, `--andel-yta`): i
// kortet Tillgang och, sedan 2026-12-18, under delagarens andel i steget Bjud
// in en delägare. Den forsta meningen i fetstil, en orange prick. Fargen
// forstarker, meningen bar beskedet.

export function AndelarGarInteIhop({
  text,
  id,
  larm = false,
}: {
  text: string;
  /** Meningens id, nar ett falt pekar pa den med aria-describedby. */
  id?: string;
  /** role="alert" pa meningen, nar den kommer medan hon skriver. */
  larm?: boolean;
}) {
  const slut = text.indexOf(". ");
  const forsta = slut === -1 ? text : text.slice(0, slut + 1);
  const resten = slut === -1 ? "" : text.slice(slut + 2);
  return (
    <div
      className="mt-2 flex gap-2.5 rounded-lg border border-andel-kant bg-andel-yta px-3 py-3 text-text-primar"
      data-andelar-gar-inte-ihop=""
    >
      <span aria-hidden className="mt-[0.45em] inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
      <p id={id} role={larm ? "alert" : undefined}>
        <b className="font-semibold">{forsta}</b>
        {resten ? ` ${resten}` : null}
      </p>
    </div>
  );
}
