// Deklarationskortet nar slutforsaljningens deklaration ar klar
// (docs/design.md, "Översikten, ny form"): talen att fora in – ruta 4, ruta 5
// och vinsten eller forlusten – och knappen "Öppna deklarationsförslaget" som skarmens
// orange element. Talen raknas av samma funktion som deklarationens eget kort
// (src/lib/slutforsaljningens-tal.ts) och visas pa det forvalda sattet, sa
// att samma tal star har som overst i underlaget nar det oppnas.

import Link from "next/link";
import { Kort, PRIMARKNAPP_KLASS } from "@/components/skarm";
import { DELFORS_FORLUST, DELFORS_VINST } from "@/lib/agarperioder-text";
import { PAMINNELSE_VISA, PRELIMINART, paminnelseText } from "@/lib/aterstar";
import { MARKET_KLAR } from "@/lib/deklaration-text";
import type { Deklarationsvy } from "@/lib/deklarationer";
import { formateraKronor, formateraKronorEllerStreck } from "@/lib/format";
import { RESULTAT_FORLUST_BOSTADSRATT, RESULTAT_VINST_BOSTADSRATT } from "@/lib/foreningstal-text";
import { formateraAndel } from "@/lib/samagande";
import { INGA_FORBATTRINGAR } from "@/lib/sald-bostad-text";
import { DITT_FORSLAG } from "@/lib/underlag-text";
import { BetaMarke } from "@/components/beta-marke";
import { forvaltSatt, resultatet, slutforsaljningensTal } from "@/lib/slutforsaljningens-tal";

export const OPPNA_FORSLAGET = "Öppna deklarationsförslaget";

/** Raden om sattet nar bada satten finns: talen ovan ar hela bostadens. */
export function gemensammaBeloppRad(andel: number): string {
  return `Gemensamma belopp. Din andel att fylla i: ${formateraAndel(andel)}.`;
}

export function KlarDeklarationKort({ vy }: { vy: Deklarationsvy }) {
  let rader: { namn: string; varde: string; dampat: boolean }[] = [];
  let sattRad: string | null = null;
  let varfor: string[] = [];
  try {
    const t = slutforsaljningensTal(vy);
    const satt = forvaltSatt(t);
    const res = resultatet(t.forsaljning, [t.ruta4, t.ruta5], satt);
    const forlust = res !== null && res < 0;
    const ruta = (r: typeof t.ruta4) =>
      `${t.preliminart ? `${PRELIMINART} ` : ""}${formateraKronor(r[satt].belopp)}`;
    rader = [
      { namn: "Ruta\u00a04 · grundförbättringar", varde: ruta(t.ruta4), dampat: t.preliminart },
      { namn: "Ruta\u00a05 · förbättrande reparationer", varde: ruta(t.ruta5), dampat: t.preliminart },
      {
        namn: t.bostadsratt
          ? forlust
            ? RESULTAT_FORLUST_BOSTADSRATT
            : RESULTAT_VINST_BOSTADSRATT
          : forlust
            ? DELFORS_FORLUST
            : DELFORS_VINST,
        varde: formateraKronorEllerStreck(res === null ? null : Math.abs(res)),
        dampat: res === null,
      },
    ];
    sattRad = satt === "gemensamt" && t.andel !== null ? gemensammaBeloppRad(t.andel) : null;
    // Varfor talen ar preliminara (docs/design.md, "På översikten säger kortet
    // också varför", 2026-12-15): en rad per skal, samma villkor som ordet.
    varfor = t.preliminart ? t.paminnelser.map(paminnelseText) : [];
  } catch {
    // Gar underlaget inte att rakna visar kortet bara vagen dit, dar felet
    // star utskrivet (src/app/export/forsaljning/page.tsx).
    rader = [];
  }
  return (
    <Kort>
      <section className="p-4" data-klar-deklaration="">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-rubrik text-lg text-text-primar">{DITT_FORSLAG} <BetaMarke /></h2>
          <span className="whitespace-nowrap rounded-md bg-bg-klart px-2 py-0.5 font-granssnitt text-sm font-medium text-text-klart">
            {MARKET_KLAR}
          </span>
        </div>
        {rader.length > 0 ? (
          <div className="mt-2 divide-y divide-linje">
            {/* Hart mellanslag i "Ruta 4": numret bryts aldrig fran ordet
              (docs/design.md, "Rutans nummer står aldrig ensamt"). */}
          {rader.map((r) => (
              <div key={r.namn} className="flex items-baseline justify-between gap-3 py-2">
                <span className="min-w-0 font-granssnitt text-sm text-text-sekundar">{r.namn}</span>
                <span
                  className={`whitespace-nowrap font-rubrik text-lg tabular-nums ${r.dampat ? "text-text-sekundar" : "text-text-primar"}`}
                >
                  {r.varde}
                </span>
              </div>
            ))}
          </div>
        ) : null}
        {/* Bostaden saknar kvitton: 0 kr ar ratt (docs/design.md, "Utan
            kvitton säger den klara deklarationen att 0 kr är rätt"). */}
        {rader.length > 0 && vy.fakta.antalKvitton === 0 ? (
          <p className="mt-1 font-granssnitt text-sm text-text-sekundar" data-inga-forbattringar="">
            {INGA_FORBATTRINGAR}
          </p>
        ) : null}
        {sattRad ? <p className="mt-1 font-granssnitt text-sm text-text-sekundar">{sattRad}</p> : null}
        {varfor.length > 0 ? (
          <div className="mt-2 font-granssnitt text-sm text-text-sekundar" data-paminnelser="">
            <ul>
              {varfor.map((rad) => (
                <li key={rad}>{rad}</li>
              ))}
            </ul>
            <Link
              href="/export/forsaljning/kvitton#aterstar"
              className="mt-1 inline-block font-medium text-text-primar underline underline-offset-2"
            >
              {PAMINNELSE_VISA}
            </Link>
          </div>
        ) : null}
        <Link href="/export/forsaljning" className={`${PRIMARKNAPP_KLASS} mt-4`}>
          {OPPNA_FORSLAGET}
        </Link>
      </section>
    </Kort>
  );
}
