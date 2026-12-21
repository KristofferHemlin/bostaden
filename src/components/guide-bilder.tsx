// Ikonerna, regelbilderna och fotot i guiderna (docs/design.md, "Guiderna").
// Ritade i appens farger, med riktig text: en regelbild forklarar regeln och
// pyntar inte, och dess tal kommer ur src/innehall/guider.ts, som hamtar dem
// ur regelparametrarna. Inga bilder laddas utom fotot, och det visas bara
// nar guiden har ett.

import type { Bevis, Foto, Ikon, Regelbild } from "@/innehall/guider";

const LINJE = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Ikonens tecken, utan rutan runt. Mork linje, en detalj i tegel. */
function Tecken({ ikon }: { ikon: Ikon | Bevis["ikon"] }) {
  switch (ikon) {
    case "forbattring":
      return (
        <>
          <path d="M10 19 L20 11 L30 19 V29 H10 Z" {...LINJE} />
          <path d="M26 25 h6 M29 22 v6" className="stroke-accent" fill="none" strokeWidth={2.2} strokeLinecap="round" />
        </>
      );
    case "reparation":
      return (
        <>
          <rect x="11" y="10" width="13" height="7" rx="2" {...LINJE} />
          <path d="M24 13.5 h3 v6 h-9 v4" {...LINJE} />
          <rect x="16" y="23" width="4" height="8" rx="1.5" className="fill-accent" />
        </>
      );
    case "kvitto":
      return (
        <>
          <path
            d="M13 9 H27 V31 L24.7 29.3 L22.3 31 L20 29.3 L17.7 31 L15.3 29.3 L13 31 Z"
            {...LINJE}
            className="fill-yta-upphojd"
          />
          <path d="M16.5 15 h7 M16.5 19 h7" {...LINJE} strokeWidth={1.6} />
          <path d="M16.5 23 h7" className="stroke-linje" fill="none" strokeWidth={1.6} strokeDasharray="2 2" />
        </>
      );
    case "blankett":
      return (
        <>
          <rect x="11" y="8" width="18" height="24" rx="2" {...LINJE} className="fill-yta-upphojd" />
          <path d="M14.5 13 h11" {...LINJE} strokeWidth={1.5} />
          <rect x="13.5" y="17" width="13" height="3.2" rx="1" className="fill-accent" />
          <rect x="13.5" y="22" width="13" height="3.2" rx="1" className="fill-accent" />
          <path d="M14.5 28.5 h7" className="stroke-linje" fill="none" strokeWidth={1.5} strokeDasharray="2 2" />
        </>
      );
    case "foto":
      return (
        <>
          <rect x="9" y="13" width="22" height="16" rx="3" {...LINJE} />
          <circle cx="20" cy="21" r="4" {...LINJE} />
          <rect x="15" y="10" width="7" height="3" rx="1" fill="currentColor" />
        </>
      );
    case "bygglov":
      return (
        <>
          <rect x="11" y="9" width="18" height="22" rx="2" {...LINJE} />
          <path d="M14.5 24 L20 18 L25.5 24 M16.5 22 V27 H23.5 V22" {...LINJE} strokeWidth={1.5} />
        </>
      );
    case "bank":
      return (
        <>
          <path d="M9 17 L20 10 L31 17 Z" {...LINJE} />
          <path d="M12 19 v8 M17.3 19 v8 M22.7 19 v8 M28 19 v8 M10 30 h20" {...LINJE} />
        </>
      );
  }
}

/** Guidens ikon pa en ljus tegelruta, som pa guidekorten. Dold for upplasare. */
export function GuideIkon({ ikon }: { ikon: Ikon }) {
  return (
    <svg
      data-guideikon={ikon}
      viewBox="0 0 40 40"
      width="40"
      height="40"
      aria-hidden="true"
      className="shrink-0 text-text-primar"
    >
      <rect x="0.5" y="0.5" width="39" height="39" rx="11" className="fill-andel-yta stroke-andel-kant" />
      <Tecken ikon={ikon} />
    </svg>
  );
}

