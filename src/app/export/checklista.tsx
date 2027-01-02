// Checklistan: en deklaration med obesvarade fragor visar bara fragorna
// (docs/design.md, "Deklarationsresan", "Checklistan", ny form 2026-12-16;
// CLAUDE.md, "Deklarationerna"). Det som aterstar star overst, i en ruta med
// "Svara på frågorna", som oppnar fragorna en i taget (src/app/export/svara).
// Under rutan det som ar besvarat, med svaret och "Ändra". Kvittona ar ingen
// fraga och star sist, utan bock.
//
// Fragorna, nar de stalls och nar deklarationen ar klar avgors i
// src/doman/deklarationer.ts; har bestams bara hur de visas.

import Link from "next/link";
import { Avdelningsrubrik, Kort, PRIMARKNAPP_KLASS } from "@/components/skarm";
import {
  gallerProjektet,
  type Bidragsprojekt,
  type Deklaration,
  type Deklarationsfraga,
  type Fragegrupp,
  type Kvittofraga,
} from "@/doman/deklarationer";
import {
  ANDRA,
  ATT_SVARA_PA,
  KVITTON_OCH_PROJEKT,
  UNDERLAGET_BYGGER_PA,
  VISA,
  VISA_BELOPPEN,
  antalFragor,
  beloppenRaknasFram,
  checklistansIngress,
  checklistansRaknare,
  fragansRadtext,
  gruppRubrik,
  ingaKvittonUnderRaden,
  kvittonAttSortera,
  OMBILDNING_RAD,
  RUTA_SAMMA_DAG,
  samlatAntal,
} from "@/lib/deklaration-text";
import { INGA_KVITTON_RAD, svaraPaFragornaText } from "@/lib/sald-bostad-text";
import { arHogfraga, forslagetsVag, synligaFragor } from "@/lib/forslagets-vag";
import { hogarnasAdress } from "@/lib/hogar";
import { svaraAdress } from "@/lib/tillbaka";

/** Vad en fraga leder till: en sida, eller ett svar som bara deklarationen
 *  fragar om och som besvaras i en fraga i taget. */
export type Svarsvag =
  | { slag: "sida"; href: string }
  | { slag: "pris"; delad: boolean }
  | { slag: "utgifter"; utgifter: number | null; hjalp: string }
  | { slag: "kopkostnader"; kopkostnader: number | null; hjalp: string }
  | { slag: "redan_deklarerad"; svar: boolean | null }
  | { slag: "skick_del"; skick: number | null }
  | { slag: "bidrag"; projekt: Bidragsprojekt[]; ni: boolean; hjalp: string }
  | { slag: "arbete_fore_forsaljning"; kvitto: Deklarationsfraga["kvitto"] | null }
  | {
      slag: "kvitto";
      kvitto: Kvittofraga;
      /** Projekten kvittot kan laggas i, i projektlistans ordning. */
      projekt: { id: string; namn: string; underrad: string }[];
      /** Ett nytt projekt med kvittot valt, eller kvittots egen sida dar
       *  det kompletteras – och for ett projekt dess fragor. */
      href: string;
    }
  | { slag: "inget" };

/** Gruppernas ordning, och darmed fragornas – i rutan, i listan och i en
 *  fraga i taget. Forsaljningen forst (docs/design.md, "Deklarationsförslaget",
 *  2026-12-31): priset ar det hon har narmast. Bidraget sist (Kristoffer
 *  2027-01-01). */
export const GRUPPER: Fragegrupp[] = ["forsaljningen", "bostaden", "kvittona", "skicket", "bidraget"];

/** Fragorna i den ordning de visas. */
export function ordnadeFragor(d: Deklaration): Deklarationsfraga[] {
  return GRUPPER.flatMap((g) => d.fragor.filter((f) => f.grupp === g));
}

/** En fragas identitet i deklarationen: nyckeln, och for skicket och kvittona
 *  efter forsaljningen vilket projekt eller kvitto den galler. */
export function fragansId(f: Pick<Deklarationsfraga, "nyckel" | "projekt" | "kvitto" | "kvittofraga">): string {
  if (f.nyckel === "skick") return `skick-${f.projekt?.id ?? ""}`;
  if (f.nyckel === "kvitto") return `${f.kvittofraga && gallerProjektet(f.kvittofraga.skal) ? "projekt" : "kvitto"}-${f.kvittofraga?.id ?? ""}`;
  if (f.nyckel === "arbete_fore_forsaljning") return `efter-${f.kvitto?.id ?? ""}`;
  return f.nyckel;
}

