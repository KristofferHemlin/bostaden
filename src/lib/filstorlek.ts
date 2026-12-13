// Filens storlek pa bilagans rad i inmatningen (docs/design.md,
// "Kvittosidorna, ny form"): "350 kB" under en megabyte, annars "2,4 MB" med
// en decimal. Samma enhet som gransen i hjalptexten ("Max 10 MB per fil").

export function filstorlekText(byte: number): string {
  if (byte < 1_000_000) return `${Math.max(1, Math.round(byte / 1000))} kB`;
  return `${(Math.round(byte / 100_000) / 10).toFixed(1).replace(".", ",")} MB`;
}