const SMA_VERSALER = "text-[11px] font-semibold uppercase tracking-[0.06em] text-text-sekundar";

function TvaSpalter({ bild }: { bild: Extract<Regelbild, { typ: "tva-spalter" }> }) {
  return (
    <>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-[10px] border border-andel-kant bg-andel-yta p-3">
          <p className={SMA_VERSALER}>{bild.alltid.rubrik}</p>
          <p className="mb-2 mt-0.5 font-rubrik text-base font-semibold text-text-primar">{bild.alltid.stor}</p>
          <ul className="space-y-1.5 text-sm leading-snug text-text-primar">
            {bild.alltid.punkter.map((p) => (
              <li key={p} className="flex gap-2">
                <span aria-hidden className="w-2.5 shrink-0 font-bold text-accent-mork">
                  +
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-[10px] border border-linje bg-yta-bas p-3">
          <p className={SMA_VERSALER}>{bild.entid.rubrik}</p>
          <p className="mb-2 mt-0.5 font-rubrik text-base font-semibold text-text-primar">{bild.entid.stor}</p>
          <ul className="space-y-1.5 text-sm leading-snug text-text-primar">
            {bild.entid.punkter.map((p) => (
              <li key={p} className="flex gap-2">
                <span aria-hidden className="w-2.5 shrink-0 text-text-dampad">
                  ○
                </span>
                {p}
              </li>
            ))}
          </ul>
          <p className="mt-2 border-t border-dashed border-linje pt-2 text-[13px] leading-snug text-text-sekundar">
            {bild.entid.villkor}
          </p>
        </div>
      </div>
      <figcaption className="mt-2.5 text-[13px] leading-snug text-text-sekundar">{bild.text}</figcaption>
    </>
  );
}

function Tidslinje({ bild }: { bild: Extract<Regelbild, { typ: "tidslinje" }> }) {
  const ar = Array.from({ length: bild.forsaljningsar - bild.visasFran + 1 }, (_, i) => bild.visasFran + i);
  const visasHelt = (a: number) => a === bild.forstaAret || a === bild.forsaljningsar;
  return (
    <>
      <figcaption className={SMA_VERSALER}>{bild.rubrik}</figcaption>
      <p className="sr-only">
        {bild.forstaAret}–{bild.forsaljningsar} räknas, äldre år räknas inte.
      </p>
      <div aria-hidden className="mt-2 grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${ar.length}, minmax(0, 1fr))` }}>
        {ar.map((a) => (
          <div
            key={a}
            data-ar={a}
            data-raknas={a >= bild.forstaAret ? "" : undefined}
            className={`flex h-11 items-end justify-center rounded-md pb-1 text-[11px] tabular-nums ${
              a === bild.forsaljningsar
                ? "bg-accent-mork font-semibold text-yta-upphojd"
                : a >= bild.forstaAret
                  ? "border border-andel-kant bg-andel-yta font-semibold text-accent-mork"
                  : "bg-yta-nedsankt text-text-dampad opacity-60"
            }`}
          >
            {visasHelt(a) ? a : `’${String(a).slice(2)}`}
          </div>
        ))}
      </div>

      <p className={`${SMA_VERSALER} mt-4`}>{bild.skickRubrik}</p>
      <div aria-hidden className="mt-2 grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${bild.skick.antal}, minmax(0, 1fr))` }}>
        {Array.from({ length: bild.skick.antal }, (_, n) => (
          <div
            key={n}
            className={`flex h-9 items-center justify-center rounded-md text-[13px] tabular-nums ${
              n === bild.skick.fore || n === bild.skick.efter ? "border-2 border-text-primar font-semibold text-text-primar" : "border border-linje text-text-dampad"
            } ${n >= bild.skick.fore && n < bild.skick.efter ? "bg-andel-yta" : "bg-yta-bas"}`}
          >
            {n}
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-1 flex justify-between text-[11px] text-text-dampad">
        <span>{bild.skick.lagst}</span>
        <span>{bild.skick.hogst}</span>
      </div>
      <p className="mt-3 font-rubrik text-lg tabular-nums text-text-primar">
        {bild.utrakning} <span className="font-semibold">{bild.resultat}</span>
      </p>
    </>
  );
}

function Bevisen({ bild }: { bild: Extract<Regelbild, { typ: "bevis" }> }) {
  return (
    <>
      <p className={SMA_VERSALER}>{bild.rubrik}</p>
      <ul className="mt-2 grid grid-cols-4 gap-1.5">
        {bild.bevis.map((b, i) => (
          <li
            key={b.text}
            className={`flex flex-col items-center gap-1 rounded-[10px] border px-1 py-2 text-center text-[11.5px] leading-tight ${
              i === 0 ? "border-andel-kant bg-andel-yta text-text-primar" : "border-linje bg-yta-bas text-text-sekundar"
            }`}
          >
            <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true" className="text-text-primar">
              <Tecken ikon={b.ikon} />
            </svg>
            {b.text}
            {i === 0 ? <strong className="text-[11px] font-semibold text-accent-mork">{bild.enklast}</strong> : null}
          </li>
        ))}
      </ul>
      <div aria-hidden className="mt-1.5 flex justify-between border-t border-linje pt-1 text-[11px] text-text-dampad">
        <span>{bild.latt}</span>
        <span>{bild.svar}</span>
      </div>
      <figcaption className="mt-2.5 text-[13px] leading-snug text-text-sekundar">{bild.text}</figcaption>
    </>
  );
}

function Blanketten({ bild }: { bild: Extract<Regelbild, { typ: "blankett" }> }) {
  return (
    <>
      <figcaption className={SMA_VERSALER}>{bild.rubrik}</figcaption>
      <ol className="mt-2 divide-y divide-linje rounded-[10px] border border-linje bg-yta-bas">
        {bild.rader.map((r) => (
          <li
            key={r.punkt}
            data-punkt={r.punkt}
            data-markerad={r.markerad ? "" : undefined}
            className={`flex items-baseline gap-2.5 px-3 py-2 text-sm leading-snug ${
              r.markerad ? "bg-andel-yta font-semibold text-text-primar" : "text-text-sekundar"
            }`}
          >
            <span className={`w-4 shrink-0 tabular-nums ${r.markerad ? "text-accent-mork" : "text-text-dampad"}`}>{r.punkt}.</span>
            <span className="min-w-0 flex-1">{r.text}</span>
            <span aria-hidden className="shrink-0 tabular-nums text-text-dampad">
              {r.tecken}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2.5 text-[13px] leading-snug text-text-sekundar">{bild.text}</p>
    </>
  );
}

/** Regelbilden under det korta svaret. */
export function RegelbildVy({ bild }: { bild: Regelbild }) {
  return (
    <figure data-regelbild={bild.typ} className="rounded-[14px] border border-linje bg-yta-upphojd p-3.5 sm:p-5">
      {bild.typ === "tva-spalter" ? (
        <TvaSpalter bild={bild} />
      ) : bild.typ === "tidslinje" ? (
        <Tidslinje bild={bild} />
      ) : bild.typ === "bevis" ? (
        <Bevisen bild={bild} />
      ) : (
        <Blanketten bild={bild} />
      )}
    </figure>
  );
}

/** Fotot overst i guiden, i sina riktiga matt sa att sidan inte hoppar. */
export function GuideFoto({ foto }: { foto: Foto }) {
  return (
    <img
      data-guidefoto=""
      src={foto.fil}
      alt={foto.alt}
      width={foto.bredd}
      height={foto.hojd}
      className="mt-8 h-auto w-full max-w-[920px] rounded-2xl object-cover lg:mt-10"
    />
  );
}
