// Deklarationen: en lista med en deklaration per forsaljning, och fore all
// forsaljning det hon samlat (docs/design.md, "Deklarationsresan"; CLAUDE.md,
// "Deklarationerna", beslutat 2026-12-03). Inga avdragsbelopp har – de star
// i en klar deklaration, en sida langre in.

import Link from "next/link";
import { Ikonruta, KompaktKort } from "@/components/oversikt/kompakt";
import { MappPlusIkon } from "@/components/oversiktsikoner";
import { Kort, PRIMARKNAPP_KLASS, SEKUNDARKNAPP_KLASS, Skarm } from "@/components/skarm";
import { antalKvittonUtanProjekt } from "@/doman/genomgang";
import type { Deklaration } from "@/doman/deklarationer";
import { bostadHeader } from "@/lib/bostad-header";
import {
  DEKLARATION_RUBRIK,
  INGEN_DEKLARATION_DELAD,
  INGEN_DEKLARATION_ENSAM,
  RUTA_SAMMA_DAG,
  SAMLAT_BETALT,
  SAMLAT_INGA_KVITTON,
  SAMLAT_INGA_KVITTON_RAD,
  SAMLAT_RUBRIK,
  SAMLAT_UTAN_DATUM,
  SAMLAT_VID_FORSALJNINGEN,
  deklarationensRubrik,
  delforsaljningUndertext,
  knuffProjektRad,
  knuffProjektRubrik,
  lageText,
  rutaSaljaren,
  samlatAntal,
  slutforsaljningUndertext,
} from "@/lib/deklaration-text";
import { betaltPerAr, hamtaDeklarationerna, type Deklarationsvy } from "@/lib/deklarationer";
import { formateraKronor } from "@/lib/format";
import { kravBostad } from "@/lib/session";

export const metadata = { title: "Deklaration" };

export const dynamic = "force-dynamic";