/** Vart "Ändra" leder: fragans egen sida, eller fragan i taget. */
export function andraHref(d: Deklaration, f: Deklarationsfraga, vag: Svarsvag): string {
  return vag.slag === "sida" ? vag.href : `${svaraAdress(d)}?fraga=${encodeURIComponent(fragansId(f))}`;
}

function Ring() {
  return <span aria-hidden className="mt-1 h-4 w-4 shrink-0 rounded-full border-2 border-sand-mork" />;
}

function Bock() {
  return (
    <span aria-hidden className="mt-0.5 w-5 shrink-0 text-center font-granssnitt text-base text-text-klart">
      ✓
    </span>
  );
}

function KvittoIkon() {
  return (
    <svg aria-hidden viewBox="0 0 17 20" className="mt-1 h-5 w-[17px] shrink-0 text-text-sekundar" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M2 1.5h13v17l-2.2-1.4-2.1 1.4-2.2-1.4-2.1 1.4-2.2-1.4L2 18.5z" />
      <path d="M5 6h7M5 9.5h7M5 13h4" />
    </svg>
  );
}

const LANK_KLASS =
  // 44 px hojd inom radens egen padding (docs/design.md, "Vad 44 px-regeln
  // gäller"): -my-3 tar tillbaka det py-3 lagger till.
  "-my-3 whitespace-nowrap py-3 font-granssnitt text-sm font-medium text-text-primar underline underline-offset-2 hover:text-accent-mork";

