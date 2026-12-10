// Checklistan: en deklaration med obesvarade fragor visar bara fragorna
// (docs/design.md, "Deklarationsresan", "Checklistan"; CLAUDE.md,
// "Deklarationerna"). Fragor med en egen sida leder dit; forsaljnings-
// utgifterna, kopkostnaderna, om delforsaljningen redan ar deklarerad och
// skicket nar andelen salde besvaras pa raden.
//
// Markeringen bar aldrig beskedet ensam: "Svara" sager det i ord.

import Link from "next/link";
import { Avdelningsrubrik, Kort, PRIMARKNAPP_KLASS } from "@/components/skarm";
import type { Deklaration, Deklarationsfraga, Fragegrupp } from "@/doman/deklarationer";
import {
  ANDRA,
  arbeteForeForsaljningenFraga,
  BELOPPEN_VISAS_NAR,
  VISA_BELOPPEN,
  SVARA,
  checklistansIngress,
  checklistansRaknare,
  deklarationensRubrik,
  fragansText,
  gruppRubrik,
  kvittoraden,
} from "@/lib/deklaration-text";
import { ArbeteForeForsaljningenSvar, KopkostnaderSvar, RedanDeklareradSvar, UtgifterSvar } from "./deklaration-svar";
import { SkickVidDelforsaljning } from "./delforsaljning-skick";
import { FondSvar } from "@/app/forsaljning/foreningen/fond-svar";

/** Vad en fraga leder till: en sida, eller ett svar pa raden. */
export type Svarsvag =
  | { slag: "sida"; href: string }
  | { slag: "utgifter"; utgifter: number | null }
  | { slag: "kopkostnader"; kopkostnader: number | null; hjalp: string }
  | { slag: "redan_deklarerad"; svar: boolean | null }
  | { slag: "skick_del"; skick: number | null }
  | { slag: "fond"; vilken: "kop" | "forsaljning"; varde: number | null; kopteIn: boolean }
  | { slag: "arbete_fore_forsaljning"; kvitto: Deklarationsfraga["kvitto"] | null }
  | { slag: "inget" };

const GRUPPER: Fragegrupp[] = ["bostaden", "forsaljningen", "skicket"];

function Markering({ besvarad }: { besvarad: boolean }) {
  return besvarad ? (
    <span aria-hidden className="mt-0.5 w-5 shrink-0 text-center font-granssnitt text-base text-text-klart">
      ✓
    </span>
  ) : (
    <span aria-hidden className="mt-1 h-4 w-4 shrink-0 rounded-full border-2 border-sand-mork" />
  );
}

export function Checklista({
  deklaration: d,
  delad,
  antalKvitton,
  svarsvag,
  beloppen,
}: {
  deklaration: Deklaration;
  delad: boolean;
  antalKvitton: number;
  svarsvag: (f: Deklarationsfraga) => Svarsvag;
  /** Den klara deklarationens adress, dit knappen leder nar allt ar besvarat. */
  beloppen: string;
}) {
  const totalt = d.fragor.length;
  const besvarade = totalt - d.kvar;
  return (
    <Kort>
      <section className="p-4" data-checklista={d.id}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-rubrik text-xl text-text-primar">{deklarationensRubrik(d)}</h2>
          <span className="whitespace-nowrap font-granssnitt text-sm text-text-sekundar" data-raknare="">
            {checklistansRaknare(d.kvar, totalt)}
          </span>
        </div>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-yta-nedsankt"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={totalt}
          aria-valuenow={besvarade}
          aria-label={checklistansRaknare(d.kvar, totalt)}
        >
          <div className="h-full bg-sand-mork" style={{ width: `${totalt === 0 ? 100 : (besvarade / totalt) * 100}%` }} />
        </div>
        <p className="mt-3 font-granssnitt text-sm text-text-sekundar">{checklistansIngress(d.blankett)}</p>

        {GRUPPER.map((grupp) => {
          const fragor = d.fragor.filter((f) => f.grupp === grupp);
          if (fragor.length === 0) return null;
          return (
            <div key={grupp} className="mt-5">
              <Avdelningsrubrik>{gruppRubrik(grupp, d.slag)}</Avdelningsrubrik>
              <ul className="mt-1 divide-y divide-linje border-t border-linje">
                {fragor.map((f) => (
                  <FragaRad
                    key={
                      f.nyckel === "skick"
                        ? `skick-${f.projekt?.id}`
                        : f.nyckel === "arbete_fore_forsaljning"
                          ? `efter-${f.kvitto?.id}`
                          : f.nyckel
                    }
                    fraga={f}
                    text={
                      f.nyckel === "skick"
                        ? (f.projekt?.namn ?? "")
                        : f.nyckel === "arbete_fore_forsaljning"
                          ? arbeteForeForsaljningenFraga(f.kvitto?.namn ?? "Kvitto", f.kvitto?.belopp ?? 0, f.kvitto?.datum ?? "")
                          : fragansText(f.nyckel, delad)
                    }
                    vag={svarsvag(f)}
                    deklaration={d}
                  />
                ))}
              </ul>
            </div>
          );
        })}

        <ul className="mt-5 border-y border-linje">
          <li className="flex items-start gap-3 py-3" data-fraga="kvitton" data-besvarad="">
            <Markering besvarad />
            <span className="font-granssnitt text-base text-text-primar">{kvittoraden(antalKvitton)}</span>
          </li>
        </ul>

        {d.kvar === 0 ? (
          // "Ändra svaren": allt ar besvarat, sa knappen leder till beloppen
          // (docs/design.md, "Checklistan", 2026-12-07).
          <Link href={beloppen} className={`${PRIMARKNAPP_KLASS} mt-5`}>
            {VISA_BELOPPEN}
          </Link>
        ) : (
          <span aria-disabled className={`${PRIMARKNAPP_KLASS} pointer-events-none mt-5 opacity-60`}>
            {BELOPPEN_VISAS_NAR}
          </span>
        )}
      </section>
    </Kort>
  );
}

