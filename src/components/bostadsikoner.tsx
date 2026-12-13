// Husikonerna for upplatelseform (docs/design.md, Registreringsflodet och
// "Översikten, ny form": bostadsvaljaren pa telefon har samma ikoner).
// Ritade i appens tokens. Dekor – etiketten star bredvid.

export function Flerbostadshus({ storlek = 36 }: { storlek?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={storlek} height={storlek} aria-hidden>
      <rect x="8" y="5" width="24" height="31" rx="2" fill="var(--text-primar)" />
      {[10, 17, 24].map((y) => (
        <g key={y}>
          <rect x="12" y={y} width="5" height="4" rx="0.8" fill="var(--sand)" />
          <rect x="23" y={y} width="5" height="4" rx="0.8" fill="var(--sand)" />
        </g>
      ))}
      <rect x="17" y="29" width="6" height="7" rx="1" fill="var(--accent-ljus)" />
    </svg>
  );
}

export function Villa({ storlek = 36 }: { storlek?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={storlek} height={storlek} aria-hidden>
      <rect x="9" y="18" width="22" height="17" rx="1.5" fill="var(--sand)" />
      <path
        d="M5 20 L20 7 L35 20"
        fill="none"
        stroke="var(--text-primar)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="17" y="25" width="6" height="10" rx="1" fill="var(--accent-ljus)" />
    </svg>
  );
}
