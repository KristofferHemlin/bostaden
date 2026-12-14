// Oversiktens ikoner (docs/design.md, "Översikten, ny form"). Tunna
// linjeikoner i samma vikt som kugghjulet och vaxlarens pil
// (src/components/toppnavigering.tsx, src/components/bostadsvaxlare.tsx),
// ritade i currentColor sa att foraldern bestammer tonen. Dekor: varje ikon
// star bredvid en text som sager samma sak, och ar darfor aria-hidden.

import type { ReactNode } from "react";

function Ikon({ className = "h-5 w-5", children }: { className?: string; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** Lägg till kvitto. */
export function KameraIkon({ className }: { className?: string }) {
  return (
    <Ikon className={className}>
      <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.3-2h6l1.3 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
      <circle cx="12" cy="12.75" r="3.25" />
    </Ikon>
  );
}

/** Skapa projekt. */
export function PlusIkon({ className }: { className?: string }) {
  return (
    <Ikon className={className}>
      <path d="M12 5v14M5 12h14" />
    </Ikon>
  );
}

/** Nästa steg: kvitton utan projekt. */
export function MappPlusIkon({ className }: { className?: string }) {
  return (
    <Ikon className={className}>
      <path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2h8A1.5 1.5 0 0 1 20.5 9v8.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z" />
      <path d="M12 10.5v5M9.5 13h5" />
    </Ikon>
  );
}

/** Nästa steg: köpeskillingen. */
export function HusKronorIkon({ className }: { className?: string }) {
  return (
    <Ikon className={className}>
      <path d="M3.5 11 12 4l8.5 7" />
      <path d="M5.5 9.5V19.5h13V9.5" />
      <path d="M10 12v5M10 14.5l2.5-2.5M10 14.5l2.5 2.5" />
      <path d="M14 17v-3.2c0-.9.7-1.6 1.6-1.6" />
    </Ikon>
  );
}

/** Nästa steg: ägarandelen. */
export function CirkeldiagramIkon({ className }: { className?: string }) {
  return (
    <Ikon className={className}>
      <path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5H12z" />
      <path d="M15 3.9A8.5 8.5 0 0 1 20.1 9H15z" />
    </Ikon>
  );
}

/** En deklaration med frågor kvar. */
export function ChecklistaIkon({ className }: { className?: string }) {
  return (
    <Ikon className={className}>
      <rect x="5" y="3.5" width="14" height="17" rx="1.5" />
      <path d="M8.5 8.5l1.2 1.2 2.3-2.4M14 8.5h2M8.5 13.5l1.2 1.2 2.3-2.4M14 13.5h2M8.5 17.5h7.5" />
    </Ikon>
  );
}

/** Kvittoradens ruta: ett dokument, med snedstreck nar bilagan saknas. */
export function DokumentIkon({ className, snedstreck = false }: { className?: string; snedstreck?: boolean }) {
  return (
    <Ikon className={className}>
      <path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1-1.5z" />
      <path d="M14 3.5V7.5h4" />
      {snedstreck ? <path d="M4 20 20 4" /> : <path d="M9 12h6M9 15.5h4" />}
    </Ikon>
  );
}

/** Den samlade radens pil, och dess vandning nar korten ar utfallda. */
export function NedatpilIkon({ className }: { className?: string }) {
  return (
    <Ikon className={className}>
      <path d="M6 9l6 6 6-6" />
    </Ikon>
  );
}

/** En person, nar avsandaren inte gar att namnge. */
export function PersonIkon({ className }: { className?: string }) {
  return (
    <Ikon className={className}>
      <circle cx="12" cy="9" r="3.5" />
      <path d="M5 19.5c1.2-3.2 3.8-4.8 7-4.8s5.8 1.6 7 4.8" />
    </Ikon>
  );
}

/** Ikonens rundade ruta i ett kompakt kort och pa en kvittorad. */
export const IKONRUTA_KLASS =
  "relative grid h-10 w-10 shrink-0 place-items-center rounded-[10px]";

/** Ladda ner (installningarnas kort Ditt konto). */
export function NedladdningIkon({ className }: { className?: string }) {
  return (
    <Ikon className={className}>
      <path d="M12 4v11" />
      <path d="M7.5 10.5L12 15l4.5-4.5" />
      <path d="M5 19.5h14" />
    </Ikon>
  );
}

/** Logga ut (installningarnas kort Ditt konto). */
export function UtgangIkon({ className }: { className?: string }) {
  return (
    <Ikon className={className}>
      <path d="M10 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10" />
      <path d="M14.5 8l4 4-4 4" />
      <path d="M18.5 12H9.5" />
    </Ikon>
  );
}

/** Pilen sist pa en rad som leder vidare. */
export function HogerpilIkon({ className }: { className?: string }) {
  return (
    <Ikon className={className}>
      <path d="M9 6l6 6-6 6" />
    </Ikon>
  );
}