function FragaRad({
  fraga: f,
  text,
  vag,
  deklaration: d,
}: {
  fraga: Deklarationsfraga;
  text: string;
  vag: Svarsvag;
  deklaration: Deklaration;
}) {
  const lank = f.besvarad ? ANDRA : SVARA;
  const svarPaRaden =
    vag.slag === "utgifter" ? (
      <UtgifterSvar deklaration={d.id} utgifter={vag.utgifter} />
    ) : vag.slag === "kopkostnader" ? (
      <KopkostnaderSvar deklaration={d.id} kopkostnader={vag.kopkostnader} hjalp={vag.hjalp} />
    ) : vag.slag === "fond" ? (
      <FondSvar vilken={vag.vilken} varde={vag.varde} kopteIn={vag.kopteIn} paRaden />
    ) : vag.slag === "redan_deklarerad" ? (
      <RedanDeklareradSvar deklaration={d.id} svar={vag.svar} />
    ) : vag.slag === "arbete_fore_forsaljning" && vag.kvitto ? (
      <ArbeteForeForsaljningenSvar kostnadId={vag.kvitto.id} svar={vag.kvitto.svar} fraga={text} />
    ) : vag.slag === "skick_del" && f.projekt ? (
      <SkickVidDelforsaljning
        projektId={f.projekt.id}
        atgard={f.projekt.namn}
        datum={d.datum}
        ar={d.ar}
        skick={vag.skick}
      />
    ) : null;
  return (
    <li className="py-3" data-fraga={f.nyckel} {...(f.besvarad ? { "data-besvarad": "" } : {})}>
      <div className="flex items-start gap-3">
        <Markering besvarad={f.besvarad} />
        <span className="flex-1 font-granssnitt text-base text-text-primar">{text}</span>
        {vag.slag === "sida" ? (
          <Link
            href={vag.href}
            // 44 px hojd inom radens egen padding (docs/design.md, "Vad 44
            // px-regeln gäller"): -my-3 tar tillbaka det py-3 lagger till.
            className="-my-3 whitespace-nowrap py-3 font-granssnitt text-sm font-medium text-text-primar underline underline-offset-2 hover:text-accent-mork"
          >
            {lank}
          </Link>
        ) : svarPaRaden !== null && !f.besvarad ? (
          <span className="whitespace-nowrap font-granssnitt text-sm font-medium text-text-primar">{SVARA}</span>
        ) : null}
      </div>
      {svarPaRaden === null ? null : f.besvarad ? (
        // Ett besvarat svar pa raden gar att andra, men star inte uppslaget.
        <details className="ml-8 mt-1">
          <summary className="-my-3 cursor-pointer py-3 font-granssnitt text-sm font-medium text-text-primar underline underline-offset-2">
            {ANDRA}
          </summary>
          {svarPaRaden}
        </details>
      ) : (
        <div className="ml-8">{svarPaRaden}</div>
      )}
    </li>
  );
}