export function Checklista({
  deklaration: d,
  galler,
  delad,
  antalKvitton,
  antalProjekt,
  svarsvag,
  svar,
  beloppen,
  forstaFragan = forslagetsVag(d),
  ombildning = null,
  sammaDag = false,
}: {
  deklaration: Deklaration;
  /** Forsaljningen nar fragorna namner den (fragornaGaller). */
  galler: Deklaration | null;
  delad: boolean;
  antalKvitton: number;
  antalProjekt: number;
  svarsvag: (f: Deklarationsfraga) => Svarsvag;
  /** Svaret under en besvarad fraga (src/app/export/kortsvar.ts). */
  svar: (f: Deklarationsfraga) => string | null;
  /** Den klara deklarationens adress, dit knappen leder nar allt ar besvarat. */
  beloppen: string;
  /** Dit "Svara på frågorna" leder (src/app/export/svarsvag.ts). */
  forstaFragan?: string;
  /** Ombildningens svar, pa en egen rad efter forsta agaren
   *  (src/app/export/kortsvar.ts, ombildningsSvar). */
  ombildning?: string | null;
  /** Delagarna kopte samma dag: ett svar om bostaden galler for bada. */
  sammaDag?: boolean;
}) {
  const { kvar, totalt, attSortera } = synligaFragor(d);
  const besvarade = totalt - kvar;
  const fragor = ordnadeFragor(d);
  // Kvittona att sortera star som en rad pa den forstas plats.
  const forstaAttSortera = attSortera > 0 ? fragor.find((f) => !f.besvarad && arHogfraga(f)) : undefined;
  const obesvarade = fragor.filter((f) => !f.besvarad && (attSortera === 0 || !arHogfraga(f) || f === forstaAttSortera));
  return (
    <>
      <div className="px-1" data-checklista={d.id}>
        <div className="flex items-center gap-3">
          <span className="whitespace-nowrap font-granssnitt text-sm text-text-sekundar" data-raknare="">
            {checklistansRaknare(kvar, totalt)}
          </span>
          <div
            className="h-2 flex-1 overflow-hidden rounded-full bg-yta-nedsankt"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={totalt}
            aria-valuenow={besvarade}
            aria-label={checklistansRaknare(kvar, totalt)}
          >
            <div className="h-full bg-sand-mork" style={{ width: `${totalt === 0 ? 100 : (besvarade / totalt) * 100}%` }} />
          </div>
        </div>
        {/* Ingressen ber om svar, sa den star bara nar nagot ar obesvarat.
            Visas fragorna i en klar deklaration ("Ändra svaren") finns
            inget kvar att svara pa (fynd 16, testrundan 2026-12-27). */}
        {d.kvar > 0 ? (
          <p className="mt-3 font-granssnitt text-sm text-text-sekundar">{checklistansIngress(d.blankett)}</p>
        ) : null}
        {sammaDag ? (
          <p className="mt-2 font-granssnitt text-sm text-text-sekundar" data-deklarationsruta="">
            {RUTA_SAMMA_DAG}
          </p>
        ) : null}
      </div>

      {obesvarade.length > 0 ? (
        <section className="rounded-xl border border-sand-mork bg-yta-upphojd p-4" data-att-svara-pa="">
          <h2 className="font-rubrik text-lg text-text-primar">{ATT_SVARA_PA}</h2>
          <p className="font-granssnitt text-sm text-text-sekundar">{antalFragor(obesvarade.length)}</p>
          <ul className="mt-2 divide-y divide-linje">
            {obesvarade.map((f) => (
              <li key={fragansId(f)} className="flex items-start gap-3 py-3" data-fraga={f.nyckel}>
                <Ring />
                <span className="min-w-0 flex-1 font-granssnitt text-base text-text-primar">
                  {f === forstaAttSortera ? kvittonAttSortera(attSortera) : fragansRadtext(f, delad, galler)}
                </span>
              </li>
            ))}
          </ul>
          <Link href={forstaFragan} className={`${PRIMARKNAPP_KLASS} mt-3`} data-svara-pa-fragorna="">
            {svaraPaFragornaText(obesvarade.length)}
          </Link>
        </section>
      ) : null}

      <Kort>
        <section className="p-4">
          {GRUPPER.map((grupp) => {
            const besv = fragor.filter((f) => f.grupp === grupp && f.besvarad);
            if (besv.length === 0) return null;
            return (
              <div key={grupp} className="mb-5">
                <Avdelningsrubrik>{gruppRubrik(grupp, d.slag)}</Avdelningsrubrik>
                <ul className="mt-1 divide-y divide-linje border-t border-linje">
                  {besv.flatMap((f) => {
                    const s = svar(f);
                    const andra = andraHref(d, f, svarsvag(f));
                    const extra =
                      f.nyckel === "forsta_agaren" && ombildning !== null ? (
                        <li key="ombildning" className="flex items-start gap-3 py-3" data-fraga="ombildning" data-besvarad="">
                          <Bock />
                          <span className="min-w-0 flex-1 font-granssnitt text-base text-text-primar">
                            {OMBILDNING_RAD}
                            <span className="mt-0.5 block text-sm text-text-sekundar" data-svaret="">
                              {ombildning}
                            </span>
                          </span>
                          <Link href={andra} className={LANK_KLASS}>
                            {ANDRA}
                          </Link>
                        </li>
                      ) : null;
                    return [
                      <li key={fragansId(f)} className="flex items-start gap-3 py-3" data-fraga={f.nyckel} data-besvarad="">
                        <Bock />
                        <span className="min-w-0 flex-1 font-granssnitt text-base text-text-primar">
                          {fragansRadtext(f, delad, galler)}
                          {s === null ? null : (
                            <span className="mt-0.5 block text-sm text-text-sekundar" data-svaret="">
                              {s}
                            </span>
                          )}
                        </span>
                        <Link href={andra} className={LANK_KLASS}>
                          {ANDRA}
                        </Link>
                      </li>,
                      extra,
                    ];
                  })}
                </ul>
              </div>
            );
          })}

          <Avdelningsrubrik>{UNDERLAGET_BYGGER_PA}</Avdelningsrubrik>
          <div className="mt-1 flex items-start gap-3 border-t border-linje py-3" data-fraga="kvitton">
            <KvittoIkon />
            <span className="min-w-0 flex-1 font-granssnitt text-base text-text-primar">
              {KVITTON_OCH_PROJEKT}
              <span className="mt-0.5 block text-sm text-text-sekundar" data-svaret="">
                {antalKvitton === 0 ? ingaKvittonUnderRaden(INGA_KVITTON_RAD) : samlatAntal(antalProjekt, antalKvitton)}
              </span>
            </span>
            {antalKvitton === 0 ? null : (
              <Link href={hogarnasAdress(d)} className={LANK_KLASS}>
                {VISA}
              </Link>
            )}
          </div>
        </section>
      </Kort>

      {d.kvar === 0 ? (
        // "Ändra svaren": allt ar besvarat, sa knappen leder till beloppen
        // (docs/design.md, "Checklistan", 2026-12-07).
        <Link href={beloppen} className={PRIMARKNAPP_KLASS}>
          {VISA_BELOPPEN}
        </Link>
      ) : (
        <p className="px-1 text-center font-granssnitt text-sm text-text-sekundar" data-beloppen-raknas="">
          {beloppenRaknasFram(kvar)}
        </p>
      )}
    </>
  );
}
