"use client";

// En utfallbar lista som star som hon lamnade den nar hon kommer tillbaka
// fran ett av kvittona i den (docs/design.md, "Fliken Underlag", beslutat av
// Kristoffer 2027-01-01). Bara om den ar oppen sparas, i flikens eget
// tillstand. Gar det inte att spara star den stangd, som forst.

import { type ReactNode, useLayoutEffect, useRef } from "react";

const nyckel = (id: string) => `kvittobo:oppen:${id}`;

// useLayoutEffect finns inte pa servern; har behovs den, sa att listan ar
// oppen redan i den forsta bilden.
const useForeMalning = typeof window === "undefined" ? () => {} : useLayoutEffect;

export function OppenLista({
  id,
  rubrik,
  rubrikKlass,
  children,
  ...data
}: {
  /** Unikt for listan och bostaden. */
  id: string;
  rubrik: string;
  rubrikKlass: string;
  children: ReactNode;
  "data-utanfor-summan"?: string;
  "data-daterat-efter"?: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useForeMalning(() => {
    try {
      if (ref.current && sessionStorage.getItem(nyckel(id))) ref.current.open = true;
    } catch {
      // Sparningen ar avstangd i webblasaren.
    }
  }, [id]);
  return (
    <details
      ref={ref}
      onToggle={(e) => {
        try {
          if (e.currentTarget.open) sessionStorage.setItem(nyckel(id), "1");
          else sessionStorage.removeItem(nyckel(id));
        } catch {
          // Som ovan.
        }
      }}
      {...data}
    >
      <summary className={rubrikKlass}>{rubrik}</summary>
      {children}
    </details>
  );
}