export default async function DeklarationSida() {
  const { bostadId, anvandareId, agarandel } = await kravBostad();
  const vy = await hamtaDeklarationerna(bostadId, anvandareId, agarandel);
  const { bostad, kostnadRader, projektRader, indata } = vy.underlag;
  const { bostadsnamn } = bostadHeader(bostad);
  const sald = vy.fakta.forsaljningsdatum !== null;
  const ds = vy.deklarationer;

  // Ingenting sparat och ingenting salt: samma sida som med kvitton, men
  // kortet sager att det inte finns nagra an, och att det inte ar ett krav
  // (docs/design.md, "Före försäljningen", Kristoffer 2026-12-26). Till dess
  // var det ett eget tomt tillstand utan "Markera som såld", och en bostad
  // utan kvitton gick inte att salja harifran.
  const ingaKvitton = kostnadRader.length === 0 && ds.length === 0;

  const ruta = rutaFor(vy);
  const betalt = betaltPerAr(indata.kostnader);
  const antalProjekt = projektRader.length;
  const antalKvitton = kostnadRader.filter((k) => !k.arkiverad).length;
  // Knuffen till projekt (docs/design.md, "Varför projekt, och knuffen från
  // deklarationen", 2026-12-18): kvitton som varken ar arkiverade, kopplade
  // eller har svaret "Räkna inte med det". Tomma utkast finns inte i indata.
  const utanProjekt = antalKvittonUtanProjekt(indata.kostnader, vy.raknasInteMed);
  // Fore all forsaljning: en mening, ingen ruta.
  const ingenDeklaration = ds.length === 0 ? (vy.satt === "ensam" ? INGEN_DEKLARATION_ENSAM : INGEN_DEKLARATION_DELAD) : null;

  return (
    <Skarm bostadsnamn={bostadsnamn} rubrik={DEKLARATION_RUBRIK} egnaKort>
      {ingenDeklaration ? (
        <p data-ingen-deklaration="" className="font-granssnitt text-sm text-text-primar">
          {ingenDeklaration}
        </p>
      ) : null}

      {ruta ? (
        <p
          data-deklarationsruta=""
          className="rounded-lg border border-dashed border-linje px-3 py-3 font-granssnitt text-sm text-text-primar"
        >
          {ruta}
        </p>
      ) : null}

      {ds.length > 0 ? (
        <Kort>
          <ul className="divide-y divide-linje" data-deklarationer="">
            {ds.map((d) => (
              <DeklarationsRad key={d.id} d={d} vy={vy} />
            ))}
          </ul>
        </Kort>
      ) : null}

      {/* Fore slutforsaljningen: det hon samlat, aldrig ett avdragsbelopp
          (CLAUDE.md, "Deklarationerna"). */}
      {!sald && utanProjekt > 0 ? (
        <KompaktKort
          href="/hogar"
          ikon={
            <Ikonruta>
              <MappPlusIkon />
            </Ikonruta>
          }
          rubrik={knuffProjektRubrik(utanProjekt)}
          rad={knuffProjektRad(utanProjekt)}
          data={{ "data-knuff-projekt": "" }}
        />
      ) : null}

      {sald ? null : (
        <Kort>
          <section className="p-4" data-samlat="">
            <h2 className="font-rubrik text-lg text-text-primar">{SAMLAT_RUBRIK}</h2>
            {ingaKvitton ? (
              <>
                <p className="mt-1 font-granssnitt text-sm text-text-sekundar">{SAMLAT_INGA_KVITTON}</p>
                <p className="mt-3 font-granssnitt text-sm text-text-sekundar">{SAMLAT_INGA_KVITTON_RAD}</p>
                <Link href="/kostnad/nytt" className={`${SEKUNDARKNAPP_KLASS} mt-3`}>
                  Lägg till kvitto
                </Link>
              </>
            ) : (
              <p className="mt-1 font-granssnitt text-sm text-text-sekundar">{samlatAntal(antalProjekt, antalKvitton)}</p>
            )}
            {betalt.length > 0 ? (
              <table className="mt-3 w-full font-granssnitt text-sm tabular-nums">
                <thead>
                  <tr className="text-left text-text-sekundar">
                    <th className="py-1 font-normal">År</th>
                    <th className="py-1 text-right font-normal">{SAMLAT_BETALT}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linje border-t border-linje">
                  {betalt.map((r) => (
                    <tr key={r.ar ?? "utan"} className="text-text-primar">
                      <td className="py-2">{r.ar ?? SAMLAT_UTAN_DATUM}</td>
                      <td className="whitespace-nowrap py-2 text-right">{formateraKronor(r.belopp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : null}
            <p className={`${ingaKvitton ? "mt-6" : "mt-4"} font-granssnitt text-sm text-text-sekundar`}>{SAMLAT_VID_FORSALJNINGEN}</p>
            <Link href="/forsaljning" className={`${PRIMARKNAPP_KLASS} mt-4`}>
              Markera som såld
            </Link>
          </section>
        </Kort>
      )}
    </Skarm>
  );
}

/** Rutan med streckad kant: bara i de tva lagen designfilen namner, och bara
 *  nar det finns en deklaration (2026-12-18). */
function rutaFor(vy: Deklarationsvy): string | null {
  const slut = vy.deklarationer.find((d) => d.slag === "slut");
  const del = vy.deklarationer.filter((d) => d.slag === "del");
  if (vy.deklarationer.length === 0) return null;
  if (vy.satt === "samma_dag") return RUTA_SAMMA_DAG;
  if (vy.satt === "olika" && slut && del.length > 0) {
    const senaste = del[0];
    return rutaSaljaren(senaste.ar, slut.ar, vy.kopare.get(senaste.id) ?? null);
  }
  return null;
}

function DeklarationsRad({ d, vy }: { d: Deklaration; vy: Deklarationsvy }) {
  const redan = d.lage === "redan_deklarerad";
  const belopp = d.slag === "del" ? vy.delforsaljningar.get(d.id) : undefined;
  const undertext =
    d.slag === "slut"
      ? slutforsaljningUndertext({ satt: vy.satt, andel: vy.andel, blankett: d.blankett, ar: d.ar })
      : delforsaljningUndertext({
          sald_andel: belopp?.sald_andel ?? 0,
          kopare: vy.kopare.get(d.id) ?? null,
          pris: belopp?.forsaljningspris ?? null,
          blankett: d.blankett,
          ar: d.ar,
          redan,
        });
  const lageFarg =
    d.lage === "fragor_kvar" ? "text-accent" : d.lage === "klar" ? "text-text-klart" : "text-text-sekundar";
  const href = d.slag === "slut" ? "/export/forsaljning" : `/export/delforsaljning/${d.id}`;
  return (
    <li data-deklaration={d.slag} data-lage={d.lage}>
      <Link href={href} className="flex min-h-[44px] items-start justify-between gap-3 p-4 hover:bg-yta-hover">
        <span className="min-w-0">
          <span
            className={`block font-granssnitt text-base font-medium ${redan ? "text-text-sekundar" : "text-text-primar"}`}
          >
            {deklarationensRubrik(d)}
          </span>
          <span className="mt-0.5 block font-granssnitt text-sm text-text-sekundar">{undertext}</span>
        </span>
        <span className={`whitespace-nowrap font-granssnitt text-sm font-medium ${lageFarg}`} data-lagetext="">
          {lageText(d)}
        </span>
      </Link>
    </li>
  );
}
