// Avsandarens namn och initialer ur en e-postadress (docs/design.md,
// "Översikten, ny form": inbjudningarna far en rund avatar med initialer, och
// den samlade raden sager "Inbjudan från Sara" och "Ali har inte svarat").
// Appen samlar inte in nagot namn – adressen ar allt den vet om en person –
// sa namnet ar adressens forsta led, med stor bokstav.

function leden(epost: string): string[] {
  const lokal = epost.trim().split("@")[0] ?? "";
  return lokal.split(/[._+-]+/).filter((l) => l !== "");
}

/** "sara.lind@x.se" -> "Sara". Tom adress ger en tom strang. */
export function namnUrEpost(epost: string): string {
  const forsta = leden(epost)[0] ?? "";
  return forsta.charAt(0).toLocaleUpperCase("sv-SE") + forsta.slice(1);
}

/** "sara.lind@x.se" -> "SL", "sara@x.se" -> "S". */
export function initialerUrEpost(epost: string): string {
  return leden(epost)
    .slice(0, 2)
    .map((l) => l.charAt(0))
    .join("")
    .toLocaleUpperCase("sv-SE");
}
